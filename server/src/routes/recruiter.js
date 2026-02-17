import express from 'express';
import mongoose from 'mongoose';
import Skill from '../models/Skill.js';
import StudentSkill from '../models/StudentSkill.js';
import StudentProfile from '../models/StudentProfile.js';
import User from '../models/User.js';
import Certificate from '../models/Certificate.js';
import StudentCodingStats from '../models/StudentCodingStats.js';
import RecruiterStudentStatus from '../models/RecruiterStudentStatus.js';

const router = express.Router();

const ROLE_CONFIG = {
  backend: {
    key: 'backend',
    label: 'Backend Engineer',
    skills: ['data-structures', 'algorithms', 'node-js', 'databases']
  },
  frontend: {
    key: 'frontend',
    label: 'Frontend Engineer',
    skills: ['data-structures', 'react', 'javascript', 'web-development']
  },
  dsa: {
    key: 'dsa',
    label: 'DSA-focused',
    skills: ['data-structures', 'algorithms']
  }
};

router.post('/role-search', async (req, res) => {
  try {
    const { roleKey = 'backend', minScore = 0, limit = 50 } = req.body || {};
    const role = ROLE_CONFIG[roleKey] || ROLE_CONFIG.backend;

    const roleSkills = await Skill.find({ slug: { $in: role.skills } });
    if (!roleSkills.length) {
      return res.json({ role: { key: role.key, label: role.label }, skills: [], candidates: [] });
    }

    const skillIds = roleSkills.map(s => s._id);
    const skillById = new Map(roleSkills.map(s => [String(s._id), { id: s._id, name: s.name, category: s.category }]));

    const docs = await StudentSkill.find({ skillId: { $in: skillIds } });

    const perStudent = new Map();
    for (const d of docs) {
      const sid = String(d.studentId);
      const entry = perStudent.get(sid) || { studentId: d.studentId, total: 0, count: 0, bySkill: {} };
      entry.total += d.skillScore || 0;
      entry.count += 1;
      const skillInfo = skillById.get(String(d.skillId));
      if (skillInfo) {
        entry.bySkill[skillInfo.name] = d.skillScore || 0;
      }
      perStudent.set(sid, entry);
    }

    const minRaw = Number(minScore) || 0;
    const min = Math.max(0, Math.min(10, minRaw));
    const lim = Math.min(Number(limit) || 50, 200);

    const candidates = Array.from(perStudent.values())
      .map(e => ({
        studentId: e.studentId,
        roleReadiness: e.count ? (e.total / e.count) : 0,
        bySkill: e.bySkill
      }))
      .filter(c => c.roleReadiness >= min)
      .sort((a, b) => b.roleReadiness - a.roleReadiness)
      .slice(0, lim);

    const studentIds = candidates.map(c => c.studentId);
    const [profiles, users] = await Promise.all([
      StudentProfile.find({ userId: { $in: studentIds } }),
      User.find({ _id: { $in: studentIds } }).select('name email')
    ]);

    const profileByUserId = new Map(profiles.map(p => [String(p.userId), p]));
    const statusByStudentId = new Map(recruiterStatuses.map(rs => [String(rs.studentId), rs]));
    const userById = new Map(users.map(u => [String(u._id), u]));

    const enrichedCandidates = candidates.map(c => {
      const key = String(c.studentId);
      const prof = profileByUserId.get(key);
      const status = statusByStudentId.get(key);
      const usr = userById.get(key);
      return {
        ...c,
        name: usr?.name,
        email: usr?.email,
        institution: prof?.institution || '',
        degree: prof?.degree || '',
        graduationYear: prof?.graduationYear || null,
        location: prof?.location || '',
        availability: prof?.availability || 'full_time'
      };
    });

    res.json({
      role: { key: role.key, label: role.label },
      skills: roleSkills.map(s => ({ id: s._id, name: s.name, category: s.category })),
      candidates: enrichedCandidates
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Role search failed' });
  }
});

// PUT /api/recruiter/students/:id/pipeline
router.put('/students/:id/pipeline', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid student id' });
    }

    const { pipelineStage, shortlisted } = req.body || {};

    const update = {};
    const allowedStages = ['new', 'contacted', 'interviewing', 'offer', 'hired', 'rejected'];
    if (pipelineStage && allowedStages.includes(pipelineStage)) {
      update.pipelineStage = pipelineStage;
    }
    if (typeof shortlisted === 'boolean') {
      update.shortlisted = shortlisted;
    }

    if (!Object.keys(update).length) {
      return res.status(400).json({ error: 'No updates provided' });
    }

    const doc = await RecruiterStudentStatus.findOneAndUpdate(
      { studentId: id },
      { $set: update, $setOnInsert: { studentId: id } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json({
      studentId: doc.studentId,
      pipelineStage: doc.pipelineStage,
      shortlisted: doc.shortlisted
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update pipeline' });
  }
});

// GET /api/recruiter/students
router.get('/students', async (req, res) => {
  try {
    const users = await User.find({ role: 'student' }).select('name email role');
    if (!users.length) return res.json([]);

    const userIds = users.map(u => u._id);

    const [profiles, studentSkills, certs, codingStats, recruiterStatuses] = await Promise.all([
      StudentProfile.find({ userId: { $in: userIds } }),
      StudentSkill.find({ studentId: { $in: userIds } }),
      Certificate.find({ studentId: { $in: userIds } }),
      StudentCodingStats.find({ studentId: { $in: userIds } }),
      RecruiterStudentStatus.find({ studentId: { $in: userIds } })
    ]);

    const allSkillIds = Array.from(new Set(studentSkills.map(s => String(s.skillId))));
    const skillsMeta = allSkillIds.length
      ? await Skill.find({ _id: { $in: allSkillIds } }).select('name')
      : [];
    const skillNameById = new Map(skillsMeta.map(s => [String(s._id), s.name]));

    const skillsByStudent = new Map();
    for (const s of studentSkills) {
      const key = String(s.studentId);
      const arr = skillsByStudent.get(key) || [];
      arr.push(s);
      skillsByStudent.set(key, arr);
    }

    const certsByStudent = new Map();
    for (const c of certs) {
      const key = String(c.studentId);
      const arr = certsByStudent.get(key) || [];
      arr.push(c);
      certsByStudent.set(key, arr);
    }

    const codingByStudent = new Map();
    for (const cs of codingStats) {
      codingByStudent.set(String(cs.studentId), cs);
    }

    const profileByUserId = new Map(profiles.map(p => [String(p.userId), p]));

    const result = users.map(u => {
      const key = String(u._id);
      const prof = profileByUserId.get(key);
      const skillDocs = skillsByStudent.get(key) || [];
      const certDocs = certsByStudent.get(key) || [];
      const coding = codingByStudent.get(key);

      // Skills summary
      let avgSkill = 0;
      let strengths = [];
      if (skillDocs.length) {
        avgSkill = skillDocs.reduce((sum, d) => sum + (d.skillScore || 0), 0) / skillDocs.length;
        strengths = skillDocs
          .slice()
          .sort((a, b) => (b.skillScore || 0) - (a.skillScore || 0))
          .slice(0, 3)
          .map(d => skillNameById.get(String(d.skillId)) || 'Skill');
      }
      const skillsComponent = Math.min(100, avgSkill * 10);

      // Certification summary
      const certTotals = certDocs.reduce((acc, c) => {
        const overall = c.scores?.overall || 0;
        const subjectScore = c.scores?.subjectScore || 0;
        acc.overall += overall;
        acc.subjects[c.subject] = (acc.subjects[c.subject] || 0) + subjectScore;
        acc.counts[c.category] = (acc.counts[c.category] || 0) + 1;
        return acc;
      }, { overall: 0, subjects: {}, counts: {} });

      const certComponent = Math.min(100, certTotals.overall || 0);

      // Coding summary
      const codingScore = coding?.overallScore || 0;
      const codingComponent = Math.min(100, codingScore);
      const growth = (coding?.history || []).map(h => h.score);

      const score = Math.round(
        0.4 * skillsComponent +
        0.2 * certComponent +
        0.4 * codingComponent
      );

      return {
        id: u._id,
        name: u.name,
        email: u.email,
        score,
        strengths,
        growth,
        components: {
          skills: skillsComponent,
          certs: certComponent,
          coding: codingComponent
        },
        certSummary: {
          overall: certTotals.overall || 0,
          subjects: certTotals.subjects,
          counts: certTotals.counts
        },
        profile: prof ? {
          institution: prof.institution,
          degree: prof.degree,
          graduationYear: prof.graduationYear,
          location: prof.location,
          availability: prof.availability
        } : null,
        pipelineStage: status?.pipelineStage || 'new',
        shortlisted: !!status?.shortlisted
      };
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load students' });
  }
});

// GET /api/recruiter/students/:id - detailed view for a single student
router.get('/students/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid student id' });
    }

    const user = await User.findById(id).select('name email role');
    if (!user || user.role !== 'student') {
      return res.status(404).json({ error: 'Student not found' });
    }

    const [profile, studentSkills, certs, coding, recruiterStatus] = await Promise.all([
      StudentProfile.findOne({ userId: id }),
      StudentSkill.find({ studentId: id }),
      Certificate.find({ studentId: id }).sort({ date: 1 }),
      StudentCodingStats.findOne({ studentId: id }),
      RecruiterStudentStatus.findOne({ studentId: id })
    ]);

    const allSkillIds = Array.from(new Set(studentSkills.map(s => String(s.skillId))));
    const skillsMeta = allSkillIds.length
      ? await Skill.find({ _id: { $in: allSkillIds } }).select('name category')
      : [];
    const skillMetaById = new Map(skillsMeta.map(s => [String(s._id), s]));

    const skills = studentSkills.map(s => {
      const meta = skillMetaById.get(String(s.skillId));
      return {
        id: s._id,
        skillId: s.skillId,
        name: meta?.name || 'Skill',
        category: meta?.category || '',
        score: s.skillScore,
        components: s.components
      };
    });

    let avgSkill = 0;
    if (skills.length) {
      avgSkill = skills.reduce((sum, d) => sum + (d.score || 0), 0) / skills.length;
    }
    const skillsComponent = Math.min(100, avgSkill * 10);

    const certTotals = certs.reduce((acc, c) => {
      const overall = c.scores?.overall || 0;
      const subjectScore = c.scores?.subjectScore || 0;
      acc.overall += overall;
      acc.subjects[c.subject] = (acc.subjects[c.subject] || 0) + subjectScore;
      acc.counts[c.category] = (acc.counts[c.category] || 0) + 1;
      acc.timeline.push({ date: c.date, score: overall + subjectScore });
      return acc;
    }, { overall: 0, subjects: {}, counts: {}, timeline: [] });

    const certComponent = Math.min(100, certTotals.overall || 0);

    const codingScore = coding?.overallScore || 0;
    const codingComponent = Math.min(100, codingScore);

    const score = Math.round(
      0.4 * skillsComponent +
      0.2 * certComponent +
      0.4 * codingComponent
    );

    const response = {
      id: user._id,
      name: user.name,
      email: user.email,
      profile: profile ? {
        institution: profile.institution,
        degree: profile.degree,
        graduationYear: profile.graduationYear,
        location: profile.location,
        availability: profile.availability
      } : null,
      score,
      components: {
        skills: skillsComponent,
        certs: certComponent,
        coding: codingComponent
      },
      pipelineStage: recruiterStatus?.pipelineStage || 'new',
      shortlisted: !!recruiterStatus?.shortlisted,
      skills,
      certSummary: {
        overall: certTotals.overall || 0,
        subjects: certTotals.subjects,
        counts: certTotals.counts,
        timeline: certTotals.timeline
      },
      certificates: certs,
      coding: coding ? {
        overallScore: coding.overallScore,
        topics: coding.topics,
        streakDays: coding.streakDays,
        history: coding.history
      } : null
    };

    res.json(response);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load student detail' });
  }
});

