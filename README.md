# Placement Tracker

A placement platform where students turn scattered evidence — certificates, projects and
coding-platform activity — into **skill scores out of 10**, and recruiters search that pool
**by category** to get a ranked shortlist.

> Java 8.8/10, C 2.4/10 — and every number traceable back to the evidence that produced it.

---

## Quick start

```bash
npm run install:all
```

```bash
npm run dev
```

- Client → http://localhost:5173
- API → http://localhost:5000

The database seeds itself on first boot with 2 recruiters and 12 students.

### Demo accounts

Password for all of them: `password123`

| Role | Email | What to look at |
| --- | --- | --- |
| Recruiter | `recruiter@demo.com` | Talent Search → pick **Java** → ranked list, then open a candidate and hire them |
| Student | `arjun@demo.com` | Strongest profile in the pool (80/100 readiness) |
| Student | `priya@demo.com` | Full-stack profile — React/Node evidence |
| Student | `nikhil@demo.com` | Rates himself 8-9 with no evidence — everything is capped at 4/10 |

---

## The scoring engine

Each skill is scored **0–10** from four independent evidence channels:

| Channel | What it reads | Max weight |
| --- | --- | --- |
| **Coding platforms** | Every solved problem, priced by difficulty and ranked against the batch — see below | 45% |
| **Projects** | Shipped work using the skill; repo, live demo and depth all count | 44% |
| **Certificates** | Tiered by issuer, with contest wins ranked above participation | 30% |
| **Self-assessment** | The student's own rating of their subject knowledge | 26% |

The exact weights depend on the kind of skill:

- **CS fundamentals** (DSA, OOP) lean on judge platforms — `platform 45% · projects 20% · certs 12% · self 23%`
- **Languages** (Java, Python, C++) balance practice and shipped work — `platform 34% · projects 28% · certs 18% · self 20%`
- **Applied skills** (React, ML, UI/UX) cannot be proven on a judge, so that channel is dropped
  entirely — `projects 44% · certs 30% · self 26%`

### Two rules that make the ranking trustworthy

1. **No evidence, no score.** A skill with no certificate, project or platform activity behind it is
   capped at **4/10** regardless of self-rating, and shown to recruiters as `Self-reported`.
2. **Empty channels forfeit half their weight.** A missing channel hands 50% of its weight to the
   channels that do have data and keeps the other 50% as a penalty — so breadth of evidence still
   wins, without punishing a strong practitioner who never collected a certificate.

Every score carries a **confidence** (`Verified` / `Partial evidence` / `Self-reported`) and an
**evidence trail** listing exactly what was counted and how much each item contributed.

---

## The coding-profile algorithm

A student pastes a LeetCode or GeeksforGeeks handle. From there everything is worked out
automatically — how many problems, in which languages, how hard each one was, and where that
places them in the batch.

**1. Ingest.** `codingFetchers.js` pulls what each platform exposes.

| Platform | Problems | Difficulty | Languages | Topics |
| --- | --- | --- | --- | --- |
| **Codeforces** | Every solved problem individually | Exact per-problem rating (800–3500) | Exact, per submission | Exact |
| **LeetCode** | Easy/medium/hard counts | Three buckets | Exact counts per language | Exact |
| Everything else | Typed in once | Typed in | Typed in | — |

Codeforces returns the language and difficulty of every accepted submission, so scoring there is
exact. LeetCode's `languageProblemCount` gives real per-language solve counts even though the
per-problem list is private.

**2. Price each problem.** One point = one LeetCode Easy = one Codeforces 800.
Harder problems scale superlinearly, `(rating / 800) ^ 2.2`:

| Rating | 800 | 1200 | 1600 | 2000 | 2400 | 3000 |
| --- | --- | --- | --- | --- | --- | --- |
| Points | 1.0 | 2.4 | 4.6 | 7.5 | 11.2 | 18.3 |

That exponent is the point: a wall of trivial problems cannot out-score genuine hard ones. One
2400 beats ten 800s. LeetCode buckets are priced Easy 1.0 / Medium 2.6 / Hard 5.5 on the same scale.

