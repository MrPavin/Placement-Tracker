import express from 'express';
import { col, COLLECTIONS, stamp, touch } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { PLATFORMS, PLATFORM_BY_KEY, fetchPlatformStats } from '../services/codingFetchers.js';
import { recomputeAllStudents } from '../services/studentService.js';
import { analyzeProfile, absoluteCodingScore } from '../services/codingAnalyzer.js';
import { SKILL_BY_SLUG } from '../services/skillCatalog.js';

const router = express.Router();
router.use(requireAuth, requireRole('student'));

const numeric = (value, max = 100000) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(max, Math.round(n));
};

function cleanStats(raw = {}) {
  return {
    solved: numeric(raw.solved),
    easy: numeric(raw.easy),
    medium: numeric(raw.medium),
    hard: numeric(raw.hard),
    rating: numeric(raw.rating, 4000),
    contests: numeric(raw.contests, 2000),
    streak: numeric(raw.streak, 3650)
  };
}

/** Languages are stored as catalog slugs so scoring can attribute them. */
function cleanLanguages(raw) {
  const list = Array.isArray(raw) ? raw : String(raw || '').split(',');
  return Array.from(new Set(
    list.map((item) => String(item).trim().toLowerCase()).filter((slug) => SKILL_BY_SLUG.has(slug))
  )).slice(0, 6);
}

router.get('/platforms', (_req, res) => {
  res.json(PLATFORMS.map(({ key, label, live }) => ({ key, label, liveFetch: live })));
});

/** Adds the analysis (problem points, detected languages) to a stored profile. */
function decorate(profile) {
  const analysis = analyzeProfile(profile);
  return {
    ...profile,
    solvedCount: analysis.solvedCount,
    problemPoints: analysis.volumePoints,
    strength: absoluteCodingScore(analysis.volumePoints),
    exact: analysis.exact,
    hardestProblems: analysis.hardestProblems,
    detectedLanguages: (profile.detail?.languages || []).slice(0, 8),
    detectedTopics: (profile.detail?.topics || []).slice(0, 8)
  };
}

router.get('/', async (req, res, next) => {
  try {
    const profiles = await col(COLLECTIONS.codingProfiles).find({ studentId: req.user.userId });
    return res.json(profiles.map(decorate));
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const platform = String(body.platform || '').toLowerCase();
    const handle = String(body.handle || '').trim();

    if (!PLATFORM_BY_KEY.has(platform)) {
      return res.status(400).json({ error: 'Pick one of the supported platforms' });
    }
    if (!handle) return res.status(400).json({ error: 'Your username on the platform is required' });

    const duplicate = await col(COLLECTIONS.codingProfiles).findOne({ studentId: req.user.userId, platform });
    if (duplicate) {
      return res.status(409).json({ error: `You already linked a ${PLATFORM_BY_KEY.get(platform).label} profile` });
    }

    const manualStats = cleanStats(body.stats);
    let stats = manualStats;
    let sync = { status: 'skipped' };
    let detail = null;

    if (body.autoSync !== false) {
      sync = await fetchPlatformStats(platform, handle);
      if (sync.status === 'ok') {
        stats = cleanStats({ ...manualStats, ...sync.stats });
        detail = sync.detail;
      }
    }

    const profile = await col(COLLECTIONS.codingProfiles).insert(stamp({
      studentId: req.user.userId,
      platform,
      handle,
      url: String(body.url || '').trim() || PLATFORM_BY_KEY.get(platform).profileUrl(handle),
      // Manual languages are only a fallback - a successful fetch detects them.
      languages: cleanLanguages(body.languages),
      stats,
      detail,
      lastSyncedAt: sync.status === 'ok' ? new Date().toISOString() : null,
      syncStatus: sync.status,
      syncMessage: sync.message || null
    }));

    // One student's new problems move everyone's standing in the batch.
    await recomputeAllStudents();
    return res.status(201).json({ ...decorate(profile), sync });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const existing = await col(COLLECTIONS.codingProfiles).findOne({
      _id: req.params.id,
      studentId: req.user.userId
    });
    if (!existing) return res.status(404).json({ error: 'Coding profile not found' });

    const body = req.body || {};
    const patch = {};
    if (body.handle !== undefined) patch.handle = String(body.handle).trim();
    if (body.url !== undefined) patch.url = String(body.url).trim();
    if (body.languages !== undefined) patch.languages = cleanLanguages(body.languages);
    if (body.stats !== undefined) patch.stats = cleanStats({ ...existing.stats, ...body.stats });

    const updated = await col(COLLECTIONS.codingProfiles).update({ _id: existing._id }, { $set: touch(patch) });
    await recomputeAllStudents();
    return res.json(decorate(updated));
  } catch (err) {
    return next(err);
  }
});

/** Pulls fresh numbers from the platform, keeping manual values as fallback. */
router.post('/:id/sync', async (req, res, next) => {
  try {
    const existing = await col(COLLECTIONS.codingProfiles).findOne({
      _id: req.params.id,
      studentId: req.user.userId
    });
    if (!existing) return res.status(404).json({ error: 'Coding profile not found' });

    const sync = await fetchPlatformStats(existing.platform, existing.handle);
    if (sync.status !== 'ok') {
      const kept = await col(COLLECTIONS.codingProfiles).update(
        { _id: existing._id },
        { $set: touch({ syncStatus: sync.status, syncMessage: sync.message || null }) }
      );
      return res.status(200).json({ ...decorate(kept || existing), sync });
    }

    const stats = cleanStats({ ...existing.stats, ...sync.stats });
    const updated = await col(COLLECTIONS.codingProfiles).update(
      { _id: existing._id },
      {
        $set: touch({
          stats,
          detail: sync.detail,
          lastSyncedAt: new Date().toISOString(),
          syncStatus: 'ok',
          syncMessage: null
        })
      }
    );

    await recomputeAllStudents();
    return res.json({ ...decorate(updated), sync });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await col(COLLECTIONS.codingProfiles).remove({
      _id: req.params.id,
      studentId: req.user.userId
    });
    if (!removed) return res.status(404).json({ error: 'Coding profile not found' });
    await recomputeAllStudents();
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
