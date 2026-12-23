import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";
import { decryptField, verifyPrescriptionSignature } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  // RBAC: Only DOCTOR can view detailed clinical recovery analytics & prescription history
  const guard = await requireApiRole(req, ["DOCTOR"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;
  const { id } = await context.params;

  const patient = await prisma.patient.findUnique({
    where: { id },
    include: {
      doctor: {
        select: {
          id: true,
          doctorCode: true,
          fullName: true,
          specialty: true,
          hospitalClinic: true,
        },
      },
      user: {
        select: {
          username: true,
          mustChangePassword: true,
          isActive: true,
        },
      },
      prescriptions: {
        orderBy: { version: "desc" },
        include: {
          prescribedByDoctor: {
            select: { id: true, fullName: true, doctorCode: true },
          },
        },
      },
      auditLogs: {
        orderBy: { createdAt: "desc" },
        include: {
          actor: {
            select: { fullName: true, username: true, role: true },
          },
        },
      },
      exercises: {
        orderBy: { createdAt: "desc" },
      },
      gaitSessions: {
        orderBy: { recordedAt: "asc" },
      },
      faultLogs: {
        orderBy: { occurredAt: "desc" },
      },
    },
  });

  if (!patient) {
    return NextResponse.json({ error: "Patient not found." }, { status: 404 });
  }

  // Enforce Doctor-Patient assignment isolation (Plan §1.1)
  if (patient.doctorId !== session.doctorId) {
    return NextResponse.json(
      { error: "Access denied: patient is assigned to another clinician." },
      { status: 403 }
    );
  }

  const verifiedPrescriptions = patient.prescriptions.map((rx) => ({
    ...rx,
    clinicalNote: decryptField(rx.clinicalNote),
    signatureValid: verifyPrescriptionSignature(
      {
        patientId: rx.patientId,
        prescribedByDoctorId: rx.prescribedByDoctorId,
        createdByRole: rx.createdByRole,
        version: rx.version,
        targetCurrentMa: rx.targetCurrentMa,
        pulseWidthUs: rx.pulseWidthUs,
        frequencyHz: rx.frequencyHz,
        comfortMinMa: rx.comfortMinMa,
        comfortMaxMa: rx.comfortMaxMa,
      },
      rx.signature
    ),
  }));

  return NextResponse.json({
    patient: {
      id: patient.id,
      patientCode: patient.patientCode,
      fullName: patient.fullName,
      age: patient.age,
      affectedLeg: patient.affectedLeg,
      deviceSerial: patient.deviceSerial,
      bleMacAddress: decryptField(patient.bleMacAddress),
      diagnosisNotes: decryptField(patient.diagnosisNotes),
      createdAt: patient.createdAt,
      username: patient.user.username,
      doctor: patient.doctor,
    },
    activePrescription:
      verifiedPrescriptions.find((r) => r.isActive) ?? verifiedPrescriptions[0] ?? null,
    prescriptions: verifiedPrescriptions,
    auditLogs: patient.auditLogs,
    exercises: patient.exercises,
    gaitSessions: patient.gaitSessions,
    faultLogs: patient.faultLogs,
  });
}
