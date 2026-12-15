import { createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';

export const hashToken = token => createHash('sha256').update(token).digest('hex');
export function newVerification() {
  const token = randomBytes(32).toString('hex');
  return { token, fields: { verificationHash: hashToken(token), verificationExpires: new Date(Date.now() + 3600000) } };
}

export async function sendVerification(email, token, config) {
  const url = new URL('/verify-email', config.frontendUrl);
  url.hash = new URLSearchParams({ token }).toString();
  if (config.mailMode === 'mock') return { previewUrl: url.href };
  const auth = process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true', auth
  });
  try {
    await transport.sendMail({ from: process.env.MAIL_FROM, to: email, subject: 'Verify your Carefield email',
      text: `Confirm your email address to book with Carefield. This link expires in one hour.\n\n${url.href}` });
  } catch {
    const error = new Error('Email delivery failed. Use the resend option to try again.');
    error.status = 503;
    throw error;
  }
  return {};
}

