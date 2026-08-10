import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { randomUUID } from 'crypto';
import { config } from '../config.js';

fs.mkdirSync(config.uploadDir, { recursive: true });

const ALLOWED = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${randomUUID().slice(0, 8)}${ext}`);
  }
});

export const uploadCertificate = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED.has(ext)) {
      return cb(new Error('Only PDF, PNG, JPG and WEBP files are accepted'));
    }
    return cb(null, true);
  }
}).single('file');

/** Wraps multer so its errors come back as clean JSON instead of a stack trace. */
export function handleUpload(req, res, next) {
  uploadCertificate(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'File is larger than 8 MB' : err.message;
      return res.status(400).json({ error: message });
    }
    return next();
  });
}
