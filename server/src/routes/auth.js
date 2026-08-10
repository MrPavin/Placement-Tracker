import express from 'express';
import bcrypt from 'bcryptjs';
import { col, COLLECTIONS, stamp } from '../db/index.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { recomputeStudent } from '../services/studentService.js';

const router = express.Router();

const AVATAR_COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#3b82f6'];

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  avatarColor: user.avatarColor,
  company: user.company || null,
  title: user.title || null
});

router.post('/signup', async (req, res, next) => {
  try {
    const { name, email, password, role, company, title } = req.body || {};

    if (!name?.trim() || !email?.trim() || !password || !role) {
      return res.status(400).json({ error: 'Name, email, password and role are all required' });
    }
    if (!['student', 'recruiter'].includes(role)) {
      return res.status(400).json({ error: 'Role must be student or recruiter' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (await col(COLLECTIONS.users).findOne({ email: normalizedEmail })) {
      return res.status(409).json({ error: 'That email is already registered' });
    }

    const user = await col(COLLECTIONS.users).insert(stamp({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 10),
      role,
      company: role === 'recruiter' ? (company || '').trim() : null,
      title: role === 'recruiter' ? (title || '').trim() : null,
      avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]
    }));

    if (role === 'student') {
      await col(COLLECTIONS.profiles).insert(stamp({
        userId: user._id,
        headline: '',
        institution: '',
        degree: '',
        branch: '',
        graduationYear: null,
        location: '',
        availability: 'full_time',
        phone: '',
        bio: '',
        links: { github: '', linkedin: '', portfolio: '' }
      }));
      await recomputeStudent(user._id);
    }

    return res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await col(COLLECTIONS.users).findOne({ email: String(email).trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Incorrect email or password' });
    }

    return res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await col(COLLECTIONS.users).findOne({ _id: req.user.userId });
    if (!user) return res.status(404).json({ error: 'Account no longer exists' });
    return res.json({ user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
});

export default router;
