import { config } from '../config.js';

/**
 * Pluggable coding-platform fetchers.
 *
 * Each fetcher returns a normalised "detail" object describing what the
 * student has actually done — how many problems, at what difficulty, in which
 * languages, on which topics — or `null`. Whatever comes back is merged over
 * the values the student typed in, so the feature degrades gracefully: no
 * network, rate limits, or a platform without a public API all simply leave
 * the manually entered numbers in place.
 *
 * Shape returned by a successful fetch:
 * {
 *   stats:     { solved, easy, medium, hard, rating, contests, streak },
 *   languages: [{ name, solved }],          // auto-detected, raw platform names
 *   topics:    [{ name, solved }],
 *   problems:  [{ id, name, rating, difficulty, language, solvedAt }],
 *   meta:      { globalRank, topPercentage, totalActiveDays }
 * }
 */

export const PLATFORMS = [
  { key: 'leetcode', label: 'LeetCode', profileUrl: (h) => `https://leetcode.com/u/${h}/`, live: true },
  { key: 'codeforces', label: 'Codeforces', profileUrl: (h) => `https://codeforces.com/profile/${h}`, live: true },
  { key: 'geeksforgeeks', label: 'GeeksforGeeks', profileUrl: (h) => `https://auth.geeksforgeeks.org/user/${h}/`, live: false },
  { key: 'hackerrank', label: 'HackerRank', profileUrl: (h) => `https://www.hackerrank.com/profile/${h}`, live: false },
  { key: 'codechef', label: 'CodeChef', profileUrl: (h) => `https://www.codechef.com/users/${h}`, live: false },
  { key: 'hackerearth', label: 'HackerEarth', profileUrl: (h) => `https://www.hackerearth.com/@${h}`, live: false },
  { key: 'atcoder', label: 'AtCoder', profileUrl: (h) => `https://atcoder.jp/users/${h}`, live: false },
  { key: 'github', label: 'GitHub', profileUrl: (h) => `https://github.com/${h}`, live: false },
  { key: 'kaggle', label: 'Kaggle', profileUrl: (h) => `https://www.kaggle.com/${h}`, live: false }
];

export const PLATFORM_BY_KEY = new Map(PLATFORMS.map((p) => [p.key, p]));

const TIMEOUT_MS = 8000;

async function withTimeout(run) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// LeetCode
// ---------------------------------------------------------------------------

/**
 * `languageProblemCount` and `tagProblemCounts` are what make automatic
 * language and topic detection possible — the student never types them.
 */
const LEETCODE_QUERY = `
  query userProfile($username: String!) {
    matchedUser(username: $username) {
      username
      profile { ranking }
      submitStatsGlobal { acSubmissionNum { difficulty count } }
      languageProblemCount { languageName problemsSolved }
      tagProblemCounts {
        advanced { tagName problemsSolved }
        intermediate { tagName problemsSolved }
        fundamental { tagName problemsSolved }
      }
      userCalendar { streak totalActiveDays }
    }
    userContestRanking(username: $username) {
      attendedContestsCount
      rating
      globalRanking
      topPercentage
    }
  }
`;

async function fetchLeetCode(handle) {
  const json = await withTimeout(async (signal) => {
    const res = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com' },
      body: JSON.stringify({ query: LEETCODE_QUERY, variables: { username: handle } }),
      signal
    });
    if (!res.ok) throw new Error(`LeetCode responded ${res.status}`);
    return res.json();
  });

  const user = json?.data?.matchedUser;
  if (!user) return null;

  const counts = Object.fromEntries(
    (user.submitStatsGlobal?.acSubmissionNum || []).map((row) => [row.difficulty.toLowerCase(), row.count])
  );
  const contest = json?.data?.userContestRanking;
  const tags = user.tagProblemCounts || {};

  return {
    stats: {
      solved: counts.all ?? (counts.easy || 0) + (counts.medium || 0) + (counts.hard || 0),
      easy: counts.easy || 0,
      medium: counts.medium || 0,
      hard: counts.hard || 0,
      rating: contest?.rating ? Math.round(contest.rating) : undefined,
      contests: contest?.attendedContestsCount || undefined,
      streak: user.userCalendar?.streak || undefined
    },
    languages: (user.languageProblemCount || [])
      .filter((row) => row.problemsSolved > 0)
      .map((row) => ({ name: row.languageName, solved: row.problemsSolved })),
    topics: [...(tags.fundamental || []), ...(tags.intermediate || []), ...(tags.advanced || [])]
      .filter((row) => row.problemsSolved > 0)
      .map((row) => ({ name: row.tagName, solved: row.problemsSolved })),
    // LeetCode does not expose the per-problem solved list publicly, so the
    // difficulty buckets above are the finest granularity available here.
    problems: [],
    meta: {
      globalRank: user.profile?.ranking || null,
      topPercentage: contest?.topPercentage ?? null,
      totalActiveDays: user.userCalendar?.totalActiveDays || null
    }
  };
}

// ---------------------------------------------------------------------------
// Codeforces
// ---------------------------------------------------------------------------

