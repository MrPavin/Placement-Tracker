import express from 'express';
import { col, COLLECTIONS, stamp, touch } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { recomputeStudent, buildCandidateDetail, getScoreRecord } from '../services/studentService.js';
import { SKILL_BY_SLUG, ROLE_PRESETS, skillMeta } from '../services/skillCatalog.js';
import { notify } from '../services/notify.js';

const router = express.Router();
router.use(requireAuth, requireRole('recruiter'));

const PIPELINE_STAGES = ['new', 'shortlisted', 'contacted', 'interviewing', 'offer', 'hired', 'rejected'];

/**
 * Score records are cached per student; this makes sure every student has one
 * before a search runs (new sign-ups, or a fresh JSON store).
 */
async function allScoreRecords() {
  const [students, cached] = await Promise.all([
    col(COLLECTIONS.users).find({ role: 'student' }),
    col(COLLECTIONS.skillScores).find({})
  ]);

  const byStudent = new Map(cached.map((record) => [record.studentId, record]));
  const missing = students.filter((student) => !byStudent.has(student._id));

  for (const student of missing) {
    const record = await recomputeStudent(student._id);
    if (record) byStudent.set(student._id, record);
  }

  // Drop cached rows whose user was deleted.
  const liveIds = new Set(students.map((s) => s._id));
  return Array.from(byStudent.values()).filter((record) => liveIds.has(record.studentId));
}

/**
 * Category based talent search.
 *
 * `skill=java` ranks every student by their Java score, highest first, which
 * is the core recruiter workflow. `role=java-backend` ranks by a weighted
 * multi-skill fit instead. Both accept the same filters.
 */
router.get('/search', async (req, res, next) => {
  try {
    const {
      skill,
      role,
      min = 0,
      availability,
      graduationYear,
      location,
      institution,
      q,
      confidence,
      sort = 'score',
      limit = 60
    } = req.query;

    if (skill && !SKILL_BY_SLUG.has(String(skill).toLowerCase())) {
      return res.status(400).json({ error: `Unknown skill "${skill}"` });
    }
    if (role && !ROLE_PRESETS.some((preset) => preset.key === role)) {
      return res.status(400).json({ error: `Unknown role "${role}"` });
    }

    const skillSlug = skill ? String(skill).toLowerCase() : null;
    const minScore = Math.max(0, Math.min(10, Number(min) || 0));
    const [pipelineRows, records] = await Promise.all([
      col(COLLECTIONS.pipeline).find({ recruiterId: req.user.userId }),
      allScoreRecords()
    ]);
    const pipelineByStudent = new Map(pipelineRows.map((row) => [row.studentId, row]));

    const results = [];

    for (const record of records) {
      const skills = record.skills || [];
      const matched = skillSlug ? skills.find((s) => s.slug === skillSlug) : null;
      const roleFitEntry = role ? (record.roles || []).find((r) => r.key === role) : null;

      // Ranking value: the searched skill, the role fit, or overall readiness.
      let rank;
      if (skillSlug) rank = matched?.score ?? 0;
      else if (role) rank = roleFitEntry?.fit ?? 0;
      else rank = (record.readiness?.overall || 0) / 10;

      if (rank < minScore) continue;
      if (skillSlug && !matched) continue;
      // A zero role fit means no evidence in any of the role's skills - that
      // is not a match, it is just an empty row.
      if (role && rank <= 0) continue;
      if (confidence && matched && matched.confidence !== confidence) continue;

      const profile = record.profile || {};
      if (availability && availability !== 'any') {
        const value = profile.availability || 'full_time';
        if (value !== availability && value !== 'both') continue;
      }
      if (graduationYear && String(profile.graduationYear || '') !== String(graduationYear)) continue;
      if (location && !String(profile.location || '').toLowerCase().includes(String(location).toLowerCase())) continue;
      if (institution && !String(profile.institution || '').toLowerCase().includes(String(institution).toLowerCase())) continue;
      if (q) {
        const haystack = [record.name, record.email, profile.headline, profile.institution, profile.degree,
          ...skills.map((s) => s.name)].join(' ').toLowerCase();
        if (!haystack.includes(String(q).toLowerCase())) continue;
      }

      const pipeline = pipelineByStudent.get(record.studentId);

      results.push({
        id: record.studentId,
        name: record.name,
        email: record.email,
        avatarColor: record.avatarColor,
        rank: Math.round(rank * 10) / 10,
        matchedSkill: matched
          ? {
              slug: matched.slug,
              name: matched.name,
              score: matched.score,
              confidence: matched.confidence,
              accent: matched.accent,
              components: matched.components
            }
          : null,
        roleFit: roleFitEntry || null,
        topSkills: skills.slice(0, 5).map(({ slug, name, score, accent, confidence: c }) => ({ slug, name, score, accent, confidence: c })),
        readiness: record.readiness,
        coding: { strength: record.coding?.strength || 0, platforms: (record.coding?.platforms || []).map((p) => p.platform) },
        counts: record.counts,
        bestRole: record.bestRole ? { key: record.bestRole.key, label: record.bestRole.label, fit: record.bestRole.fit } : null,
        profile: {
          headline: profile.headline || '',
          institution: profile.institution || '',
          degree: profile.degree || '',
          branch: profile.branch || '',
          graduationYear: profile.graduationYear || null,
          location: profile.location || '',
          availability: profile.availability || 'full_time'
        },
        pipeline: pipeline ? { stage: pipeline.stage, shortlisted: !!pipeline.shortlisted } : { stage: 'new', shortlisted: false }
      });
    }

    const sorters = {
      score: (a, b) => b.rank - a.rank,
      readiness: (a, b) => (b.readiness?.overall || 0) - (a.readiness?.overall || 0),
      coding: (a, b) => b.coding.strength - a.coding.strength,
      evidence: (a, b) => (b.counts?.certificates + b.counts?.projects) - (a.counts?.certificates + a.counts?.projects),
      name: (a, b) => a.name.localeCompare(b.name),
      graduation: (a, b) => (a.profile.graduationYear || 9999) - (b.profile.graduationYear || 9999)
    };
    results.sort(sorters[sort] || sorters.score);

    const capped = results.slice(0, Math.min(200, Number(limit) || 60));

    return res.json({
      query: {
        skill: skillSlug,
        skillName: skillSlug ? skillMeta(skillSlug).name : null,
        role: role || null,
        roleLabel: role ? ROLE_PRESETS.find((p) => p.key === role)?.label : null,
        min: minScore,
        sort
      },
      total: results.length,
      poolSize: records.length,
      distribution: buildDistribution(results),
      candidates: capped
    });
  } catch (err) {
    return next(err);
  }
});

