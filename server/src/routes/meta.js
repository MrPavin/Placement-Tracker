import express from 'express';
import { publicCatalog } from '../services/skillCatalog.js';
import { PLATFORMS } from '../services/codingFetchers.js';
import { getDb } from '../db/index.js';

const router = express.Router();

/** Skill taxonomy, role presets and supported platforms - drives the whole UI. */
router.get('/catalog', (_req, res) => {
  res.json({
    ...publicCatalog(),
    platforms: PLATFORMS.map(({ key, label, live }) => ({ key, label, liveFetch: live })),
    availability: [
      { key: 'internship', label: 'Internship' },
      { key: 'full_time', label: 'Full time' },
      { key: 'both', label: 'Internship or full time' },
      { key: 'not_looking', label: 'Not looking right now' }
    ]
  });
});

router.get('/health', (_req, res) => {
  let driver = 'not-ready';
  try {
    driver = getDb().driver;
  } catch {
    /* database still starting */
  }
  res.json({ status: 'ok', driver, time: new Date().toISOString() });
});

export default router;
