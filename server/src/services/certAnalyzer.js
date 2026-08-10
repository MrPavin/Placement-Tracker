import { detectSkills } from './skillCatalog.js';

/**
 * Lightweight "AI" pass over an uploaded certificate: works out what kind of
 * achievement it is, how much weight the issuer deserves, and which skills it
 * evidences. Deterministic keyword analysis - no external model required.
 */

const TIER_1_ISSUERS = [
  'aws', 'amazon web services', 'google', 'microsoft', 'oracle', 'ibm', 'cisco',
  'red hat', 'meta', 'nvidia', 'iit', 'nit', 'nptel', 'isro', 'stanford',
  'deeplearning.ai', 'ec-council', 'comptia', 'salesforce', 'databricks'
];

const TIER_2_ISSUERS = [
  'coursera', 'edx', 'udacity', 'hackerrank', 'linkedin learning', 'great learning',
  'simplilearn', 'infosys', 'tcs', 'wipro', 'accenture', 'cognizant', 'internshala', 'codecademy'
];

const POSITION_PATTERNS = [
  { position: 1, regex: /\b(1st|first)\s*(place|prize|position|rank)|\bwinner\b|\bchampion\b|\bgold\s*medal\b/i },
  { position: 2, regex: /\b(2nd|second)\s*(place|prize|position|rank)|\brunner[-\s]?up\b|\bsilver\s*medal\b/i },
  { position: 3, regex: /\b(3rd|third)\s*(place|prize|position|rank)|\bbronze\s*medal\b/i }
];

const PARTICIPATION = /\bparticipat(ion|ed|ing)\b|\battend(ed|ance)\b|\bworkshop\b|\bwebinar\b|\bseminar\b/i;

export function analyzeCertificate({ title = '', issuer = '', description = '' } = {}) {
  const haystack = `${title} ${issuer} ${description}`;

  let category = 'certification';
  let position = null;

  const winner = POSITION_PATTERNS.find(({ regex }) => regex.test(haystack));
  if (winner) {
    category = 'winner';
    position = winner.position;
  } else if (/\bhackathon\b|\bcontest\b|\bcompetition\b/i.test(haystack) && PARTICIPATION.test(haystack)) {
    category = 'participation';
  } else if (PARTICIPATION.test(haystack)) {
    category = 'participation';
  }

  const issuerLower = issuer.toLowerCase();
  let tier = 3;
  if (TIER_1_ISSUERS.some((name) => issuerLower.includes(name))) tier = 1;
  else if (TIER_2_ISSUERS.some((name) => issuerLower.includes(name))) tier = 2;
  else if (/\buniversity\b|\bcollege\b|\binstitute\b/i.test(issuer)) tier = 2;

  if (/\bprofessional\b|\bassociate\b|\bexpert\b|\bspecialist\b|\bcertified\b/i.test(haystack) && tier === 3) {
    tier = 2;
  }

  const detected = detectSkills(title, issuer, description);

  return {
    category,
    position,
    tier,
    skills: detected.map((hit) => hit.slug),
    matchedOn: detected.map((hit) => hit.matchedOn),
    subject: detected[0]?.name || 'General',
    confidence: detected.length ? (tier === 1 ? 'high' : 'medium') : 'low'
  };
}
