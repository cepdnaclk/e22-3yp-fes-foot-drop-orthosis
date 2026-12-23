import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";
import { sha256Token } from "@/lib/crypto";
import { sendRecoveryEmail } from "@/lib/mailer";
import { logSecurityEvent, maskEmail } from "@/lib/security";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

/**
 * Sends a 6-digit email verification code (valid 15 minutes) to the Patient's
 * registered email after they confirm the half-starred masked email popup in the Mobile App.
 */
export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseSeeded();
    const body = await req.json();
    const username = String(body?.username || "").trim().toLowerCase();

    if (!username) {
      return NextResponse.json(
        { error: "Username is required." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: { username, role: "PATIENT", isActive: true },
    });

    if (!user || !user.email) {
      return NextResponse.json(
        { error: "No recovery email is registered for this patient account." },
        { status: 404 }
      );
    }

    const masked = maskEmail(user.email);
    const code = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetTokenHash: sha256Token(code),
        resetTokenExpiresAt: expiresAt,
      },
    });

    const proto = req.headers.get("x-forwarded-proto") || "https";
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL || (host ? `${proto}://${host}` : "");

    const mailResult = await sendRecoveryEmail({
      to: user.email,
      fullName: user.fullName,
      role: "PATIENT (Mobile App)",
      code,
      resetUrl: baseUrl || "https://web-application-3yp.vercel.app",
    });

    await logSecurityEvent({
      userId: user.id,
      username: user.username,
      eventType: "EMAIL_RECOVERY_SENT",
      req,
      details: mailResult.sent
        ? `Mobile 6-digit recovery code sent via ${mailResult.provider} to ${masked}`
        : "Mobile email recovery requested but mail provider not configured",
    });

    if (!mailResult.sent) {
      return NextResponse.json(
        {
          error:
            "Email service is not configured on the server. Ensure SMTP_* or RESEND_API_KEY is set.",
          emailConfigured: false,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      maskedEmail: masked,
      message: `A 6-digit verification code has been sent to ${masked}.`,
    });
  } catch (error) {
    console.error("Mobile forgot-password send error:", error);
    return NextResponse.json(
      { error: "Failed to send recovery email." },
      { status: 500 }
    );
  }
}