// GET /api/recruiter/role-score/:studentId?roleKey=backend
router.get('/role-score/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const { roleKey = 'backend' } = req.query;
    if (!mongoose.isValidObjectId(studentId)) {
      return res.status(400).json({ error: 'Invalid student id' });
    }

    const role = ROLE_CONFIG[roleKey] || ROLE_CONFIG.backend;

    const roleSkills = await Skill.find({ slug: { $in: role.skills } });
    if (!roleSkills.length) {
      return res.json({
        role: { key: role.key, label: role.label },
        readiness: 0,
        bySkill: {},
        missingSkills: role.skills
      });
    }

    const skillIds = roleSkills.map(s => s._id);
    const docs = await StudentSkill.find({ studentId, skillId: { $in: skillIds } });

    if (!docs.length) {
      return res.json({
        role: { key: role.key, label: role.label },
        readiness: 0,
        bySkill: {},
        missingSkills: roleSkills.map(s => s.slug)
      });
    }

    const skillById = new Map(roleSkills.map(s => [String(s._id), s]));

    let total = 0;
    const bySkill = {};
    for (const d of docs) {
      total += d.skillScore || 0;
      const meta = skillById.get(String(d.skillId));
      const name = meta?.name || 'Skill';
      bySkill[name] = d.skillScore || 0;
    }

    const readiness = docs.length ? (total / docs.length) : 0;

    const presentSlugs = new Set(docs.map(d => {
      const meta = skillById.get(String(d.skillId));
      return meta?.slug;
    }).filter(Boolean));
    const missingSkills = roleSkills
      .map(s => s.slug)
      .filter(slug => !presentSlugs.has(slug));

    res.json({
      role: { key: role.key, label: role.label },
      readiness,
      bySkill,
      missingSkills
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Role score failed' });
  }
});

export default router;
