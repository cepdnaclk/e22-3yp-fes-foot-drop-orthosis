import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function POST(req: NextRequest) {
  const guard = await requireApiRole(req, ["PATIENT"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;
  const body = await req.json();
  const newPassword = String(body?.newPassword || "");

  if (newPassword.length < 6) {
    return NextResponse.json(
      { error: "New password must be at least 6 characters." },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: session.userId },
    data: {
      passwordHash,
      mustChangePassword: false,
    },
  });

  return NextResponse.json({
    ok: true,
    mustChangePassword: false,
    message: "Password updated for StrideX Mobile App.",
  });
}
