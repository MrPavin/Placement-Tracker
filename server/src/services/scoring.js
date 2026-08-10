import { SKILLS, skillMeta, detectSkills, ROLE_PRESETS } from './skillCatalog.js';

/**
 * ===========================================================================
 *  The 10-point skill engine
 * ===========================================================================
 *  Every skill a student can claim is scored out of 10 from four independent
 *  channels of evidence:
 *
 *    platform      - competitive/practice profiles (LeetCode, GfG, ...)
 *    projects      - shipped work that uses the skill
 *    certificates  - certifications, contest wins, participation
 *    self          - the student's own subject-knowledge rating
 *
 *  Channels the skill cannot possibly be evidenced by are dropped entirely
 *  (you cannot prove UX design on a judge site). Channels that *could* apply
 *  but are empty forfeit half their weight and hand the other half to the
 *  channels that do have data - so breadth of evidence still wins, without
 *  crushing a strong practitioner who simply never collected a certificate.
 *
 *  A student with no external evidence at all is capped at 4/10 no matter
 *  what they rate themselves, and flagged `low` confidence.
 * ===========================================================================
 */

const SELF_ONLY_CAP = 4;

/** Share of an empty channel's weight that is handed to the evidenced ones. */
const EMPTY_CHANNEL_REDISTRIBUTION = 0.5;

const CHANNEL_WEIGHTS = {
  // DSA / OOP style fundamentals: practice platforms carry the most signal.
  core: { platform: 0.45, projects: 0.2, certificates: 0.12, self: 0.23 },
  // Programming languages: balanced between practice and shipped work.
  language: { platform: 0.34, projects: 0.28, certificates: 0.18, self: 0.2 },
  // Everything else cannot be proven on a judge site.
  applied: { projects: 0.44, certificates: 0.3, self: 0.26 }
};

const CERTIFICATE_POINTS = {
  winner_1: 6,
  winner_2: 4.5,
  winner_3: 3.5,
  winner: 4,
  certification: 3,
  participation: 0.8
};

const TIER_MULTIPLIER = { 1: 1.35, 2: 1, 3: 0.7 };

/** Smooth diminishing returns: lots of evidence keeps helping, but less each time. */
const saturate = (points, scale) => (points <= 0 ? 0 : 10 * (1 - Math.exp(-points / scale)));

const clamp = (value, min = 0, max = 10) => Math.min(max, Math.max(min, value));
const round1 = (value) => Math.round(value * 10) / 10;

function monthsSince(date) {
  if (!date) return 24;
  const then = new Date(date).getTime();
  if (Number.isNaN(then)) return 24;
  return Math.max(0, (Date.now() - then) / (1000 * 60 * 60 * 24 * 30.44));
}

function recencyFactor(date) {
  const months = monthsSince(date);
  if (months <= 12) return 1;
  if (months <= 24) return 0.92;
  if (months <= 36) return 0.85;
  return 0.75;
}

// ---------------------------------------------------------------------------
// Coding platforms
// ---------------------------------------------------------------------------

/** Converts one platform's raw stats into a 0-10 practice strength. */
export function platformStrength(stats = {}) {
  const easy = Number(stats.easy) || 0;
  const medium = Number(stats.medium) || 0;
  const hard = Number(stats.hard) || 0;
  const solved = Number(stats.solved) || easy + medium + hard;

  // If only a total was supplied, assume a typical 45/40/15 difficulty mix.
  const weighted = easy + medium + hard > 0
    ? easy * 1 + medium * 2.6 + hard * 5.5
    : solved * (0.45 * 1 + 0.4 * 2.6 + 0.15 * 5.5);

  const rating = Number(stats.rating) || 0;
  let contestBonus = 0;
  if (rating >= 2100) contestBonus = 22;
  else if (rating >= 1800) contestBonus = 16;
  else if (rating >= 1500) contestBonus = 10;
  else if (rating >= 1200) contestBonus = 5;
  contestBonus += Math.min(6, (Number(stats.contests) || 0) * 0.4);

  const streakBonus = Math.min(6, (Number(stats.streak) || 0) / 10);

  const strength = weighted / 20 + contestBonus / 3 + streakBonus;
  return clamp(saturate(strength, 30));
}

