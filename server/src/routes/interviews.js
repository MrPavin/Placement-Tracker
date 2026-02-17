import express from 'express';
import mongoose from 'mongoose';
import Interview from '../models/Interview.js';
import Notification from '../models/Notification.js';

const router = express.Router();

// GET /api/interviews/student/:studentId
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    if (!mongoose.isValidObjectId(studentId)) {
      return res.json([]);
    }
    const docs = await Interview.find({ studentId }).sort({ createdAt: -1 });

    const statusOrder = {
      applied: 1,
      online_assessment: 2,
      interviewing: 3,
      offer: 4,
      rejected: 0
    };

    const enriched = docs.map(doc => {
      const obj = doc.toObject();
      const score = statusOrder[obj.status] ?? 0;
      const daysSinceApplied = obj.applicationDate
        ? Math.floor((Date.now() - new Date(obj.applicationDate).getTime()) / (1000 * 60 * 60 * 24))
        : null;
      return {
        ...obj,
        progressScore: score,
        daysSinceApplied
      };
    });

    res.json(enriched);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load interviews' });
  }
});

// POST /api/interviews
router.post('/', async (req, res) => {
  try {
    const { studentId, company, roleTitle, location, source, status, applicationDate, notes } = req.body || {};
    if (!studentId || !mongoose.isValidObjectId(studentId)) {
      return res.status(400).json({ error: 'Valid studentId is required' });
    }
    if (!company) {
      return res.status(400).json({ error: 'Company is required' });
    }

    const doc = await Interview.create({
      studentId,
      company,
      roleTitle: roleTitle || '',
      location: location || '',
      source: source || '',
      status: status || 'applied',
      applicationDate: applicationDate ? new Date(applicationDate) : undefined,
      notes: notes || ''
    });

    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create interview' });
  }
});

// PUT /api/interviews/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid interview id' });
    }
    const existing = await Interview.findById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Interview not found' });
    }

    const update = {};
    const allowed = ['company', 'roleTitle', 'location', 'source', 'status', 'applicationDate', 'notes', 'rounds'];
    for (const key of allowed) {
      if (key in req.body) {
        if (key === 'applicationDate' && req.body[key]) {
          update[key] = new Date(req.body[key]);
        } else {
          update[key] = req.body[key];
        }
      }
    }

    const prevStatus = existing.status;
    const nextStatus = update.status ?? prevStatus;

    const doc = await Interview.findByIdAndUpdate(id, { $set: update }, { new: true });
    if (!doc) {
      return res.status(404).json({ error: 'Interview not found' });
    }

    if (prevStatus !== nextStatus && doc.studentId) {
      const company = doc.company || 'company';
      let title = null;
      let message = null;

      if (nextStatus === 'offer') {
        title = `Offer from ${company}`;
        message = `You have received an offer for ${doc.roleTitle || 'a role'} at ${company}.`;
      } else if (nextStatus === 'rejected') {
        title = `Process closed at ${company}`;
        message = `Your application for ${doc.roleTitle || 'a role'} at ${company} has been closed.`;
      } else if (nextStatus === 'online_assessment' || nextStatus === 'interviewing') {
        title = `Next step unlocked at ${company}`;
        message = `Your application at ${company} moved to ${nextStatus.replace('_', ' ')}.`;
      }

      if (title && message) {
        try {
          await Notification.create({
            userId: doc.studentId,
            role: 'student',
            type: 'interview',
            title,
            message
          });
        } catch (err) {
          console.error('Failed to create notification for interview update', err.message);
        }
      }
    }

    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update interview' });
  }
});

export default router;