**3. Total it up.** `raw = problem points + contest bonus (≤70) + streak bonus (≤25)`.
Volume dominates by design; the bonuses are capped so neither one good contest nor a long streak of
easy problems can carry a profile.

**4. Rank against the batch.** This is what makes the score *relative to the average student*:

- **Log transform** — `ln(1 + raw)`. Problem counts are heavily right-skewed; without this, a few
  outliers drag the mean so far right that two thirds of the batch land "below average".
- **Winsorise** the top and bottom 10% before measuring mean and spread, so one extreme student
  cannot compress everyone else.
- **Place** each student at `5 + 2z`, where `z` is standard deviations from the batch mean. The
  average student scores exactly **5/10**, one deviation up is 7, two is 9.
- **Blend** with an absolute curve for small batches: below 4 students the score is purely absolute,
  fading to fully relative at 10. The first student to sign up is not told they are exactly average.

**5. Split by language.** The same placement runs per language, against only the students who also
write it — so "good at Java" means good compared to the other Java writers, not to the whole batch.
Those per-language scores feed the language skill scores directly.

Because a score depends on the batch, adding or updating any coding profile rescores everyone
(`recomputeAllStudents`, a two-pass job: raw achievement first, placement second).

### Worked example — the demo batch

```
9.2/10  p98  Arjun Menon     raw 2395   952 solved     ← rank #1
8.2/10  p95  Rahul Verma     raw 1710   680 solved
6.2/10  p73  Kavya Sharma    raw  876   358 solved
5.2/10  p55  Priya Raghavan  raw  628   284 solved     ← ~batch average
3.3/10  p19  Sneha Kulkarni  raw  321   165 solved
1.3/10  p03  Aditya Bose     raw  164    96 solved
                             batch average raw: 577.5
```

Arjun's Java specifically: **1891 problem points → 9.1/10**, ahead of 95% of the 5 students in the
batch who write Java.

### Placement readiness (0–100)

`35% top-3 skills · 20% coding strength · 15% breadth · 15% evidence volume · 15% profile completeness`

The growth chart is not synthetic: readiness is **recomputed at each month boundary** using only the
evidence that existed then.

---

## What each role can do

**Students**
- Upload certificates (PDF/PNG/JPG/WEBP) — an analyzer classifies category, issuer tier and the skills proved
- Link coding platforms — LeetCode and Codeforces stats are fetched live; the rest are entered once
- Add projects with a tech stack, repo and demo
- Rate their own subject knowledge across the full skill catalog
- See per-skill breakdowns, the evidence trail, and ranked suggestions for what moves the score next
- Receive, accept or decline offers

**Recruiters**
- Search by **skill** (ranked high → low) or by **role profile** (weighted multi-skill fit)
- Filter by minimum score, availability, graduation year, location, institution, evidence confidence
- Compare up to 4 candidates side by side
- Open a full candidate profile: skills with evidence, role fits, certificates, projects, coding stats, 6-month growth
- Shortlist, move through a 7-stage pipeline, and send offers

---

## Architecture

```
client/                 React 18 + Vite + Tailwind + Recharts
  src/lib/              api client, auth, toasts, skill catalog
  src/components/       design system (ui.jsx), app shell, icons
  src/pages/            landing, auth, student/*, recruiter/*

server/                 Node + Express (ESM)
  src/db/               driver-agnostic collection API + seed
    mongoAdapter.js       MongoDB driver
    jsonAdapter.js        JSON file store (same interface)
    query.js              in-memory subset of the Mongo query language
  src/services/
    skillCatalog.js       skill taxonomy, aliases, role presets
    scoring.js            the 10-point engine
    certAnalyzer.js       certificate classification
    codingFetchers.js     pluggable platform fetchers
    studentService.js     dossier loading, score caching
  src/routes/           auth, student, certificates, coding, projects, recruiter, notifications
```

### Database: MongoDB with automatic fallback

The server tries MongoDB on boot. If it is not reachable it **transparently falls back to a JSON
file store** in `server/data/`, so the site runs with nothing installed. Both backends implement the
same collection interface, and documents use string UUID `_id`s so data moves between them cleanly.

Force one with `DB_DRIVER=mongo` or `DB_DRIVER=json` in `server/.env`.

