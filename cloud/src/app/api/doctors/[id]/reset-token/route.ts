import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";
import { generateOneTimeResetToken, sha256Token } from "@/lib/crypto";
import { logSecurityEvent } from "@/lib/security";

/**
 * Operator-issued 15-minute single-use password reset token for a Doctor who forgot
 * both their password and Personal Recovery Key. Operator never sees or sets the new password.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApiRole(req, ["OPERATOR"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;
  const { id: doctorId } = await context.params;

  const doctor = await prisma.doctor.findUnique({
    where: { id: doctorId },
    include: { user: true },
  });

  if (!doctor) {
    return NextResponse.json({ error: "Doctor not found." }, { status: 404 });
  }

  const resetToken = generateOneTimeResetToken();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.user.update({
    where: { id: doctor.userId },
    data: {
      resetTokenHash: sha256Token(resetToken),
      resetTokenExpiresAt: expiresAt,
      failedLoginAttempts: 0,
      lockedUntil: null,
    },
  });

  await logSecurityEvent({
    userId: doctor.userId,
    username: doctor.user.username,
    eventType: "RESET_TOKEN_ISSUED",
    req,
    details: `15-min single-use reset token issued by Operator ${session.username}`,
  });

  return NextResponse.json({
    doctorName: doctor.user.fullName,
    username: doctor.user.username,
    licenseNumber: doctor.licenseNumber,
    resetToken,
    expiresAt: expiresAt.toISOString(),
  });
}
