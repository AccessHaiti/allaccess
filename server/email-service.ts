import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.SMTP_EMAIL,
    pass: process.env.SMTP_PASSWORD,
  },
});

const FROM_NAME = "HTV Group Analytics";
const FROM_EMAIL = process.env.SMTP_EMAIL || "noreply@accesshaiti.net";

function getBaseUrl(): string {
  if (process.env.APP_BASE_URL) {
    return process.env.APP_BASE_URL.replace(/\/$/, '');
  }
  if (process.env.REPLIT_DEPLOYMENT_URL) {
    return `https://${process.env.REPLIT_DEPLOYMENT_URL}`;
  }
  if (process.env.REPLIT_DEV_DOMAIN) {
    return `https://${process.env.REPLIT_DEV_DOMAIN}`;
  }
  if (process.env.REPL_SLUG && process.env.REPL_OWNER) {
    return `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`;
  }
  return `http://localhost:${process.env.PORT || 5000}`;
}

export function getConfirmationUrl(confirmationToken: string): string {
  const baseUrl = getBaseUrl();
  return `${baseUrl}/confirm?token=${confirmationToken}`;
}

export async function sendConfirmationEmail(
  toEmail: string,
  displayName: string,
  temporaryPassword: string,
  confirmationToken: string,
): Promise<boolean> {
  const confirmUrl = getConfirmationUrl(confirmationToken);

  const html = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; padding: 0;">
      <div style="background: linear-gradient(135deg, #1e293b, #0f172a); padding: 32px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 700;">HTV Group Analytics</h1>
        <p style="color: #94a3b8; margin: 8px 0 0 0; font-size: 14px;">Dashboard Access Invitation</p>
      </div>
      <div style="padding: 32px; background: #ffffff;">
        <p style="color: #334155; font-size: 16px; margin: 0 0 16px 0;">Hello <strong>${displayName}</strong>,</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 24px 0;">
          An account has been created for you on the HTV Group Analytics Dashboard. 
          Please confirm your email and set your password to get started.
        </p>
        <div style="background: #f1f5f9; border-radius: 8px; padding: 20px; margin: 0 0 24px 0;">
          <p style="color: #475569; font-size: 13px; margin: 0 0 8px 0;"><strong>Your temporary credentials:</strong></p>
          <p style="color: #334155; font-size: 14px; margin: 0;">Email: <code style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">${toEmail}</code></p>
          <p style="color: #334155; font-size: 14px; margin: 8px 0 0 0;">Temporary Password: <code style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">${temporaryPassword}</code></p>
        </div>
        <div style="text-align: center; margin: 0 0 24px 0;">
          <a href="${confirmUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-size: 14px; font-weight: 600;">
            Confirm Email & Set Password
          </a>
        </div>
        <p style="color: #94a3b8; font-size: 12px; line-height: 1.5; margin: 0;">
          This link expires in 48 hours. If you did not expect this invitation, please ignore this email.
        </p>
      </div>
      <div style="padding: 16px 32px; text-align: center; background: #f1f5f9;">
        <p style="color: #94a3b8; font-size: 11px; margin: 0;">HTV Group &mdash; Access Haiti | Hainet | Tele Haiti</p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
      to: toEmail,
      subject: "Your HTV Group Analytics Dashboard Account",
      html,
    });
    console.log(`✅ Confirmation email sent to ${toEmail}`);
    return true;
  } catch (error: any) {
    console.error(`❌ Failed to send email to ${toEmail}:`, error.message);
    return false;
  }
}

export async function testEmailConnection(): Promise<boolean> {
  try {
    await transporter.verify();
    console.log("✅ Email service connected");
    return true;
  } catch (error: any) {
    console.error("❌ Email service connection failed:", error.message);
    return false;
  }
}
