import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireApiRole, signSessionToken } from "@/lib/auth";
import {
  logSecurityEvent,
  maskEmail,
  validateStrongPassword,
  validateUsernameFormat,
} from "@/lib/security";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

/**
 * Allows an authenticated Patient in the StrideX Mobile App (both during the
 * first-time forced password popup and anytime in Account & Security Settings)
 * to update their username, recovery email, and password in the shared database.
 */
export async function POST(req: NextRequest) {
  const guard = await requireApiRole(req, ["PATIENT"]);
  if (!guard.ok) return guard.response;

  const { session } = guard;

  try {
    const body = await req.json();
    const currentPassword = String(body?.currentPassword || "");
    const newUsernameRaw = body?.newUsername
      ? String(body.newUsername).trim().toLowerCase()
      : "";
    const newEmailRaw =
      typeof body?.newEmail === "string"
        ? body.newEmail.trim().toLowerCase()
        : undefined;
    const newPassword = body?.newPassword ? String(body.newPassword) : "";

    if (!currentPassword) {
      return NextResponse.json(
        { error: "Current password is required to update account settings." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      include: { patientProfile: true },
    });

    if (!user || !user.isActive || user.role !== "PATIENT") {
      return NextResponse.json({ error: "Patient account not found." }, { status: 404 });
    }

    const validCurrent = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!validCurrent) {
      await logSecurityEvent({
        userId: user.id,
        username: user.username,
        eventType: "LOGIN_FAILED",
        req,
        details: "Invalid current password during mobile account update",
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
    } = {};

    const changes: string[] = [];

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

    if (newEmailRaw && newEmailRaw !== (user.email || "")) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmailRaw)) {
        return NextResponse.json(
          { error: "Please enter a valid recovery email address." },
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

    if (newPassword) {
      const policy = validateStrongPassword(newPassword);
      if (!policy.valid) {
        return NextResponse.json(
          { error: `New password must include ${policy.errors.join(", ")}.` },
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

    if (changes.length === 0) {
      return NextResponse.json(
        { error: "No changes were submitted." },
        { status: 400 }
      );
    }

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
      details: `Mobile patient updated: ${changes.join(", ")}`,
    });

    const newToken = await signSessionToken(
      {
        userId: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        fullName: updatedUser.fullName,
        role: "PATIENT",
        patientId: user.patientProfile?.id ?? session.patientId,
        tokenVersion: updatedUser.tokenVersion,
        mustChangePassword: updatedUser.mustChangePassword,
      },
      "30d"
    );

    return NextResponse.json({
      ok: true,
      token: newToken,
      mustChangePassword: updatedUser.mustChangePassword,
      account: {
        username: updatedUser.username,
        email: updatedUser.email,
        maskedEmail: updatedUser.email ? maskEmail(updatedUser.email) : null,
      },
      message: "Account credentials updated in the StrideX database.",
    });
  } catch (error) {
    console.error("Mobile account update error:", error);
    return NextResponse.json(
      { error: "Failed to update mobile account credentials." },
      { status: 500 }
    );
  }
}
