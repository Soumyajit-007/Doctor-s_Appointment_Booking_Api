import bcrypt from 'bcrypt';
import { Doctor } from './models/Doctor.js';
import { User } from './models/User.js';
import { clinicDate } from './schedule.js';
import { validEmail, validPassword } from './validation.js';

const directory = [
  ['claire-morgan', 'Dr. Claire Morgan', 'Cardiology', 900, 'doctor-1.jpg'],
  ['james-bennett', 'Dr. James Bennett', 'Orthopedics', 800, 'doctor-2.jpg'],
  ['maya-chen', 'Dr. Maya Chen', 'Dermatology', 700, 'doctor-7.jpg'],
  ['amara-davis', 'Dr. Amara Davis', 'General medicine', 500, 'doctor-4.jpg'],
  ['sofia-reyes', 'Dr. Sofia Reyes', 'Pediatrics', 650, 'doctor-3.jpg']
];

export async function seedDoctors() {
  const days = Array.from({ length: 14 }, (_, i) => clinicDate(i));
  await Promise.all(directory.map(([directoryKey, name, specialization, fees, image], i) => {
    const times = i % 2 ? ['09:30', '11:30', '14:30', '16:30'] : ['09:00', '11:00', '14:00', '16:00'];
    const availableSlots = days.flatMap(date => times.map(time => ({ date, time })));
    return Doctor.updateOne({ directoryKey }, {
      $setOnInsert: { name, specialization, fees, image },
      $set: { availableSlots, directoryOrder: i }
    }, { upsert: true });
  }));
}

export async function provisionAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email && !password) return;
  if (!validEmail(email) || !validPassword(password)) throw new Error('Supply a valid ADMIN_EMAIL and ADMIN_PASSWORD (8–72 UTF-8 bytes).');
  const existing = await User.findOne({ email });
  if (existing?.role === 'admin') return;
  if (existing) throw new Error('ADMIN_EMAIL belongs to an existing patient. Choose a separate address.');
  await User.create({ name: 'Clinic administrator', email, password: await bcrypt.hash(password, 12), role: 'admin', verified: true });
}