/**
 * Codeforces is the richest source: every accepted submission carries the
 * problem's own difficulty rating and the language it was solved in, so both
 * per-problem scoring and language attribution are exact rather than inferred.
 */
async function fetchCodeforces(handle) {
  const [info, status] = await Promise.all([
    withTimeout(async (signal) => {
      const res = await fetch(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`, { signal });
      if (!res.ok) throw new Error(`Codeforces responded ${res.status}`);
      return res.json();
    }),
    withTimeout(async (signal) => {
      const res = await fetch(
        `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=5000`,
        { signal }
      );
      if (!res.ok) return { result: [] };
      return res.json();
    }).catch(() => ({ result: [] }))
  ]);

  const user = info?.result?.[0];
  if (!user) return null;

  // Keep the first accepted submission per problem — that is the solve.
  const solvedById = new Map();
  const languageTally = new Map();
  const topicTally = new Map();

  for (const submission of status?.result || []) {
    if (submission.verdict !== 'OK') continue;
    const problem = submission.problem || {};
    const id = `${problem.contestId ?? 'x'}-${problem.index ?? '?'}`;
    if (solvedById.has(id)) continue;

    const language = normalizeCodeforcesLanguage(submission.programmingLanguage);
    solvedById.set(id, {
      id,
      name: problem.name || id,
      rating: problem.rating || null,
      language,
      solvedAt: submission.creationTimeSeconds ? new Date(submission.creationTimeSeconds * 1000).toISOString() : null
    });

    languageTally.set(language, (languageTally.get(language) || 0) + 1);
    for (const tag of problem.tags || []) topicTally.set(tag, (topicTally.get(tag) || 0) + 1);
  }

  const problems = Array.from(solvedById.values());

  // Map Codeforces problem ratings onto easy/medium/hard so every platform
  // reports the same three buckets.
  const buckets = problems.reduce((acc, problem) => {
    const rating = problem.rating || 0;
    if (!rating) acc.unrated += 1;
    else if (rating <= 1200) acc.easy += 1;
    else if (rating <= 1800) acc.medium += 1;
    else acc.hard += 1;
    return acc;
  }, { easy: 0, medium: 0, hard: 0, unrated: 0 });

  return {
    stats: {
      solved: problems.length || undefined,
      easy: buckets.easy,
      medium: buckets.medium,
      hard: buckets.hard,
      rating: user.rating,
      contests: undefined
    },
    languages: Array.from(languageTally, ([name, solved]) => ({ name, solved })).sort((a, b) => b.solved - a.solved),
    topics: Array.from(topicTally, ([name, solved]) => ({ name, solved })).sort((a, b) => b.solved - a.solved).slice(0, 20),
    problems,
    meta: { globalRank: user.rank || null, maxRating: user.maxRating || null, unratedSolved: buckets.unrated }
  };
}

/** "GNU C++17 (64)" -> "C++", "Java 11" -> "Java", "Python 3" -> "Python". */
function normalizeCodeforcesLanguage(raw = '') {
  const value = String(raw);
  if (/c\+\+|gnu g\+\+/i.test(value)) return 'C++';
  if (/\bjava\b/i.test(value) && !/javascript/i.test(value)) return 'Java';
  if (/python|pypy/i.test(value)) return 'Python';
  if (/kotlin/i.test(value)) return 'Kotlin';
  if (/c#|mono|\.net/i.test(value)) return 'C#';
  if (/javascript|node/i.test(value)) return 'JavaScript';
  if (/\bgo\b/i.test(value)) return 'Go';
  if (/rust/i.test(value)) return 'Rust';
  if (/\bphp\b/i.test(value)) return 'PHP';
  if (/ruby/i.test(value)) return 'Ruby';
  if (/\bgnu c\b|^gcc|\bc11\b/i.test(value)) return 'C';
  return value.split(/[\s(]/)[0] || 'Unknown';
}

const FETCHERS = {
  leetcode: fetchLeetCode,
  codeforces: fetchCodeforces
};

/**
 * @returns {{ detail: object|null, stats: object|null, status: 'ok'|'unsupported'|'disabled'|'failed', message?: string }}
 */
export async function fetchPlatformStats(platform, handle) {
  if (!config.enableLiveFetch) {
    return { detail: null, stats: null, status: 'disabled', message: 'Live fetch is disabled on this server' };
  }
  const fetcher = FETCHERS[platform];
  if (!fetcher) {
    const label = PLATFORM_BY_KEY.get(platform)?.label || platform;
    return { detail: null, stats: null, status: 'unsupported', message: `${label} has no public API - stats stay as entered` };
  }
  if (!handle) return { detail: null, stats: null, status: 'failed', message: 'No handle provided' };

  try {
    const detail = await fetcher(handle);
    if (!detail) return { detail: null, stats: null, status: 'failed', message: 'Profile not found on that platform' };

    const stats = Object.fromEntries(
      Object.entries(detail.stats || {}).filter(([, value]) => value !== undefined && value !== null)
    );
    return { detail, stats, status: 'ok' };
  } catch (err) {
    return {
      detail: null,
      stats: null,
      status: 'failed',
      message: err.name === 'AbortError' ? 'Platform timed out' : err.message
    };
  }
}
