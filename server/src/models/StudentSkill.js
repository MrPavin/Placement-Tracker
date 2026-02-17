import mongoose from 'mongoose';

const ComponentScoresSchema = new mongoose.Schema({
  platformPerformance: { type: Number, default: 0 },
  projectQuality: { type: Number, default: 0 },
  certifications: { type: Number, default: 0 },
  consistencyGrowth: { type: Number, default: 0 }
}, { _id: false });

const StudentSkillSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Student' },
  skillId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Skill' },
  skillScore: { type: Number, required: true },
  components: { type: ComponentScoresSchema, default: () => ({}) }
}, { timestamps: true });

StudentSkillSchema.index({ studentId: 1, skillId: 1 }, { unique: true });
StudentSkillSchema.index({ skillId: 1, skillScore: -1 });

export default mongoose.model('StudentSkill', StudentSkillSchema);
