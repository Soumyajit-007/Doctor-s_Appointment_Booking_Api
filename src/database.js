import mongoose from 'mongoose';
import { User } from './models/User.js';
import { Appointment } from './models/Appointment.js';
import { Doctor } from './models/Doctor.js';

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  // Build constraints before accepting reservations, including on an empty database.
  await Promise.all([User.createIndexes(), Appointment.createIndexes(), Doctor.createIndexes()]);
}

