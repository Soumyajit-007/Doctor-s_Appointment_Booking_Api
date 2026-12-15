import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

export function requireAuth(secret) {
  return async (req, res, next) => {
    const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    let claims;
    try { claims = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: 'carefield' }); }
    catch { return res.status(401).json({ message: 'Please sign in to continue.' }); }
    req.user = await User.findById(claims.sub);
    if (!req.user?.verified) return res.status(401).json({ message: 'Please sign in with a verified account.' });
    next();
  };
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Administrator access is required.' });
  next();
}