/** Score histogram so the recruiter can see how the shortlist thins out. */
function buildDistribution(results) {
  const buckets = [
    { label: '9-10', min: 9, count: 0 },
    { label: '8-9', min: 8, count: 0 },
    { label: '7-8', min: 7, count: 0 },
    { label: '6-7', min: 6, count: 0 },
    { label: '4-6', min: 4, count: 0 },
    { label: '0-4', min: 0, count: 0 }
  ];
  for (const result of results) {
    const bucket = buckets.find((b) => result.rank >= b.min);
    if (bucket) bucket.count += 1;
  }
  return buckets.reverse();
}

router.get('/overview', async (req, res, next) => {
  try {
    const [records, pipelineRows, offers] = await Promise.all([
      allScoreRecords(),
      col(COLLECTIONS.pipeline).find({ recruiterId: req.user.userId }),
      col(COLLECTIONS.offers).find({ recruiterId: req.user.userId }, { sort: { createdAt: -1 } })
    ]);

    // Which skills the current talent pool is actually strong in.
    const skillTally = new Map();
    for (const record of records) {
      for (const skill of record.skills || []) {
        const entry = skillTally.get(skill.slug) || { slug: skill.slug, name: skill.name, accent: skill.accent, strong: 0, total: 0, sum: 0 };
        entry.total += 1;
        entry.sum += skill.score;
        if (skill.score >= 7) entry.strong += 1;
        skillTally.set(skill.slug, entry);
      }
    }

    const topSkills = Array.from(skillTally.values())
      .map((entry) => ({ ...entry, average: Math.round((entry.sum / entry.total) * 10) / 10 }))
      .sort((a, b) => b.strong - a.strong || b.average - a.average)
      .slice(0, 8);

    const stageCounts = Object.fromEntries(PIPELINE_STAGES.map((stage) => [stage, 0]));
    for (const row of pipelineRows) stageCounts[row.stage] = (stageCounts[row.stage] || 0) + 1;

    const byStudent = new Map(records.map((r) => [r.studentId, r]));
    const spotlight = records
      .slice()
      .sort((a, b) => (b.readiness?.overall || 0) - (a.readiness?.overall || 0))
      .slice(0, 5)
      .map((record) => ({
        id: record.studentId,
        name: record.name,
        avatarColor: record.avatarColor,
        readiness: record.readiness?.overall || 0,
        headline: record.profile?.headline || record.bestRole?.label || 'Student',
        topSkills: (record.skills || []).slice(0, 3).map(({ name, score, accent }) => ({ name, score, accent }))
      }));

    return res.json({
      poolSize: records.length,
      placementReady: records.filter((r) => (r.readiness?.overall || 0) >= 80).length,
      averageReadiness: records.length
        ? Math.round(records.reduce((sum, r) => sum + (r.readiness?.overall || 0), 0) / records.length)
        : 0,
      shortlisted: pipelineRows.filter((row) => row.shortlisted).length,
      stageCounts,
      topSkills,
      spotlight,
      offers: offers.slice(0, 8).map((offer) => ({
        ...offer,
        student: byStudent.get(offer.studentId)
          ? { name: byStudent.get(offer.studentId).name, avatarColor: byStudent.get(offer.studentId).avatarColor }
          : null
      })),
      roles: ROLE_PRESETS.map(({ key, label }) => ({ key, label }))
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/candidates/:id', async (req, res, next) => {
  try {
    const detail = await buildCandidateDetail(req.params.id, { recruiterId: req.user.userId });
    if (!detail) return res.status(404).json({ error: 'Candidate not found' });
    return res.json(detail);
  } catch (err) {
    return next(err);
  }
});

/** Side-by-side comparison of up to 4 candidates. */
router.post('/compare', async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.slice(0, 4) : [];
    if (ids.length < 2) return res.status(400).json({ error: 'Pick at least two candidates to compare' });

    const records = (await Promise.all(ids.map((id) => getScoreRecord(id)))).filter(Boolean);
    const skillUnion = new Set();
    records.forEach((record) => (record.skills || []).forEach((skill) => skillUnion.add(skill.slug)));

    const rows = Array.from(skillUnion).map((slug) => ({
      slug,
      name: skillMeta(slug).name,
      accent: skillMeta(slug).accent,
      scores: records.map((record) => (record.skills || []).find((s) => s.slug === slug)?.score ?? 0)
    })).sort((a, b) => Math.max(...b.scores) - Math.max(...a.scores));

    return res.json({
      candidates: records.map((record) => ({
        id: record.studentId,
        name: record.name,
        avatarColor: record.avatarColor,
        readiness: record.readiness,
        counts: record.counts,
        bestRole: record.bestRole
      })),
      rows
    });
  } catch (err) {
    return next(err);
  }
});

async function upsertPipeline(recruiterId, studentId, patch) {
  return col(COLLECTIONS.pipeline).upsert(
    { recruiterId, studentId },
    { $set: touch(patch) },
    stamp({ recruiterId, studentId, stage: 'new', shortlisted: false, notes: '' })
  );
}

router.post('/candidates/:id/shortlist', async (req, res, next) => {
  try {
    const student = await col(COLLECTIONS.users).findOne({ _id: req.params.id, role: 'student' });
    if (!student) return res.status(404).json({ error: 'Candidate not found' });

    const shortlisted = req.body?.shortlisted !== false;
    const row = await upsertPipeline(req.user.userId, student._id, {
      shortlisted,
      stage: shortlisted ? 'shortlisted' : 'new'
    });

    if (shortlisted) {
      await notify(student._id, {
        type: 'info',
        title: 'A recruiter shortlisted you',
        message: `${req.user.name}${req.user.company ? ` from ${req.user.company}` : ''} added you to their shortlist.`,
        link: '/student'
      });
    }

    return res.json(row);
  } catch (err) {
    return next(err);
  }
});

router.put('/candidates/:id/pipeline', async (req, res, next) => {
  try {
    const { stage, notes } = req.body || {};
    if (stage && !PIPELINE_STAGES.includes(stage)) {
      return res.status(400).json({ error: `Stage must be one of: ${PIPELINE_STAGES.join(', ')}` });
    }

    const student = await col(COLLECTIONS.users).findOne({ _id: req.params.id, role: 'student' });
    if (!student) return res.status(404).json({ error: 'Candidate not found' });

    const patch = {};
    if (stage) patch.stage = stage;
    if (notes !== undefined) patch.notes = String(notes).slice(0, 2000);
    if (stage === 'shortlisted') patch.shortlisted = true;

    const row = await upsertPipeline(req.user.userId, student._id, patch);

    if (stage === 'interviewing' || stage === 'contacted') {
      await notify(student._id, {
        type: 'info',
        title: stage === 'contacted' ? 'A recruiter wants to connect' : 'You moved to the interview stage',
        message: `${req.user.name}${req.user.company ? ` · ${req.user.company}` : ''}`,
        link: '/student'
      });
    }

    return res.json(row);
  } catch (err) {
    return next(err);
  }
});

/** The hire action: records an offer, moves the pipeline, notifies the student. */
router.post('/candidates/:id/hire', async (req, res, next) => {
  try {
    const student = await col(COLLECTIONS.users).findOne({ _id: req.params.id, role: 'student' });
    if (!student) return res.status(404).json({ error: 'Candidate not found' });

    const body = req.body || {};
    const role = String(body.role || '').trim();
    if (!role) return res.status(400).json({ error: 'The role you are hiring for is required' });

    const existing = await col(COLLECTIONS.offers).findOne({
      recruiterId: req.user.userId,
      studentId: student._id,
      status: 'pending'
    });
    if (existing) return res.status(409).json({ error: 'You already have a pending offer with this candidate' });

    const recruiter = await col(COLLECTIONS.users).findOne({ _id: req.user.userId });

    const offer = await col(COLLECTIONS.offers).insert(stamp({
      recruiterId: req.user.userId,
      recruiterName: recruiter?.name || req.user.name,
      studentId: student._id,
      studentName: student.name,
      company: String(body.company || recruiter?.company || '').trim() || 'Company',
      role,
      employmentType: ['internship', 'full_time', 'contract'].includes(body.employmentType) ? body.employmentType : 'full_time',
      location: String(body.location || '').trim(),
      ctc: String(body.ctc || '').trim(),
      startDate: body.startDate ? new Date(body.startDate).toISOString() : null,
      message: String(body.message || '').trim().slice(0, 1500),
      status: 'pending'
    }));

    await upsertPipeline(req.user.userId, student._id, { stage: 'offer', shortlisted: true });

    await notify(student._id, {
      type: 'success',
      title: `You have an offer from ${offer.company}`,
      message: `${offer.role}${offer.ctc ? ` · ${offer.ctc}` : ''}${offer.location ? ` · ${offer.location}` : ''}`,
      link: '/student/offers'
    });

    return res.status(201).json(offer);
  } catch (err) {
    return next(err);
  }
});

router.get('/pipeline', async (req, res, next) => {
  try {
    const rows = await col(COLLECTIONS.pipeline).find({ recruiterId: req.user.userId }, { sort: { updatedAt: -1 } });
    const records = await Promise.all(rows.map((row) => getScoreRecord(row.studentId)));

    const candidates = rows.map((row, index) => {
      const record = records[index];
      if (!record) return null;
      return {
        id: row.studentId,
        stage: row.stage,
        shortlisted: !!row.shortlisted,
        notes: row.notes || '',
        updatedAt: row.updatedAt,
        name: record.name,
        email: record.email,
        avatarColor: record.avatarColor,
        readiness: record.readiness,
        topSkills: (record.skills || []).slice(0, 4).map(({ name, score, accent }) => ({ name, score, accent })),
        profile: record.profile || {}
      };
    }).filter(Boolean);

    return res.json({
      stages: PIPELINE_STAGES,
      candidates,
      byStage: Object.fromEntries(
        PIPELINE_STAGES.map((stage) => [stage, candidates.filter((c) => c.stage === stage)])
      )
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/offers', async (req, res, next) => {
  try {
    return res.json(await col(COLLECTIONS.offers).find({ recruiterId: req.user.userId }, { sort: { createdAt: -1 } }));
  } catch (err) {
    return next(err);
  }
});

export default router;
