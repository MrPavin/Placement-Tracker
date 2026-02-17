import express from 'express';
import mongoose from 'mongoose';
import StudentCodingStats from '../models/StudentCodingStats.js';

const router = express.Router();

const DEFAULT_TOPICS = { arrays: 80, trees: 65, dp: 60, graphs: 70 };
const DEFAULT_HISTORY = [
  { label: 'Jan', score: 60 },
  { label: 'Feb', score: 62 },
  { label: 'Mar', score: 65 },
  { label: 'Apr', score: 70 },
  { label: 'May', score: 72 },
  { label: 'Jun', score: 75 },
  { label: 'Jul', score: 78 }
];

function toResponse(doc) {
  if (!doc) {
    return {
      score: 72,
      topics: DEFAULT_TOPICS,
      streakDays: 21,
      history: DEFAULT_HISTORY
    };
  }
  return {
    score: doc.overallScore ?? 0,
    topics: {
      arrays: doc.topics?.arrays ?? 0,
      trees: doc.topics?.trees ?? 0,
      dp: doc.topics?.dp ?? 0,
      graphs: doc.topics?.graphs ?? 0
    },
    streakDays: doc.streakDays ?? 0,
    history: (doc.history || []).map(h => ({ label: h.label, score: h.score }))
  };
}

// GET /api/coding?studentId=...
router.get('/', async (req, res) => {
  try {
    const { studentId } = req.query;
    if (!studentId || !mongoose.isValidObjectId(studentId)) {
      return res.json(toResponse(null));
    }
    const doc = await StudentCodingStats.findOne({ studentId });
    return res.json(toResponse(doc));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load coding stats' });
  }
});

// PUT /api/coding
// Simple manual integration for platform stats (LeetCode / Codeforces etc.)
router.put('/', async (req, res) => {
  try {
    const { studentId, leetCodeProblems, leetCodeRating, codeforcesRating, contestsAttended, history: rawHistory } = req.body || {};
    if (!studentId || !mongoose.isValidObjectId(studentId)) {
      return res.status(400).json({ error: 'Valid studentId is required' });
    }

    const lcProblems = Number(leetCodeProblems) || 0;
    const lcRating = Number(leetCodeRating) || 0;
    const cfRating = Number(codeforcesRating) || 0;
    const contests = Number(contestsAttended) || 0;

    const problemsComponent = Math.min(40, Math.max(0, (lcProblems / 300) * 40));
    const lcComponent = lcRating
      ? Math.min(30, Math.max(0, ((lcRating - 1200) / 800) * 30))
      : 0;
    const cfComponent = cfRating
      ? Math.min(30, Math.max(0, ((cfRating - 1000) / 800) * 30))
      : 0;
    const contestsBoost = Math.min(10, Math.max(0, contests * 2));

    let overall = Math.round(problemsComponent + lcComponent + cfComponent + contestsBoost);

    let history = null;
    if (Array.isArray(rawHistory)) {
      history = rawHistory
        .slice(0, 24)
        .map(h => ({
          label: String(h.label || '').slice(0, 20) || 'P',
          score: Math.min(100, Math.max(0, Number(h.score) || 0))
        }));
    }

    if (overall === 0 && history && history.length) {
      const avg = history.reduce((sum, h) => sum + (h.score || 0), 0) / history.length;
      overall = Math.round(avg);
    }

    overall = Math.min(100, Math.max(0, overall));

    const topics = {
      arrays: overall,
      trees: Math.round(overall * 0.9),
      dp: Math.round(overall * 0.85),
      graphs: Math.round(overall * 0.9)
    };

    const streakDays = Math.min(365, Math.max(0, lcProblems));

    const update = {
      overallScore: overall,
      topics,
      streakDays
    };
    if (history && history.length) {
      update.history = history;
    }

    const doc = await StudentCodingStats.findOneAndUpdate(
      { studentId },
      { $set: update },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    return res.json(toResponse(doc));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update coding stats' });
  }
});

export default router;
