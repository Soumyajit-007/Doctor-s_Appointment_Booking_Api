import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { authRoutes } from './routes/auth.js';
import { bookingRoutes } from './routes/bookings.js';

export function createApp(config) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet(), cors({ origin: config.frontendUrl }), express.json({ limit: '16kb' }));
  app.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use((req, _res, next) => { req.body ??= {}; next(); });
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api', authRoutes(config), bookingRoutes(config));
  app.use((_req, res) => res.status(404).json({ message: 'Route not found.' }));
  app.use((error, _req, res, _next) => {
    if (error.status === 503) return res.status(503).json({ message: error.message, code: 'DELIVERY_FAILED' });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large.' });
    console.error(error);
    res.status(500).json({ message: 'The server could not complete this request.' });
  });
  return app;
}

