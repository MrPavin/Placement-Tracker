import { col, COLLECTIONS, stamp, touch } from '../db/index.js';
import { computeSkillScores, growthTimeline, roleFit, profileCompleteness } from './scoring.js';
import { ROLE_PRESETS, skillMeta } from './skillCatalog.js';
import { rawAchievement, absoluteCodingScore } from './codingAnalyzer.js';
import { buildCohortSnapshot, placeStudent, mapToObject } from './cohort.js';

/** Loads every raw record that feeds the scoring engine for one student. */
export async function loadDossier(studentId) {
  const [user, profile, certificates, projects, codingProfiles, assessments] = await Promise.all([
    col(COLLECTIONS.users).findOne({ _id: studentId }),
    col(COLLECTIONS.profiles).findOne({ userId: studentId }),
    col(COLLECTIONS.certificates).find({ studentId }, { sort: { issueDate: -1 } }),
    col(COLLECTIONS.projects).find({ studentId }, { sort: { createdAt: -1 } }),
    col(COLLECTIONS.codingProfiles).find({ studentId }),
    col(COLLECTIONS.assessments).find({ studentId })
  ]);

  if (!user) return null;
  return { user, profile: profile || null, certificates, projects, codingProfiles, assessments };
}

// ---------------------------------------------------------------------------
// Cohort snapshot
// ---------------------------------------------------------------------------

let cachedSnapshot = null;
let cachedAt = 0;
const SNAPSHOT_TTL_MS = 30_000;

/** Drop the cached distribution — call after anything that moves the batch. */
export function invalidateCohort() {
  cachedSnapshot = null;
  cachedAt = 0;
}

/**
 * The distribution every relative coding score is measured against, built from
 * the raw achievement figures already stored on each student's score record.
 */
export async function getCohortSnapshot({ force = false } = {}) {
  if (!force && cachedSnapshot && Date.now() - cachedAt < SNAPSHOT_TTL_MS) return cachedSnapshot;

  const records = await col(COLLECTIONS.skillScores).find({});
  cachedSnapshot = buildCohortSnapshot(records.map((record) => ({
    studentId: record.studentId,
    raw: record.codingRaw || 0,
    byLanguagePoints: record.codingLanguagePoints || {}
  })));
  cachedAt = Date.now();
  return cachedSnapshot;
}

/** Where this student sits in the batch, 1 = best. */
async function cohortRankFor(studentId, raw) {
  if (!raw) return null;
  const records = await col(COLLECTIONS.skillScores).find({});
  const better = records.filter((record) => (record.codingRaw || 0) > raw).length;
  return { rank: better + 1, of: records.filter((record) => (record.codingRaw || 0) > 0).length };
}

/**
 * Turns a student's own coding activity plus the batch distribution into the
 * shape the skill engine consumes.
 */
function buildCodingInput(achievement, snapshot) {
  const placement = placeStudent(achievement, snapshot, absoluteCodingScore);

  const byLanguage = {};
  const languageBreakdown = [];
  for (const [slug, result] of Object.entries(placement.languages)) {
    byLanguage[slug] = result.score;
    languageBreakdown.push({
      slug,
      name: skillMeta(slug).name,
      accent: skillMeta(slug).accent,
      points: Math.round((achievement.byLanguagePoints.get(slug) || 0) * 10) / 10,
      score: result.score,
      percentile: result.percentile,
      cohortSize: snapshot.byLanguage?.[slug]?.n || 0
    });
  }
  languageBreakdown.sort((a, b) => b.points - a.points);

  return {
    score: placement.overall.score,
    percentile: placement.overall.percentile,
    mode: placement.overall.mode,
    z: placement.overall.z,
    byLanguage,
    languageBreakdown,
    raw: achievement.raw,
    solvedCount: achievement.solvedCount,
    volumePoints: achievement.volumePoints,
    ratingBonus: achievement.ratingBonus,
    consistencyBonus: achievement.consistencyBonus,
    topics: achievement.topics,
    analyses: achievement.analyses,
    cohortSize: snapshot.overall?.n || 0,
    cohortAverageRaw: snapshot.overall?.meanRaw || 0
  };
}

// ---------------------------------------------------------------------------
// Recompute
// ---------------------------------------------------------------------------

/**
 * Scores a student and caches the result so recruiter search stays fast.
 * Call after any change to certificates / projects / coding / assessments.
 */
