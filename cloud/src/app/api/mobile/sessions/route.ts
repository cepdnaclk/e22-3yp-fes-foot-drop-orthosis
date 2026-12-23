import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";
import type { FaultType } from "@prisma/client";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

interface IncomingSessionPayload {
  weekNumber?: number;
  durationSeconds?: number;
  recordedAt?: string;
  isBaselineUnassisted?: boolean;
  peakDorsiflexionDeg?: number;
  stepCadenceSpm?: number;
  strideSymmetryPct?: number;
  totalSteps?: number;
  aiFootLiftAccuracy?: number;
  aiLatencyUs?: number;
  fsrHeelPct?: number;
  fsrMidfootPct?: number;
  fsrMetatarsalPct?: number;
  fsrToePct?: number;
  heelToToeVerified?: boolean;
  deliveredCurrentMa?: number;
  deliveredPulseWidthUs?: number;
  deliveredFrequencyHz?: number;
  muscleFatigueDropPct?: number;
  avgSkinImpedanceOhm?: number;
  faults?: Array<{
    faultType?: string;
    severity?: string;
    impedanceOhm?: number;
    message?: string;
    occurredAt?: string;
  }>;
}

const ALLOWED_FAULTS: FaultType[] = [
  "HIGH_IMPEDANCE",
  "LOOSE_STRAP",
  "MUSCLE_FATIGUE",
  "BLE_DISCONNECT",
  "FOOT_POD_DISCONNECT",
  "LOW_BATTERY",
];

/**
 * Accepts either a single session payload OR batched offline-buffered sessions
 * (`{ sessions: [...] }`) recovered from ESP32-S3 / local phone SQLite storage.
 */
export async function POST(req: NextRequest) {
  const guard = await requireApiRole(req, ["PATIENT"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;
  if (!session.patientId) {
    return NextResponse.json({ error: "Patient profile missing." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const items: IncomingSessionPayload[] = Array.isArray(body?.sessions)
      ? body.sessions
      : [body];

    let existingCount = await prisma.gaitSession.count({
      where: { patientId: session.patientId },
    });

    const createdSessions = [];
    let totalFaultsLogged = 0;

    for (const item of items) {
      existingCount += 1;
      const isBaselineUnassisted = Boolean(item?.isBaselineUnassisted);
      const fsrHeelPct = Number(item?.fsrHeelPct ?? 35);
      const fsrMidfootPct = Number(item?.fsrMidfootPct ?? 20);
      const fsrMetatarsalPct = Number(item?.fsrMetatarsalPct ?? 27);
      const fsrToePct = Number(item?.fsrToePct ?? 18);

      const heelToToeVerified =
        typeof item?.heelToToeVerified === "boolean"
          ? item.heelToToeVerified
          : fsrHeelPct >= 25 && fsrToePct >= 12;

      const gaitSession = await prisma.gaitSession.create({
        data: {
          patientId: session.patientId,
          sessionNumber: existingCount,
          weekNumber: Math.max(
            1,
            Math.round(Number(item?.weekNumber ?? Math.ceil(existingCount / 2)))
          ),
          recordedAt: item?.recordedAt ? new Date(item.recordedAt) : new Date(),
          durationSeconds: Math.max(
            10,
            Math.round(
              Number(item?.durationSeconds ?? (isBaselineUnassisted ? 300 : 900))
            )
          ),
          isBaselineUnassisted,
          peakDorsiflexionDeg: Number(item?.peakDorsiflexionDeg ?? 11.5),
          stepCadenceSpm: Number(item?.stepCadenceSpm ?? 82),
          strideSymmetryPct: Number(item?.strideSymmetryPct ?? 80),
          totalSteps: Math.max(1, Math.round(Number(item?.totalSteps ?? 650))),
          aiFootLiftAccuracy: Number(item?.aiFootLiftAccuracy ?? 94.5),
          aiLatencyUs: Math.round(Number(item?.aiLatencyUs ?? 933)),
          fsrHeelPct,
          fsrMidfootPct,
          fsrMetatarsalPct,
          fsrToePct,
          heelToToeVerified,
          deliveredCurrentMa: isBaselineUnassisted
            ? 0
            : Math.round(Number(item?.deliveredCurrentMa ?? 24)),
          deliveredPulseWidthUs: isBaselineUnassisted
            ? 0
            : Math.round(Number(item?.deliveredPulseWidthUs ?? 180)),
          deliveredFrequencyHz: isBaselineUnassisted
            ? 0
            : Math.round(Number(item?.deliveredFrequencyHz ?? 30)),
          muscleFatigueDropPct: Number(item?.muscleFatigueDropPct ?? 2.5),
          avgSkinImpedanceOhm: Math.round(Number(item?.avgSkinImpedanceOhm ?? 2000)),
        },
      });

      createdSessions.push(gaitSession);

      const rawFaults = Array.isArray(item?.faults) ? item.faults : [];
      for (const f of rawFaults) {
        const faultType = String(f?.faultType || "").toUpperCase() as FaultType;
        if (!ALLOWED_FAULTS.includes(faultType)) continue;
        await prisma.stimulationFaultLog.create({
          data: {
            patientId: session.patientId,
            gaitSessionId: gaitSession.id,
            faultType,
            severity: String(f?.severity || "WARNING").toUpperCase(),
            impedanceOhm: f?.impedanceOhm ? Math.round(Number(f.impedanceOhm)) : null,
            message: String(f?.message || `Device fault reported: ${faultType}`),
            occurredAt: f?.occurredAt ? new Date(f.occurredAt) : new Date(),
            resolved: false,
          },
        });
        totalFaultsLogged += 1;
      }
    }

    return NextResponse.json(
      {
        gaitSession: createdSessions[0] ?? null,
        sessionsUploaded: createdSessions.length,
        faultsLogged: totalFaultsLogged,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Mobile session upload error:", error);
    return NextResponse.json(
      { error: "Failed to record BLE gait session." },
      { status: 500 }
    );
  }
}
