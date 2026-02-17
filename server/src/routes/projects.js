import express from 'express';
import mongoose from 'mongoose';
import Project from '../models/Project.js';

const router = express.Router();

function clamp01(x) {
  return Math.min(1, Math.max(0, x));
}

function analyzeProject({ name, stack, role, repo, description }) {
  const text = `${name || ''} ${description || ''}`.toLowerCase();
  const stackArr = Array.isArray(stack)
    ? stack
    : typeof stack === 'string'
      ? stack.split(',').map(s => s.trim()).filter(Boolean)
      : [];

  const hasBackend = /node|express|spring|django|flask|fastapi|api/.test(text) || stackArr.some(s => /node|api|backend/i.test(s));
  const hasFrontend = /react|vue|angular|tailwind|next/.test(text) || stackArr.some(s => /react|frontend|ui/i.test(s));
  const hasData = /mongo|postgres|mysql|redis|prisma|typeorm|mongoose|sql/.test(text) || stackArr.some(s => /mongo|sql|db|database/i.test(s));
  const hasDevops = /docker|kubernetes|ci\//.test(text) || stackArr.some(s => /docker|k8s|devops/i.test(s));

  const techBreadth = (hasBackend + hasFrontend + hasData + hasDevops);
  const descLen = (description || '').split(/\s+/).filter(Boolean).length;

  let complexity = 40 * clamp01(descLen / 80) + 15 * techBreadth;

  let authenticity = 50;
  if (/todo|clone|portfolio|sample|tutorial/.test(text)) authenticity -= 20;
  if (/placement|recruit|resume|interview|job/.test(text)) authenticity += 10;
  if (/pipeline|automation|dashboard|analytics/.test(text)) authenticity += 10;

  const impactSignals = [
    /deployed|production|users|clients|internship/.test(text),
    /revenue|conversion|kpi|metric/.test(text),
    /team|collaborat|contrib/.test(text)
  ].filter(Boolean).length;

  let impact = 35 * clamp01(descLen / 60) + 20 * impactSignals;

  const norm = v => Math.round(Math.min(100, Math.max(0, v)));
  complexity = norm(complexity);
  authenticity = norm(authenticity);
  impact = norm(impact);

  const suggestions = [];

  if (descLen < 60) {
    suggestions.push({ text: 'Add a richer problem statement and describe key features in 3-4 sentences.' });
  }
  if (!hasData) {
    suggestions.push({ text: 'Consider adding a database or data layer (e.g., tracking user actions or analytics) to increase depth.' });
  }
  if (!hasDevops) {
    suggestions.push({ text: 'Add deployment / DevOps aspects (Docker, CI/CD, monitoring) to make the project feel production-ready.' });
  }
  if (/todo|clone|portfolio|sample|tutorial/.test(text)) {
    suggestions.push({ text: 'Differentiate from typical clones by adding 1-2 unique features or a real-world use case.' });
  }
  if (impactSignals === 0) {
    suggestions.push({ text: 'Mention concrete impact: number of users, performance improvements, or business value.' });
  }
  if (!repo) {
    suggestions.push({ text: 'Add a public repo URL with a clear README, screenshots, and setup instructions.' });
  }

  if (!suggestions.length) {
    suggestions.push({ text: 'Consider adding a short section in the README titled "What I learned" to highlight your takeaways.' });
  }

  return { complexity, authenticity, impact, suggestions };
}

// GET /api/projects/student/:studentId
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    if (!mongoose.isValidObjectId(studentId)) {
      return res.json([]);
    }
    const docs = await Project.find({ studentId }).sort({ createdAt: -1 });
    res.json(docs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load projects' });
  }
});

// POST /api/projects/analyze
router.post('/analyze', async (req, res) => {
  try {
    const { studentId, name, role, stack, repo, description } = req.body || {};
    if (!studentId || !mongoose.isValidObjectId(studentId)) {
      return res.status(400).json({ error: 'Valid studentId is required' });
    }
    if (!name) {
      return res.status(400).json({ error: 'Project name is required' });
    }

    const analysis = analyzeProject({ name, role, stack, repo, description });

    const doc = await Project.create({
      studentId,
      name,
      role: role || '',
      stack: Array.isArray(stack)
        ? stack
        : typeof stack === 'string'
          ? stack.split(',').map(s => s.trim()).filter(Boolean)
          : [],
      repo: repo || '',
      description: description || '',
      complexity: analysis.complexity,
      authenticity: analysis.authenticity,
      impact: analysis.impact,
      suggestions: analysis.suggestions
    });

    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to analyze project' });
  }
});

export default router;
