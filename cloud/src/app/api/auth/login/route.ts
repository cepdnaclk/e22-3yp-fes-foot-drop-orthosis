import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";
import { AUTH_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import {
  LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  logSecurityEvent,
  verifySameOrigin,
} from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin login request rejected." },
      { status: 403 }
    );
  }

  try {
    await ensureDatabaseSeeded();
    const body = await req.json();
    const username = String(body?.username || "").trim();
    const password = String(body?.password || "");
    const expectedRole = body?.expectedRole
      ? String(body.expectedRole).toUpperCase()
      : null;

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required." },
        { status: 400 }
      );
    }

    const user =
      (await prisma.user.findUnique({
        where: { username },
        include: {
          doctorProfile: true,
          patientProfile: true,
        },
      })) ??
      (await prisma.user.findFirst({
        where: { username: { equals: username, mode: "insensitive" } },
        include: {
          doctorProfile: true,
          patientProfile: true,
        },
      }));

    if (!user || !user.isActive) {
      await logSecurityEvent({
        username,
        eventType: "LOGIN_FAILED",
        req,
        details: "Unknown or inactive username",
      });
      return NextResponse.json(
        { error: "Invalid credentials or inactive account." },
        { status: 401 }
      );
    }

    // Check active account lockout (brute-force protection)
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minsLeft = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 60000
      );
      return NextResponse.json(
        {
          error: `Account temporarily locked after repeated failed attempts. Try again in ${minsLeft} minute(s) or use Account Recovery.`,
        },
        { status: 423 }
      );
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      const nextFailures = user.failedLoginAttempts + 1;
      const shouldLock = nextFailures >= MAX_FAILED_LOGIN_ATTEMPTS;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextFailures,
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
        details: shouldLock
          ? "Locked 15m after 5 failed password attempts"
          : `Failed attempt ${nextFailures}/${MAX_FAILED_LOGIN_ATTEMPTS}`,
      });

      return NextResponse.json(
        {
          error: shouldLock
            ? "Too many failed sign-in attempts. Account locked for 15 minutes."
            : `Invalid credentials. (${MAX_FAILED_LOGIN_ATTEMPTS - nextFailures} attempt(s) remaining before temporary lock)`,
        },
        { status: shouldLock ? 423 : 401 }
      );
    }

    if (user.role === "PATIENT") {
      return NextResponse.json(
        {
          error:
            "Patient accounts sign in via the StrideX Mobile App (/api/mobile/login), not the Clinician Web Portal.",
        },
        { status: 403 }
      );
    }

    if (
      expectedRole &&
      (expectedRole === "DOCTOR" || expectedRole === "OPERATOR") &&
      user.role !== expectedRole
    ) {
      return NextResponse.json(
        {
          error:
            user.role === "DOCTOR"
              ? "This account has the DOCTOR role. Please switch to the Doctors tab to sign in."
              : "This account has the OPERATOR role. Please switch to the Operator tab to sign in.",
        },
        { status: 403 }
      );
    }

    // Reset failed login counter on valid sign-in
    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }

    await logSecurityEvent({
      userId: user.id,
      username: user.username,
      eventType: "LOGIN_SUCCESS",
      req,
      details: `Signed in as ${user.role}`,
    });

    const sessionPayload = {
      userId: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      doctorId: user.doctorProfile?.id ?? null,
      patientId: null,
      tokenVersion: user.tokenVersion,
      mustChangePassword: user.mustChangePassword,
    };

    const token = await signSessionToken(sessionPayload);

    const response = NextResponse.json({
      user: sessionPayload,
      doctorProfile: user.doctorProfile
        ? {
            id: user.doctorProfile.id,
            doctorCode: user.doctorProfile.doctorCode,
            specialty: user.doctorProfile.specialty,
            hospitalClinic: user.doctorProfile.hospitalClinic,
          }
        : null,
    });

    const isHttps =
      req.nextUrl.protocol === "https:" ||
      req.headers.get("x-forwarded-proto") === "https";

    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Failed to authenticate. Check database connectivity." },
      { status: 500 }
    );
  }
}
