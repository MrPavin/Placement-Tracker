import mongoose from 'mongoose';

const ScoresSchema = new mongoose.Schema({
  overall: { type: Number, default: 0 },
  subjectScore: { type: Number, default: 0 },
}, { _id: false });

const CertificateSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Student' },
  name: { type: String, required: true },
  organization: { type: String, required: true },
  category: { type: String, enum: ['Winner', 'Participation', 'Certification'], required: true },
  subject: { type: String, required: true },
  date: { type: Date, required: true },
  filePath: { type: String, required: true },
  scores: { type: ScoresSchema, default: () => ({}) },
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model('Certificate', CertificateSchema);
