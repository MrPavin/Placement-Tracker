/**
 * ===========================================================================
 *  Coding-profile analysis
 * ===========================================================================
 *  Turns whatever a platform gives us into three things:
 *
 *    1. a point value for every problem solved,
 *    2. how those points split across programming languages,
 *    3. a single raw "achievement" figure per student.
 *
 *  The raw figure is deliberately unbounded and absolute — it depends only on
 *  what one student did, never on anyone else. Ranking against the batch is a
 *  separate step (see cohort.js), because a score that shifts when a stranger
 *  signs up cannot be cached per student.
 * ===========================================================================
 */

/**
 * The common currency across platforms: 1 point = one LeetCode Easy = one
 * Codeforces 800-rated problem. Everything else is priced relative to that.
 */
export const DIFFICULTY_POINTS = { easy: 1, medium: 2.6, hard: 5.5 };

/** Assumed difficulty mix when a platform reports only a total. */
const ASSUMED_MIX = { easy: 0.45, medium: 0.4, hard: 0.15 };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round1 = (value) => Math.round(value * 10) / 10;

/**
 * Codeforces-style numeric difficulty -> points.
 *
 * A 1600 is worth ~5 easies, a 2400 ~11. The exponent is what stops a wall of
 * trivial problems out-scoring genuine hard ones: doubling the rating is worth
 * about 4.6x the points.
 */
export function pointsForRating(rating) {
  if (!rating || rating <= 0) return DIFFICULTY_POINTS.medium; // unrated: assume mid
  return round1(clamp((rating / 800) ** 2.2, 0.3, 60));
}

export function pointsForDifficulty(difficulty) {
  return DIFFICULTY_POINTS[String(difficulty).toLowerCase()] ?? DIFFICULTY_POINTS.medium;
}

// ---------------------------------------------------------------------------
// Language normalisation
// ---------------------------------------------------------------------------

/**
 * Platform language names are inconsistent ("Python3", "GNU C++17 (64)",
 * "MS SQL Server"). Map them onto skill-catalog slugs so solved counts can
 * feed language scores directly.
 */
