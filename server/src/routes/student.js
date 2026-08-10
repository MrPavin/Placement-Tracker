import express from 'express';
import { col, COLLECTIONS, stamp, touch } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { recomputeStudent, buildStudentOverview } from '../services/studentService.js';
import { SKILL_BY_SLUG } from '../services/skillCatalog.js';
import { notify } from '../services/notify.js';

const router = express.Router();
router.use(requireAuth, requireRole('student'));

const AVAILABILITY = ['internship', 'full_time', 'both', 'not_looking'];

/** Everything the student dashboard needs, in one round trip. */
router.get('/overview', async (req, res, next) => {
  try {
    const overview = await buildStudentOverview(req.user.userId);
    if (!overview) return res.status(404).json({ error: 'Profile not found' });
    return res.json(overview);
  } catch (err) {
    return next(err);
  }
});

router.get('/profile', async (req, res, next) => {
  try {
    const profile = await col(COLLECTIONS.profiles).upsert(
      { userId: req.user.userId },
      {},
      stamp({ userId: req.user.userId, links: {}, availability: 'full_time' })
    );
    return res.json(profile);
  } catch (err) {
    return next(err);
  }
});

router.put('/profile', async (req, res, next) => {
  try {
    const body = req.body || {};
    const patch = {};

    for (const field of ['headline', 'institution', 'degree', 'branch', 'location', 'phone', 'bio']) {
      if (body[field] !== undefined) patch[field] = String(body[field]).trim().slice(0, 600);
    }

    if (body.graduationYear !== undefined) {
      const year = Number(body.graduationYear);
      patch.graduationYear = Number.isFinite(year) && year > 1950 && year < 2100 ? Math.round(year) : null;
    }

    if (body.availability !== undefined) {
      if (!AVAILABILITY.includes(body.availability)) {
        return res.status(400).json({ error: `Availability must be one of: ${AVAILABILITY.join(', ')}` });
      }
      patch.availability = body.availability;
    }

    if (body.links && typeof body.links === 'object') {
      patch.links = {
        github: String(body.links.github || '').trim(),
        linkedin: String(body.links.linkedin || '').trim(),
        portfolio: String(body.links.portfolio || '').trim()
      };
    }

    const profile = await col(COLLECTIONS.profiles).upsert(
      { userId: req.user.userId },
      { $set: touch(patch) },
      stamp({ userId: req.user.userId })
    );

    await recomputeStudent(req.user.userId);
    return res.json(profile);
  } catch (err) {
    return next(err);
  }
});

// --- Subject knowledge self-assessment -------------------------------------

router.get('/assessments', async (req, res, next) => {
  try {
    return res.json(await col(COLLECTIONS.assessments).find({ studentId: req.user.userId }));
  } catch (err) {
    return next(err);
  }
});

/**
 * Replaces the whole self-assessment set in one call - the UI edits it as a
 * single form of sliders, so a bulk PUT keeps client and server in step.
 */
router.put('/assessments', async (req, res, next) => {
  try {
    const entries = Array.isArray(req.body?.assessments) ? req.body.assessments : [];
    const studentId = req.user.userId;

    const cleaned = [];
    for (const entry of entries) {
      const slug = String(entry.skillSlug || '').toLowerCase();
      if (!SKILL_BY_SLUG.has(slug)) continue;
      const level = Math.min(10, Math.max(0, Number(entry.level) || 0));
      if (level <= 0) continue;
      cleaned.push(stamp({ studentId, skillSlug: slug, level, note: String(entry.note || '').slice(0, 240) }));
    }

    await col(COLLECTIONS.assessments).remove({ studentId });
    if (cleaned.length) await col(COLLECTIONS.assessments).insertMany(cleaned);

    const record = await recomputeStudent(studentId);
    return res.json({ assessments: cleaned, skills: record?.skills || [] });
  } catch (err) {
    return next(err);
  }
});

// --- Offers ----------------------------------------------------------------

router.get('/offers', async (req, res, next) => {
  try {
    return res.json(await col(COLLECTIONS.offers).find({ studentId: req.user.userId }, { sort: { createdAt: -1 } }));
  } catch (err) {
    return next(err);
  }
});

router.put('/offers/:id', async (req, res, next) => {
  try {
    const { response } = req.body || {};
    if (!['accepted', 'declined'].includes(response)) {
      return res.status(400).json({ error: 'Response must be accepted or declined' });
    }

    const offer = await col(COLLECTIONS.offers).findOne({ _id: req.params.id, studentId: req.user.userId });
    if (!offer) return res.status(404).json({ error: 'Offer not found' });
    if (offer.status !== 'pending') {
      return res.status(409).json({ error: `You already ${offer.status} this offer` });
    }

    const updated = await col(COLLECTIONS.offers).update(
      { _id: offer._id },
      { $set: touch({ status: response, respondedAt: new Date().toISOString() }) }
    );

    await notify(offer.recruiterId, {
      type: response === 'accepted' ? 'success' : 'info',
      title: `${req.user.name} ${response} your offer`,
      message: `${offer.role} at ${offer.company}`,
      link: `/recruiter/candidates/${req.user.userId}`
    });

    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

export default router;
