import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  date: { type: String, required: true },
  time: { type: String, required: true },
  status: { type: String, enum: ['booked', 'cancelled'], default: 'booked', required: true }
}, { timestamps: true });

// Only active reservations hold the slot. MongoDB arbitrates simultaneous inserts.
appointmentSchema.index({ doctorId: 1, date: 1, time: 1 }, {
  unique: true, partialFilterExpression: { status: 'booked' }
});
appointmentSchema.index({ userId: 1, createdAt: -1 });
export const Appointment = mongoose.model('Appointment', appointmentSchema);

