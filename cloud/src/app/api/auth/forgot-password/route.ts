import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";
import { sha256Token } from "@/lib/crypto";
import { sendRecoveryEmail } from "@/lib/mailer";
import { logSecurityEvent, maskEmail, verifySameOrigin } from "@/lib/security";

/**
 * Initiates email-based password recovery by sending a 6-digit OTP code
 * and a 15-minute single-use reset link to the user's registered email.
 * Accepts either { username, role } (from confirmation popup) or { email, role }.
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
    const username = body?.username
      ? String(body.username).trim().toLowerCase()
      : "";
    const emailInput = body?.email ? String(body.email).trim().toLowerCase() : "";
    const role = String(body?.role || "DOCTOR").toUpperCase();

    if (!username && (!emailInput || !emailInput.includes("@"))) {
      return NextResponse.json(
        { error: "Please provide a valid username or registered email address." },
        { status: 400 }
      );
    }

    if (role !== "DOCTOR" && role !== "OPERATOR") {
      return NextResponse.json({ error: "Invalid portal role." }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
      where: username
        ? { username, role, isActive: true }
        : { email: emailInput, role, isActive: true },
    });

    if (!user || !user.email) {
      if (username) {
        return NextResponse.json(
          { error: "No recovery email is registered for that account." },
          { status: 404 }
        );
      }
      return NextResponse.json({
        ok: true,
        emailConfigured: true,
        message:
          "If an active account is registered with that email address, a 6-digit recovery code and reset link have been sent.",
      });
    }

    const targetEmail = user.email;
    const masked = maskEmail(targetEmail);

    // Generate cryptographically secure 6-digit OTP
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

    const tab = role === "OPERATOR" ? "operator" : "doctor";
    const resetUrl = `${baseUrl}/login?tab=${tab}&mode=reset&email=${encodeURIComponent(
      targetEmail
    )}&code=${code}`;

    const mailResult = await sendRecoveryEmail({
      to: targetEmail,
      fullName: user.fullName,
      role,
      code,
      resetUrl,
    });

    await logSecurityEvent({
      userId: user.id,
      username: user.username,
      eventType: "EMAIL_RECOVERY_SENT",
      req,
      details: mailResult.sent
        ? `Sent 6-digit email recovery code via ${mailResult.provider} to ${masked}`
        : "Email recovery requested but mail provider not configured in env",
    });

    if (!mailResult.sent) {
      return NextResponse.json(
        {
          error:
            "Email delivery is not configured yet on the server. Set RESEND_API_KEY (or SMTP_HOST, SMTP_USER, SMTP_PASS) in Vercel Environment Variables, or recover using your Personal Recovery Key / Operator Reset Token.",
          emailConfigured: false,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      emailConfigured: true,
      maskedEmail: masked,
      message: `A 6-digit verification code and reset link have been sent to ${masked}.`,
    });
  } catch (error) {
    console.error("Forgot password email error:", error);
    return NextResponse.json(
      { error: "Failed to send recovery email. Check SMTP/Resend configuration." },
      { status: 500 }
    );
  }
}
