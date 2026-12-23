import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";
import { sha256Token } from "@/lib/crypto";
import {
  LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  logSecurityEvent,
} from "@/lib/security";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

/**
 * Step 1 of Mobile Reset: Verifies the 6-digit email OTP code BEFORE
 * popping open the "Enter New Password" screen in the Mobile App.
 */
export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseSeeded();
    const body = await req.json();
    const username = String(body?.username || "").trim().toLowerCase();
    const code = String(body?.code || "").trim();

    if (!username || !code) {
      return NextResponse.json(
        { error: "Username and 6-digit verification code are required." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: { username, role: "PATIENT", isActive: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid or expired 6-digit verification code." },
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
        details: "Invalid 6-digit code during mobile recovery verify step",
      });
      return NextResponse.json(
        { error: "Invalid or expired 6-digit verification code." },
        { status: shouldLock ? 423 : 401 }
      );
    }

    if (user.failedLoginAttempts > 0) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0 },
      });
    }

    return NextResponse.json({
      verified: true,
      username: user.username,
    });
  } catch (error) {
    console.error("Mobile verify code error:", error);
    return NextResponse.json(
      { error: "Failed to verify recovery code." },
      { status: 500 }
    );
  }
}
