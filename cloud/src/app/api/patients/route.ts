import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";
import { requireApiRole } from "@/lib/auth";
import { clampStimulationParams } from "@/lib/clamping";
import { decryptField, encryptField, signPrescriptionPayload } from "@/lib/crypto";
import type { AffectedLeg } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireApiRole(req, ["DOCTOR", "OPERATOR"]);
  if (!guard.ok) return guard.response;

  await ensureDatabaseSeeded();
  const { session } = guard;
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";

  const searchFilter = q
    ? {
        OR: [
          { patientCode: { contains: q, mode: "insensitive" as const } },
          { user: { fullName: { contains: q, mode: "insensitive" as const } } },
          { deviceSerial: { contains: q, mode: "insensitive" as const } },
        ],
      }
    : {};

  // RBAC: Doctor sees ONLY their assigned patients + clinical telemetry.
  // Operator sees ONLY administrative onboarding registry (no clinical analytics or Rx edits).
  if (session.role === "DOCTOR") {
    if (!session.doctorId) {
      return NextResponse.json({ error: "Doctor profile missing." }, { status: 403 });
    }

    const patients = await prisma.patient.findMany({
      where: {
        doctorId: session.doctorId,
        ...searchFilter,
      },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: { fullName: true },
        },
        prescriptions: {
          where: { isActive: true },
          take: 1,
          orderBy: { version: "desc" },
        },
        gaitSessions: {
          orderBy: { recordedAt: "desc" },
          take: 1,
        },
        faultLogs: {
          where: { resolved: false },
          select: { id: true, faultType: true },
        },
        _count: {
          select: { gaitSessions: true, exercises: true },
        },
      },
    });

    return NextResponse.json({
      role: "DOCTOR",
      patients: patients.map((p) => ({
        id: p.id,
        patientCode: p.patientCode,
        fullName: p.user.fullName,
        age: p.age,
        affectedLeg: p.affectedLeg,
        deviceSerial: p.deviceSerial,
        bleMacAddress: decryptField(p.bleMacAddress),
        createdAt: p.createdAt,
        activePrescription: p.prescriptions[0] ?? null,
        latestSession: p.gaitSessions[0] ?? null,
        unresolvedFaultCount: p.faultLogs.length,
        totalSessions: p._count.gaitSessions,
        totalExercises: p._count.exercises,
      })),
    });
  }

  // OPERATOR View: Strictly administrative onboarding details only
  const patients = await prisma.patient.findMany({
    where: searchFilter,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      patientCode: true,
      age: true,
      affectedLeg: true,
      deviceSerial: true,
      bleMacAddress: true,
      createdAt: true,
      user: {
        select: {
          fullName: true,
          username: true,
          email: true,
          mustChangePassword: true,
        },
      },
      doctor: {
        select: {
          id: true,
          doctorCode: true,
          user: {
            select: {
              fullName: true,
            },
          },
        },
      },
      prescriptions: {
        where: { createdByRole: "OPERATOR_INITIAL" },
        take: 1,
        orderBy: { createdAt: "asc" },
        select: {
          createdByRole: true,
          targetCurrentMa: true,
          pulseWidthUs: true,
          frequencyHz: true,
          createdAt: true,
        },
      },
    },
  });

  return NextResponse.json({
    role: "OPERATOR",
    patients: patients.map((p) => ({
      id: p.id,
      patientCode: p.patientCode,
      fullName: p.user.fullName,
      age: p.age,
      affectedLeg: p.affectedLeg,
      deviceSerial: p.deviceSerial,
      bleMacAddress: decryptField(p.bleMacAddress),
      username: p.user.username,
      email: p.user.email,
      mustChangePassword: p.user.mustChangePassword,
      assignedDoctor: {
        id: p.doctor.id,
        doctorCode: p.doctor.doctorCode,
        fullName: p.doctor.user.fullName,
      },
      initialOrderSummary: p.prescriptions[0] ?? null,
      createdAt: p.createdAt,
    })),
  });
}

