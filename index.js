import express from 'express';
import { createApp } from './src/app.js';
import { configFromEnv } from './src/config.js';
import { connectDatabase } from './src/database.js';
import { clinicDate } from './src/schedule.js';
import { provisionAdmin, seedDoctors } from './src/seed.js';

const app = express();
app.disable('x-powered-by');
let initialization;
let scheduleUpdate;
let scheduleDate;

async function initialize() {
  const config = configFromEnv();
  if (!process.env.MONGO_URI) throw new Error('Set MONGO_URI on the backend.');
  await connectDatabase(process.env.MONGO_URI);
  await provisionAdmin();
  return createApp(config);
}

async function refreshSchedule() {
  const today = clinicDate();
  if (scheduleDate === today) return;
  scheduleUpdate ??= seedDoctors()
    .then(() => { scheduleDate = today; })
    .finally(() => { scheduleUpdate = undefined; });
  await scheduleUpdate;
}

app.get('/', (_req, res) => res.redirect('/api/health'));
app.use(async (req, res, next) => {
  try {
    // Concurrent cold-start requests share one connection and index build.
    initialization ??= initialize().catch(error => {
      initialization = undefined;
      throw error;
    });
    const api = await initialization;
    await refreshSchedule();
    return api(req, res, next);
  } catch (error) {
    // Driver errors can carry connection details. Log only safe diagnostics.
    const setting = /^(Set |Use MAIL_MODE=|Supply a valid ADMIN_EMAIL|ADMIN_EMAIL belongs)/.test(error.message);
    const detail = setting ? error.message : error.name;
    console.error('Carefield startup failed:', detail, error.code ?? '');
    res.set('Cache-Control', 'no-store').status(503).json({
      message: setting ? detail : 'API initialization failed. Check backend runtime logs.',
    });
  }
});

export default app;