> The default database name is `placement_tracker_v2`. The v1 prototype's `placement_tracker`
> database is left untouched — the schemas are not compatible.

### Configuration

Copy `server/.env.example` to `server/.env`. Every value is optional; the defaults below apply if the
file is missing.

| Variable | Default | Notes |
| --- | --- | --- |
| `PORT` | `5000` | |
| `CLIENT_ORIGIN` | `http://localhost:5173` | |
| `MONGO_URI` | `mongodb://127.0.0.1:27017` | |
| `MONGO_DB` | `placement_tracker_v2` | |
| `DB_DRIVER` | `auto` | `auto` \| `mongo` \| `json` |
| `JWT_SECRET` | dev fallback | **Set this in production** |
| `UPLOAD_DIR` | `uploads` | |
| `ENABLE_LIVE_FETCH` | `true` | Allows outbound calls to LeetCode/Codeforces |

---

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/catalog` | Skill taxonomy, role presets, platforms |
| `POST` | `/api/auth/signup` · `/login` | Auth (role: `student` \| `recruiter`) |
| `GET` | `/api/student/overview` | Dashboard: scores, readiness, timeline, suggestions |
| `GET`/`PUT` | `/api/student/profile` · `/assessments` | Profile and self-assessment |
| `GET`/`POST`/`PUT`/`DELETE` | `/api/certificates` | Certificates (multipart upload) |
| `POST` | `/api/certificates/analyze` | Preview the classification before saving |
| `GET`/`POST`/`PUT`/`DELETE` | `/api/coding` | Coding profiles |
| `POST` | `/api/coding/:id/sync` | Pull fresh platform stats |
| `GET`/`POST`/`PUT`/`DELETE` | `/api/projects` | Projects |
| `GET` | `/api/recruiter/search` | **Category search** — `?skill=java&min=6&sort=score` |
| `GET` | `/api/recruiter/candidates/:id` | Full candidate profile |
| `POST` | `/api/recruiter/candidates/:id/hire` | Send an offer |
| `POST` | `/api/recruiter/compare` | Side-by-side comparison |
| `GET` | `/api/recruiter/pipeline` · `/overview` · `/offers` | Pipeline and dashboard |

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Client and server together |
| `npm run dev:server` / `dev:client` | One at a time |
| `npm run seed` | Wipe and reload the demo dataset |
| `npm run build` | Production build of the client |
| `npm test` | Skill-detection + coding-algorithm tests (81 cases, no server needed) |
| `npm run test:api` | Full API lifecycle tests (85 cases, needs the server running) |

### Tests

```bash
npm test
```

`server/test/detection.test.mjs` guards the alias matching that maps free text to
skills — half the cases are false positives that shipped at some point (a Java "REST API"
project being credited to Node.js, `CSE` matching the C language, `HTML` matching ML).

`server/test/coding.test.mjs` covers the coding algorithm: per-problem pricing, language
normalisation (`GNU C++17 (64)` → `cpp`, never `c`), and the cohort maths — including the cases that
break naive implementations: a batch of one, a batch where everyone is identical (division by zero),
a 500k outlier, and making sure last place is not crushed to 0/10 for merely being last.

```bash
npm run test:api
```

`server/test/api.test.mjs` walks the whole lifecycle against a running server: signup,
role isolation, profile, self-assessment, coding profiles, projects, certificate upload,
recruiter search and every filter, comparison, shortlisting, hiring, offer responses,
notifications, ownership isolation and deletion. It also asserts the scoring rules — that
an unevidenced claim caps at 4/10, rises once evidence exists, and falls back when the
evidence is deleted. Run `npm run seed` afterwards to reset the demo data.

---

## Notes before production

- Set a real `JWT_SECRET`, and serve over HTTPS.
- Recruiter search scores every student in memory. That is fine for a campus batch; past a few
  thousand students, persist `skillScores` with an index on `skills.slug` and page the query.
- Uploaded files are served straight from disk with no virus scanning or access control — anyone
  with the URL can read them. Move to object storage with signed URLs for real use.
- Certificate verification is trust-on-assert: a credential URL earns the badge without being fetched.
