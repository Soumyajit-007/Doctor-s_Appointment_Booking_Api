export function configFromEnv() {
  const production = process.env.NODE_ENV === 'production';
  const jwtSecret = process.env.JWT_SECRET || '';
  if (Buffer.byteLength(jwtSecret) < 32) throw new Error('Set JWT_SECRET to at least 32 bytes.');
  const frontendUrl = new URL(process.env.FRONTEND_URL || 'http://localhost:5173').origin;
  const mailMode = process.env.MAIL_MODE || (production ? 'smtp' : 'mock');
  if (!['smtp', 'mock'].includes(mailMode) || (production && mailMode === 'mock')) {
    throw new Error('Use MAIL_MODE=smtp in production.');
  }
  if (mailMode === 'smtp' && (!process.env.SMTP_HOST || !process.env.MAIL_FROM)) {
    throw new Error('Set SMTP_HOST and MAIL_FROM for email verification.');
  }
  return { jwtSecret, frontendUrl, mailMode };
}

