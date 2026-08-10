export const initials = (name = '') => name
  .split(' ')
  .filter(Boolean)
  .slice(0, 2)
  .map((part) => part[0]?.toUpperCase())
  .join('');

export const formatDate = (value, options = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-GB', options);
};

export const relativeTime = (value) => {
  if (!value) return '';
  const diff = Date.now() - new Date(value).getTime();
  if (Number.isNaN(diff)) return '';
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value, { day: 'numeric', month: 'short' });
};

/** Score colour ramp shared by rings, meters and bars. */
export const scoreColor = (score) => {
  if (score >= 8) return 'rgb(52 211 153)';
  if (score >= 6.5) return 'rgb(129 132 250)';
  if (score >= 5) return 'rgb(251 191 36)';
  if (score >= 3) return 'rgb(251 146 60)';
  return 'rgb(251 113 133)';
};

export const scoreLabel = (score) => {
  if (score >= 9) return 'Exceptional';
  if (score >= 8) return 'Expert';
  if (score >= 6.5) return 'Strong';
  if (score >= 5) return 'Competent';
  if (score >= 3) return 'Developing';
  return 'Beginner';
};

export const CONFIDENCE_COPY = {
  high: { label: 'Verified', tone: 'badge-success', hint: 'Backed by certificates, projects and platform activity' },
  medium: { label: 'Partial evidence', tone: 'badge-warning', hint: 'Some evidence, but not across every channel' },
  low: { label: 'Self-reported', tone: 'badge-danger', hint: 'Little or no external evidence - capped at 4/10' }
};

export const AVAILABILITY_COPY = {
  internship: 'Internship',
  full_time: 'Full time',
  both: 'Internship or full time',
  not_looking: 'Not looking'
};

export const STAGE_COPY = {
  new: { label: 'New', tone: 'badge-neutral' },
  shortlisted: { label: 'Shortlisted', tone: 'badge-brand' },
  contacted: { label: 'Contacted', tone: 'badge-brand' },
  interviewing: { label: 'Interviewing', tone: 'badge-warning' },
  offer: { label: 'Offer sent', tone: 'badge-success' },
  hired: { label: 'Hired', tone: 'badge-success' },
  rejected: { label: 'Not moving forward', tone: 'badge-danger' }
};

export const PLATFORM_COPY = {
  leetcode: 'LeetCode',
  geeksforgeeks: 'GeeksforGeeks',
  hackerrank: 'HackerRank',
  codechef: 'CodeChef',
  codeforces: 'Codeforces',
  hackerearth: 'HackerEarth',
  atcoder: 'AtCoder',
  github: 'GitHub',
  kaggle: 'Kaggle'
};

export const titleCase = (value = '') => value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