export async function recomputeStudent(studentId, snapshot = null) {
  const dossier = await loadDossier(studentId);
  if (!dossier) return null;

  const achievement = rawAchievement(dossier.codingProfiles);
  const snap = snapshot || await getCohortSnapshot();
  const coding = buildCodingInput(achievement, snap);

  const scored = computeSkillScores(dossier, { coding });
  const roles = ROLE_PRESETS.map((role) => roleFit(scored.skills, role.key)).filter(Boolean);
  const bestRole = roles.slice().sort((a, b) => b.fit - a.fit)[0] || null;

  const record = {
    studentId,
    name: dossier.user.name,
    email: dossier.user.email,
    avatarColor: dossier.user.avatarColor,
    skills: scored.skills.map(({ evidence, ...rest }) => rest),
    coding: scored.coding,
    readiness: scored.readiness,
    roles,
    bestRole,
    // Stored so the next cohort snapshot can be built without re-fetching
    // every student's raw platform data.
    codingRaw: achievement.raw,
    codingLanguagePoints: mapToObject(achievement.byLanguagePoints),
    counts: {
      certificates: dossier.certificates.length,
      projects: dossier.projects.length,
      platforms: dossier.codingProfiles.length,
      verifiedCertificates: dossier.certificates.filter((c) => c.verified).length
    },
    profile: dossier.profile,
    completeness: Math.round(profileCompleteness(dossier.profile) * 10),
    computedAt: new Date().toISOString()
  };

  await col(COLLECTIONS.skillScores).upsert({ studentId }, touch(record), stamp({ studentId }));
  return record;
}

/**
 * Rescores the whole batch. Needed whenever coding activity changes, because
 * one student's new problems move everybody else's standing.
 *
 * Two passes: the first establishes each student's raw achievement (which is
 * independent of the batch), the second scores everyone against the resulting
 * distribution.
 */
export async function recomputeAllStudents() {
  const students = await col(COLLECTIONS.users).find({ role: 'student' });
  if (!students.length) return 0;

  // Pass 1 - raw achievement only.
  for (const student of students) {
    const profiles = await col(COLLECTIONS.codingProfiles).find({ studentId: student._id });
    const achievement = rawAchievement(profiles);
    await col(COLLECTIONS.skillScores).upsert(
      { studentId: student._id },
      { $set: { codingRaw: achievement.raw, codingLanguagePoints: mapToObject(achievement.byLanguagePoints) } },
      stamp({ studentId: student._id })
    );
  }

  // Pass 2 - place everyone against the distribution those raws produce.
  invalidateCohort();
  const snapshot = await getCohortSnapshot({ force: true });
  for (const student of students) {
    await recomputeStudent(student._id, snapshot);
  }

  invalidateCohort();
  return students.length;
}

