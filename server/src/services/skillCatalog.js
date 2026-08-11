/**
 * The skill taxonomy the whole platform is scored against.
 *
 * `aliases` are matched (case-insensitive, word-boundary aware) against
 * certificate titles, project stacks/descriptions and coding-platform
 * languages to attribute evidence to a skill automatically.
 */

export const SKILL_CATEGORIES = [
  { key: 'language', label: 'Programming Languages' },
  { key: 'web', label: 'Web & Mobile' },
  { key: 'data', label: 'Data & AI' },
  { key: 'core', label: 'CS Fundamentals' },
  { key: 'infra', label: 'Cloud & DevOps' },
  { key: 'security', label: 'Security' },
  { key: 'design', label: 'Design' }
];

export const SKILLS = [
  // --- Languages -----------------------------------------------------------
  { slug: 'java', name: 'Java', category: 'language', accent: '#f8a13f', codingLanguage: true,
    aliases: ['java', 'core java', 'java se', 'j2ee', 'jee', 'spring', 'spring boot', 'springboot', 'hibernate', 'jvm', 'servlet', 'jdbc', 'maven'] },
  { slug: 'python', name: 'Python', category: 'language', accent: '#4b8bbe', codingLanguage: true,
    aliases: ['python', 'py', 'django', 'flask', 'fastapi', 'pandas', 'numpy', 'pytest'] },
  { slug: 'c', name: 'C', category: 'language', accent: '#7a86b8', codingLanguage: true,
    aliases: ['c language', 'ansi c', 'embedded c', 'c programming', ' c '] },
  { slug: 'cpp', name: 'C++', category: 'language', accent: '#6f9bd1', codingLanguage: true,
    aliases: ['c++', 'cpp', 'stl', 'competitive programming c++'] },
  { slug: 'csharp', name: 'C#', category: 'language', accent: '#9b6fd1', codingLanguage: true,
    aliases: ['c#', 'csharp', '.net', 'dotnet', 'asp.net'] },
  { slug: 'javascript', name: 'JavaScript', category: 'language', accent: '#f0db4f', codingLanguage: true,
    aliases: ['javascript', 'js', 'es6', 'ecmascript', 'typescript', 'ts'] },
  { slug: 'go', name: 'Go', category: 'language', accent: '#59c9d8', codingLanguage: true,
    aliases: ['golang', 'go lang'] },
  { slug: 'rust', name: 'Rust', category: 'language', accent: '#d97757', codingLanguage: true,
    aliases: ['rust', 'cargo'] },
  { slug: 'kotlin', name: 'Kotlin', category: 'language', accent: '#a97bff', codingLanguage: true,
    aliases: ['kotlin'] },
  { slug: 'php', name: 'PHP', category: 'language', accent: '#8892bf', codingLanguage: true,
    aliases: ['php', 'laravel'] },

  // --- Web & mobile --------------------------------------------------------
  { slug: 'react', name: 'React', category: 'web', accent: '#61dafb',
    aliases: ['react', 'react.js', 'reactjs', 'next.js', 'nextjs', 'redux', 'react native'] },
  // Deliberately no bare 'node' or 'rest api': both are language-agnostic and
  // were mis-attributing Java/Python work (and DSA "linked list node") to Node.
  { slug: 'nodejs', name: 'Node.js', category: 'web', accent: '#68a063',
    aliases: ['node.js', 'nodejs', 'node js', 'express.js', 'expressjs', 'nestjs', 'npm'] },
  { slug: 'frontend', name: 'Frontend Engineering', category: 'web', accent: '#f472b6',
    aliases: ['frontend', 'front-end', 'html', 'css', 'tailwind', 'bootstrap', 'sass', 'responsive design', 'vue', 'angular', 'svelte'] },
  { slug: 'backend', name: 'Backend Engineering', category: 'web', accent: '#34d399',
    aliases: ['backend', 'back-end', 'microservices', 'api development', 'rest api', 'restful',
      'graphql', 'server side', 'message queue', 'kafka'] },
  { slug: 'mobile', name: 'Mobile Development', category: 'web', accent: '#38bdf8',
    aliases: ['android', 'ios', 'flutter', 'swift', 'jetpack compose', 'mobile app'] },

  // --- Data & AI -----------------------------------------------------------
  // codingLanguage because judges (LeetCode in particular) have real SQL
  // problem sets, so solves in SQL are direct evidence for this skill.
  { slug: 'sql', name: 'SQL & Databases', category: 'data', accent: '#e8a33d', codingLanguage: true,
    aliases: ['sql', 'mysql', 'postgres', 'postgresql', 'oracle db', 'plsql', 'rdbms', 'database management'] },
  { slug: 'mongodb', name: 'MongoDB / NoSQL', category: 'data', accent: '#4db33d',
    aliases: ['mongodb', 'mongo', 'nosql', 'mongoose', 'atlas', 'cassandra', 'redis', 'dynamodb'] },
  { slug: 'machine-learning', name: 'Machine Learning', category: 'data', accent: '#a78bfa',
    aliases: ['machine learning', 'ml', 'scikit', 'sklearn', 'regression', 'classification', 'random forest', 'xgboost', 'supervised learning'] },
  { slug: 'deep-learning', name: 'Deep Learning & AI', category: 'data', accent: '#c084fc',
    aliases: ['deep learning', 'neural network', 'tensorflow', 'pytorch', 'keras', 'cnn', 'rnn', 'transformer', 'llm', 'generative ai', 'artificial intelligence', 'nlp', 'computer vision'] },
  { slug: 'data-science', name: 'Data Science & Analytics', category: 'data', accent: '#60a5fa',
    aliases: ['data science', 'data analytics', 'data analysis', 'power bi', 'tableau', 'excel analytics', 'statistics', 'visualization', 'big data', 'hadoop', 'spark'] },

  // --- Fundamentals --------------------------------------------------------
  { slug: 'dsa', name: 'Data Structures & Algorithms', category: 'core', accent: '#fbbf24', codingCore: true,
    aliases: ['data structures', 'dsa', 'algorithms', 'algorithm', 'competitive programming', 'problem solving', 'leetcode', 'dynamic programming', 'graph theory'] },
  { slug: 'oops', name: 'OOP & System Design', category: 'core', accent: '#fb923c',
    aliases: ['object oriented', 'oop', 'oops', 'design patterns', 'system design', 'low level design', 'uml', 'software architecture'] },
  { slug: 'os-networks', name: 'OS & Networking', category: 'core', accent: '#94a3b8',
    aliases: ['operating system', 'os', 'computer network', 'networking', 'tcp', 'linux', 'unix', 'shell scripting'] },

  // --- Infra ---------------------------------------------------------------
  { slug: 'cloud', name: 'Cloud Platforms', category: 'infra', accent: '#38bdf8',
    aliases: ['aws', 'amazon web services', 'azure', 'gcp', 'google cloud', 'cloud computing', 'cloud', 'ec2', 's3', 'lambda',
      'cloud practitioner', 'solutions architect', 'serverless'] },
  { slug: 'devops', name: 'DevOps', category: 'infra', accent: '#2dd4bf',
    aliases: ['devops', 'docker', 'kubernetes', 'k8s', 'ckad', 'ci/cd', 'jenkins', 'terraform', 'github actions',
      'containerization', 'container', 'sre', 'observability'] },

  // --- Security ------------------------------------------------------------
  { slug: 'cybersecurity', name: 'Cybersecurity', category: 'security', accent: '#f87171',
    aliases: ['cyber', 'cyber security', 'cybersecurity', 'ethical hacking', 'ethical hacker', 'ceh', 'security+', 'comptia security',
      'cissp', 'penetration testing', 'pentest', 'ctf', 'capture the flag', 'vapt', 'owasp', 'network security', 'cryptography',
      'information security', 'infosec', 'soc analyst', 'red team', 'blue team', 'malware', 'threat', 'vulnerability'] },
  { slug: 'blockchain', name: 'Blockchain', category: 'security', accent: '#facc15',
    aliases: ['blockchain', 'solidity', 'ethereum', 'web3', 'smart contract'] },

  // --- Design --------------------------------------------------------------
  { slug: 'ui-ux', name: 'UI/UX Design', category: 'design', accent: '#f472b6',
    aliases: ['ui/ux', 'ui ux', 'ux', 'ux design', 'ui design', 'user experience', 'user interface', 'interaction design',
      'figma', 'wireframe', 'prototyping', 'adobe xd', 'usability', 'design sprint', 'user research', 'accessibility'] },
  { slug: 'testing', name: 'QA & Testing', category: 'design', accent: '#a3e635',
    aliases: ['testing', 'qa', 'selenium', 'junit', 'automation testing', 'manual testing', 'cypress', 'jest'] }
];

