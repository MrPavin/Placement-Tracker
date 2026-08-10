import { config } from '../config.js';

/**
 * Pluggable coding-platform fetchers.
 *
 * Every fetcher returns a partial stats object or `null`. Whatever it returns
 * is merged over the values the student typed in, so the feature degrades
 * gracefully: no network, rate limits, or a platform without a public API all
 * simply leave the manually entered numbers in place.
 */

export const PLATFORMS = [
  { key: 'leetcode', label: 'LeetCode', profileUrl: (h) => `https://leetcode.com/u/${h}/`, live: true },
  { key: 'geeksforgeeks', label: 'GeeksforGeeks', profileUrl: (h) => `https://auth.geeksforgeeks.org/user/${h}/`, live: false },
  { key: 'hackerrank', label: 'HackerRank', profileUrl: (h) => `https://www.hackerrank.com/profile/${h}`, live: false },
  { key: 'codechef', label: 'CodeChef', profileUrl: (h) => `https://www.codechef.com/users/${h}`, live: false },
  { key: 'codeforces', label: 'Codeforces', profileUrl: (h) => `https://codeforces.com/profile/${h}`, live: true },
  { key: 'hackerearth', label: 'HackerEarth', profileUrl: (h) => `https://www.hackerearth.com/@${h}`, live: false },
  { key: 'atcoder', label: 'AtCoder', profileUrl: (h) => `https://atcoder.jp/users/${h}`, live: false },
  { key: 'github', label: 'GitHub', profileUrl: (h) => `https://github.com/${h}`, live: false },
  { key: 'kaggle', label: 'Kaggle', profileUrl: (h) => `https://www.kaggle.com/${h}`, live: false }
];

export const PLATFORM_BY_KEY = new Map(PLATFORMS.map((p) => [p.key, p]));

const TIMEOUT_MS = 6000;

async function withTimeout(promise) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await promise(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

const LEETCODE_QUERY = `
  query userStats($username: String!) {
    matchedUser(username: $username) {
      username
      submitStatsGlobal { acSubmissionNum { difficulty count } }
    }
    userContestRanking(username: $username) { attendedContestsCount rating }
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
  const ranking = json?.data?.userContestRanking;

  return {
    solved: counts.all ?? (counts.easy || 0) + (counts.medium || 0) + (counts.hard || 0),
    easy: counts.easy || 0,
    medium: counts.medium || 0,
    hard: counts.hard || 0,
    rating: ranking?.rating ? Math.round(ranking.rating) : undefined,
    contests: ranking?.attendedContestsCount || undefined
  };
}

async function fetchCodeforces(handle) {
  const [user, submissions] = await Promise.all([
    withTimeout(async (signal) => {
      const res = await fetch(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`, { signal });
      if (!res.ok) throw new Error(`Codeforces responded ${res.status}`);
      return res.json();
    }),
    withTimeout(async (signal) => {
      const res = await fetch(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=2000`, { signal });
      if (!res.ok) return { result: [] };
      return res.json();
    }).catch(() => ({ result: [] }))
  ]);

  const info = user?.result?.[0];
  if (!info) return null;

  const solvedIds = new Set(
    (submissions?.result || [])
      .filter((s) => s.verdict === 'OK')
      .map((s) => `${s.problem?.contestId}-${s.problem?.index}`)
  );

  return {
    solved: solvedIds.size || undefined,
    rating: info.rating,
    contests: undefined
  };
}

const FETCHERS = {
  leetcode: fetchLeetCode,
  codeforces: fetchCodeforces
};

/**
 * @returns {{ stats: object|null, status: 'ok'|'unsupported'|'disabled'|'failed', message?: string }}
 */
export async function fetchPlatformStats(platform, handle) {
  if (!config.enableLiveFetch) return { stats: null, status: 'disabled', message: 'Live fetch is disabled on this server' };
  const fetcher = FETCHERS[platform];
  if (!fetcher) {
    return { stats: null, status: 'unsupported', message: `${PLATFORM_BY_KEY.get(platform)?.label || platform} has no public API - stats stay as entered` };
  }
  if (!handle) return { stats: null, status: 'failed', message: 'No handle provided' };

  try {
    const stats = await fetcher(handle);
    if (!stats) return { stats: null, status: 'failed', message: 'Profile not found on that platform' };
    const cleaned = Object.fromEntries(Object.entries(stats).filter(([, v]) => v !== undefined && v !== null));
    return { stats: cleaned, status: 'ok' };
  } catch (err) {
    return { stats: null, status: 'failed', message: err.name === 'AbortError' ? 'Platform timed out' : err.message };
  }
}
