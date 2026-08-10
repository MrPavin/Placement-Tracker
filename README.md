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
| **Coding platforms** | Problems solved, difficulty mix, contest rating, streak | 45% |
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
| `npm test` | Skill-detection tests (22 cases, no server needed) |
| `npm run test:api` | Full API lifecycle tests (85 cases, needs the server running) |

### Tests

```bash
npm test
```

`server/test/detection.test.mjs` guards the alias matching that maps free text to
skills — half the cases are false positives that shipped at some point (a Java "REST API"
project being credited to Node.js, `CSE` matching the C language, `HTML` matching ML).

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
