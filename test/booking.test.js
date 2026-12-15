import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/database.js';
import { seedDoctors } from '../src/seed.js';
import { User } from '../src/models/User.js';
import { Appointment } from '../src/models/Appointment.js';

let mongo, api;
before(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDatabase(mongo.getUri('carefield_test'));
  await seedDoctors();
  api = request(createApp({ jwtSecret: 'integration-test-secret-for-carefield-only', frontendUrl: 'http://localhost:5173', mailMode: 'mock' }));
});
after(async () => { await mongoose.disconnect(); await mongo?.stop(); });

const password = 'Verification123!';
async function verifiedUser(email) {
  const registration = await api.post('/api/register').send({ name: 'Test patient', email, password, role: 'admin' }).expect(201);
  await api.post('/api/login').send({ email, password }).expect(403);
  const token = new URLSearchParams(new URL(registration.body.previewUrl).hash.slice(1)).get('token');
  await api.post('/api/verify-email').send({ token }).expect(200);
  await api.post('/api/verify-email').send({ token }).expect(400);
  const signedIn = await api.post('/api/login').send({ email, password }).expect(200);
  assert.equal(signedIn.body.user.role, 'user');
  return 'Bearer ' + signedIn.body.token;
}

test('verification is required, old links expire on resend, and email addresses are unique', async () => {
  await api.post('/api/register').send({ name: '', email: 'invalid', password: '1' }).expect(400);
  const email = 'person@example.test';
  const { body } = await api.post('/api/register').send({ name: 'Patient', email, password }).expect(201);
  await api.post('/api/register').send({ name: 'Other', email: email.toUpperCase(), password }).expect(409);
  const original = new URLSearchParams(new URL(body.previewUrl).hash.slice(1)).get('token');
  const fresh = await api.post('/api/resend-verification').send({ email }).expect(200);
  await api.post('/api/verify-email').send({ token: original }).expect(400);
  const replacement = new URLSearchParams(new URL(fresh.body.previewUrl).hash.slice(1)).get('token');
  await User.updateOne({ email }, { verificationExpires: new Date(0) });
  await api.post('/api/verify-email').send({ token: replacement }).expect(400);
  const user = await User.findOne({ email }).select('+password');
  assert.notEqual(user.password, password);
});

test('parallel reservations yield one winner, isolate users, and allow rebooking after cancellation', async () => {
  const users = await Promise.all(['a@example.test', 'b@example.test'].map(verifiedUser));
  const getDoctors = async () => (await api.get('/api/doctors').expect(200)).body;
  const doctors = await getDoctors();
  assert.equal(doctors.length, 5);
  const doctor = doctors[0];
  const slot = doctor.availableSlots[0];
  const payload = { doctorId: doctor._id, ...slot };
  await api.get('/api/my-appointments').expect(401);
  await api.get('/api/all-appointments').expect(401);
  await api.post('/api/appointments').send(payload).expect(401);
  await api.post('/api/appointments').set('Authorization', users[0]).send({ ...payload, time: '03:07' }).expect(400);
  await api.post('/api/appointments').set('Authorization', users[0]).send({ doctorId: doctor._id }).expect(400);
  const reserve = auth => api.post('/api/appointments').set('Authorization', auth).send(payload);
  const attempts = await Promise.all(users.map(reserve));
  assert.deepEqual(attempts.map(r => r.status).sort(), [201, 409]);
  const index = attempts.findIndex(r => r.status === 201);
  const winner = users[index], other = users[1 - index];
  const id = attempts[index].body._id;
  const listed = async () => (await getDoctors()).find(d => d._id === doctor._id).availableSlots.some(s => s.date === slot.date && s.time === slot.time);
  assert.equal(await listed(), false);
  const bookings = await api.get('/api/my-appointments').set('Authorization', winner).expect(200);
  assert.equal(bookings.body[0].doctorId.name, doctor.name);
  assert.deepEqual((await api.get('/api/my-appointments').set('Authorization', other)).body, []);
  await api.get('/api/all-appointments').set('Authorization', winner).expect(403);
  await api.patch('/api/appointments/' + id + '/cancel').set('Authorization', other).expect(404);
  await api.patch('/api/appointments/' + id + '/cancel').set('Authorization', winner).expect(200);
  assert.equal(await listed(), true);
  await reserve(other).expect(201);
  // A delayed retry against the original record cannot cancel the new reservation.
  await api.patch('/api/appointments/' + id + '/cancel').set('Authorization', winner).expect(200);
  assert.equal(await listed(), false);
  assert.equal(await Appointment.countDocuments({ ...payload, status: 'booked' }), 1);
  const admin = await verifiedUser('admin@example.test');
  await User.updateOne({ email: 'admin@example.test' }, { role: 'admin' });
  const all = await api.get('/api/all-appointments').set('Authorization', admin).expect(200);
  assert.equal(all.body.length, 2);
  assert.ok(all.body.every(a => a.userId.email && a.doctorId.name));
  assert.deepEqual(all.body.map(a => a.status).sort(), ['booked', 'cancelled']);
});

