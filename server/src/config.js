import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = path.resolve(__dirname, '..');

export const config = {
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017',
  // Deliberately not `placement_tracker` - that name belongs to the v1
  // prototype's schema, and the two data models are not compatible.
  mongoDb: process.env.MONGO_DB || 'placement_tracker_v2',
  dbDriver: (process.env.DB_DRIVER || 'auto').toLowerCase(),
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiry: '7d',
  uploadDir: path.resolve(ROOT_DIR, process.env.UPLOAD_DIR || 'uploads'),
  dataDir: path.resolve(ROOT_DIR, 'data'),
  enableLiveFetch: String(process.env.ENABLE_LIVE_FETCH ?? 'true') === 'true'
};
