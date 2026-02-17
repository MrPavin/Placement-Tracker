# Placement Progress Tracker (Prototype)

Black & white, minimal dashboard prototype with React + Tailwind (client) and Node/Express + MongoDB (server). Includes Certification Analytics Module with upload, AI categorization mock, scoring, and recruiter insights.

## Structure
- `client/` – Vite + React + Tailwind UI (Dashboard, Coding, Projects, Certifications, Recruiter)
- `server/` – Node + Express + MongoDB (Mongoose). File uploads via Multer. Mock AI categorization and scoring config.

## Prerequisites
- Node.js 18+
- MongoDB running locally (default URI `mongodb://localhost:27017/placement_tracker`)

## Setup
1) Backend
```
cd server
copy .env.example .env  # or create manually
npm install
npm run dev
```
Server runs at http://localhost:5000. Health: `GET /api/health`

2) Frontend
```
cd client
npm install
npm run dev
```
UI at http://localhost:5173

## Environment
- `server/.env`
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/placement_tracker
UPLOAD_DIR=uploads
CLIENT_ORIGIN=http://localhost:5173
```

## Key Endpoints
- Certifications
  - `POST /api/certifications/upload` (multipart: file + fields)
  - `POST /api/certifications/analyze` (mock AI)
  - `POST /api/certifications/score` (apply scoring)
  - `GET  /api/certifications/student/:id` (portfolio + summary)
- Other mock APIs
  - `GET /api/coding`
  - `GET /api/projects`
  - `GET /api/students`

## Frontend Pages
- Dashboard: readiness, growth, radar, badges
- Coding Analysis: overall, topics bar, streak heat, contests table
- Project Analysis: cards with metrics & evolution
- Certification Analysis: upload form, subject bars, timeline, table with score action
- Recruiter Portal: filters, cards, cert portfolio stats, subject heatmap, growth sparkline

## Notes
- Uploads stored locally in `server/uploads/` and served at `/uploads`.
- Demo student id used on Certification page: `60f7f9e2e13e4f3a2c1d0b1a`.
- Scoring rules in `server/src/scoringConfig.json`.
- Mock AI categorization in `server/src/utils/categorize.js`.

## Next
- Replace mock AI with OCR + NLP
- Auth + real student accounts
- Real readiness aggregation
- Production build & deployment
