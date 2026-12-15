import { createHash, randomBytes } from 'node:crypto';

export const hashToken = token => createHash('sha256').update(token).digest('hex');
export function newVerification() {
  const token = randomBytes(32).toString('hex');
  return { token, fields: { verificationHash: hashToken(token), verificationExpires: new Date(Date.now() + 3600000) } };
}

export async function sendVerification(email, token, config) {
  const url = new URL('/verify-email', config.frontendUrl);
  url.hash = new URLSearchParams({ token }).toString();
  if (config.mailMode !== 'mock') throw new Error('MAIL_MODE must be "mock".');
  console.info(`[mock email] Verification link for ${email}: ${url.href}`);
  return { previewUrl: url.href };
}

