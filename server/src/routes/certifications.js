import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import mongoose from 'mongoose';
import Certificate from '../models/Certificate.js';
import { categorizeCertificate } from '../utils/categorize.js';
import scoring from '../scoringConfig.json' with { type: 'json' };
const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadDir = path.join(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext).replace(/\s+/g, '_');
    cb(null, `${Date.now()}_${name}${ext}`);
  }
});
const upload = multer({ storage });

// POST /api/certifications/upload
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    const { studentId, name, organization, category, subject, date, extractedText } = req.body;
    if (!req.file) return res.status(400).json({ error: 'File is required' });
    if (!studentId || !mongoose.isValidObjectId(studentId)) {
      return res.status(400).json({ error: 'Valid studentId is required' });
    }
    if (!name || !organization) {
      return res.status(400).json({ error: 'Name and organization are required' });
    }

    let certDate = null;
    if (date) {
      const d = new Date(date);
      if (Number.isNaN(d.getTime())) {
        return res.status(400).json({ error: 'Valid date is required' });
      }
      certDate = d;
    } else {
      return res.status(400).json({ error: 'Date is required' });
    }

    // AI mock if not provided
    let detected = categorizeCertificate(extractedText || `${name} ${organization}`);
    const finalCategory = category || detected.category;
    const finalSubject = subject || detected.subject;

    const cert = await Certificate.create({
      studentId,
      name: String(name).trim(),
      organization: String(organization).trim(),
      category: finalCategory,
      subject: finalSubject,
      date: certDate,
      filePath: `/uploads/${req.file.filename}`,
      scores: { overall: 0, subjectScore: 0 }
    });

    res.json({ message: 'Uploaded', certificate: cert });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Upload failed' });
  }
});

// POST /api/certifications/analyze
router.post('/analyze', (req, res) => {
  const { text } = req.body;
  const result = categorizeCertificate(text || '');
  res.json(result);
});

// POST /api/certifications/score
router.post('/score', async (req, res) => {
  try {
    const { certificateId, tier = 2, placement = null } = req.body; // tier for certifications (1..3), placement for winners (1..3)
    if (!certificateId || !mongoose.isValidObjectId(certificateId)) {
      return res.status(400).json({ error: 'Valid certificateId is required' });
    }
    const cert = await Certificate.findById(certificateId);
    if (!cert) return res.status(404).json({ error: 'Certificate not found' });

    let conf;
    if (cert.category === 'Winner') {
      const p = Math.min(Math.max(Number(placement) || 2, 1), 3);
      conf = scoring[`winner${p}`];
    } else if (cert.category === 'Participation') {
      conf = scoring.participation;
    } else {
      const t = Math.min(Math.max(Number(tier) || 2, 1), 3);
      conf = scoring[`certificationTier${t}`];
    }

    cert.scores.overall = conf.overall;
    cert.scores.subjectScore = conf.subject;
    await cert.save();

    res.json({ message: 'Scored', certificate: cert });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Scoring failed' });
  }
});

// GET /api/certifications/student/:id
router.get('/student/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.json({ certificates: [], summary: { overall: 0, subjects: {}, counts: {}, timeline: [] } });
    }
    let certs;
    try {
      certs = await Certificate.find({ studentId: id }).sort({ date: 1 });
    } catch (err) {
      if (err?.name === 'CastError') {
        return res.json({ certificates: [], summary: { overall: 0, subjects: {}, counts: {}, timeline: [] } });
      }
      throw err;
    }

    const totals = certs.reduce((acc, c) => {
      acc.overall += c.scores?.overall || 0;
      acc.subjects[c.subject] = (acc.subjects[c.subject] || 0) + (c.scores?.subjectScore || 0);
      acc.counts[c.category] = (acc.counts[c.category] || 0) + 1;
      acc.timeline.push({ date: c.date, score: (c.scores?.overall || 0) + (c.scores?.subjectScore || 0) });
      return acc;
    }, { overall: 0, subjects: {}, counts: {}, timeline: [] });

    res.json({ certificates: certs, summary: totals });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Fetch failed' });
  }
});

export default router;
