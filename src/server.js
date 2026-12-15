import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { configFromEnv } from './config.js';
import { connectDatabase } from './database.js';
import { seedDoctors, provisionAdmin } from './seed.js';
import { createApp } from './app.js';

export async function startServer(stopDatabase = async () => {}) {
  const config = configFromEnv();
  await connectDatabase(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/carefield');
  await seedDoctors();
  await provisionAdmin();
  const port = Number(process.env.PORT || 4000);
  const server = createApp(config).listen(port, process.env.HOST || '127.0.0.1', () =>
    console.log(`Carefield API listening on port ${port}. Email mode: ${config.mailMode}.`));
  const timer = setInterval(() => seedDoctors().catch(console.error), 3600000);
  const stop = () => {
    clearInterval(timer);
    server.close(async () => { await mongoose.disconnect(); await stopDatabase(); });
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer().catch(error => { console.error(error.message); process.exit(1); });
}