export async function POST(req: NextRequest) {
  // RBAC: Only OPERATOR can register patients, issue credentials, bind devices & enter initial pulse
  const guard = await requireApiRole(req, ["OPERATOR"]);
  if (!guard.ok) return guard.response;

  await ensureDatabaseSeeded();
  const { session } = guard;

  try {
    const body = await req.json();
    const fullName = String(body?.fullName || "").trim();
    const age = Number(body?.age);
    const affectedLeg = String(body?.affectedLeg || "").toUpperCase() as AffectedLeg;
    const doctorId = String(body?.doctorId || "").trim();
    const deviceSerial = String(body?.deviceSerial || "").trim().toUpperCase();
    const bleMacAddress = body?.bleMacAddress ? String(body.bleMacAddress).trim().toUpperCase() : null;
    const username = String(body?.username || "").trim();
    const email = body?.email ? String(body.email).trim().toLowerCase() : null;
    const temporaryPassword = String(body?.temporaryPassword || "");
    const diagnosisNotes = body?.diagnosisNotes ? String(body.diagnosisNotes).trim() : null;

    if (!fullName || !Number.isFinite(age) || age < 5 || age > 110) {
      return NextResponse.json(
        { error: "Valid patient full name and age (5-110) are required." },
        { status: 400 }
      );
    }

    if (!["LEFT", "RIGHT", "BILATERAL"].includes(affectedLeg)) {
      return NextResponse.json(
        { error: "Affected leg must be LEFT, RIGHT, or BILATERAL." },
        { status: 400 }
      );
    }

    if (!doctorId || !deviceSerial || !username || temporaryPassword.length < 6) {
      return NextResponse.json(
        {
          error:
            "Assigned Doctor, StrideX Device Serial ID, username, and temporary password (min 6 chars) are required.",
        },
        { status: 400 }
      );
    }

    const doctor = await prisma.doctor.findUnique({
      where: { id: doctorId },
      include: { user: { select: { fullName: true } } },
    });
    if (!doctor) {
      return NextResponse.json(
        { error: "Selected recommending doctor was not found." },
        { status: 404 }
      );
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid patient recovery email address." },
        { status: 400 }
      );
    }

    const [existingUsername, existingDevice, existingEmail] = await Promise.all([
      prisma.user.findFirst({
        where: { username: { equals: username, mode: "insensitive" } },
      }),
      prisma.patient.findUnique({ where: { deviceSerial } }),
      email ? prisma.user.findUnique({ where: { email } }) : Promise.resolve(null),
    ]);

    if (existingUsername) {
      return NextResponse.json(
        { error: `Username "${username}" is already taken.` },
        { status: 409 }
      );
    }
    if (existingEmail) {
      return NextResponse.json(
        { error: `Email "${email}" is already used by another account.` },
        { status: 409 }
      );
    }
    if (existingDevice) {
      return NextResponse.json(
        { error: `Device Serial "${deviceSerial}" is already bound to another patient.` },
        { status: 409 }
      );
    }

    // Server-side medical clamping of initial pulse parameters
    const { params, clampedFields } = clampStimulationParams({
      targetCurrentMa: Number(body?.targetCurrentMa ?? 24),
      pulseWidthUs: Number(body?.pulseWidthUs ?? 180),
      frequencyHz: Number(body?.frequencyHz ?? 30),
      comfortMinMa: Number(body?.comfortMinMa ?? 18),
      comfortMaxMa: Number(body?.comfortMaxMa ?? 32),
    });

    const passwordHash = await bcrypt.hash(temporaryPassword, 10);

    const created = await prisma.$transaction(async (tx) => {
      const patientCount = await tx.patient.count();
      const patientCode = `SX-PT-${1001 + patientCount}`;

      const user = await tx.user.create({
        data: {
          username,
          email,
          passwordHash,
          role: "PATIENT",
          fullName,
          mustChangePassword: true,
        },
      });

      const patient = await tx.patient.create({
        data: {
          patientCode,
          userId: user.id,
          doctorId: doctor.id,
          age: Math.round(age),
          affectedLeg,
          deviceSerial,
          bleMacAddress: encryptField(bleMacAddress),
          diagnosisNotes: encryptField(diagnosisNotes),
          onboardedById: session.userId,
        },
      });

      const signature = signPrescriptionPayload({
        patientId: patient.id,
        prescribedByDoctorId: doctor.id,
        createdByRole: "OPERATOR_INITIAL",
        version: 1,
        ...params,
      });

      const prescription = await tx.prescription.create({
        data: {
          patientId: patient.id,
          prescribedByDoctorId: doctor.id,
          createdByRole: "OPERATOR_INITIAL",
          version: 1,
          isActive: true,
          ...params,
          clinicalNote: encryptField(
            body?.clinicalNote
              ? String(body.clinicalNote).trim()
              : "Initial starting pulse parameters per doctor's written onboarding order."
          ),
          signature,
          syncedToMobile: false,
        },
      });

      await tx.prescriptionAuditLog.create({
        data: {
          patientId: patient.id,
          prescriptionId: prescription.id,
          actorUserId: session.userId,
          actorRole: "OPERATOR_INITIAL",
          action: "INITIAL_PROVISION",
          newValues: {
            ...params,
            prescribedByDoctorId: doctor.id,
            deviceSerial,
          },
          clampedFields,
          signature,
        },
      });

      return { patient, prescription, user };
    });

    return NextResponse.json(
      {
        message: "Patient onboarded and synchronized to central StrideX database.",
        patient: {
          id: created.patient.id,
          patientCode: created.patient.patientCode,
          fullName: created.user.fullName,
          age: created.patient.age,
          affectedLeg: created.patient.affectedLeg,
          deviceSerial: created.patient.deviceSerial,
          username: created.user.username,
          email: created.user.email,
          assignedDoctor: doctor.user.fullName,
        },
        initialPrescription: {
          ...params,
          createdByRole: "OPERATOR_INITIAL",
          prescribedByDoctorId: doctor.id,
          clampedFields,
          signature: created.prescription.signature,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Onboarding error:", error);
    return NextResponse.json(
      { error: "Failed to provision patient record." },
      { status: 500 }
    );
  }
}
