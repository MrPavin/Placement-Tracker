import mongoose from 'mongoose';

const SuggestionSchema = new mongoose.Schema({
  text: { type: String, required: true }
}, { _id: false });

const ProjectSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  role: { type: String, default: '' },
  stack: { type: [String], default: [] },
  repo: { type: String, default: '' },
  description: { type: String, default: '' },
  complexity: { type: Number, default: 0 },
  authenticity: { type: Number, default: 0 },
  impact: { type: Number, default: 0 },
  suggestions: { type: [SuggestionSchema], default: [] }
}, { timestamps: true });

export default mongoose.model('Project', ProjectSchema);
