import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApiRole(req, ["DOCTOR"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;
  const { id: patientId } = await context.params;

  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient || patient.doctorId !== session.doctorId) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const body = await req.json();
  const faultId = String(body?.faultId || "");
  const resolved = Boolean(body?.resolved ?? true);

  const updated = await prisma.stimulationFaultLog.updateMany({
    where: { id: faultId, patientId },
    data: { resolved },
  });

  if (updated.count === 0) {
    return NextResponse.json({ error: "Fault log not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
