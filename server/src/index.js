import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import fs from 'fs';
import { config } from './config.js';
import { initDb } from './db/index.js';
import { ensureSeed } from './db/seed.js';

import metaRouter from './routes/meta.js';
import authRouter from './routes/auth.js';
import studentRouter from './routes/student.js';
import certificatesRouter from './routes/certificates.js';
import codingRouter from './routes/coding.js';
import projectsRouter from './routes/projects.js';
import recruiterRouter from './routes/recruiter.js';
import notificationsRouter from './routes/notifications.js';

const app = express();

app.use(cors({ origin: [config.clientOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

fs.mkdirSync(config.uploadDir, { recursive: true });
app.use('/uploads', express.static(config.uploadDir));

app.use('/api', metaRouter);
app.use('/api/auth', authRouter);
app.use('/api/student', studentRouter);
app.use('/api/certificates', certificatesRouter);
app.use('/api/coding', codingRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/recruiter', recruiterRouter);
app.use('/api/notifications', notificationsRouter);

app.use((req, res) => res.status(404).json({ error: `No route for ${req.method} ${req.path}` }));

// eslint-disable-next-line no-unused-vars -- Express identifies error handlers by arity
app.use((err, req, res, next) => {
  console.error(`[error] ${req.method} ${req.path}:`, err);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'Something went wrong on our side' });
});

const start = async () => {
  await initDb();
  await ensureSeed();
  app.listen(config.port, () => {
    console.log(`\n  Placement Tracker API  →  http://localhost:${config.port}`);
    console.log(`  Client origin          →  ${config.clientOrigin}\n`);
  });
};

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
