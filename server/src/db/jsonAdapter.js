import fs from 'fs';
import path from 'path';
import { matches, sortDocs, applyUpdate } from './query.js';

/**
 * Zero-dependency persistence: the whole database lives in one JSON file that
 * is loaded on boot and written back (debounced) after every mutation.
 * Good enough for a prototype / demo; swap DB_DRIVER to use MongoDB instead.
 */
export function createJsonDb({ dataDir, fileName = 'placement-tracker.json' }) {
  fs.mkdirSync(dataDir, { recursive: true });
  const filePath = path.join(dataDir, fileName);

  let state = {};
  try {
    if (fs.existsSync(filePath)) state = JSON.parse(fs.readFileSync(filePath, 'utf8')) || {};
  } catch (err) {
    console.warn(`[db] Could not parse ${filePath}, starting empty:`, err.message);
    state = {};
  }

  let flushTimer = null;
  const flush = () => {
    clearTimeout(flushTimer);
    flushTimer = setTimeout(() => {
      fs.writeFile(filePath, JSON.stringify(state, null, 2), (err) => {
        if (err) console.error('[db] write failed:', err.message);
      });
    }, 25);
  };

  const bucket = (name) => {
    if (!Array.isArray(state[name])) state[name] = [];
    return state[name];
  };

  const clone = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : doc);

  function collection(name) {
    return {
      async find(filter = {}, { sort, limit, skip = 0 } = {}) {
        let rows = bucket(name).filter((doc) => matches(doc, filter));
        rows = sortDocs(rows, sort);
        if (skip) rows = rows.slice(skip);
        if (limit) rows = rows.slice(0, limit);
        return rows.map(clone);
      },
      async findOne(filter = {}) {
        return clone(bucket(name).find((doc) => matches(doc, filter)) || null);
      },
      async count(filter = {}) {
        return bucket(name).filter((doc) => matches(doc, filter)).length;
      },
      async insert(doc) {
        bucket(name).push(doc);
        flush();
        return clone(doc);
      },
      async insertMany(docs) {
        bucket(name).push(...docs);
        flush();
        return docs.map(clone);
      },
      async update(filter, update) {
        const rows = bucket(name);
        const index = rows.findIndex((doc) => matches(doc, filter));
        if (index === -1) return null;
        rows[index] = applyUpdate(rows[index], update);
        flush();
        return clone(rows[index]);
      },
      async updateMany(filter, update) {
        const rows = bucket(name);
        let modified = 0;
        rows.forEach((doc, index) => {
          if (matches(doc, filter)) {
            rows[index] = applyUpdate(doc, update);
            modified += 1;
          }
        });
        if (modified) flush();
        return modified;
      },
      async upsert(filter, update, defaults = {}) {
        const existing = await this.update(filter, update);
        if (existing) return existing;
        const created = applyUpdate({ ...defaults, ...filter }, update);
        return this.insert(created);
      },
      async remove(filter) {
        const rows = bucket(name);
        const kept = rows.filter((doc) => !matches(doc, filter));
        const removed = rows.length - kept.length;
        state[name] = kept;
        if (removed) flush();
        return removed;
      },
      async drop() {
        state[name] = [];
        flush();
      }
    };
  }

  return {
    driver: 'json',
    label: `JSON file store (${filePath})`,
    collection,
    async close() {
      clearTimeout(flushTimer);
      fs.writeFileSync(filePath, JSON.stringify(state, null, 2));
    }
  };
}
