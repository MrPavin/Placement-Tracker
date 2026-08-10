import { randomUUID } from 'crypto';
import { config } from '../config.js';
import { createJsonDb } from './jsonAdapter.js';
import { createMongoDb } from './mongoAdapter.js';

let db = null;

export const COLLECTIONS = {
  users: 'users',
  profiles: 'profiles',
  certificates: 'certificates',
  codingProfiles: 'codingProfiles',
  projects: 'projects',
  assessments: 'assessments',
  skillScores: 'skillScores',
  offers: 'offers',
  applications: 'applications',
  pipeline: 'pipeline',
  notifications: 'notifications',
  savedSearches: 'savedSearches'
};

/**
 * Picks MongoDB when it answers a ping, otherwise falls back to the JSON file
 * store so the app always boots. `DB_DRIVER=json|mongo` forces one of them.
 */
export async function initDb() {
  if (db) return db;

  const wantsJson = config.dbDriver === 'json';
  const wantsMongo = config.dbDriver === 'mongo' || config.dbDriver === 'mongodb';

  if (!wantsJson) {
    try {
      db = await createMongoDb({ uri: config.mongoUri, dbName: config.mongoDb });
      console.log(`[db] connected to ${db.label}`);
      return db;
    } catch (err) {
      if (wantsMongo) throw new Error(`DB_DRIVER=mongo but connection failed: ${err.message}`);
      console.warn(`[db] MongoDB unavailable (${err.message}) - falling back to the JSON file store.`);
    }
  }

  db = createJsonDb({ dataDir: config.dataDir });
  console.log(`[db] using ${db.label}`);
  return db;
}

export function getDb() {
  if (!db) throw new Error('Database not initialised - call initDb() first');
  return db;
}

export function col(name) {
  return getDb().collection(name);
}

export const newId = () => randomUUID();

/** Every document gets a string id plus timestamps, on both drivers. */
export function stamp(doc) {
  const now = new Date().toISOString();
  return { _id: newId(), createdAt: now, updatedAt: now, ...doc };
}

export function touch(patch) {
  return { ...patch, updatedAt: new Date().toISOString() };
}
