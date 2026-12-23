import nodemailer from "nodemailer";

export interface SendRecoveryEmailParams {
  to: string;
  fullName: string;
  role: string;
  code: string;
  resetUrl: string;
}

export interface MailSendResult {
  sent: boolean;
  provider: "resend" | "smtp" | "unconfigured";
}

function buildEmailHtml(params: SendRecoveryEmailParams): string {
  return `
  <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; color: #0f172a;">
    <h2 style="margin: 0 0 8px; color: #0d9488;">StrideX Clinical Portal — Password Recovery</h2>
    <p style="font-size: 14px; color: #475569; line-height: 1.5;">
      Hello ${params.fullName},<br/>
      We received a request to reset the password for your <strong>${params.role}</strong> account.
    </p>
    <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; text-align: center;">
      <div style="font-size: 12px; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em;">
        6-Digit Verification Code (Valid 15 Minutes)
      </div>
      <div style="margin-top: 6px; font-size: 28px; font-weight: bold; letter-spacing: 6px; font-family: monospace; color: #0f172a;">
        ${params.code}
      </div>
    </div>
    <p style="text-align: center; margin: 20px 0;">
      <a href="${params.resetUrl}" style="display: inline-block; background: #0d9488; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 24px; border-radius: 8px;">
        Reset Password Now
      </a>
    </p>
    <p style="font-size: 12px; color: #64748b; line-height: 1.5;">
      If you did not request this password reset, you can safely ignore this email. All existing sessions will remain protected.
    </p>
  </div>`;
}

export async function sendRecoveryEmail(
  params: SendRecoveryEmailParams
): Promise<MailSendResult> {
  const fromAddress =
    process.env.EMAIL_FROM ||
    process.env.SMTP_USER ||
    "StrideX Security <onboarding@resend.dev>";

  const subject = "StrideX Clinical Portal — Password Recovery Code";
  const text = `Hello ${params.fullName},\n\nYour StrideX password recovery code is: ${params.code} (valid for 15 minutes).\nOr open this link to reset your password:\n${params.resetUrl}\n\nIf you did not request this, please ignore this email.`;
  const html = buildEmailHtml(params);

  // 1. Prefer Resend HTTPS API if RESEND_API_KEY is configured
  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Resend API error (${res.status}): ${errText}`);
    }
    return { sent: true, provider: "resend" };
  }

  // 2. Fallback to SMTP (Gmail App Password, Outlook, SendGrid SMTP, etc.)
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: fromAddress,
      to: params.to,
      subject,
      text,
      html,
    });
    return { sent: true, provider: "smtp" };
  }

  console.warn(
    "[StrideX Mailer] Neither RESEND_API_KEY nor SMTP_HOST/SMTP_USER/SMTP_PASS is configured in environment variables."
  );
  return { sent: false, provider: "unconfigured" };
}
