import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDatabaseSeeded();
    const [doctors, patients, prescriptions, gaitSessions] = await Promise.all([
      prisma.doctor.count(),
      prisma.patient.count(),
      prisma.prescription.count(),
      prisma.gaitSession.count(),
    ]);

    return NextResponse.json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
      counts: { doctors, patients, prescriptions, gaitSessions },
    });
  } catch (error) {
    console.error("Health check error:", error);
    return NextResponse.json(
      {
        status: "error",
        database: "unreachable",
        message: error instanceof Error ? error.message : "Database error",
      },
      { status: 500 }
    );
  }
}
