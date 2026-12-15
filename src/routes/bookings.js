import { Router } from 'express';
import mongoose from 'mongoose';
import { Doctor } from '../models/Doctor.js';
import { Appointment } from '../models/Appointment.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { slotInFuture, clinicDate } from '../schedule.js';

const slotKey = (doctorId, date, time) => [doctorId, date, time].join('/');
const doctorFields = 'name specialization fees image';
export function bookingRoutes(config) {
  const router = Router();
  const auth = requireAuth(config.jwtSecret);
  router.get('/doctors', async (_req, res) => {
    const [doctors, appointments] = await Promise.all([
      Doctor.find().sort({ directoryOrder: 1, name: 1 }).lean(),
      Appointment.find({ status: 'booked', date: { $gte: clinicDate() } }).select('doctorId date time').lean()
    ]);
    const taken = new Set(appointments.map(a => slotKey(a.doctorId, a.date, a.time)));
    res.json(doctors.map(({ _id, name, specialization, fees, image, availableSlots }) => ({
      _id, name, specialization, fees, image,
      availableSlots: availableSlots.filter(s => slotInFuture(s) && !taken.has(slotKey(_id, s.date, s.time)))
    })));
  });
  router.post('/appointments', auth, async (req, res) => {
    const { doctorId, date, time } = req.body;
    if (!mongoose.isObjectIdOrHexString(doctorId) || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        typeof time !== 'string' || !/^\d{2}:\d{2}$/.test(time)) {
      return res.status(400).json({ message: 'Choose a doctor, date, and time.' });
    }
    const doctor = await Doctor.findOne({ _id: doctorId, availableSlots: { $elemMatch: { date, time } } });
    if (!doctor || !slotInFuture({ date, time })) return res.status(400).json({ message: 'Choose an upcoming slot from the doctor’s schedule.' });
    try {
      const appointment = await Appointment.create({ userId: req.user._id, doctorId, date, time });
      res.status(201).json(appointment);
    } catch (error) {
      if (error.code === 11000) return res.status(409).json({ message: 'Someone just booked that slot. Choose another time.' });
      throw error;
    }
  });
  router.get('/my-appointments', auth, async (req, res) => {
    res.json(await Appointment.find({ userId: req.user._id }).populate('doctorId', doctorFields).sort({ date: 1, time: 1 }).lean());
  });
  router.patch('/appointments/:id/cancel', auth, async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'Invalid appointment ID.' });
    const appointment = await Appointment.findOneAndUpdate({ _id: req.params.id, userId: req.user._id },
      { $set: { status: 'cancelled' } }, { returnDocument: 'after' });
    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });
    res.json(appointment);
  });
  router.get('/all-appointments', auth, requireAdmin, async (_req, res) => {
    res.json(await Appointment.find().populate('userId', 'name email').populate('doctorId', doctorFields).sort({ createdAt: -1 }).lean());
  });
  return router;
}