/** Cached score record, computed on demand the first time. */
export async function getScoreRecord(studentId) {
  const cached = await col(COLLECTIONS.skillScores).findOne({ studentId });
  if (cached?.skills) return cached;
  return recomputeStudent(studentId);
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

/** Everything a recruiter sees when they open a candidate. */
export async function buildCandidateDetail(studentId, { recruiterId = null } = {}) {
  const dossier = await loadDossier(studentId);
  if (!dossier || dossier.user.role !== 'student') return null;

  const achievement = rawAchievement(dossier.codingProfiles);
  const snapshot = await getCohortSnapshot();
  const coding = buildCodingInput(achievement, snapshot);

  const scored = computeSkillScores(dossier, { coding });
  const roles = ROLE_PRESETS.map((role) => roleFit(scored.skills, role.key)).filter(Boolean)
    .sort((a, b) => b.fit - a.fit);

  const [pipeline, offers, rank] = await Promise.all([
    recruiterId ? col(COLLECTIONS.pipeline).findOne({ studentId, recruiterId }) : Promise.resolve(null),
    col(COLLECTIONS.offers).find({ studentId }, { sort: { createdAt: -1 } }),
    cohortRankFor(studentId, achievement.raw)
  ]);

  return {
    id: studentId,
    name: dossier.user.name,
    email: dossier.user.email,
    avatarColor: dossier.user.avatarColor,
    joinedAt: dossier.user.createdAt,
    profile: dossier.profile,
    completeness: Math.round(profileCompleteness(dossier.profile) * 10),
    skills: scored.skills,
    coding: { ...scored.coding, cohortRank: rank },
    readiness: scored.readiness,
    roles,
    bestRole: roles[0] || null,
    certificates: dossier.certificates,
    projects: dossier.projects,
    assessments: dossier.assessments,
    timeline: growthTimeline(dossier),
    pipeline: pipeline || { stage: 'new', shortlisted: false, notes: '' },
    offers: offers.map(({ recruiterId: rid, ...rest }) => ({ ...rest, isMine: rid === recruiterId }))
  };
}

/** The student's own view of their dashboard. */
export async function buildStudentOverview(studentId) {
  const dossier = await loadDossier(studentId);
  if (!dossier) return null;

  const achievement = rawAchievement(dossier.codingProfiles);
  const snapshot = await getCohortSnapshot();
  const coding = buildCodingInput(achievement, snapshot);

  const scored = computeSkillScores(dossier, { coding });
  const roles = ROLE_PRESETS.map((role) => roleFit(scored.skills, role.key))
    .filter(Boolean)
    .sort((a, b) => b.fit - a.fit);

  const [offers, views, rank] = await Promise.all([
    col(COLLECTIONS.offers).find({ studentId }, { sort: { createdAt: -1 } }),
    col(COLLECTIONS.pipeline).find({ studentId }),
    cohortRankFor(studentId, achievement.raw)
  ]);

  return {
    skills: scored.skills,
    coding: { ...scored.coding, cohortRank: rank },
    readiness: scored.readiness,
    roles,
    bestRole: roles[0] || null,
    timeline: growthTimeline(dossier),
    counts: {
      certificates: dossier.certificates.length,
      projects: dossier.projects.length,
      platforms: dossier.codingProfiles.length,
      assessments: dossier.assessments.length
    },
    completeness: Math.round(profileCompleteness(dossier.profile) * 10),
    profile: dossier.profile,
    offers,
    recruiterInterest: {
      shortlists: views.filter((v) => v.shortlisted).length,
      inPipeline: views.filter((v) => v.stage && v.stage !== 'new').length
    },
    suggestions: buildSuggestions({ dossier, scored, roles, coding })
  };
}

/** Concrete, evidence-aware next steps rather than generic advice. */
function buildSuggestions({ dossier, scored, roles, coding }) {
  const tips = [];
  const { certificates, projects, codingProfiles, profile } = dossier;

  if (!codingProfiles.length) {
    tips.push({
      tone: 'critical',
      title: 'Link a coding platform',
      body: 'DSA and language scores are driven by judge activity. Add LeetCode or GeeksforGeeks to unlock those points.'
    });
  } else if (coding?.percentile != null && coding.percentile < 50) {
    const gap = Math.max(0, Math.round((coding.cohortAverageRaw || 0) - (coding.raw || 0)));
    tips.push({
      tone: 'warn',
      title: `You are in the ${ordinal(coding.percentile)} percentile for coding`,
      body: `Scores are ranked against your batch, where the average student has ${coding.cohortAverageRaw} problem points. You are roughly ${gap} points short of average — about ${Math.ceil(gap / 2.6)} medium problems.`
    });
  }

  if (!projects.length) {
    tips.push({
      tone: 'critical',
      title: 'Add your first project',
      body: 'Projects are the single biggest lever on applied skills like React, Node and Machine Learning.'
    });
  }

  const selfOnly = scored.skills.filter((s) => s.confidence === 'low' && s.selfRated >= 7);
  if (selfOnly.length) {
    tips.push({
      tone: 'warn',
      title: `Back up ${selfOnly.slice(0, 3).map((s) => s.name).join(', ')}`,
      body: 'You rated these highly but there is no certificate, project or platform evidence yet, so they are capped at 4/10.'
    });
  }

  const nearMiss = scored.skills.find((s) => s.score >= 6 && s.score < 8 && s.components.certificates < 3);
  if (nearMiss) {
    tips.push({
      tone: 'info',
      title: `One certification away in ${nearMiss.name}`,
      body: `Your ${nearMiss.name} score is ${nearMiss.score}/10 with no strong certification. A tier-1 certificate typically adds 1-1.5 points.`
    });
  }

  const topRole = roles[0];
  if (topRole?.missing?.length) {
    tips.push({
      tone: 'info',
      title: `Closest role: ${topRole.label} (${topRole.fit}/10)`,
      body: `Recruiters filtering for this role look for ${topRole.missing.slice(0, 3).join(', ')}. Strengthening those lifts your rank fastest.`
    });
  }

  if (profileCompleteness(profile) < 7) {
    tips.push({
      tone: 'warn',
      title: 'Complete your profile',
      body: 'Recruiters filter on graduation year, location and availability. Missing fields keep you out of those result sets.'
    });
  }

  if (certificates.some((c) => !c.verified)) {
    tips.push({
      tone: 'info',
      title: 'Add credential links',
      body: 'Certificates with a verifiable credential URL are weighted 15% higher and show a verified badge to recruiters.'
    });
  }

  return tips.slice(0, 5);
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
