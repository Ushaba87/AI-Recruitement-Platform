import nodemailer from 'nodemailer';
import { prisma } from '@/lib/db/prisma';

export interface SendEmailOptions {
  to: string;
  candidateName: string;
  jobTitle: string;
  organizationName?: string;
  invitationUrl: string;
  durationMinutes?: number;
  expiresAt?: Date | string;
  subject?: string;
  html?: string;
  text?: string;
  interviewId?: string;
}

export interface SendEmailResult {
  success: boolean;
  code: 'SENT' | 'EMAIL_NOT_CONFIGURED' | 'EMAIL_SEND_FAILED';
  message: string;
  logId?: string;
  messageId?: string;
  error?: string;
}

/**
 * Check if server-side SMTP email credentials are configured
 */
export function isEmailConfigured(): boolean {
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASSWORD;

  return Boolean(
    host &&
      user &&
      pass &&
      host.trim().length > 0 &&
      user.trim().length > 0 &&
      pass.trim().length > 0
  );
}

/**
 * Helper to safely escape HTML dynamic inputs
 */
function escapeHtml(str: string): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Build professional responsive HTML email template
 */
export function buildInterviewEmailHtml(options: SendEmailOptions): string {
  const candidateName = escapeHtml(options.candidateName || 'Candidate');
  const jobTitle = escapeHtml(options.jobTitle || 'Target Role');
  const orgName = escapeHtml(options.organizationName || 'Hiring Team');
  const invitationUrl = options.invitationUrl;
  const durationMinutes = options.durationMinutes || 30;
  const expiresFormatted = options.expiresAt
    ? new Date(options.expiresAt).toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : undefined;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AI Interview Invitation</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #090d16; color: #f8fafc; margin: 0; padding: 24px; }
    .card { max-width: 580px; margin: 0 auto; background: #0f172a; border-radius: 16px; padding: 36px; border: 1px solid #1e293b; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5); }
    .badge { display: inline-block; background: rgba(99, 102, 241, 0.15); color: #818cf8; border: 1px solid rgba(99, 102, 241, 0.3); padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 600; letter-spacing: 0.5px; text-transform: uppercase; margin-bottom: 16px; }
    .title { font-size: 22px; font-weight: 800; color: #ffffff; margin-bottom: 8px; line-height: 1.3; }
    .org { font-size: 14px; color: #94a3b8; margin-bottom: 24px; }
    .details { background-color: #1e293b; border-radius: 12px; padding: 20px; margin: 24px 0; border: 1px solid #334155; }
    .detail-row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px; }
    .detail-row:last-child { margin-bottom: 0; }
    .label { color: #94a3b8; }
    .value { color: #f8fafc; font-weight: 600; }
    .btn { display: inline-block; width: 100%; box-sizing: border-box; background: linear-gradient(to right, #6366f1, #8b5cf6); color: #ffffff !important; padding: 14px 28px; border-radius: 12px; font-size: 15px; font-weight: 700; text-align: center; text-decoration: none; margin: 24px 0; }
    .requirements { font-size: 13px; color: #cbd5e1; margin-top: 24px; padding-top: 20px; border-top: 1px solid #1e293b; }
    .requirements li { margin-bottom: 6px; }
    .footer { font-size: 12px; color: #64748b; margin-top: 32px; text-align: center; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">Official AI Interview Invitation</div>
    <div class="title">AI Video Technical Assessment</div>
    <div class="org">${orgName}</div>

    <p style="font-size: 15px; line-height: 1.6; color: #e2e8f0;">
      Hello <strong>${candidateName}</strong>,<br>
      You have been invited to complete an interactive AI video interview for the position of <strong>${jobTitle}</strong> at <strong>${orgName}</strong>.
    </p>

    <div class="details">
      <div class="detail-row"><span class="label">Position:</span><span class="value">${jobTitle}</span></div>
      <div class="detail-row"><span class="label">Company:</span><span class="value">${orgName}</span></div>
      <div class="detail-row"><span class="label">Duration:</span><span class="value">${durationMinutes} minutes</span></div>
      ${expiresFormatted ? `<div class="detail-row"><span class="label">Valid Until:</span><span class="value">${expiresFormatted}</span></div>` : ''}
    </div>

    <a href="${invitationUrl}" class="btn" target="_blank">Start Your AI Interview</a>

    <p style="font-size: 12px; color: #64748b; word-break: break-all;">
      If the button above does not work, copy and paste this direct link into your browser:<br>
      <a href="${invitationUrl}" style="color: #818cf8;">${invitationUrl}</a>
    </p>

    <div class="requirements">
      <strong>Before you begin your interview:</strong>
      <ul>
        <li>Ensure camera and microphone permissions are enabled.</li>
        <li>Choose a quiet, well-lit environment with stable internet.</li>
        <li>Use Google Chrome or a supported modern browser.</li>
      </ul>
    </div>

    <div class="footer">
      Sent by ${orgName} via AI Interview Platform.<br>
      Please complete your interview before the stated deadline.
    </div>
  </div>
</body>
</html>`;
}

/**
 * Build plain text email fallback
 */
export function buildInterviewEmailText(options: SendEmailOptions): string {
  const candidateName = options.candidateName || 'Candidate';
  const jobTitle = options.jobTitle || 'Target Role';
  const orgName = options.organizationName || 'Hiring Team';
  const duration = options.durationMinutes || 30;
  const expires = options.expiresAt ? new Date(options.expiresAt).toLocaleDateString() : '7 days';

  return `
Hello ${candidateName},

You have been invited to complete an AI video interview for:

Position: ${jobTitle}
Company: ${orgName}
Duration: ${duration} minutes
Deadline: ${expires}

Please use the following secure link to start your interview:
${options.invitationUrl}

Requirements before starting:
- Camera and microphone access
- Quiet environment with stable internet connection
- Supported browser (Google Chrome recommended)

Regards,
${orgName}
  `.trim();
}

/**
 * Send real interview invitation email using server-side Nodemailer transport.
 * Truthfully records EmailLog as SENT or FAILED. Never invents simulated success when SMTP is unconfigured.
 */
export async function sendInterviewEmail(options: SendEmailOptions): Promise<SendEmailResult> {
  const subject = options.subject || `AI Video Interview Invitation for ${options.jobTitle}`;
  const html = options.html || buildInterviewEmailHtml(options);
  const text = options.text || buildInterviewEmailText(options);

  // 1. Check SMTP Configuration
  if (!isEmailConfigured()) {
    console.warn(`[EMAIL SERVICE WARNING] SMTP email not configured. Cannot send email to ${options.to}`);

    // Store FAILED log in database
    const log = await prisma.emailLog.create({
      data: {
        recipient_email: options.to,
        subject,
        body_text: text,
        status: 'FAILED',
      },
    });

    return {
      success: false,
      code: 'EMAIL_NOT_CONFIGURED',
      message: 'Email service is not configured. Add SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) to environment variables.',
      logId: log.id,
      error: 'EMAIL_NOT_CONFIGURED',
    };
  }

  // 2. Real Nodemailer SMTP Email Sending
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
  const port = Number(process.env.SMTP_PORT || process.env.EMAIL_PORT) || 587;
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASSWORD;
  const from = process.env.SMTP_FROM || process.env.EMAIL_FROM || `"AI Interview Platform" <${user}>`;

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    const mailInfo = await transporter.sendMail({
      from,
      to: options.to,
      subject,
      html,
      text,
    });

    console.log(`[EMAIL SERVICE SUCCESS] Real email sent to ${options.to}. MessageId: ${mailInfo.messageId}`);

    // Store SENT log in database
    const log = await prisma.emailLog.create({
      data: {
        recipient_email: options.to,
        subject,
        body_text: text,
        status: 'SENT',
        sent_at: new Date(),
      },
    });

    return {
      success: true,
      code: 'SENT',
      message: `Invitation email sent successfully to ${options.to}`,
      logId: log.id,
      messageId: mailInfo.messageId,
    };
  } catch (err: any) {
    console.error(`[EMAIL SERVICE ERROR] SMTP delivery failed for ${options.to}:`, err);

    // Store FAILED log in database
    const log = await prisma.emailLog.create({
      data: {
        recipient_email: options.to,
        subject,
        body_text: text,
        status: 'FAILED',
      },
    });

    return {
      success: false,
      code: 'EMAIL_SEND_FAILED',
      message: `Unable to send invitation email. Please verify SMTP configuration: ${err.message}`,
      logId: log.id,
      error: err.message,
    };
  }
}
