import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";
import { signSessionToken } from "@/lib/auth";
import { decryptField, verifyPrescriptionSignature } from "@/lib/crypto";
import { formatPatientExercise } from "@/lib/exercise-catalog";
import {
  LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  logSecurityEvent,
  maskEmail,
} from "@/lib/security";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseSeeded();
    const body = await req.json();
    const username = String(body?.username || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { username },
      include: {
        patientProfile: {
          include: {
            doctor: {
              select: {
                id: true,
                doctorCode: true,
                specialty: true,
                hospitalClinic: true,
                user: { select: { fullName: true } },
              },
            },
            prescriptions: {
              where: { isActive: true },
              orderBy: { version: "desc" },
              take: 1,
            },
            exercises: {
              where: { isActive: true },
              orderBy: { createdAt: "desc" },
              include: { exerciseCatalog: true },
            },
          },
        },
      },
    });

    if (!user || !user.isActive || user.role !== "PATIENT" || !user.patientProfile) {
      await logSecurityEvent({
        username,
        eventType: "LOGIN_FAILED",
        req,
        details: "Mobile login failed: invalid or non-patient username",
      });
      return NextResponse.json(
        { error: "Invalid patient credentials." },
        { status: 401 }
      );
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minsLeft = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 60000
      );
      return NextResponse.json(
        {
          error: `Account temporarily locked after repeated failed attempts. Try again in ${minsLeft} minute(s) or use Forgot Password.`,
        },
        { status: 423 }
      );
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      const nextFailures = user.failedLoginAttempts + 1;
      const shouldLock = nextFailures >= MAX_FAILED_LOGIN_ATTEMPTS;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextFailures,
          lockedUntil: shouldLock
            ? new Date(Date.now() + LOCKOUT_DURATION_MS)
            : null,
        },
      });

      await logSecurityEvent({
        userId: user.id,
        username: user.username,
        eventType: shouldLock ? "ACCOUNT_LOCKED" : "LOGIN_FAILED",
        req,
        details: shouldLock
          ? "Mobile patient account locked 15m after 5 failed attempts"
          : `Mobile failed attempt ${nextFailures}/${MAX_FAILED_LOGIN_ATTEMPTS}`,
      });

      return NextResponse.json(
        {
          error: shouldLock
            ? "Too many failed attempts. Account locked for 15 minutes."
            : `Invalid patient credentials. (${MAX_FAILED_LOGIN_ATTEMPTS - nextFailures} attempt(s) remaining)`,
        },
        { status: shouldLock ? 423 : 401 }
      );
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }

    const patient = user.patientProfile;
    const activeRx = patient.prescriptions[0] ?? null;

    if (activeRx && !activeRx.syncedToMobile) {
      await prisma.prescription.update({
        where: { id: activeRx.id },
        data: { syncedToMobile: true, syncedAt: new Date() },
      });
    }

    await logSecurityEvent({
      userId: user.id,
      username: user.username,
      eventType: "LOGIN_SUCCESS",
      req,
      details: "Signed into StrideX Patient Mobile App",
    });

    const token = await signSessionToken(
      {
        userId: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: "PATIENT",
        patientId: patient.id,
        tokenVersion: user.tokenVersion,
        mustChangePassword: user.mustChangePassword,
      },
      "30d"
    );

    const signatureValid = activeRx
      ? verifyPrescriptionSignature(
          {
            patientId: activeRx.patientId,
            prescribedByDoctorId: activeRx.prescribedByDoctorId,
            createdByRole: activeRx.createdByRole,
            version: activeRx.version,
            targetCurrentMa: activeRx.targetCurrentMa,
            pulseWidthUs: activeRx.pulseWidthUs,
            frequencyHz: activeRx.frequencyHz,
            comfortMinMa: activeRx.comfortMinMa,
            comfortMaxMa: activeRx.comfortMaxMa,
          },
          activeRx.signature
        )
      : false;

    return NextResponse.json({
      token,
      mustChangePassword: user.mustChangePassword,
      account: {
        username: user.username,
        email: user.email,
        maskedEmail: user.email ? maskEmail(user.email) : null,
      },
      patient: {
        id: patient.id,
        patientCode: patient.patientCode,
        fullName: user.fullName,
        age: patient.age,
        affectedLeg: patient.affectedLeg,
        deviceSerial: patient.deviceSerial,
        bleMacAddress: decryptField(patient.bleMacAddress),
        doctor: {
          id: patient.doctor.id,
          doctorCode: patient.doctor.doctorCode,
          fullName: patient.doctor.user.fullName,
          specialty: patient.doctor.specialty,
          hospitalClinic: patient.doctor.hospitalClinic,
        },
      },
      activePrescription: activeRx
        ? {
            ...activeRx,
            clinicalNote: decryptField(activeRx.clinicalNote),
            signatureValid,
          }
        : null,
      exercises: patient.exercises.map(formatPatientExercise),
    });
  } catch (error) {
    console.error("Mobile login error:", error);
    return NextResponse.json(
      { error: "Mobile authentication failed." },
      { status: 500 }
    );
  }
}
