import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";
import { sha256Token } from "@/lib/crypto";
import {
  LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  logSecurityEvent,
  verifySameOrigin,
} from "@/lib/security";

/**
 * Verifies the 6-digit email recovery code BEFORE advancing the UI
 * to the "Enter New Password" step.
 */
export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  try {
    await ensureDatabaseSeeded();
    const body = await req.json();
    const username = body?.username ? String(body.username).trim().toLowerCase() : "";
    const email = body?.email ? String(body.email).trim().toLowerCase() : "";
    const role = String(body?.role || "DOCTOR").toUpperCase();
    const code = String(body?.code || "").trim();

    if ((!username && !email) || !code) {
      return NextResponse.json(
        { error: "Please enter the 6-digit verification code." },
        { status: 400 }
      );
    }

    const roleFilter = role === "OPERATOR" ? "OPERATOR" : "DOCTOR";
    const user = await prisma.user.findFirst({
      where: username
        ? { username, role: roleFilter }
        : { email, role: roleFilter },
    });

    if (!user || !user.isActive) {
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
        details: "Invalid 6-digit email verification code during step 1 check",
      });
      return NextResponse.json(
        { error: "Invalid or expired 6-digit verification code." },
        { status: shouldLock ? 423 : 401 }
      );
    }

    // Reset failed counter on valid code check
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
    console.error("Verify recovery code error:", error);
    return NextResponse.json(
      { error: "Failed to verify recovery code." },
      { status: 500 }
    );
  }
}
