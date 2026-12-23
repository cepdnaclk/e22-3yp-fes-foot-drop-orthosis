import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";
import { decryptField, verifyPrescriptionSignature } from "@/lib/crypto";
import { formatPatientExercise } from "@/lib/exercise-catalog";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function GET(req: NextRequest) {
  const guard = await requireApiRole(req, ["PATIENT"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;
  if (!session.patientId) {
    return NextResponse.json({ error: "Patient profile missing." }, { status: 403 });
  }

  const patient = await prisma.patient.findUnique({
    where: { id: session.patientId },
    include: {
      doctor: {
        select: {
          id: true,
          doctorCode: true,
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
  });

  if (!patient) {
    return NextResponse.json({ error: "Patient not found." }, { status: 404 });
  }

  const activeRx = patient.prescriptions[0] ?? null;
  if (activeRx && !activeRx.syncedToMobile) {
    await prisma.prescription.update({
      where: { id: activeRx.id },
      data: { syncedToMobile: true, syncedAt: new Date() },
    });
  }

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
    syncedAt: new Date().toISOString(),
    deviceBinding: {
      deviceSerial: patient.deviceSerial,
      bleMacAddress: decryptField(patient.bleMacAddress),
      affectedLeg: patient.affectedLeg,
    },
    doctor: {
      id: patient.doctor.id,
      doctorCode: patient.doctor.doctorCode,
      fullName: patient.doctor.user.fullName,
      hospitalClinic: patient.doctor.hospitalClinic,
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
}

export async function POST(req: NextRequest) {
  const guard = await requireApiRole(req, ["PATIENT"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;
  if (!session.patientId) {
    return NextResponse.json({ error: "Patient profile missing." }, { status: 403 });
  }

  const body = await req.json();
  const exerciseId = String(body?.exerciseId || "");
  if (!exerciseId) {
    return NextResponse.json({ error: "exerciseId is required." }, { status: 400 });
  }

  const existing = await prisma.patientExercise.findFirst({
    where: { id: exerciseId, patientId: session.patientId },
  });

  if (!existing) {
    return NextResponse.json({ error: "Exercise not found." }, { status: 404 });
  }

  const updated = await prisma.patientExercise.update({
    where: { id: existing.id },
    data: {
      completedCount: { increment: 1 },
      lastCompletedAt: new Date(),
    },
    include: { exerciseCatalog: true },
  });

  return NextResponse.json({ exercise: formatPatientExercise(updated) });
}