const LANGUAGE_RULES = [
  // Order matters: C++ and C# must be tested before bare C.
  { slug: 'cpp', test: /c\+\+|cpp/i },
  { slug: 'csharp', test: /c#|csharp|\.net|mono/i },
  { slug: 'c', test: /^(gnu\s+)?c\s*\d*$|^ansi c|^gcc/i },
  { slug: 'java', test: /^java\b(?!script)/i },
  { slug: 'javascript', test: /javascript|typescript|^node|^ts$|^js$/i },
  { slug: 'python', test: /python|pypy/i },
  { slug: 'kotlin', test: /kotlin/i },
  { slug: 'go', test: /^go(lang)?\b/i },
  { slug: 'rust', test: /rust/i },
  { slug: 'php', test: /php/i },
  { slug: 'sql', test: /sql|oracle|postgres|mysql/i }
];

/** @returns {string|null} a catalog slug, or null when we don't track it. */
export function normalizeLanguage(name) {
  const value = String(name || '').trim();
  if (!value) return null;
  const rule = LANGUAGE_RULES.find((entry) => entry.test.test(value));
  return rule ? rule.slug : null;
}

// ---------------------------------------------------------------------------
// Per-profile analysis
// ---------------------------------------------------------------------------

/**
 * Scores one linked platform profile.
 *
 * Uses the exact per-problem list when the platform exposes one (Codeforces),
 * and falls back to difficulty buckets when it does not (LeetCode).
 */
export function analyzeProfile(profile = {}) {
  const stats = profile.stats || {};
  const detail = profile.detail || {};
  const exactProblems = Array.isArray(detail.problems) ? detail.problems : [];

  let volumePoints = 0;
  let solvedCount = 0;
  const perProblem = [];
  const byLanguagePoints = new Map();

  if (exactProblems.length) {
    // --- Exact path: every problem priced by its own difficulty rating ------
    for (const problem of exactProblems) {
      const points = pointsForRating(problem.rating);
      volumePoints += points;
      solvedCount += 1;
      perProblem.push({
        id: problem.id,
        name: problem.name,
        rating: problem.rating || null,
        language: problem.language || null,
        points
      });
      const slug = normalizeLanguage(problem.language);
      if (slug) byLanguagePoints.set(slug, (byLanguagePoints.get(slug) || 0) + points);
    }
  } else {
    // --- Bucket path: price the easy/medium/hard counts ---------------------
    const easy = Number(stats.easy) || 0;
    const medium = Number(stats.medium) || 0;
    const hard = Number(stats.hard) || 0;
    const total = Number(stats.solved) || easy + medium + hard;

    if (easy + medium + hard > 0) {
      volumePoints = easy * DIFFICULTY_POINTS.easy
        + medium * DIFFICULTY_POINTS.medium
        + hard * DIFFICULTY_POINTS.hard;
      solvedCount = easy + medium + hard;
    } else if (total > 0) {
      volumePoints = total * (
        ASSUMED_MIX.easy * DIFFICULTY_POINTS.easy
        + ASSUMED_MIX.medium * DIFFICULTY_POINTS.medium
        + ASSUMED_MIX.hard * DIFFICULTY_POINTS.hard
      );
      solvedCount = total;
    }

    // Split those points across languages in proportion to how many problems
    // the student solved in each — the finest split this platform allows.
    const languages = Array.isArray(detail.languages) ? detail.languages : [];
    const languageTotal = languages.reduce((sum, entry) => sum + (entry.solved || 0), 0);
    if (languageTotal > 0) {
      for (const entry of languages) {
        const slug = normalizeLanguage(entry.name);
        if (!slug) continue;
        const share = (entry.solved || 0) / languageTotal;
        byLanguagePoints.set(slug, (byLanguagePoints.get(slug) || 0) + volumePoints * share);
      }
    }
  }

  // Languages the student declared manually, used only when the platform told
  // us nothing (GeeksforGeeks and friends).
  if (byLanguagePoints.size === 0 && Array.isArray(profile.languages) && profile.languages.length) {
    const share = volumePoints / profile.languages.length;
    for (const raw of profile.languages) {
      const slug = normalizeLanguage(raw) || String(raw).toLowerCase();
      byLanguagePoints.set(slug, (byLanguagePoints.get(slug) || 0) + share);
    }
  }

  return {
    platform: profile.platform,
    handle: profile.handle,
    solvedCount,
    volumePoints: round1(volumePoints),
    ratingStrength: contestStrength(profile.platform, stats.rating),
    rating: Number(stats.rating) || 0,
    contests: Number(stats.contests) || 0,
    streak: Number(stats.streak) || 0,
    byLanguagePoints,
    topics: (detail.topics || []).slice(0, 12),
    // The hardest few problems, for the "what have they actually solved" view.
    hardestProblems: perProblem.sort((a, b) => b.points - a.points).slice(0, 8),
    exact: exactProblems.length > 0
  };
}

/**
 * Contest rating -> 0..1, using anchors that mean the same thing on each
 * platform (roughly: 0 = novice, 0.5 = solid, 1 = national-level).
 */
function contestStrength(platform, rating) {
  const value = Number(rating) || 0;
  if (!value) return 0;
  const anchors = {
    leetcode: { floor: 1300, ceiling: 2600 },
    codeforces: { floor: 900, ceiling: 2400 },
    codechef: { floor: 1200, ceiling: 2500 },
    atcoder: { floor: 400, ceiling: 2000 }
  }[platform] || { floor: 1000, ceiling: 2400 };

  return round1(clamp((value - anchors.floor) / (anchors.ceiling - anchors.floor), 0, 1) * 100) / 100;
}

// ---------------------------------------------------------------------------
// Whole-student raw achievement
// ---------------------------------------------------------------------------

/**
 * Combines every linked profile into one absolute achievement figure.
 *
 * Volume dominates, because solving problems is the thing being measured.
 * Contest rating and consistency are bounded bonuses so that neither a single
 * good contest nor a long streak of trivial problems can carry a profile.
 */
export function rawAchievement(profiles = []) {
  const analyses = profiles.map(analyzeProfile);
  if (!analyses.length) {
    return {
      raw: 0, volumePoints: 0, solvedCount: 0, ratingBonus: 0, consistencyBonus: 0,
      byLanguagePoints: new Map(), analyses: [], topics: []
    };
  }

  const volumePoints = analyses.reduce((sum, a) => sum + a.volumePoints, 0);
  const solvedCount = analyses.reduce((sum, a) => sum + a.solvedCount, 0);

  // Best rated platform carries; a second rated platform adds a little.
  const strengths = analyses.map((a) => a.ratingStrength).sort((a, b) => b - a);
  const ratingStrength = clamp((strengths[0] || 0) + (strengths[1] || 0) * 0.25, 0, 1);
  const contestCount = analyses.reduce((sum, a) => sum + a.contests, 0);
  const ratingBonus = ratingStrength * 55 + Math.min(15, contestCount * 0.5);

  const bestStreak = Math.max(0, ...analyses.map((a) => a.streak));
  const consistencyBonus = Math.min(25, bestStreak / 4);

  const byLanguagePoints = new Map();
  for (const analysis of analyses) {
    for (const [slug, points] of analysis.byLanguagePoints) {
      byLanguagePoints.set(slug, (byLanguagePoints.get(slug) || 0) + points);
    }
  }

  const topicTally = new Map();
  for (const analysis of analyses) {
    for (const topic of analysis.topics) {
      topicTally.set(topic.name, (topicTally.get(topic.name) || 0) + (topic.solved || 0));
    }
  }

  return {
    raw: round1(volumePoints + ratingBonus + consistencyBonus),
    volumePoints: round1(volumePoints),
    solvedCount,
    ratingStrength,
    ratingBonus: round1(ratingBonus),
    consistencyBonus: round1(consistencyBonus),
    byLanguagePoints,
    topics: Array.from(topicTally, ([name, solved]) => ({ name, solved }))
      .sort((a, b) => b.solved - a.solved)
      .slice(0, 10),
    analyses
  };
}

/**
 * Absolute 0-10 fallback, used on its own for tiny cohorts and blended in for
 * mid-sized ones. Calibrated so ~2400 raw points (a very strong final-year
 * student) lands near 9.7 and ~160 (a beginner) near 2.
 */
export function absoluteCodingScore(raw) {
  if (raw <= 0) return 0;
  return round1(clamp(10 * (1 - Math.exp(-raw / 700)), 0, 10));
}
