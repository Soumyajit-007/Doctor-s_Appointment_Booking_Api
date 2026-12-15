export function configFromEnv() {
  const jwtSecret = process.env.JWT_SECRET || '';
  if (Buffer.byteLength(jwtSecret) < 32) throw new Error('Set JWT_SECRET to at least 32 bytes.');
  const frontendUrl = new URL(process.env.FRONTEND_URL || 'http://localhost:5173').origin;
  const mailMode = process.env.MAIL_MODE || 'mock';
  if (mailMode !== 'mock') throw new Error('MAIL_MODE must be "mock".');
  return { jwtSecret, frontendUrl, mailMode };
}

