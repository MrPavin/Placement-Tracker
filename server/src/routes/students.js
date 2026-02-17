import express from 'express';
import StudentProfile from '../models/StudentProfile.js';
import User from '../models/User.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

function toResponse(user, profile) {
  return {
    id: profile?._id,
    userId: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    institution: profile?.institution || '',
    degree: profile?.degree || '',
    graduationYear: profile?.graduationYear || null,
    location: profile?.location || '',
    availability: profile?.availability || 'full_time'
  };
}

// GET /api/students/me
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('name email role');
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role !== 'student') {
      return res.status(403).json({ error: 'Only students have profiles' });
    }
    let profile = await StudentProfile.findOne({ userId: user._id });
    if (!profile) {
      profile = await StudentProfile.create({ userId: user._id });
    }
    res.json(toResponse(user, profile));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

// PUT /api/students/me
router.put('/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('name email role');
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role !== 'student') {
      return res.status(403).json({ error: 'Only students can update profiles' });
    }

    const { institution, degree, graduationYear, location, availability } = req.body || {};

    const update = {};
    if (institution !== undefined) update.institution = String(institution).trim();
    if (degree !== undefined) update.degree = String(degree).trim();
    if (graduationYear !== undefined) {
      if (graduationYear === null || graduationYear === '') {
        update.graduationYear = null;
      } else {
        const gy = Number(graduationYear);
        if (Number.isFinite(gy)) {
          const clamped = Math.min(2100, Math.max(1900, gy));
          update.graduationYear = clamped;
        } else {
          update.graduationYear = null;
        }
      }
    }
    if (location !== undefined) update.location = String(location).trim();
    if (availability !== undefined) update.availability = availability;

    const profile = await StudentProfile.findOneAndUpdate(
      { userId: user._id },
      { $set: update },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json(toResponse(user, profile));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

export default router;
