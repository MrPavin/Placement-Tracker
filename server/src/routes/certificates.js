import express from 'express';
import fs from 'fs';
import path from 'path';
import { col, COLLECTIONS, stamp, touch } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { handleUpload } from '../middleware/upload.js';
import { analyzeCertificate } from '../services/certAnalyzer.js';
import { recomputeStudent } from '../services/studentService.js';
import { SKILL_BY_SLUG } from '../services/skillCatalog.js';
import { config } from '../config.js';

const router = express.Router();

/** Preview what the analyzer makes of a title/issuer before the student saves. */
router.post('/analyze', requireAuth, (req, res) => {
  const { title, issuer, description } = req.body || {};
  if (!title) return res.status(400).json({ error: 'A certificate title is required' });
  return res.json(analyzeCertificate({ title, issuer, description }));
});

router.use(requireAuth, requireRole('student'));

router.get('/', async (req, res, next) => {
  try {
    return res.json(await col(COLLECTIONS.certificates).find(
      { studentId: req.user.userId },
      { sort: { issueDate: -1 } }
    ));
  } catch (err) {
    return next(err);
  }
});

/**
 * Multipart create: the file is optional (a credential URL alone is fine),
 * but a certificate with neither file nor URL cannot be marked verified.
 */
router.post('/', handleUpload, async (req, res, next) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    if (!title) {
      if (req.file) fs.unlink(req.file.path, () => {});
      return res.status(400).json({ error: 'A certificate title is required' });
    }

    const issuer = String(body.issuer || '').trim();
    const description = String(body.description || '').trim();
    const analysis = analyzeCertificate({ title, issuer, description });

    // The student can override anything the analyzer guessed.
    const category = ['winner', 'certification', 'participation'].includes(body.category)
      ? body.category
      : analysis.category;
    const position = body.position ? Math.min(3, Math.max(1, Number(body.position))) : analysis.position;
    const tier = body.tier ? Math.min(3, Math.max(1, Number(body.tier))) : analysis.tier;

    const skills = parseSkills(body.skills, analysis.skills);
    const credentialUrl = String(body.credentialUrl || '').trim();

    const certificate = await col(COLLECTIONS.certificates).insert(stamp({
      studentId: req.user.userId,
      title,
      issuer,
      description,
      category,
      position: category === 'winner' ? (position || 1) : null,
      tier,
      skills,
      issueDate: body.issueDate ? new Date(body.issueDate).toISOString() : new Date().toISOString(),
      credentialId: String(body.credentialId || '').trim(),
      credentialUrl,
      filePath: req.file ? `/uploads/${req.file.filename}` : null,
      fileName: req.file?.originalname || null,
      fileSize: req.file?.size || null,
      verified: Boolean(credentialUrl) || Boolean(req.file),
      analysis
    }));

    await recomputeStudent(req.user.userId);
    return res.status(201).json(certificate);
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const existing = await col(COLLECTIONS.certificates).findOne({
      _id: req.params.id,
      studentId: req.user.userId
    });
    if (!existing) return res.status(404).json({ error: 'Certificate not found' });

    const body = req.body || {};
    const patch = {};
    for (const field of ['title', 'issuer', 'description', 'credentialId', 'credentialUrl']) {
      if (body[field] !== undefined) patch[field] = String(body[field]).trim();
    }
    if (body.category && ['winner', 'certification', 'participation'].includes(body.category)) {
      patch.category = body.category;
      patch.position = body.category === 'winner' ? Math.min(3, Math.max(1, Number(body.position) || 1)) : null;
    }
    if (body.tier !== undefined) patch.tier = Math.min(3, Math.max(1, Number(body.tier) || 2));
    if (body.skills !== undefined) patch.skills = parseSkills(body.skills, existing.skills);
    if (body.issueDate) patch.issueDate = new Date(body.issueDate).toISOString();
    if (patch.credentialUrl !== undefined) {
      patch.verified = Boolean(patch.credentialUrl) || Boolean(existing.filePath);
    }

    const updated = await col(COLLECTIONS.certificates).update({ _id: existing._id }, { $set: touch(patch) });
    await recomputeStudent(req.user.userId);
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const existing = await col(COLLECTIONS.certificates).findOne({
      _id: req.params.id,
      studentId: req.user.userId
    });
    if (!existing) return res.status(404).json({ error: 'Certificate not found' });

    await col(COLLECTIONS.certificates).remove({ _id: existing._id });

    if (existing.filePath) {
      const onDisk = path.join(config.uploadDir, path.basename(existing.filePath));
      fs.unlink(onDisk, () => {});
    }

    await recomputeStudent(req.user.userId);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

/** Accepts an array, a JSON string, or a comma separated list (multipart form). */
function parseSkills(raw, fallback = []) {
  let list = raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      list = Array.isArray(parsed) ? parsed : raw.split(',');
    } catch {
      list = raw.split(',');
    }
  }
  if (!Array.isArray(list)) return fallback;
  const cleaned = list
    .map((item) => String(item).trim().toLowerCase())
    .filter((slug) => SKILL_BY_SLUG.has(slug));
  return cleaned.length ? Array.from(new Set(cleaned)) : fallback;
}

export default router;