/** Combines several platforms: the best one, plus a bonus for a proven second. */
function combinedPlatformStrength(codingProfiles = []) {
  const strengths = codingProfiles
    .map((p) => ({ profile: p, strength: platformStrength(p.stats) }))
    .sort((a, b) => b.strength - a.strength);
  if (!strengths.length) return { value: 0, breakdown: [] };
  const [best, second] = strengths;
  const value = clamp(best.strength + (second ? second.strength * 0.3 : 0));
  return { value, breakdown: strengths };
}

/** Languages a student actually practises on judges, as skill slugs. */
function platformLanguages(codingProfiles = []) {
  const byLanguage = new Map();
  for (const profile of codingProfiles) {
    const languages = Array.isArray(profile.languages) ? profile.languages : [];
    languages.forEach((language, index) => {
      const [detected] = detectSkills(language);
      const slug = detected?.slug || String(language).toLowerCase();
      const weight = index === 0 ? 1 : 0.82;
      byLanguage.set(slug, Math.max(byLanguage.get(slug) || 0, weight));
    });
  }
  return byLanguage;
}

// ---------------------------------------------------------------------------
// Evidence attribution
// ---------------------------------------------------------------------------

/** Skills a certificate proves, with a relevance weight (primary vs mentioned). */
function certificateSkills(certificate) {
  const tagged = (certificate.skills || []).map((slug) => String(slug).toLowerCase());
  const detected = detectSkills(certificate.title, certificate.issuer, certificate.description);
  const map = new Map();
  detected.forEach((hit) => map.set(hit.slug, 0.6));
  tagged.forEach((slug) => map.set(slug, 1));
  return map;
}

function projectSkills(project) {
  const stack = (project.stack || []).map((item) => String(item));
  const map = new Map();
  detectSkills(project.description, project.name, project.highlights).forEach((hit) => map.set(hit.slug, 0.45));
  stack.forEach((item) => {
    detectSkills(item).forEach((hit) => map.set(hit.slug, 1));
  });
  return map;
}

function certificateChannel(certificates, slug) {
  let points = 0;
  const evidence = [];
  for (const certificate of certificates) {
    const relevance = certificateSkills(certificate).get(slug);
    if (!relevance) continue;

    const key = certificate.category === 'winner' && certificate.position
      ? `winner_${certificate.position}`
      : certificate.category || 'certification';
    const base = CERTIFICATE_POINTS[key] ?? CERTIFICATE_POINTS.certification;
    const gained = base
      * (TIER_MULTIPLIER[certificate.tier] ?? 1)
      * recencyFactor(certificate.issueDate)
      * (certificate.verified ? 1.15 : 1)
      * relevance;

    points += gained;
    evidence.push({
      type: 'certificate',
      label: certificate.title,
      detail: `${certificate.issuer || 'Unknown issuer'} · ${labelForCategory(certificate)}`,
      weight: round1(gained),
      verified: !!certificate.verified,
      date: certificate.issueDate
    });
  }
  return { score: clamp(saturate(points, 6)), evidence, hasData: evidence.length > 0 };
}

function projectChannel(projects, slug) {
  let points = 0;
  const evidence = [];
  for (const project of projects) {
    const relevance = projectSkills(project).get(slug);
    if (!relevance) continue;

    let gained = 2.2;
    if (project.repo) gained += 0.9;
    if (project.demo) gained += 0.7;
    gained += Math.min(1, String(project.description || '').length / 280);
    if (/lead|owner|solo|architect/i.test(project.role || '')) gained += 0.4;
    gained *= relevance;

    points += gained;
    evidence.push({
      type: 'project',
      label: project.name,
      detail: (project.stack || []).slice(0, 4).join(' · ') || project.role || 'Project',
      weight: round1(gained),
      verified: !!project.repo,
      date: project.updatedAt || project.createdAt
    });
  }
  return { score: clamp(saturate(points, 5.5)), evidence, hasData: evidence.length > 0 };
}

