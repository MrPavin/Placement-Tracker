import mongoose from 'mongoose';

const RecruiterStudentStatusSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  pipelineStage: {
    type: String,
    enum: ['new', 'contacted', 'interviewing', 'offer', 'hired', 'rejected'],
    default: 'new'
  },
  shortlisted: { type: Boolean, default: false }
}, { timestamps: true });

export default mongoose.model('RecruiterStudentStatus', RecruiterStudentStatusSchema);