export const SKILL_BY_SLUG = new Map(SKILLS.map((s) => [s.slug, s]));

/** Role presets let a recruiter search by job family instead of one raw skill. */
export const ROLE_PRESETS = [
  { key: 'java-backend', label: 'Java Backend Engineer', weights: { java: 0.4, backend: 0.2, sql: 0.15, dsa: 0.15, oops: 0.1 } },
  { key: 'full-stack', label: 'Full Stack Developer', weights: { react: 0.25, nodejs: 0.25, javascript: 0.2, mongodb: 0.15, dsa: 0.15 } },
  { key: 'frontend', label: 'Frontend Engineer', weights: { react: 0.35, frontend: 0.3, javascript: 0.25, 'ui-ux': 0.1 } },
  { key: 'data-ml', label: 'Data / ML Engineer', weights: { 'machine-learning': 0.3, python: 0.25, 'data-science': 0.2, 'deep-learning': 0.15, sql: 0.1 } },
  { key: 'sde-dsa', label: 'SDE (DSA heavy)', weights: { dsa: 0.5, oops: 0.2, cpp: 0.15, java: 0.15 } },
  { key: 'cloud-devops', label: 'Cloud / DevOps Engineer', weights: { cloud: 0.35, devops: 0.35, 'os-networks': 0.15, python: 0.15 } },
  { key: 'security', label: 'Security Analyst', weights: { cybersecurity: 0.55, 'os-networks': 0.2, python: 0.15, 'c': 0.1 } },
  { key: 'mobile', label: 'Mobile Developer', weights: { mobile: 0.4, kotlin: 0.2, java: 0.2, 'ui-ux': 0.2 } }
];

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Alias matching that avoids the classic false positives - plain "c" must not
 * match "science", and "go" must not match "google".
 */
