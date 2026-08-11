import bcrypt from 'bcryptjs';
import { col, COLLECTIONS, stamp, initDb, getDb } from './index.js';
import { recomputeAllStudents } from '../services/studentService.js';
import { analyzeCertificate } from '../services/certAnalyzer.js';

/**
 * Demo dataset. Every account uses the password `password123`.
 * Runs automatically on first boot (when the users collection is empty) and
 * can be re-run explicitly with `npm run seed` in the server folder.
 */

const PASSWORD = 'password123';
const AVATARS = ['#6366f1', '#8b5cf6', '#ec4899', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#3b82f6'];

const monthsAgo = (n) => {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString();
};

const RECRUITERS = [
  { name: 'Meera Iyer', email: 'recruiter@demo.com', company: 'Northwind Technologies', title: 'Lead Technical Recruiter' },
  { name: 'Daniel Okafor', email: 'daniel@aurorasystems.com', company: 'Aurora Systems', title: 'Head of Campus Hiring' }
];

const STUDENTS = [
  {
    name: 'Arjun Menon',
    email: 'arjun@demo.com',
    profile: {
      headline: 'Backend engineer who lives in Spring Boot',
      institution: 'PSG College of Technology', degree: 'B.E. Computer Science', branch: 'CSE',
      graduationYear: 2026, location: 'Coimbatore, India', availability: 'full_time',
      bio: 'Backend-heavy final year student. I build Java services, obsess over query plans, and solve a DSA problem every morning before class.',
      links: { github: 'https://github.com/arjunmenon', linkedin: 'https://linkedin.com/in/arjunmenon', portfolio: '' }
    },
    assessments: { java: 9, sql: 8, dsa: 8, backend: 8, oops: 8, mongodb: 6, c: 5 },
    coding: [
      { platform: 'leetcode', handle: 'arjun_codes', languages: ['java', 'sql'], stats: { solved: 612, easy: 180, medium: 340, hard: 92, rating: 1893, contests: 34, streak: 121 } },
      { platform: 'geeksforgeeks', handle: 'arjunm', languages: ['java'], stats: { solved: 340, easy: 150, medium: 150, hard: 40, streak: 60 } }
    ],
    certificates: [
      { title: 'Oracle Certified Professional: Java SE 17 Developer', issuer: 'Oracle', tier: 1, issueDate: monthsAgo(7), credentialUrl: 'https://catalog-education.oracle.com/verify/OCP17' },
      { title: 'Spring Boot Microservices Specialisation', issuer: 'Coursera', issueDate: monthsAgo(14), credentialUrl: 'https://coursera.org/verify/spring-ms' },
      { title: 'Winner - 1st place, National Hackathon on Distributed Systems', issuer: 'IIT Madras', issueDate: monthsAgo(4) },
      { title: 'Database Management Systems', issuer: 'NPTEL', issueDate: monthsAgo(20), credentialUrl: 'https://nptel.ac.in/verify/dbms' }
    ],
    projects: [
      { name: 'Ledgerly - Double entry accounting API', role: 'Lead developer', stack: ['Java', 'Spring Boot', 'PostgreSQL', 'Docker'], repo: 'https://github.com/arjunmenon/ledgerly', demo: 'https://ledgerly.demo.app',
        description: 'A double entry accounting service handling 2.4k transactions per second in load tests. Built with Spring Boot, an outbox pattern for event delivery, and a partitioned Postgres schema. Includes a full audit trail and idempotent posting endpoints.',
        highlights: ['2.4k TPS sustained in load tests', 'Outbox pattern for exactly-once events'] },
      { name: 'Sentinel - SQL query analyser', role: 'Solo', stack: ['Java', 'SQL', 'MySQL'], repo: 'https://github.com/arjunmenon/sentinel',
        description: 'Parses slow query logs, explains query plans and suggests indexes. Used by two college labs to teach query optimisation.' }
    ]
  },
  {
    name: 'Priya Raghavan',
    email: 'priya@demo.com',
    profile: {
      headline: 'Full stack developer · React + Node',
      institution: 'VIT Vellore', degree: 'B.Tech Information Technology', branch: 'IT',
      graduationYear: 2026, location: 'Chennai, India', availability: 'both',
      bio: 'I ship products end to end. Three production apps with real users, and I care a lot about interface detail.',
      links: { github: 'https://github.com/priyaragh', linkedin: 'https://linkedin.com/in/priyaragh', portfolio: 'https://priya.dev' }
    },
    assessments: { react: 9, javascript: 9, nodejs: 8, mongodb: 8, frontend: 9, 'ui-ux': 7, dsa: 6, java: 5 },
    coding: [
      { platform: 'leetcode', handle: 'priyar', languages: ['javascript', 'python'], stats: { solved: 284, easy: 130, medium: 132, hard: 22, rating: 1604, contests: 18, streak: 47 } }
    ],
    certificates: [
      { title: 'Meta Front-End Developer Professional Certificate', issuer: 'Meta', tier: 1, issueDate: monthsAgo(9), credentialUrl: 'https://coursera.org/verify/meta-fe' },
      { title: 'MongoDB Associate Developer', issuer: 'MongoDB', tier: 1, issueDate: monthsAgo(5), credentialUrl: 'https://learn.mongodb.com/verify' },
      { title: 'Runner up - Smart India Hackathon 2024', issuer: 'Government of India', issueDate: monthsAgo(11) }
    ],
    projects: [
      { name: 'Reva - Campus marketplace', role: 'Lead developer', stack: ['React', 'Node.js', 'Express', 'MongoDB', 'Tailwind'], repo: 'https://github.com/priyaragh/reva', demo: 'https://reva.college',
        description: 'A marketplace for campus resale used by 1,800 students across three colleges. React frontend with optimistic updates, Node and Express API, MongoDB with aggregation pipelines for the recommendation feed, and Razorpay checkout.',
        highlights: ['1,800 monthly active students', 'Sub-200ms p95 API latency'] },
      { name: 'Palette - Design token generator', role: 'Solo', stack: ['React', 'TypeScript', 'Figma API'], repo: 'https://github.com/priyaragh/palette', demo: 'https://palette.priya.dev',
        description: 'Generates accessible colour systems from a single brand colour and pushes them straight into Figma as variables. Checks every pair against WCAG contrast ratios.' },
      { name: 'Streamline - Realtime chat', role: 'Backend', stack: ['Node.js', 'Socket.io', 'Redis'],
        description: 'Realtime chat with presence, typing indicators and message history backed by Redis streams.' }
    ]
  },
  {
    name: 'Kavya Sharma',
    email: 'kavya@demo.com',
    profile: {
      headline: 'Machine learning engineer in training',
      institution: 'IIIT Hyderabad', degree: 'B.Tech Computer Science', branch: 'CSE',
      graduationYear: 2025, location: 'Hyderabad, India', availability: 'full_time',
      bio: 'Research-leaning ML student. Two papers under review, and I like problems where the data is messy.',
      links: { github: 'https://github.com/kavyasharma', linkedin: 'https://linkedin.com/in/kavyasharma', portfolio: 'https://kavya.ml' }
    },
    assessments: { 'machine-learning': 9, python: 9, 'deep-learning': 8, 'data-science': 8, sql: 7, dsa: 7, java: 4 },
    coding: [
      { platform: 'leetcode', handle: 'kavyash', languages: ['python'], stats: { solved: 358, easy: 140, medium: 178, hard: 40, rating: 1712, contests: 22, streak: 65 } },
      { platform: 'kaggle', handle: 'kavyasharma', languages: ['python'], stats: { solved: 0, rating: 1450, contests: 9 } }
    ],
    certificates: [
      { title: 'DeepLearning.AI TensorFlow Developer', issuer: 'DeepLearning.AI', tier: 1, issueDate: monthsAgo(6), credentialUrl: 'https://coursera.org/verify/tf-dev' },
      { title: 'Machine Learning Specialisation', issuer: 'Stanford Online', tier: 1, issueDate: monthsAgo(16), credentialUrl: 'https://coursera.org/verify/ml-stanford' },
      { title: 'Winner - 1st place, Kaggle Campus Datathon', issuer: 'IIIT Hyderabad', issueDate: monthsAgo(3) },
      { title: 'Applied Data Science with Python', issuer: 'NPTEL', issueDate: monthsAgo(22), credentialUrl: 'https://nptel.ac.in/verify/adsp' }
    ],
    projects: [
      { name: 'RetinaScan - Diabetic retinopathy grading', role: 'Lead', stack: ['Python', 'PyTorch', 'Deep Learning'], repo: 'https://github.com/kavyasharma/retinascan',
        description: 'A CNN ensemble that grades diabetic retinopathy from fundus photographs at 0.91 quadratic weighted kappa on the APTOS test set. Handles class imbalance with focal loss and progressive resizing.',
        highlights: ['0.91 QWK on APTOS 2019', 'Paper under review at MICCAI workshop'] },
      { name: 'Churnlens - Retention modelling', role: 'Solo', stack: ['Python', 'scikit-learn', 'Pandas', 'SQL'], repo: 'https://github.com/kavyasharma/churnlens',
        description: 'Gradient boosted churn model with SHAP explanations served through a small FastAPI service, plus a Streamlit dashboard for the business team.' }
    ]
  },
  {
    name: 'Rahul Verma',
    email: 'rahul@demo.com',
    profile: {
      headline: 'Java developer · DSA enthusiast',
      institution: 'NIT Trichy', degree: 'B.Tech Computer Science', branch: 'CSE',
      graduationYear: 2026, location: 'Tiruchirappalli, India', availability: 'both',
      bio: 'Competitive programmer turning into a backend engineer. Knight on LeetCode, and currently learning system design.',
      links: { github: 'https://github.com/rahulverma', linkedin: '', portfolio: '' }
    },
    assessments: { java: 8, dsa: 9, cpp: 7, oops: 7, sql: 6, backend: 6 },
    coding: [
      { platform: 'leetcode', handle: 'rahul_v', languages: ['java', 'cpp'], stats: { solved: 470, easy: 150, medium: 260, hard: 60, rating: 1826, contests: 41, streak: 88 } },
      { platform: 'codechef', handle: 'rahulv', languages: ['cpp'], stats: { solved: 210, rating: 1794, contests: 28 } }
    ],
    certificates: [
      { title: 'Java Programming Masterclass', issuer: 'Udemy', issueDate: monthsAgo(13) },
      { title: 'Problem Solving (Advanced) Certificate', issuer: 'HackerRank', tier: 2, issueDate: monthsAgo(8), credentialUrl: 'https://hackerrank.com/certificates/adv-ps' },
      { title: 'Participation - ACM ICPC Regionals', issuer: 'ACM', issueDate: monthsAgo(10) }
    ],
    projects: [
      { name: 'MiniDB - A B+ tree storage engine', role: 'Solo', stack: ['Java', 'Data Structures'], repo: 'https://github.com/rahulverma/minidb',
        description: 'A teaching database engine with a B+ tree index, write ahead log and a tiny SQL subset parser. Written to understand what Postgres does under the hood.' }
    ]
  },
  {
    name: 'Ananya Desai',
    email: 'ananya@demo.com',
    profile: {
      headline: 'Cloud and DevOps · AWS certified',
      institution: 'BITS Pilani', degree: 'B.E. Computer Science', branch: 'CSE',
      graduationYear: 2025, location: 'Bengaluru, India', availability: 'full_time',
      bio: 'I automate everything. Ran the infrastructure for two college fests serving 40k requests a day on a student budget.',
      links: { github: 'https://github.com/ananyadesai', linkedin: 'https://linkedin.com/in/ananyadesai', portfolio: '' }
    },
    assessments: { cloud: 9, devops: 8, python: 7, 'os-networks': 8, backend: 6, java: 5 },
    coding: [
      { platform: 'leetcode', handle: 'ananyad', languages: ['python'], stats: { solved: 180, easy: 95, medium: 75, hard: 10, rating: 1488, contests: 11, streak: 30 } }
    ],
    certificates: [
      { title: 'AWS Certified Solutions Architect - Associate', issuer: 'Amazon Web Services', tier: 1, issueDate: monthsAgo(5), credentialUrl: 'https://aws.amazon.com/verification/SAA' },
      { title: 'Certified Kubernetes Application Developer', issuer: 'Linux Foundation', tier: 1, issueDate: monthsAgo(9), credentialUrl: 'https://training.linuxfoundation.org/verify/ckad' },
      { title: 'Docker Foundations', issuer: 'Docker', issueDate: monthsAgo(18) }
    ],
    projects: [
      { name: 'Helios - Zero downtime deploy pipeline', role: 'Lead', stack: ['Docker', 'Kubernetes', 'Terraform', 'GitHub Actions', 'Python'], repo: 'https://github.com/ananyadesai/helios',
        description: 'Blue-green deployment pipeline on EKS with Terraform-managed infrastructure and automatic rollback on error-rate regression. Cut deploy time from 22 minutes to 4.',
        highlights: ['Deploy time 22min to 4min', 'Automatic rollback on SLO breach'] },
      { name: 'Fest infra autoscaler', role: 'Solo', stack: ['AWS', 'Python', 'Terraform'],
        description: 'Handled 40k requests a day during the college fest on spot instances with a custom scale-to-zero scheduler.' }
    ]
  },
  {
    name: 'Vikram Nair',
    email: 'vikram@demo.com',
    profile: {
      headline: 'Security analyst · CTF player',
      institution: 'Amrita Vishwa Vidyapeetham', degree: 'B.Tech Cyber Security', branch: 'CSE',
      graduationYear: 2026, location: 'Kochi, India', availability: 'internship',
      bio: 'CTF regular with team h4ckd. I read a lot of CVEs and write exploit walkthroughs.',
      links: { github: 'https://github.com/vikramnair', linkedin: '', portfolio: 'https://vikram.sh' }
    },
    assessments: { cybersecurity: 9, 'os-networks': 8, python: 7, c: 7, dsa: 5 },
    coding: [
      { platform: 'hackerrank', handle: 'vikramn', languages: ['python', 'c'], stats: { solved: 140, easy: 80, medium: 50, hard: 10, streak: 25 } }
    ],
    certificates: [
      { title: 'Certified Ethical Hacker (CEH)', issuer: 'EC-Council', tier: 1, issueDate: monthsAgo(6), credentialUrl: 'https://aspen.eccouncil.org/verify' },
      { title: 'CompTIA Security+', issuer: 'CompTIA', tier: 1, issueDate: monthsAgo(15), credentialUrl: 'https://verify.comptia.org' },
      { title: 'Winner - 2nd place, InCTF National Finals', issuer: 'Amrita', issueDate: monthsAgo(4) }
    ],
    projects: [
      { name: 'Tripwire - Container escape detector', role: 'Solo', stack: ['C', 'Linux', 'Cybersecurity'], repo: 'https://github.com/vikramnair/tripwire',
        description: 'An eBPF based monitor that flags container escape attempts by watching for suspicious syscall sequences. Detected 9 of 11 techniques in the Atomic Red Team suite.' }
    ]
  },
  {
    name: 'Sneha Kulkarni',
    email: 'sneha@demo.com',
    profile: {
      headline: 'Android developer',
      institution: 'COEP Pune', degree: 'B.Tech Computer Engineering', branch: 'CSE',
      graduationYear: 2027, location: 'Pune, India', availability: 'internship',
      bio: 'Two apps on the Play Store. I like Compose and I like animations that feel right.',
      links: { github: 'https://github.com/snehak', linkedin: 'https://linkedin.com/in/snehak', portfolio: '' }
    },
    assessments: { mobile: 8, kotlin: 8, java: 7, 'ui-ux': 7, dsa: 5 },
    coding: [
      { platform: 'leetcode', handle: 'sneha_k', languages: ['java', 'kotlin'], stats: { solved: 165, easy: 90, medium: 68, hard: 7, rating: 1432, contests: 9, streak: 22 } }
    ],
    certificates: [
      { title: 'Associate Android Developer', issuer: 'Google', tier: 1, issueDate: monthsAgo(8), credentialUrl: 'https://developers.google.com/certification/verify' },
      { title: 'Jetpack Compose for Android Developers', issuer: 'Google', issueDate: monthsAgo(4) }
    ],
    projects: [
      { name: 'Nudge - Habit tracker', role: 'Solo', stack: ['Kotlin', 'Jetpack Compose', 'Android', 'Room'], repo: 'https://github.com/snehak/nudge', demo: 'https://play.google.com/store/apps/nudge',
        description: 'A habit tracker with 12k installs and a 4.6 rating. Offline first with Room, widget support, and a streak engine that survives timezone changes.',
        highlights: ['12k installs, 4.6 stars'] },
      { name: 'Transit - Live bus tracker', role: 'Lead', stack: ['Kotlin', 'Android', 'Java'],
        description: 'Crowdsourced live bus positions for Pune city routes, built during a 36 hour hackathon and later polished.' }
    ]
  },
  {
    name: 'Aditya Bose',
    email: 'aditya@demo.com',
    profile: {
      headline: 'Second year, learning Java and DSA',
      institution: 'Jadavpur University', degree: 'B.E. Information Technology', branch: 'IT',
      graduationYear: 2028, location: 'Kolkata, India', availability: 'internship',
      bio: 'Early in my journey. Grinding DSA daily and building small Java projects to learn.',
      links: { github: 'https://github.com/adityabose', linkedin: '', portfolio: '' }
    },
    assessments: { java: 7, c: 6, dsa: 6, oops: 5 },
    coding: [
      { platform: 'leetcode', handle: 'aditya_b', languages: ['java'], stats: { solved: 96, easy: 62, medium: 32, hard: 2, rating: 1290, contests: 6, streak: 18 } }
    ],
    certificates: [
      { title: 'Programming in Java', issuer: 'NPTEL', issueDate: monthsAgo(6), credentialUrl: 'https://nptel.ac.in/verify/java' },
      { title: 'Participation - Inter college coding contest', issuer: 'Jadavpur University', issueDate: monthsAgo(2) }
    ],
    projects: [
      { name: 'Library manager', role: 'Solo', stack: ['Java', 'MySQL'], repo: 'https://github.com/adityabose/library',
        description: 'A console library management system with JDBC persistence, built to learn OOP and SQL joins.' }
    ]
  },
  {
    name: 'Fatima Sheikh',
    email: 'fatima@demo.com',
    profile: {
      headline: 'Data analyst · SQL and dashboards',
      institution: 'Delhi Technological University', degree: 'B.Tech Mathematics and Computing', branch: 'MC',
      graduationYear: 2026, location: 'New Delhi, India', availability: 'both',
      bio: 'I turn messy spreadsheets into decisions. Interned at a fintech doing risk reporting.',
      links: { github: 'https://github.com/fatimasheikh', linkedin: 'https://linkedin.com/in/fatimasheikh', portfolio: '' }
    },
    assessments: { 'data-science': 8, sql: 9, python: 7, 'machine-learning': 6, mongodb: 5 },
    coding: [
      { platform: 'leetcode', handle: 'fatima_s', languages: ['python', 'sql'], stats: { solved: 210, easy: 120, medium: 80, hard: 10, rating: 1521, contests: 14, streak: 40 } }
    ],
    certificates: [
      { title: 'Google Data Analytics Professional Certificate', issuer: 'Google', tier: 1, issueDate: monthsAgo(10), credentialUrl: 'https://coursera.org/verify/gda' },
      { title: 'Microsoft Certified: Power BI Data Analyst Associate', issuer: 'Microsoft', tier: 1, issueDate: monthsAgo(3), credentialUrl: 'https://learn.microsoft.com/verify' },
      { title: 'SQL (Advanced) Certificate', issuer: 'HackerRank', tier: 2, issueDate: monthsAgo(7), credentialUrl: 'https://hackerrank.com/certificates/sql-adv' }
    ],
    projects: [
      { name: 'Riskboard - Credit risk dashboard', role: 'Lead', stack: ['SQL', 'Power BI', 'Python', 'Data Analysis'], repo: 'https://github.com/fatimasheikh/riskboard',
        description: 'A credit risk dashboard replacing a 40 tab spreadsheet at my internship. Star schema in Postgres, incremental refresh, and cohort level default curves the risk team now uses weekly.',
        highlights: ['Replaced a 40 tab spreadsheet', 'Weekly use by the risk team'] }
    ]
  },
  {
    name: 'Rohan Gupta',
    email: 'rohan@demo.com',
    profile: {
      headline: 'Enterprise Java · Spring and microservices',
      institution: 'Manipal Institute of Technology', degree: 'B.Tech Computer Science', branch: 'CSE',
      graduationYear: 2025, location: 'Bengaluru, India', availability: 'full_time',
      bio: 'Six month internship writing Spring services for a logistics platform. Comfortable with Kafka and Postgres.',
      links: { github: 'https://github.com/rohangupta', linkedin: 'https://linkedin.com/in/rohangupta', portfolio: '' }
    },
    assessments: { java: 9, backend: 8, sql: 7, oops: 8, devops: 5, dsa: 6, mongodb: 6 },
    coding: [
      { platform: 'leetcode', handle: 'rohan_g', languages: ['java'], stats: { solved: 320, easy: 140, medium: 150, hard: 30, rating: 1655, contests: 20, streak: 55 } }
    ],
    certificates: [
      { title: 'Oracle Certified Associate: Java SE 11 Programmer', issuer: 'Oracle', tier: 1, issueDate: monthsAgo(19), credentialUrl: 'https://catalog-education.oracle.com/verify/OCA11' },
      { title: 'Spring Framework Certified Professional', issuer: 'VMware', tier: 2, issueDate: monthsAgo(6), credentialUrl: 'https://vmware.com/verify/spring' },
      { title: 'Participation - Hack the Mountains', issuer: 'MIT Manipal', issueDate: monthsAgo(12) }
    ],
    projects: [
      { name: 'Freightline - Shipment tracking service', role: 'Backend developer', stack: ['Java', 'Spring Boot', 'Kafka', 'PostgreSQL'], repo: 'https://github.com/rohangupta/freightline',
        description: 'Event driven shipment tracking with Kafka topics per carrier, an idempotent consumer design and a Postgres read model. Built during my internship and open sourced with permission.',
        highlights: ['Handles 90k events/day'] },
      { name: 'Inventory microservice kit', role: 'Solo', stack: ['Java', 'Spring Boot', 'MongoDB', 'Docker'],
        description: 'A reference microservice with health checks, tracing, and contract tests, used as a template by my college club.' }
    ]
  },
  {
    name: 'Ishita Rao',
    email: 'ishita@demo.com',
    profile: {
      headline: 'Product designer who codes',
      institution: 'NID Bengaluru', degree: 'B.Des Interaction Design', branch: 'Design',
      graduationYear: 2026, location: 'Bengaluru, India', availability: 'both',
      bio: 'Interaction designer with a front-end habit. I prototype in code because static mockups lie.',
      links: { github: 'https://github.com/ishitarao', linkedin: 'https://linkedin.com/in/ishitarao', portfolio: 'https://ishita.design' }
    },
    assessments: { 'ui-ux': 9, frontend: 7, react: 6, javascript: 6 },
    coding: [],
    certificates: [
      { title: 'Google UX Design Professional Certificate', issuer: 'Google', tier: 1, issueDate: monthsAgo(11), credentialUrl: 'https://coursera.org/verify/gux' },
      { title: 'Winner - 1st place, National Design Sprint', issuer: 'NID', issueDate: monthsAgo(5) }
    ],
    projects: [
      { name: 'Clarity - Health records redesign', role: 'Lead designer', stack: ['Figma', 'React', 'Prototyping'], demo: 'https://ishita.design/clarity',
        description: 'A full redesign of a hospital records interface, tested with 14 nurses. Cut the median time to find a patient allergy from 47 seconds to 9.',
        highlights: ['47s to 9s on the key task', 'Tested with 14 clinicians'] }
    ]
  },
  {
    name: 'Nikhil Reddy',
    email: 'nikhil@demo.com',
    profile: {
      headline: 'Third year CSE, exploring web development',
      institution: 'SRM University', degree: 'B.Tech Computer Science', branch: 'CSE',
      graduationYear: 2027, location: 'Chennai, India', availability: 'internship',
      bio: 'Learning React and Node. Looking for my first internship.',
      links: { github: 'https://github.com/nikhilreddy', linkedin: '', portfolio: '' }
    },
    // Rates himself highly but has almost no evidence - shows the 4/10 cap.
    assessments: { react: 9, javascript: 8, java: 8, nodejs: 8, python: 7 },
    coding: [],
    certificates: [
      { title: 'Participation - Web development workshop', issuer: 'SRM University', issueDate: monthsAgo(3) }
    ],
    projects: []
  }
];

const LANGUAGE_DISPLAY = {
  java: 'Java', python: 'Python3', cpp: 'C++', c: 'C', javascript: 'JavaScript',
  csharp: 'C#', kotlin: 'Kotlin', go: 'Go', rust: 'Rust', php: 'PHP', sql: 'MySQL'
};

/**
 * Builds the per-language solved split a real platform fetch would return.
 * The primary language takes the bulk of the solves, as it does in practice.
 */
function synthesizeDetail(profile, stats) {
  const languages = profile.languages || [];
  if (!languages.length) return null;

  const total = stats.solved || 0;
  const weights = languages.map((_, index) => (index === 0 ? 0.72 : 0.28 / (languages.length - 1)));

  return {
    languages: languages.map((slug, index) => ({
      name: LANGUAGE_DISPLAY[slug] || slug,
      solved: Math.max(1, Math.round(total * weights[index]))
    })),
    topics: [],
    problems: []
  };
}

async function seedAll() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  for (const [index, recruiter] of RECRUITERS.entries()) {
    await col(COLLECTIONS.users).insert(stamp({
      name: recruiter.name,
      email: recruiter.email,
      passwordHash,
      role: 'recruiter',
      company: recruiter.company,
      title: recruiter.title,
      avatarColor: AVATARS[index % AVATARS.length]
    }));
  }

  for (const [index, student] of STUDENTS.entries()) {
    const user = await col(COLLECTIONS.users).insert(stamp({
      name: student.name,
      email: student.email,
      passwordHash,
      role: 'student',
      avatarColor: AVATARS[(index + 2) % AVATARS.length]
    }));

    await col(COLLECTIONS.profiles).insert(stamp({ userId: user._id, phone: '', ...student.profile }));

    for (const [skillSlug, level] of Object.entries(student.assessments || {})) {
      await col(COLLECTIONS.assessments).insert(stamp({ studentId: user._id, skillSlug, level, note: '' }));
    }

    for (const profile of student.coding || []) {
      const stats = { solved: 0, easy: 0, medium: 0, hard: 0, rating: 0, contests: 0, streak: 0, ...profile.stats };
      await col(COLLECTIONS.codingProfiles).insert(stamp({
        studentId: user._id,
        platform: profile.platform,
        handle: profile.handle,
        url: '',
        languages: profile.languages || [],
        stats,
        // Mirrors the shape a live fetch returns, so the demo exercises the
        // same auto-detection path real profiles do.
        detail: synthesizeDetail(profile, stats),
        lastSyncedAt: null,
        syncStatus: 'manual',
        syncMessage: null
      }));
    }

    for (const certificate of student.certificates || []) {
      const analysis = analyzeCertificate(certificate);
      await col(COLLECTIONS.certificates).insert(stamp({
        studentId: user._id,
        title: certificate.title,
        issuer: certificate.issuer,
        description: certificate.description || '',
        category: certificate.category || analysis.category,
        position: (certificate.category || analysis.category) === 'winner' ? (certificate.position ?? analysis.position ?? 1) : null,
        tier: certificate.tier ?? analysis.tier,
        skills: certificate.skills || analysis.skills,
        issueDate: certificate.issueDate,
        credentialId: '',
        credentialUrl: certificate.credentialUrl || '',
        filePath: null,
        fileName: null,
        fileSize: null,
        verified: Boolean(certificate.credentialUrl),
        analysis
      }));
    }

    for (const project of student.projects || []) {
      await col(COLLECTIONS.projects).insert(stamp({
        studentId: user._id,
        name: project.name,
        description: project.description || '',
        role: project.role || '',
        stack: project.stack || [],
        highlights: project.highlights || [],
        repo: project.repo || '',
        demo: project.demo || '',
        teamSize: project.teamSize || 1,
        detectedSkills: []
      }));
    }
  }

  // Scored in one pass at the end: coding scores are ranked against the batch,
  // so nobody can be placed until every student exists.
  await recomputeAllStudents();

  console.log(`[seed] created ${RECRUITERS.length} recruiters and ${STUDENTS.length} students (password: ${PASSWORD})`);
}

/** Seeds only when the database is empty, so real data is never overwritten. */
export async function ensureSeed() {
  const existing = await col(COLLECTIONS.users).count({});
  if (existing > 0) return false;
  console.log('[seed] empty database detected - loading demo data');
  await seedAll();
  return true;
}

/** `npm run seed` - wipes and reloads the demo data. */
async function runStandalone() {
  await initDb();
  for (const name of Object.values(COLLECTIONS)) {
    await col(name).drop();
  }
  await seedAll();
  await getDb().close?.();
  console.log('[seed] done');
  process.exit(0);
}

const invokedDirectly = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('db/seed.js');
if (invokedDirectly) {
  runStandalone().catch((err) => {
    console.error('[seed] failed:', err);
    process.exit(1);
  });
}
