import express from 'express';
import mongoose from 'mongoose';
import Notification from '../models/Notification.js';

const router = express.Router();

// GET /api/notifications/user/:userId
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.isValidObjectId(userId)) {
      return res.json([]);
    }
    const docs = await Notification.find({ userId }).sort({ createdAt: -1 }).limit(50);
    res.json(docs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load notifications' });
  }
});

// POST /api/notifications
router.post('/', async (req, res) => {
  try {
    const { userId, role, type, title, message } = req.body || {};
    if (!userId || !mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ error: 'Valid userId is required' });
    }
    if (!title || !message) {
      return res.status(400).json({ error: 'Title and message are required' });
    }
    const doc = await Notification.create({
      userId,
      role: role || 'student',
      type: type || 'info',
      title,
      message
    });
    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create notification' });
  }
});

// PUT /api/notifications/:id/read
router.put('/:id/read', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid notification id' });
    }
    const doc = await Notification.findByIdAndUpdate(id, { $set: { read: true } }, { new: true });
    if (!doc) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update notification' });
  }
});

export default router;
