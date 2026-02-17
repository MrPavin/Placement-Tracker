import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import certificationsRouter from './routes/certifications.js';
import skillsRouter from './routes/skills.js';
import authRouter from './routes/auth.js';
import recruiterRouter from './routes/recruiter.js';
import codingRouter from './routes/coding.js';
import studentsRouter from './routes/students.js';
import projectsRouter from './routes/projects.js';
import interviewsRouter from './routes/interviews.js';
import notificationsRouter from './routes/notifications.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/placement_tracker';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());
app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(__dirname, '..', UPLOAD_DIR)));

// Mongo connection
mongoose.connect(MONGO_URI).then(() => {
  console.log('MongoDB connected');
}).catch(err => {
  console.error('MongoDB connection error:', err.message);
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/certifications', certificationsRouter);
app.use('/api/skills', skillsRouter);
app.use('/api/auth', authRouter);
app.use('/api/recruiter', recruiterRouter);
app.use('/api/coding', codingRouter);
app.use('/api/students', studentsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/interviews', interviewsRouter);
app.use('/api/notifications', notificationsRouter);

// Dummy endpoints for other modules
app.get('/api/students', (req, res) => res.json([{ id: 's1', name: 'Alex Johnson', score: 78, strengths: ['DSA','Web'], growth: [60,62,65,70,72,75,78] }]));

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
