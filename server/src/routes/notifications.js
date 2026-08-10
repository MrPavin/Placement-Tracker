import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listNotifications, markRead, markAllRead } from '../services/notify.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const items = await listNotifications(req.user.userId);
    return res.json({ items, unread: items.filter((n) => !n.read).length });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id/read', async (req, res, next) => {
  try {
    const updated = await markRead(req.user.userId, req.params.id);
    if (!updated) return res.status(404).json({ error: 'Notification not found' });
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

router.put('/read-all', async (req, res, next) => {
  try {
    return res.json({ updated: await markAllRead(req.user.userId) });
  } catch (err) {
    return next(err);
  }
});

export default router;
