import express from 'express';
import { col, COLLECTIONS, stamp, touch } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { recomputeStudent } from '../services/studentService.js';
import { detectSkills } from '../services/skillCatalog.js';

const router = express.Router();
router.use(requireAuth, requireRole('student'));

const toList = (raw, limit = 12) => {
  const list = Array.isArray(raw) ? raw : String(raw || '').split(',');
  return list.map((item) => String(item).trim()).filter(Boolean).slice(0, limit);
};

function shape(body, existing = {}) {
  const project = {
    name: body.name !== undefined ? String(body.name).trim() : existing.name,
    description: body.description !== undefined ? String(body.description).trim().slice(0, 2000) : existing.description,
    role: body.role !== undefined ? String(body.role).trim() : existing.role,
    stack: body.stack !== undefined ? toList(body.stack) : existing.stack || [],
    highlights: body.highlights !== undefined ? toList(body.highlights, 6) : existing.highlights || [],
    repo: body.repo !== undefined ? String(body.repo).trim() : existing.repo || '',
    demo: body.demo !== undefined ? String(body.demo).trim() : existing.demo || '',
    teamSize: body.teamSize !== undefined ? Math.max(1, Number(body.teamSize) || 1) : existing.teamSize || 1
  };
  // Show the student exactly which skills this project will feed.
  project.detectedSkills = detectSkills(project.name, project.description, project.stack, project.highlights)
    .map((hit) => hit.slug);
  return project;
}

router.get('/', async (req, res, next) => {
  try {
    return res.json(await col(COLLECTIONS.projects).find(
      { studentId: req.user.userId },
      { sort: { createdAt: -1 } }
    ));
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!String(body.name || '').trim()) {
      return res.status(400).json({ error: 'A project name is required' });
    }
    const project = await col(COLLECTIONS.projects).insert(stamp({
      studentId: req.user.userId,
      ...shape(body)
    }));
    await recomputeStudent(req.user.userId);
    return res.status(201).json(project);
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const existing = await col(COLLECTIONS.projects).findOne({
      _id: req.params.id,
      studentId: req.user.userId
    });
    if (!existing) return res.status(404).json({ error: 'Project not found' });

    const updated = await col(COLLECTIONS.projects).update(
      { _id: existing._id },
      { $set: touch(shape(req.body || {}, existing)) }
    );
    await recomputeStudent(req.user.userId);
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await col(COLLECTIONS.projects).remove({
      _id: req.params.id,
      studentId: req.user.userId
    });
    if (!removed) return res.status(404).json({ error: 'Project not found' });
    await recomputeStudent(req.user.userId);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
