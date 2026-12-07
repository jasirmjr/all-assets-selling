// Sends email over SMTP (works with Gmail, Brevo, Resend, Zoho, SES...).
// Without SMTP_HOST set, emails are printed to the console so local testing still works.
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const transport = env.emailTestMode
  ? null
  : nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });

export async function sendMail({ to, subject, html, text }) {
  if (!transport) {
    console.log(`\n✉ [email test mode] To: ${to}\n  Subject: ${subject}\n${text}\n`);
    return;
  }
  await transport.sendMail({
    from: `"${env.storeName}" <${env.smtp.from}>`,
    replyTo: env.supportEmail || undefined,
    to,
    subject,
    html,
    text,
  });
}
