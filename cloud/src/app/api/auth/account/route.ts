import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE_NAME, requireApiRole, signSessionToken } from "@/lib/auth";
import { generateRecoveryKey } from "@/lib/crypto";
import {
  logSecurityEvent,
  validateStrongPassword,
  validateUsernameFormat,
} from "@/lib/security";

export async function POST(req: NextRequest) {
  // Authenticated Doctor or Operator updating their OWN username, password, or recovery key
  const guard = await requireApiRole(req, ["DOCTOR", "OPERATOR"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;

  try {
    const body = await req.json();
    const currentPassword = String(body?.currentPassword || "");
    const newUsernameRaw = body?.newUsername ? String(body.newUsername).trim().toLowerCase() : "";
    const newEmailRaw =
      typeof body?.newEmail === "string" ? body.newEmail.trim().toLowerCase() : undefined;
    const newPassword = body?.newPassword ? String(body.newPassword) : "";
    const rotateRecoveryKey = Boolean(body?.rotateRecoveryKey);

    if (!currentPassword) {
      return NextResponse.json(
        { error: "Current password is required to modify account security settings." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      include: { doctorProfile: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const validCurrent = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!validCurrent) {
      await logSecurityEvent({
        userId: user.id,
        username: user.username,
        eventType: "LOGIN_FAILED",
        req,
        details: "Invalid current password supplied during account settings update",
      });
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 401 }
      );
    }

    const updateData: {
      username?: string;
      email?: string;
      passwordHash?: string;
      mustChangePassword?: boolean;
      tokenVersion?: { increment: number };
      recoveryKeyHash?: string;
    } = {};

    const changes: string[] = [];

    if (newEmailRaw && newEmailRaw !== (user.email || "")) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmailRaw)) {
        return NextResponse.json(
          { error: "Please enter a valid email address." },
          { status: 400 }
        );
      }
      const emailTaken = await prisma.user.findUnique({
        where: { email: newEmailRaw },
      });
      if (emailTaken) {
        return NextResponse.json(
          { error: `Email "${newEmailRaw}" is already used by another account.` },
          { status: 409 }
        );
      }
      updateData.email = newEmailRaw;
      changes.push("email");
    }

    if (newUsernameRaw && newUsernameRaw !== user.username) {
      const usernameErr = validateUsernameFormat(newUsernameRaw);
      if (usernameErr) {
        return NextResponse.json({ error: usernameErr }, { status: 400 });
      }
      const taken = await prisma.user.findUnique({
        where: { username: newUsernameRaw },
      });
      if (taken) {
        return NextResponse.json(
          { error: `Username "${newUsernameRaw}" is already taken.` },
          { status: 409 }
        );
      }
      updateData.username = newUsernameRaw;
      changes.push("username");
    }

    if (newPassword) {
      const policy = validateStrongPassword(newPassword);
      if (!policy.valid) {
        return NextResponse.json(
          {
            error: `New password must include ${policy.errors.join(", ")}.`,
          },
          { status: 400 }
        );
      }
      const sameAsOld = await bcrypt.compare(newPassword, user.passwordHash);
      if (sameAsOld) {
        return NextResponse.json(
          { error: "New password must be different from your current password." },
          { status: 400 }
        );
      }
      updateData.passwordHash = await bcrypt.hash(newPassword, 12);
      updateData.mustChangePassword = false;
      changes.push("password");
    }

    let plainRecoveryKey: string | null = null;
    if (rotateRecoveryKey || (!user.recoveryKeyHash && newPassword)) {
      plainRecoveryKey = generateRecoveryKey();
      updateData.recoveryKeyHash = await bcrypt.hash(plainRecoveryKey, 10);
      changes.push("recoveryKey");
    }

    if (changes.length === 0) {
      return NextResponse.json(
        { error: "No credential or security changes were requested." },
        { status: 400 }
      );
    }

    // Increment tokenVersion so all older sessions/devices are revoked immediately
    updateData.tokenVersion = { increment: 1 };

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: updateData,
    });

    await logSecurityEvent({
      userId: updatedUser.id,
      username: updatedUser.username,
      eventType: "CREDENTIALS_UPDATED",
      req,
      details: `Updated: ${changes.join(", ")} (prior sessions revoked)`,
    });

    const newSessionPayload = {
      userId: updatedUser.id,
      username: updatedUser.username,
      fullName: updatedUser.fullName,
      role: updatedUser.role,
      doctorId: user.doctorProfile?.id ?? null,
      patientId: null,
      tokenVersion: updatedUser.tokenVersion,
      mustChangePassword: updatedUser.mustChangePassword,
    };

    const newToken = await signSessionToken(newSessionPayload);
    const response = NextResponse.json({
      ok: true,
      user: newSessionPayload,
      recoveryKey: plainRecoveryKey,
      message:
        "Account credentials updated with bcrypt-12 hashing. All previous sessions have been invalidated.",
    });

    response.cookies.set(AUTH_COOKIE_NAME, newToken, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return response;
  } catch (error) {
    console.error("Account update error:", error);
    return NextResponse.json(
      { error: "Failed to update account credentials." },
      { status: 500 }
    );
  }
}
