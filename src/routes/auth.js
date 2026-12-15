import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { cleanEmail, validEmail, validPassword, publicUser } from '../validation.js';
import { newVerification, hashToken, sendVerification } from '../mail.js';

export function authRoutes(config) {
  const router = Router();
  router.use(['/register', '/login', '/verify-email', '/resend-verification'], rateLimit({
    windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { message: 'Too many attempts. Try again in 15 minutes.' }
  }));
  router.post('/register', async (req, res) => {
    const { name, password } = req.body;
    const email = cleanEmail(req.body.email);
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 || !validEmail(email) || !validPassword(password)) {
      return res.status(400).json({ message: 'Enter a name, valid email, and a password of at least 8 characters (up to 72 bytes).' });
    }
    const { token, fields } = newVerification();
    try {
      await User.create({ name: name.trim(), email, password: await bcrypt.hash(password, 12), ...fields });
    } catch (error) {
      if (error.code === 11000) return res.status(409).json({ message: 'This email already has an account. Sign in or request a new verification link.' });
      throw error;
    }
    res.status(201).json({ message: 'Verify your email to sign in.', ...await sendVerification(email, token, config) });
  });
  router.post('/resend-verification', async (req, res) => {
    const email = cleanEmail(req.body.email);
    if (!validEmail(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    const { token, fields } = newVerification();
    const user = await User.findOneAndUpdate({ email, verified: false }, { $set: fields });
    const delivery = user ? await sendVerification(email, token, config) : {};
    res.json({ message: 'If this email needs verification, a new link is ready.', ...delivery });
  });
  router.post('/verify-email', async (req, res) => {
    const { token } = req.body;
    if (typeof token !== 'string' || !/^[\da-f]{64}$/.test(token)) return res.status(400).json({ message: 'Invalid verification link.' });
    const user = await User.findOneAndUpdate({
      verificationHash: hashToken(token), verificationExpires: { $gt: new Date() }, verified: false
    }, { $set: { verified: true }, $unset: { verificationHash: 1, verificationExpires: 1 } });
    if (!user) return res.status(400).json({ message: 'This link expired or was already used. Sign in or request a new link.' });
    res.json({ message: 'Your email has been verified.' });
  });
  router.post('/login', async (req, res) => {
    const email = cleanEmail(req.body.email);
    if (!validEmail(email) || !validPassword(req.body.password)) return res.status(400).json({ message: 'Enter a valid email and password.' });
    const user = await User.findOne({ email }).select('+password');
    if (!user || !await bcrypt.compare(req.body.password, user.password)) return res.status(401).json({ message: 'Email or password is incorrect.' });
    if (!user.verified) return res.status(403).json({ message: 'Verify your email before signing in.', code: 'VERIFY_EMAIL' });
    const token = jwt.sign({}, config.jwtSecret, { algorithm: 'HS256', issuer: 'carefield', subject: user.id, expiresIn: '8h' });
    res.json({ token, user: publicUser(user) });
  });
  return router;
}

