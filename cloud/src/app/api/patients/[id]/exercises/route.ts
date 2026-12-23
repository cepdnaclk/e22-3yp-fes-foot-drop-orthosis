import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";
import type { ExerciseDeviceMode } from "@prisma/client";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApiRole(req, ["DOCTOR"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;
  const { id: patientId } = await context.params;

  if (!session.doctorId) {
    return NextResponse.json({ error: "Doctor profile missing." }, { status: 403 });
  }

  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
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
    const presetKey = String(body?.presetKey || "CUSTOM").trim();
    const title = String(body?.title || "").trim();
    const instructions = String(body?.instructions || "").trim();
    const targetSets = Math.max(1, Math.min(20, Math.round(Number(body?.targetSets || 3))));
    const targetReps = Math.max(1, Math.min(100, Math.round(Number(body?.targetReps || 10))));
    const deviceMode = String(body?.deviceMode || "WEAR_STRIDEX").toUpperCase() as ExerciseDeviceMode;

    if (!title || !instructions) {
      return NextResponse.json(
        { error: "Exercise title and instructions are required." },
        { status: 400 }
      );
    }

    if (!["WEAR_STRIDEX", "WITHOUT_DEVICE"].includes(deviceMode)) {
      return NextResponse.json(
        { error: "deviceMode must be WEAR_STRIDEX or WITHOUT_DEVICE." },
        { status: 400 }
      );
    }

    const exercise = await prisma.exercise.create({
      data: {
        patientId: patient.id,
        assignedByDoctorId: session.doctorId,
        presetKey,
        title,
        instructions,
        targetSets,
        targetReps,
        deviceMode,
        isActive: true,
      },
    });

    return NextResponse.json({ exercise }, { status: 201 });
  } catch (error) {
    console.error("Create exercise error:", error);
    return NextResponse.json(
      { error: "Failed to assign exercise." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApiRole(req, ["DOCTOR"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;
  const { id: patientId } = await context.params;

  if (!session.doctorId) {
    return NextResponse.json({ error: "Doctor profile missing." }, { status: 403 });
  }

  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) {
    return NextResponse.json({ error: "Patient not found." }, { status: 404 });
  }
  if (patient.doctorId !== session.doctorId) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const exerciseId = String(body?.exerciseId || "").trim();
    if (!exerciseId) {
      return NextResponse.json(
        { error: "exerciseId is required." },
        { status: 400 }
      );
    }

    const existing = await prisma.exercise.findFirst({
      where: { id: exerciseId, patientId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Exercise not found." }, { status: 404 });
    }

    const data: {
      isActive?: boolean;
      presetKey?: string;
      title?: string;
      instructions?: string;
      targetSets?: number;
      targetReps?: number;
      deviceMode?: ExerciseDeviceMode;
    } = {};

    if (typeof body?.isActive === "boolean") {
      data.isActive = body.isActive;
    }

    if (body?.presetKey !== undefined) {
      const presetKey = String(body.presetKey).trim();
      data.presetKey = presetKey || "CUSTOM";
    }

    if (body?.title !== undefined) {
      const title = String(body.title).trim();
      if (!title) {
        return NextResponse.json(
          { error: "Exercise title cannot be empty." },
          { status: 400 }
        );
      }
      data.title = title;
    }

    if (body?.instructions !== undefined) {
      const instructions = String(body.instructions).trim();
      if (!instructions) {
        return NextResponse.json(
          { error: "Exercise instructions cannot be empty." },
          { status: 400 }
        );
      }
      data.instructions = instructions;
    }

    if (body?.targetSets !== undefined) {
      data.targetSets = Math.max(
        1,
        Math.min(20, Math.round(Number(body.targetSets) || 1))
      );
    }

    if (body?.targetReps !== undefined) {
      data.targetReps = Math.max(
        1,
        Math.min(100, Math.round(Number(body.targetReps) || 1))
      );
    }

    if (body?.deviceMode !== undefined) {
      const deviceMode = String(body.deviceMode).toUpperCase() as ExerciseDeviceMode;
      if (!["WEAR_STRIDEX", "WITHOUT_DEVICE"].includes(deviceMode)) {
        return NextResponse.json(
          { error: "deviceMode must be WEAR_STRIDEX or WITHOUT_DEVICE." },
          { status: 400 }
        );
      }
      data.deviceMode = deviceMode;
    }

    const exercise = await prisma.exercise.update({
      where: { id: existing.id },
      data,
    });

    return NextResponse.json({ ok: true, exercise });
  } catch (error) {
    console.error("Update exercise error:", error);
    return NextResponse.json(
      { error: "Failed to update exercise." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApiRole(req, ["DOCTOR"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;
  const { id: patientId } = await context.params;

  if (!session.doctorId) {
    return NextResponse.json({ error: "Doctor profile missing." }, { status: 403 });
  }

  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) {
    return NextResponse.json({ error: "Patient not found." }, { status: 404 });
  }
  if (patient.doctorId !== session.doctorId) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    let exerciseId = url.searchParams.get("exerciseId")?.trim() || "";
    if (!exerciseId) {
      const body = await req.json().catch(() => ({}));
      exerciseId = String(body?.exerciseId || "").trim();
    }

    if (!exerciseId) {
      return NextResponse.json(
        { error: "exerciseId is required." },
        { status: 400 }
      );
    }

    const deleted = await prisma.exercise.deleteMany({
      where: { id: exerciseId, patientId },
    });

    if (deleted.count === 0) {
      return NextResponse.json({ error: "Exercise not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete exercise error:", error);
    return NextResponse.json(
      { error: "Failed to remove exercise." },
      { status: 500 }
    );
  }
}
