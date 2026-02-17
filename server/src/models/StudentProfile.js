import mongoose from 'mongoose';

const StudentProfileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  institution: { type: String, default: '' },
  degree: { type: String, default: '' },
  graduationYear: { type: Number },
  location: { type: String, default: '' },
  availability: {
    type: String,
    enum: ['internship', 'full_time', 'contract', 'not_looking'],
    default: 'full_time'
  }
}, { timestamps: true });

export default mongoose.model('StudentProfile', StudentProfileSchema);
