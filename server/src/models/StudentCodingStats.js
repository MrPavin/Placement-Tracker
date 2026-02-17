import mongoose from 'mongoose';

const TopicScoresSchema = new mongoose.Schema({
  arrays: { type: Number, default: 0 },
  trees: { type: Number, default: 0 },
  dp: { type: Number, default: 0 },
  graphs: { type: Number, default: 0 }
}, { _id: false });

const HistoryPointSchema = new mongoose.Schema({
  label: { type: String, required: true },
  score: { type: Number, required: true }
}, { _id: false });

const StudentCodingStatsSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User', unique: true },
  overallScore: { type: Number, default: 0 },
  topics: { type: TopicScoresSchema, default: () => ({}) },
  streakDays: { type: Number, default: 0 },
  history: { type: [HistoryPointSchema], default: [] }
}, { timestamps: true });

export default mongoose.model('StudentCodingStats', StudentCodingStatsSchema);
