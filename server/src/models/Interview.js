import mongoose from 'mongoose';

const RoundSchema = new mongoose.Schema({
  name: { type: String, default: '' },
  date: { type: Date },
  result: { type: String, default: '' },
  notes: { type: String, default: '' }
}, { _id: false });

const InterviewSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  company: { type: String, required: true },
  roleTitle: { type: String, default: '' },
  location: { type: String, default: '' },
  source: { type: String, default: '' }, // e.g. Referral, Campus, Job board
  status: { type: String, enum: ['applied', 'online_assessment', 'interviewing', 'offer', 'rejected'], default: 'applied' },
  applicationDate: { type: Date, default: Date.now },
  rounds: { type: [RoundSchema], default: [] },
  notes: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('Interview', InterviewSchema);