const aliasPattern = (alias) => {
  const trimmed = alias.trim();
  const escaped = escapeRegExp(trimmed);
  const startsWord = /^[a-z0-9]/i.test(trimmed);
  const endsWord = /[a-z0-9]$/i.test(trimmed);
  return new RegExp(`${startsWord ? '(?<![a-z0-9+#])' : ''}${escaped}${endsWord ? '(?![a-z0-9+#])' : ''}`, 'i');
};

const COMPILED = SKILLS.map((skill) => ({
  skill,
  patterns: skill.aliases.map((alias) => ({ alias, regex: aliasPattern(alias) }))
}));

/**
 * Returns every skill mentioned anywhere in the given text fragments,
 * each with the alias that triggered the match (used for the evidence trail).
 */
export function detectSkills(...fragments) {
  const haystack = fragments
    .flat()
    .filter(Boolean)
    .map((value) => (typeof value === 'string' ? value : JSON.stringify(value)))
    .join(' \n ')
    .toLowerCase();

  if (!haystack.trim()) return [];

  const hits = [];
  for (const { skill, patterns } of COMPILED) {
    const matched = patterns.find(({ regex }) => regex.test(haystack));
    if (matched) hits.push({ slug: skill.slug, name: skill.name, matchedOn: matched.alias.trim() });
  }
  return hits;
}

export function skillMeta(slug) {
  return SKILL_BY_SLUG.get(slug) || { slug, name: slug, category: 'other', accent: '#94a3b8' };
}

export function publicCatalog() {
  return {
    categories: SKILL_CATEGORIES,
    skills: SKILLS.map(({ slug, name, category, accent }) => ({ slug, name, category, accent })),
    roles: ROLE_PRESETS.map(({ key, label, weights }) => ({
      key,
      label,
      skills: Object.entries(weights).map(([slug, weight]) => ({ slug, name: skillMeta(slug).name, weight }))
    }))
  };
}
