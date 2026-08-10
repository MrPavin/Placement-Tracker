/**
 * End-to-end API tests: signs up real accounts and walks the full lifecycle —
 * profile, self-assessment, coding profiles, projects, certificates (with a
 * file upload), recruiter search and filters, shortlisting, hiring, offer
 * responses, notifications, ownership isolation and deletion.
 *
 * Needs a running server. From the server folder:
 *   npm start          (in one terminal)
 *   npm run test:api   (in another)
 *
 * It creates a handful of `audit…@demo.com` accounts. Run `npm run seed`
 * afterwards to reset the demo dataset.
 */
const BASE = `http://localhost:${process.env.PORT || 5000}/api`;
let pass = 0, fail = 0;
const results = [];

async function call(method, path, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, {
    method, headers,
    body: form ? form : body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

function check(name, condition, detail = '') {
  if (condition) { pass++; results.push(`  PASS  ${name}`); }
  else { fail++; results.push(`  FAIL  ${name}  ${detail}`); }
}

const login = async (email) => (await call('POST', '/auth/login', { body: { email, password: 'password123' } })).data.token;

const run = async () => {
  // ---- Auth --------------------------------------------------------------
  const uniqueEmail = `audit${Date.now()}@demo.com`;
  let r = await call('POST', '/auth/signup', { body: { name: 'Audit Student', email: uniqueEmail, password: 'password123', role: 'student' } });
  check('signup (student)', r.status === 201 && r.data.token, JSON.stringify(r.data));
  const sTok = r.data.token;
  const sId = r.data.user.id;

  r = await call('POST', '/auth/signup', { body: { name: 'Audit Rec', email: `rec${Date.now()}@demo.com`, password: 'password123', role: 'recruiter', company: 'Audit Co' } });
  check('signup (recruiter)', r.status === 201 && r.data.user.role === 'recruiter');
  const rTok = r.data.token;

  r = await call('POST', '/auth/signup', { body: { name: 'Dup', email: uniqueEmail, password: 'password123', role: 'student' } });
  check('signup rejects duplicate email', r.status === 409);

  r = await call('POST', '/auth/signup', { body: { name: 'X', email: 'bad', password: '123', role: 'student' } });
  check('signup rejects short password / bad email', r.status === 400);

  r = await call('POST', '/auth/login', { body: { email: uniqueEmail, password: 'wrong' } });
  check('login rejects wrong password', r.status === 401);

  r = await call('GET', '/auth/me', { token: sTok });
  check('GET /auth/me', r.status === 200 && r.data.user.email === uniqueEmail);

  r = await call('GET', '/student/overview');
  check('unauthenticated request rejected', r.status === 401);

  r = await call('GET', '/recruiter/overview', { token: sTok });
  check('student blocked from recruiter routes', r.status === 403);

  r = await call('GET', '/student/overview', { token: rTok });
  check('recruiter blocked from student routes', r.status === 403);

  // ---- Catalog -----------------------------------------------------------
  r = await call('GET', '/catalog');
  check('GET /catalog', r.status === 200 && r.data.skills.length > 20 && r.data.roles.length >= 8);

  // ---- Profile -----------------------------------------------------------
  r = await call('PUT', '/student/profile', { token: sTok, body: {
    headline: 'Audit headline', institution: 'Audit College', degree: 'B.Tech', branch: 'CSE',
    graduationYear: 2027, location: 'Chennai', availability: 'internship', bio: 'Audit bio',
    links: { github: 'https://github.com/audit', linkedin: '', portfolio: '' }
  }});
  check('PUT /student/profile', r.status === 200 && r.data.headline === 'Audit headline', JSON.stringify(r.data).slice(0,120));

  r = await call('GET', '/student/profile', { token: sTok });
  check('GET /student/profile persists', r.data.institution === 'Audit College' && r.data.graduationYear === 2027);

  r = await call('PUT', '/student/profile', { token: sTok, body: { availability: 'nonsense' } });
  check('profile rejects bad availability', r.status === 400);

  // ---- Self-assessment ---------------------------------------------------
  r = await call('PUT', '/student/assessments', { token: sTok, body: { assessments: [
    { skillSlug: 'java', level: 9 }, { skillSlug: 'c', level: 4 }, { skillSlug: 'bogus-skill', level: 10 }
  ]}});
  check('PUT /student/assessments', r.status === 200 && r.data.assessments.length === 2, 'unknown slug should be dropped');
  const javaSelfOnly = r.data.skills.find(s => s.slug === 'java');
  check('self-only claim capped at 4/10', javaSelfOnly && javaSelfOnly.score <= 4, `got ${javaSelfOnly?.score}`);
  check('self-only marked low confidence', javaSelfOnly?.confidence === 'low');

  // ---- Coding profiles ---------------------------------------------------
  r = await call('POST', '/coding', { token: sTok, body: {
    platform: 'geeksforgeeks', handle: 'audituser', languages: ['java'], autoSync: false,
    stats: { solved: 240, easy: 100, medium: 110, hard: 30, rating: 1600, contests: 12, streak: 45 }
  }});
  check('POST /coding', r.status === 201 && r.data.strength > 0, JSON.stringify(r.data).slice(0,140));
  const codingId = r.data._id;
  check('coding derives practice strength', r.data.strength > 3 && r.data.strength <= 10, `strength ${r.data?.strength}`);

  r = await call('POST', '/coding', { token: sTok, body: { platform: 'geeksforgeeks', handle: 'again' } });
  check('POST /coding rejects duplicate platform', r.status === 409);

  r = await call('POST', '/coding', { token: sTok, body: { platform: 'notaplatform', handle: 'x' } });
  check('POST /coding rejects unknown platform', r.status === 400);

  r = await call('GET', '/coding', { token: sTok });
  check('GET /coding', r.status === 200 && r.data.length === 1);

  r = await call('PUT', `/coding/${codingId}`, { token: sTok, body: { stats: { hard: 60 } } });
  check('PUT /coding', r.status === 200 && r.data.stats.hard === 60);

  r = await call('POST', `/coding/${codingId}/sync`, { token: sTok });
  check('POST /coding/:id/sync handles no-API platform gracefully', r.status === 200 && r.data.sync?.status === 'unsupported', JSON.stringify(r.data.sync));

  // Live fetch against a real LeetCode profile
  r = await call('POST', '/coding', { token: sTok, body: { platform: 'leetcode', handle: 'neal_wu', languages: ['cpp'] } });
  const liveOk = r.status === 201;
  results.push(`  INFO  live LeetCode fetch -> ${r.data?.sync?.status} ${r.data?.sync?.status === 'ok' ? `(solved ${r.data.stats.solved})` : `(${r.data?.sync?.message || ''})`}`);
  check('POST /coding with live fetch does not error', liveOk);
  const liveId = r.data?._id;

  // ---- Projects ----------------------------------------------------------
  r = await call('POST', '/projects', { token: sTok, body: {
    name: 'Audit project', description: 'A Spring Boot service with a Postgres backend used to verify scoring behaviour end to end.',
    role: 'Lead', stack: 'Java, Spring Boot, PostgreSQL', highlights: 'Handles 1k rps', repo: 'https://github.com/a/b', demo: 'https://demo.app'
  }});
  check('POST /projects', r.status === 201 && r.data.name === 'Audit project');
  check('project auto-detects skills from stack', r.data.detectedSkills?.includes('java'), JSON.stringify(r.data.detectedSkills));
  const projId = r.data._id;

  r = await call('POST', '/projects', { token: sTok, body: { name: '' } });
  check('POST /projects rejects empty name', r.status === 400);

  r = await call('PUT', `/projects/${projId}`, { token: sTok, body: { name: 'Audit project v2' } });
  check('PUT /projects', r.status === 200 && r.data.name === 'Audit project v2');

  r = await call('GET', '/projects', { token: sTok });
  check('GET /projects', r.status === 200 && r.data.length === 1);

  // ---- Certificates ------------------------------------------------------
  r = await call('POST', '/certificates/analyze', { token: sTok, body: { title: 'Winner - 1st place National Hackathon', issuer: 'IIT Madras' } });
  check('analyze detects contest win', r.data.category === 'winner' && r.data.position === 1, JSON.stringify(r.data));

  r = await call('POST', '/certificates/analyze', { token: sTok, body: { title: 'Participation certificate workshop', issuer: 'Local college' } });
  check('analyze detects participation', r.data.category === 'participation');

  r = await call('POST', '/certificates/analyze', { token: sTok, body: { title: 'Oracle Certified Professional Java SE 17', issuer: 'Oracle' } });
  check('analyze detects tier-1 issuer + java', r.data.tier === 1 && r.data.skills.includes('java'), JSON.stringify(r.data));

  const fd = new FormData();
  fd.append('title', 'Oracle Certified Professional: Java SE 17 Developer');
  fd.append('issuer', 'Oracle');
  fd.append('category', 'certification');
  fd.append('tier', '1');
  fd.append('skills', JSON.stringify(['java']));
  fd.append('issueDate', new Date().toISOString().slice(0, 10));
  fd.append('credentialUrl', 'https://oracle.com/verify/123');
  fd.append('file', new Blob([new Uint8Array([37, 80, 68, 70])], { type: 'application/pdf' }), 'audit.pdf');
  r = await call('POST', '/certificates', { token: sTok, form: fd });
  check('POST /certificates (multipart + file)', r.status === 201 && r.data.filePath, JSON.stringify(r.data).slice(0,140));
  check('certificate with credential URL marked verified', r.data.verified === true);
  const certId = r.data._id;

  r = await call('PUT', `/certificates/${certId}`, { token: sTok, body: { title: 'Renamed cert' } });
  check('PUT /certificates', r.status === 200 && r.data.title === 'Renamed cert');

  // ---- Scoring after evidence -------------------------------------------
  r = await call('GET', '/student/overview', { token: sTok });
  const javaNow = r.data.skills.find(s => s.slug === 'java');
  check('java score rises once evidence exists', javaNow && javaNow.score > 4, `got ${javaNow?.score}`);
  check('java confidence upgraded from low', javaNow?.confidence !== 'low', `got ${javaNow?.confidence}`);
  check('overview returns timeline', Array.isArray(r.data.timeline) && r.data.timeline.length === 6);
  check('overview returns suggestions', Array.isArray(r.data.suggestions));
  check('readiness computed', r.data.readiness.overall > 0);
  results.push(`  INFO  audit student: java ${javaNow?.score}/10 (${javaNow?.confidence}), readiness ${r.data.readiness.overall}/100`);

  // ---- Recruiter search --------------------------------------------------
  r = await call('GET', '/recruiter/search?skill=java', { token: rTok });
  check('GET /recruiter/search by skill', r.status === 200 && r.data.candidates.length > 0);
  const sorted = r.data.candidates.every((c, i, a) => i === 0 || a[i - 1].rank >= c.rank);
  check('search results sorted high to low', sorted);
  check('new student appears in search', r.data.candidates.some(c => c.id === sId));
  check('search returns distribution histogram', Array.isArray(r.data.distribution));

  r = await call('GET', '/recruiter/search?skill=java&min=7', { token: rTok });
  check('min score filter works', r.data.candidates.every(c => c.rank >= 7));

  r = await call('GET', '/recruiter/search?skill=java&confidence=high', { token: rTok });
  check('confidence filter works', r.data.candidates.every(c => c.matchedSkill.confidence === 'high'));

  r = await call('GET', '/recruiter/search?skill=java&availability=internship', { token: rTok });
  check('availability filter works', r.data.candidates.every(c => ['internship', 'both'].includes(c.profile.availability)));

  r = await call('GET', '/recruiter/search?skill=java&graduationYear=2026', { token: rTok });
  check('graduation year filter works', r.data.candidates.every(c => c.profile.graduationYear === 2026));

  r = await call('GET', '/recruiter/search?skill=java&location=Bengaluru', { token: rTok });
  check('location filter works', r.data.candidates.every(c => /bengaluru/i.test(c.profile.location)));

  r = await call('GET', '/recruiter/search?skill=java&sort=readiness', { token: rTok });
  check('sort=readiness works', r.data.candidates.every((c, i, a) => i === 0 || a[i-1].readiness.overall >= c.readiness.overall));

  r = await call('GET', '/recruiter/search?skill=notaskill', { token: rTok });
  check('search rejects unknown skill', r.status === 400);

  r = await call('GET', '/recruiter/search?role=java-backend', { token: rTok });
  check('GET /recruiter/search by role', r.status === 200 && r.data.candidates.length > 0 && r.data.candidates[0].roleFit);

  // ---- Candidate detail --------------------------------------------------
  r = await call('GET', '/recruiter/search?skill=java', { token: rTok });
  const topId = r.data.candidates[0].id;
  r = await call('GET', `/recruiter/candidates/${topId}`, { token: rTok });
  check('GET candidate detail', r.status === 200 && r.data.skills.length > 0);
  check('candidate detail includes evidence trail', r.data.skills[0].evidence?.length > 0);
  check('candidate detail includes certificates + projects', Array.isArray(r.data.certificates) && Array.isArray(r.data.projects));
  check('candidate detail includes role fits', r.data.roles.length >= 8);
  check('candidate detail includes coding stats', r.data.coding.platforms.length > 0);

  r = await call('GET', '/recruiter/candidates/does-not-exist', { token: rTok });
  check('candidate detail 404s for unknown id', r.status === 404);

  // ---- Compare -----------------------------------------------------------
  const two = (await call('GET', '/recruiter/search?skill=java', { token: rTok })).data.candidates.slice(0, 3).map(c => c.id);
  r = await call('POST', '/recruiter/compare', { token: rTok, body: { ids: two } });
  check('POST /recruiter/compare', r.status === 200 && r.data.rows.length > 0 && r.data.candidates.length === 3);

  r = await call('POST', '/recruiter/compare', { token: rTok, body: { ids: [two[0]] } });
  check('compare requires 2+ candidates', r.status === 400);

  // ---- Shortlist / pipeline ---------------------------------------------
  r = await call('POST', `/recruiter/candidates/${sId}/shortlist`, { token: rTok, body: { shortlisted: true } });
  check('POST shortlist', r.status === 200 && r.data.shortlisted === true);

  r = await call('PUT', `/recruiter/candidates/${sId}/pipeline`, { token: rTok, body: { stage: 'interviewing', notes: 'Strong Java' } });
  check('PUT pipeline stage', r.status === 200 && r.data.stage === 'interviewing' && r.data.notes === 'Strong Java');

  r = await call('PUT', `/recruiter/candidates/${sId}/pipeline`, { token: rTok, body: { stage: 'not-a-stage' } });
  check('pipeline rejects bad stage', r.status === 400);

  r = await call('GET', '/recruiter/pipeline', { token: rTok });
  check('GET /recruiter/pipeline', r.status === 200 && r.data.candidates.some(c => c.id === sId));
  check('pipeline groups by stage', r.data.byStage && Array.isArray(r.data.byStage.interviewing));

  // ---- Hire --------------------------------------------------------------
  r = await call('POST', `/recruiter/candidates/${sId}/hire`, { token: rTok, body: {
    role: 'Java Intern', ctc: '40k/month', location: 'Chennai', employmentType: 'internship', message: 'Come join'
  }});
  check('POST hire creates offer', r.status === 201 && r.data.status === 'pending');
  const offerId = r.data._id;

  r = await call('POST', `/recruiter/candidates/${sId}/hire`, { token: rTok, body: { role: 'Again' } });
  check('hire blocks duplicate pending offer', r.status === 409);

  r = await call('POST', `/recruiter/candidates/${sId}/hire`, { token: rTok, body: { role: '' } });
  check('hire requires a role', r.status === 400);

  // ---- Notifications -----------------------------------------------------
  r = await call('GET', '/notifications', { token: sTok });
  check('student notified of shortlist + offer', r.status === 200 && r.data.unread >= 2, `unread ${r.data?.unread}`);
  const notifId = r.data.items[0]._id;

  r = await call('PUT', `/notifications/${notifId}/read`, { token: sTok });
  check('PUT notification read', r.status === 200 && r.data.read === true);

  r = await call('PUT', '/notifications/read-all', { token: sTok });
  check('PUT read-all', r.status === 200);
  r = await call('GET', '/notifications', { token: sTok });
  check('unread count clears', r.data.unread === 0);

  // ---- Offer response ----------------------------------------------------
  r = await call('GET', '/student/offers', { token: sTok });
  check('GET /student/offers', r.status === 200 && r.data.length === 1);

  r = await call('PUT', `/student/offers/${offerId}`, { token: sTok, body: { response: 'accepted' } });
  check('student accepts offer', r.status === 200 && r.data.status === 'accepted');

  r = await call('PUT', `/student/offers/${offerId}`, { token: sTok, body: { response: 'declined' } });
  check('cannot respond twice', r.status === 409);

  r = await call('GET', '/notifications', { token: rTok });
  check('recruiter notified of acceptance', r.data.items.some(n => /accepted your offer/i.test(n.title)));

  r = await call('GET', '/recruiter/offers', { token: rTok });
  check('GET /recruiter/offers', r.status === 200 && r.data.some(o => o._id === offerId));

  // ---- Recruiter overview ------------------------------------------------
  r = await call('GET', '/recruiter/overview', { token: rTok });
  check('GET /recruiter/overview', r.status === 200 && r.data.poolSize > 0 && r.data.topSkills.length > 0);

  // ---- Ownership isolation ----------------------------------------------
  const otherTok = await login('arjun@demo.com');
  r = await call('DELETE', `/certificates/${certId}`, { token: otherTok });
  check('cannot delete another student\'s certificate', r.status === 404);

  r = await call('PUT', `/projects/${projId}`, { token: otherTok, body: { name: 'hijack' } });
  check('cannot edit another student\'s project', r.status === 404);

  // ---- Cleanup deletes ---------------------------------------------------
  r = await call('DELETE', `/certificates/${certId}`, { token: sTok });
  check('DELETE /certificates', r.status === 200);
  r = await call('DELETE', `/projects/${projId}`, { token: sTok });
  check('DELETE /projects', r.status === 200);
  r = await call('DELETE', `/coding/${codingId}`, { token: sTok });
  check('DELETE /coding', r.status === 200);
  if (liveId) await call('DELETE', `/coding/${liveId}`, { token: sTok });

  r = await call('GET', '/student/overview', { token: sTok });
  const javaAfter = r.data.skills.find(s => s.slug === 'java');
  check('score falls back to capped self-rating after evidence removed', !javaAfter || javaAfter.score <= 4, `got ${javaAfter?.score}`);

  r = await call('GET', '/nope');
  check('unknown route 404s as JSON', r.status === 404 && r.data.error);

  console.log(results.join('\n'));
  console.log(`\n  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
};

run().catch((err) => { console.error('AUDIT CRASHED:', err); process.exit(2); });
