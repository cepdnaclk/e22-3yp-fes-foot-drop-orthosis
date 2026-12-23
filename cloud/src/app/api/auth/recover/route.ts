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
  verifySameOrigin,
} from "@/lib/security";

/**
 * Completes account & password recovery for Doctors and Operators via:
 * 1) method = "EMAIL": registered email + 6-digit email OTP code + newPassword
 * 2) method = "KEY": username/email + (Medical License for Doctors) + Personal Recovery Key or Operator Reset Token + newPassword
 */
export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin recovery request rejected." },
      { status: 403 }
    );
  }

  try {
    await ensureDatabaseSeeded();
    const body = await req.json();
    const method = String(body?.method || "KEY").toUpperCase();
    const role = String(body?.role || "DOCTOR").toUpperCase();
    const newPassword = String(body?.newPassword || "");

    const policy = validateStrongPassword(newPassword);
    if (!policy.valid) {
      return NextResponse.json(
        {
          error: `New password must include ${policy.errors.join(", ")}.`,
        },
        { status: 400 }
      );
    }

    if (method === "EMAIL") {
      const email = body?.email ? String(body.email).trim().toLowerCase() : "";
      const username = body?.username ? String(body.username).trim().toLowerCase() : "";
      const code = String(body?.code || "").trim();

      if ((!email && !username) || !code) {
        return NextResponse.json(
          { error: "Account identifier and 6-digit verification code are required." },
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
        await logSecurityEvent({
          username: username || email,
          eventType: "LOGIN_FAILED",
          req,
          details: "Email password recovery failed: unknown account",
        });
        return NextResponse.json(
          { error: "Invalid or expired email verification code." },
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
          details: "Invalid or expired 6-digit email recovery code",
        });
        return NextResponse.json(
          { error: "Invalid or expired 6-digit email verification code." },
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
        details: "Password recovered via verified email 6-digit OTP",
      });

      return NextResponse.json({
        ok: true,
        username: user.username,
        message:
          "Password updated via email verification. All previous sessions have been invalidated.",
      });
    }

    // Fallback: Recovery Key / Operator Reset Token
    const identifier = String(body?.identifier || "").trim().toLowerCase();
    const licenseNumber = String(body?.licenseNumber || "").trim().toUpperCase();
    const recoverySecret = String(body?.recoverySecret || "").trim().toUpperCase();

    if (!identifier || !recoverySecret) {
      return NextResponse.json(
        {
          error:
            "Username/email, recovery key (or reset token), and new password are required.",
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier }],
      },
      include: { doctorProfile: true },
    });

    if (!user || !user.isActive || user.role !== role) {
      await logSecurityEvent({
        username: identifier,
        eventType: "LOGIN_FAILED",
        req,
        details: "Password recovery failed: account mismatch",
      });
      return NextResponse.json(
        { error: "Verification failed. Check your account details." },
        { status: 401 }
      );
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minsLeft = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 60000
      );
      return NextResponse.json(
        {
          error: `Account is temporarily locked due to repeated failed attempts. Wait ${minsLeft} minute(s).`,
        },
        { status: 423 }
      );
    }

    if (role === "DOCTOR") {
      if (!licenseNumber || user.doctorProfile?.licenseNumber !== licenseNumber) {
        const nextFails = user.failedLoginAttempts + 1;
        await prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: nextFails,
            lockedUntil:
              nextFails >= MAX_FAILED_LOGIN_ATTEMPTS
                ? new Date(Date.now() + LOCKOUT_DURATION_MS)
                : null,
          },
        });
        await logSecurityEvent({
          userId: user.id,
          username: user.username,
          eventType: "LOGIN_FAILED",
          req,
          details: "Recovery license verification mismatch",
        });
        return NextResponse.json(
          { error: "Medical license number or recovery verification failed." },
          { status: 401 }
        );
      }
    }

    let verified = false;
    let usedResetToken = false;

    if (user.recoveryKeyHash) {
      verified = await bcrypt.compare(recoverySecret, user.recoveryKeyHash);
    }

    if (
      !verified &&
      user.resetTokenHash &&
      user.resetTokenExpiresAt &&
      user.resetTokenExpiresAt > new Date()
    ) {
      const candidateHash = sha256Token(recoverySecret);
      const a = Buffer.from(candidateHash, "utf8");
      const b = Buffer.from(user.resetTokenHash, "utf8");
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        verified = true;
        usedResetToken = true;
      }
    }

    if (!verified) {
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
        details: "Invalid recovery key or expired reset token",
      });
      return NextResponse.json(
        { error: "Invalid or expired recovery key / reset token." },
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
        resetTokenHash: usedResetToken ? null : user.resetTokenHash,
        resetTokenExpiresAt: usedResetToken ? null : user.resetTokenExpiresAt,
      },
    });

    await logSecurityEvent({
      userId: user.id,
      username: user.username,
      eventType: "PASSWORD_RECOVERED",
      req,
      details: usedResetToken
        ? "Password recovered using single-use Operator reset token"
        : "Password recovered using Personal Recovery Key",
    });

    return NextResponse.json({
      ok: true,
      username: user.username,
      message:
        "Password recovered and all previous sessions invalidated. You may now sign in with your new password.",
    });
  } catch (error) {
    console.error("Password recovery error:", error);
    return NextResponse.json(
      { error: "Failed to process password recovery." },
      { status: 500 }
    );
  }
}
