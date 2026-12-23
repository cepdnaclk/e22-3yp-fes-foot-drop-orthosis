import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";
import { clampStimulationParams } from "@/lib/clamping";
import { FES_LIMITS } from "@/lib/constants";
import { decryptField, encryptField, signPrescriptionPayload } from "@/lib/crypto";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  // RBAC: Only DOCTOR can update prescriptions after registration (Plan §1.1 & §1.4)
  const guard = await requireApiRole(req, ["DOCTOR"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;
  const { id: patientId } = await context.params;

  if (!session.doctorId) {
    return NextResponse.json({ error: "Doctor profile missing." }, { status: 403 });
  }

  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    include: {
      prescriptions: {
        where: { isActive: true },
        orderBy: { version: "desc" },
        take: 1,
      },
    },
  });

  if (!patient) {
    return NextResponse.json({ error: "Patient not found." }, { status: 404 });
  }
  if (patient.doctorId !== session.doctorId) {
    return NextResponse.json(
      { error: "Access denied: patient is assigned to another doctor." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const latestRx = patient.prescriptions[0] ?? null;
    const targetCurrentMa = Number(body?.targetCurrentMa);
    const rawPw = Number(body?.pulseWidthUs);
    const rawFreq = Number(body?.frequencyHz);
    const rawComfortMin = Number(body?.comfortMinMa);
    const rawComfortMax = Number(body?.comfortMaxMa);
    const { params, clampedFields } = clampStimulationParams({
      targetCurrentMa,
      pulseWidthUs:
        body?.pulseWidthUs !== undefined && Number.isFinite(rawPw)
          ? rawPw
          : latestRx?.pulseWidthUs ?? FES_LIMITS.pulseWidthUs.defaultVal,
      frequencyHz:
        body?.frequencyHz !== undefined && Number.isFinite(rawFreq)
          ? rawFreq
          : latestRx?.frequencyHz ?? FES_LIMITS.frequencyHz.defaultVal,
      comfortMinMa:
        body?.comfortMinMa !== undefined && Number.isFinite(rawComfortMin)
          ? rawComfortMin
          : targetCurrentMa,
      comfortMaxMa:
        body?.comfortMaxMa !== undefined && Number.isFinite(rawComfortMax)
          ? rawComfortMax
          : targetCurrentMa,
    });

    const clinicalNote = body?.clinicalNote
      ? String(body.clinicalNote).trim()
      : null;

    const nextVersion = latestRx ? latestRx.version + 1 : 1;

    const signature = signPrescriptionPayload({
      patientId: patient.id,
      prescribedByDoctorId: session.doctorId,
      createdByRole: "DOCTOR",
      version: nextVersion,
      ...params,
    });

    const created = await prisma.$transaction(async (tx) => {
      await tx.prescription.updateMany({
        where: { patientId: patient.id, isActive: true },
        data: { isActive: false },
      });

      const rx = await tx.prescription.create({
        data: {
          patientId: patient.id,
          prescribedByDoctorId: session.doctorId!,
          createdByRole: "DOCTOR",
          version: nextVersion,
          isActive: true,
          ...params,
          clinicalNote: encryptField(clinicalNote),
          signature,
          syncedToMobile: false,
        },
        include: {
          prescribedByDoctor: {
            select: {
              id: true,
              doctorCode: true,
              user: { select: { fullName: true } },
            },
          },
        },
      });

      await tx.prescriptionAuditLog.create({
        data: {
          patientId: patient.id,
          prescriptionId: rx.id,
          actorUserId: session.userId,
          actorRole: "DOCTOR",
          action: "PARAMETER_UPDATE",
          previousValues: latestRx
            ? {
                targetCurrentMa: latestRx.targetCurrentMa,
                pulseWidthUs: latestRx.pulseWidthUs,
                frequencyHz: latestRx.frequencyHz,
                comfortMinMa: latestRx.comfortMinMa,
                comfortMaxMa: latestRx.comfortMaxMa,
              }
            : undefined,
          newValues: { ...params },
          clampedFields,
          signature,
        },
      });

      return rx;
    });

    return NextResponse.json(
      {
        prescription: {
          ...created,
          prescribedByDoctor: {
            id: created.prescribedByDoctor.id,
            doctorCode: created.prescribedByDoctor.doctorCode,
            fullName: created.prescribedByDoctor.user.fullName,
          },
          clinicalNote: decryptField(created.clinicalNote),
          signatureValid: true,
        },
        clampedFields,
        message:
          clampedFields.length > 0
            ? `Prescription updated & signed. Server clamped out-of-range fields: ${clampedFields.join(", ")}.`
            : "Prescription updated, cryptographically signed, and queued for Mobile BLE sync.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Prescription update error:", error);
    return NextResponse.json(
      { error: "Failed to save prescription update." },
      { status: 500 }
    );
  }
}
