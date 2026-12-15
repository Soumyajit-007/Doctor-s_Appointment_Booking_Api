import mongoose from 'mongoose';
import { connectDatabase } from '../src/database.js';
import { seedDoctors, provisionAdmin } from '../src/seed.js';

try {
  await connectDatabase(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/carefield');
  await seedDoctors();
  await provisionAdmin();
  console.log('Directory seeded.');
} finally {
  await mongoose.disconnect();
}

