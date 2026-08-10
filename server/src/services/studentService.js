import { col, COLLECTIONS, stamp, touch } from '../db/index.js';
import { computeSkillScores, growthTimeline, roleFit, profileCompleteness } from './scoring.js';
import { ROLE_PRESETS } from './skillCatalog.js';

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

/**
 * Scores a student and caches the result so recruiter search stays fast.
 * Call after any change to certificates / projects / coding / assessments.
 */
export async function recomputeStudent(studentId) {
  const dossier = await loadDossier(studentId);
  if (!dossier) return null;

  const scored = computeSkillScores(dossier);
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

/** Cached score record, computed on demand the first time. */
export async function getScoreRecord(studentId) {
  const cached = await col(COLLECTIONS.skillScores).findOne({ studentId });
  if (cached) return cached;
  return recomputeStudent(studentId);
}

/** Everything a recruiter sees when they open a candidate. */
export async function buildCandidateDetail(studentId, { recruiterId = null } = {}) {
  const dossier = await loadDossier(studentId);
  if (!dossier || dossier.user.role !== 'student') return null;

  const scored = computeSkillScores(dossier);
  const roles = ROLE_PRESETS.map((role) => roleFit(scored.skills, role.key)).filter(Boolean)
    .sort((a, b) => b.fit - a.fit);

  const [pipeline, offers] = await Promise.all([
    recruiterId
      ? col(COLLECTIONS.pipeline).findOne({ studentId, recruiterId })
      : Promise.resolve(null),
    col(COLLECTIONS.offers).find({ studentId }, { sort: { createdAt: -1 } })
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
    coding: scored.coding,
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

  const scored = computeSkillScores(dossier);
  const roles = ROLE_PRESETS.map((role) => roleFit(scored.skills, role.key))
    .filter(Boolean)
    .sort((a, b) => b.fit - a.fit);

  const [offers, views] = await Promise.all([
    col(COLLECTIONS.offers).find({ studentId }, { sort: { createdAt: -1 } }),
    col(COLLECTIONS.pipeline).find({ studentId })
  ]);

  return {
    skills: scored.skills,
    coding: scored.coding,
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
    suggestions: buildSuggestions({ dossier, scored, roles })
  };
}

/** Concrete, evidence-aware next steps rather than generic advice. */
function buildSuggestions({ dossier, scored, roles }) {
  const tips = [];
  const { certificates, projects, codingProfiles, profile } = dossier;

  if (!codingProfiles.length) {
    tips.push({
      tone: 'critical',
      title: 'Link a coding platform',
      body: 'DSA and language scores lean heavily on judge activity. Add LeetCode or GeeksforGeeks to unlock those points.'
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
