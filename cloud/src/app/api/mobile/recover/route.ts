import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";
import { sha256Token } from "@/lib/crypto";
import {
  LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  logSecurityEvent,
  validateStrongPassword,
} from "@/lib/security";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

/**
 * Step 2 of Mobile Reset: Sets the Patient's new bcrypt-hashed password
 * after verifying the 6-digit email OTP code, and revokes all older tokens.
 */
export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseSeeded();
    const body = await req.json();
    const username = String(body?.username || "").trim().toLowerCase();
    const code = String(body?.code || "").trim();
    const newPassword = String(body?.newPassword || "");

    if (!username || !code || !newPassword) {
      return NextResponse.json(
        { error: "Username, 6-digit verification code, and new password are required." },
        { status: 400 }
      );
    }

    const policy = validateStrongPassword(newPassword);
    if (!policy.valid) {
      return NextResponse.json(
        { error: `New password must include ${policy.errors.join(", ")}.` },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: { username, role: "PATIENT", isActive: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid or expired verification code." },
        { status: 401 }
      );
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minsLeft = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 60000
      );
      return NextResponse.json(
        {
          error: `Account temporarily locked due to repeated failed attempts. Wait ${minsLeft} minute(s).`,
        },
        { status: 423 }
      );
    }

    let codeMatches = false;
    if (
      user.resetTokenHash &&
      user.resetTokenExpiresAt &&
      user.resetTokenExpiresAt > new Date()
    ) {
      const candidateHash = sha256Token(code);
      const a = Buffer.from(candidateHash, "utf8");
      const b = Buffer.from(user.resetTokenHash, "utf8");
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        codeMatches = true;
      }
    }

    if (!codeMatches) {
      const nextFails = user.failedLoginAttempts + 1;
      const shouldLock = nextFails >= MAX_FAILED_LOGIN_ATTEMPTS;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextFails,
          lockedUntil: shouldLock
            ? new Date(Date.now() + LOCKOUT_DURATION_MS)
            : null,
        },
      });
      await logSecurityEvent({
        userId: user.id,
        username: user.username,
        eventType: shouldLock ? "ACCOUNT_LOCKED" : "LOGIN_FAILED",
        req,
        details: "Invalid 6-digit code during mobile password reset step",
      });
      return NextResponse.json(
        { error: "Invalid or expired 6-digit verification code." },
        { status: shouldLock ? 423 : 401 }
      );
    }

    const newHash = await bcrypt.hash(newPassword, 12);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        tokenVersion: { increment: 1 },
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      },
    });

    await logSecurityEvent({
      userId: user.id,
      username: user.username,
      eventType: "PASSWORD_RECOVERED",
      req,
      details: "Mobile patient recovered password via verified 6-digit email OTP",
    });

    return NextResponse.json({
      ok: true,
      username: user.username,
      message:
        "Password updated successfully. You can now sign into the StrideX Mobile App.",
    });
  } catch (error) {
    console.error("Mobile recover password error:", error);
    return NextResponse.json(
      { error: "Failed to reset password." },
      { status: 500 }
    );
  }
}
