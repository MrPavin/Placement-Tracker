import express from 'express';
import Skill from '../models/Skill.js';
import StudentSkill from '../models/StudentSkill.js';

const router = express.Router();

function slugify(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function toScore(value) {
  const n = Number(value);
  if (Number.isNaN(n)) return 0;
  if (n < 0) return 0;
  if (n > 10) return 10;
  return n;
}

function computeSkillScore(components) {
  const p = toScore(components.platformPerformance);
  const q = toScore(components.projectQuality);
  const c = toScore(components.certifications);
  const g = toScore(components.consistencyGrowth);
  const score = 0.4 * p + 0.25 * q + 0.2 * c + 0.15 * g;
  return Math.round(score * 100) / 100;
}

router.post('/', async (req, res) => {
  try {
    const { studentId, skillName, category, platformPerformance, projectQuality, certifications, consistencyGrowth } = req.body;
    if (!studentId || !skillName) {
      return res.status(400).json({ error: 'studentId and skillName are required' });
    }

    const slug = slugify(skillName);
    let skill = await Skill.findOne({ slug });
    if (!skill) {
      skill = await Skill.create({ name: skillName, category: category || 'programming', slug });
    }

    const components = {
      platformPerformance: toScore(platformPerformance),
      projectQuality: toScore(projectQuality),
      certifications: toScore(certifications),
      consistencyGrowth: toScore(consistencyGrowth)
    };

    const skillScore = computeSkillScore(components);

    const doc = await StudentSkill.findOneAndUpdate(
      { studentId, skillId: skill._id },
      { skillScore, components },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json({ skill, studentSkill: doc });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Save failed' });
  }
});

router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const docs = await StudentSkill.find({ studentId }).populate('skillId');
    const skills = docs.map(d => ({
      id: d._id,
      skillId: d.skillId?._id,
      skillName: d.skillId?.name,
      category: d.skillId?.category,
      score: d.skillScore,
      components: d.components
    }));
    res.json({ studentId, skills });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Fetch failed' });
  }
});

router.get('/search', async (req, res) => {
  try {
    const { skill, minScore = 0, limit = 50 } = req.query;
    if (!skill) {
      return res.status(400).json({ error: 'skill query is required' });
    }

    const slug = slugify(skill);
    const refSkill = await Skill.findOne({ slug });
    if (!refSkill) {
      return res.json({ skill: null, candidates: [] });
    }

    const min = Number(minScore) || 0;
    const lim = Math.min(Number(limit) || 50, 200);

    const docs = await StudentSkill.find({
      skillId: refSkill._id,
      skillScore: { $gte: min }
    })
      .sort({ skillScore: -1 })
      .limit(lim);

    const candidates = docs.map(d => ({
      studentId: d.studentId,
      skillScore: d.skillScore,
      components: d.components
    }));

    res.json({
      skill: {
        id: refSkill._id,
        name: refSkill.name,
        category: refSkill.category
      },
      candidates
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Search failed' });
  }
});

export default router;
