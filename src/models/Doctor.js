import mongoose from 'mongoose';

const slotSchema = new mongoose.Schema({
  date: { type: String, required: true },
  time: { type: String, required: true }
}, { _id: false });

const doctorSchema = new mongoose.Schema({
  directoryKey: { type: String, unique: true, required: true },
  directoryOrder: Number,
  name: { type: String, required: true },
  specialization: { type: String, required: true },
  fees: { type: Number, required: true, min: 0 },
  image: String,
  availableSlots: { type: [slotSchema], default: [] }
});
export const Doctor = mongoose.model('Doctor', doctorSchema);