function labelForCategory(certificate) {
  if (certificate.category === 'winner') {
    const suffix = { 1: '1st place', 2: '2nd place', 3: '3rd place' }[certificate.position];
    return suffix ? `Winner · ${suffix}` : 'Winner';
  }
  if (certificate.category === 'participation') return 'Participation';
  return `Certification · Tier ${certificate.tier || 2}`;
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

/**
 * Scores every skill the student has any evidence or claim for.
 * @returns {{ skills: Array, readiness: object, coding: object }}
 */
export function computeSkillScores({
  certificates = [],
  projects = [],
  codingProfiles = [],
  assessments = [],
  profile = null
} = {}) {
  const selfBySlug = new Map(
    assessments.map((a) => [String(a.skillSlug).toLowerCase(), clamp(Number(a.level) || 0)])
  );

  const platform = combinedPlatformStrength(codingProfiles);
  const languages = platformLanguages(codingProfiles);

  // Which skills are worth scoring at all: anything claimed or evidenced.
  const relevantSlugs = new Set(selfBySlug.keys());
  certificates.forEach((c) => certificateSkills(c).forEach((_, slug) => relevantSlugs.add(slug)));
  projects.forEach((p) => projectSkills(p).forEach((_, slug) => relevantSlugs.add(slug)));
  languages.forEach((_, slug) => relevantSlugs.add(slug));
  if (codingProfiles.length) {
    relevantSlugs.add('dsa');
    relevantSlugs.add('oops');
  }

  const skills = [];

  for (const slug of relevantSlugs) {
    const meta = skillMeta(slug);
    if (!SKILLS.some((s) => s.slug === slug)) continue; // ignore unknown free text

    const self = selfBySlug.get(slug) ?? 0;
    const certs = certificateChannel(certificates, slug);
    const built = projectChannel(projects, slug);

    // Decide which channels apply to this skill.
    let weights;
    let platformScore = 0;
    let platformEvidence = [];
    let platformApplies = false;

    if (meta.codingCore) {
      platformApplies = true;
      platformScore = platform.value;
      weights = { ...CHANNEL_WEIGHTS.core };
    } else if (meta.codingLanguage && languages.has(slug)) {
      platformApplies = true;
      platformScore = clamp(platform.value * languages.get(slug));
      weights = { ...CHANNEL_WEIGHTS.language };
    } else {
      // Either an applied skill, or a language the student never practises on
      // a judge - the platform channel is dropped rather than counted as zero.
      weights = { ...CHANNEL_WEIGHTS.applied };
    }

    if (platformApplies) {
      platformEvidence = platform.breakdown
        .filter((entry) => meta.codingCore || (entry.profile.languages || []).some((l) => detectSkills(l)[0]?.slug === slug))
        .map((entry) => ({
          type: 'platform',
          label: `${prettyPlatform(entry.profile.platform)} · ${entry.profile.handle}`,
          detail: describeStats(entry.profile.stats),
          weight: round1(entry.strength),
          verified: !!entry.profile.lastSyncedAt,
          date: entry.profile.lastSyncedAt || entry.profile.updatedAt
        }));
    }

    const channels = [
      ...(platformApplies
        ? [{ key: 'platform', weight: weights.platform, score: platformScore, hasData: platformScore > 0 }]
        : []),
      { key: 'projects', weight: weights.projects, score: built.score, hasData: built.hasData },
      { key: 'certificates', weight: weights.certificates, score: certs.score, hasData: certs.hasData },
      { key: 'self', weight: weights.self, score: self, hasData: selfBySlug.has(slug) }
    ];

    const external = channels.filter((channel) => channel.key !== 'self');
    const externalWeightWithData = external.reduce((sum, c) => sum + (c.hasData ? c.weight : 0), 0);
    const hasExternalEvidence = externalWeightWithData > 0;

    let score;
    if (!hasExternalEvidence) {
      // A claim with nothing behind it: capped, and flagged low confidence.
      score = Math.min(SELF_ONLY_CAP, self * 0.4);
    } else {
      const totalWeight = channels.reduce((sum, c) => sum + c.weight, 0);
      const evidencedWeight = channels.reduce((sum, c) => sum + (c.hasData ? c.weight : 0), 0);
      const forfeited = (totalWeight - evidencedWeight) * EMPTY_CHANNEL_REDISTRIBUTION;

      score = channels.reduce((sum, channel) => {
        if (!channel.hasData) return sum;
        const share = evidencedWeight ? channel.weight / evidencedWeight : 0;
        return sum + (channel.weight + forfeited * share) * channel.score;
      }, 0) / totalWeight;
    }

    const externalShare = hasExternalEvidence
      ? externalWeightWithData / external.reduce((sum, c) => sum + c.weight, 0)
      : 0;

    const confidence = !hasExternalEvidence ? 'low' : externalShare >= 0.62 ? 'high' : externalShare >= 0.32 ? 'medium' : 'low';

    const channelScores = {
      platform: platformApplies ? platformScore : null,
      projects: built.score,
      certificates: certs.score,
      self
    };

    const evidence = [...platformEvidence, ...built.evidence, ...certs.evidence]
      .sort((a, b) => b.weight - a.weight);

    skills.push({
      slug,
      name: meta.name,
      category: meta.category,
      accent: meta.accent,
      score: round1(clamp(score)),
      confidence,
      selfRated: selfBySlug.has(slug) ? self : null,
      components: {
        platform: channelScores.platform === null ? null : round1(channelScores.platform),
        projects: round1(channelScores.projects),
        certificates: round1(channelScores.certificates),
        self: round1(self)
      },
      weights: platformApplies ? weights : { ...weights, platform: null },
      evidenceCount: evidence.length,
      evidence: evidence.slice(0, 8)
    });
  }

  skills.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  return {
    skills,
    coding: {
      strength: round1(platform.value),
      platforms: platform.breakdown.map(({ profile, strength }) => ({
        platform: profile.platform,
        handle: profile.handle,
        url: profile.url,
        strength: round1(strength),
        stats: profile.stats || {},
        languages: profile.languages || [],
        lastSyncedAt: profile.lastSyncedAt || null
      }))
    },
    readiness: computeReadiness({ skills, platform: platform.value, certificates, projects, profile })
  };
}

function prettyPlatform(key) {
  return {
    leetcode: 'LeetCode',
    geeksforgeeks: 'GeeksforGeeks',
    hackerrank: 'HackerRank',
    codechef: 'CodeChef',
    codeforces: 'Codeforces',
    hackerearth: 'HackerEarth',
    atcoder: 'AtCoder',
    github: 'GitHub',
    kaggle: 'Kaggle'
  }[key] || key;
}

function describeStats(stats = {}) {
  const parts = [];
  if (stats.solved) parts.push(`${stats.solved} solved`);
  if (stats.hard) parts.push(`${stats.hard} hard`);
  if (stats.rating) parts.push(`rating ${stats.rating}`);
  if (stats.contests) parts.push(`${stats.contests} contests`);
  if (stats.streak) parts.push(`${stats.streak}d streak`);
  return parts.join(' · ') || 'No stats yet';
}

// ---------------------------------------------------------------------------
// Placement readiness (0-100)
// ---------------------------------------------------------------------------

export function profileCompleteness(profile) {
  if (!profile) return 0;
  const fields = ['headline', 'institution', 'degree', 'branch', 'graduationYear', 'location', 'bio', 'phone'];
  const filled = fields.filter((field) => {
    const value = profile[field];
    return value !== undefined && value !== null && String(value).trim() !== '';
  }).length;
  const links = profile.links || {};
  const linkCount = ['github', 'linkedin', 'portfolio'].filter((key) => links[key]).length;
  return clamp(((filled / fields.length) * 8 + (linkCount / 3) * 2), 0, 10);
}

function computeReadiness({ skills, platform, certificates, projects, profile }) {
  const top = skills.slice(0, 3);
  const topAverage = top.length ? top.reduce((sum, s) => sum + s.score, 0) / top.length : 0;
  const breadth = saturate(skills.filter((s) => s.score >= 5).length, 4);
  const evidenceVolume = saturate(certificates.length * 1.1 + projects.length * 1.4, 5);
  const completeness = profileCompleteness(profile);

  const components = {
    topSkills: round1(topAverage),
    coding: round1(platform),
    breadth: round1(breadth),
    evidence: round1(evidenceVolume),
    profile: round1(completeness)
  };

  const overall = Math.round(
    (0.35 * topAverage + 0.2 * platform + 0.15 * breadth + 0.15 * evidenceVolume + 0.15 * completeness) * 10
  );

  return { overall: Math.min(100, overall), components, band: readinessBand(overall) };
}

function readinessBand(score) {
  if (score >= 80) return 'Placement ready';
  if (score >= 60) return 'Nearly there';
  if (score >= 40) return 'Building up';
  return 'Getting started';
}

// ---------------------------------------------------------------------------
// Role fit
// ---------------------------------------------------------------------------

/** Weighted fit of a scored skill set against a role preset, 0-10. */
export function roleFit(skills, roleKey) {
  const role = ROLE_PRESETS.find((r) => r.key === roleKey);
  if (!role) return null;
  const bySlug = new Map(skills.map((s) => [s.slug, s]));
  let total = 0;
  const breakdown = [];
  let missing = [];

  for (const [slug, weight] of Object.entries(role.weights)) {
    const skill = bySlug.get(slug);
    const score = skill?.score || 0;
    total += weight * score;
    breakdown.push({ slug, name: skillMeta(slug).name, weight, score });
    if (!skill || skill.score < 4) missing.push(skillMeta(slug).name);
  }

  return { key: role.key, label: role.label, fit: round1(clamp(total)), breakdown, missing };
}

/**
 * Recomputes readiness at month boundaries using only the evidence that
 * existed then, so the growth chart reflects real history rather than noise.
 */
export function growthTimeline({ certificates = [], projects = [], codingProfiles = [], assessments = [], profile = null }, months = 6) {
  const points = [];
  const now = new Date();

  for (let i = months - 1; i >= 0; i -= 1) {
    const cutoff = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59);
    const cutoffTime = cutoff.getTime();

    const before = (item, field) => {
      const raw = item[field] || item.createdAt;
      const time = raw ? new Date(raw).getTime() : 0;
      return !time || time <= cutoffTime;
    };

    const snapshot = computeSkillScores({
      certificates: certificates.filter((c) => before(c, 'issueDate')),
      projects: projects.filter((p) => before(p, 'createdAt')),
      codingProfiles: i === 0 ? codingProfiles : codingProfiles.map(decayStats(i)),
      assessments,
      profile
    });

    points.push({
      label: cutoff.toLocaleString('en', { month: 'short' }),
      readiness: snapshot.readiness.overall,
      coding: snapshot.coding.strength
    });
  }
  return points;
}

/** Approximates past practice volume by walking the solved counts back. */
const decayStats = (monthsBack) => (profile) => {
  const factor = Math.max(0.25, 1 - monthsBack * 0.11);
  const stats = profile.stats || {};
  return {
    ...profile,
    stats: {
      ...stats,
      solved: Math.round((stats.solved || 0) * factor),
      easy: Math.round((stats.easy || 0) * factor),
      medium: Math.round((stats.medium || 0) * factor),
      hard: Math.round((stats.hard || 0) * factor),
      rating: Math.round((stats.rating || 0) * Math.max(0.7, factor)),
      contests: Math.round((stats.contests || 0) * factor)
    }
  };
};
