import { MongoClient } from 'mongodb';

/**
 * Mongo-backed implementation of the same collection interface the JSON store
 * exposes. Documents use string `_id`s (uuid) rather than ObjectIds so both
 * drivers behave identically and ids survive a round trip through JSON.
 */
export async function createMongoDb({ uri, dbName, timeoutMs = 2500 }) {
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: timeoutMs,
    connectTimeoutMS: timeoutMs
  });
  await client.connect();
  await client.db(dbName).command({ ping: 1 });
  const database = client.db(dbName);

  function collection(name) {
    const col = database.collection(name);
    return {
      async find(filter = {}, { sort, limit, skip = 0 } = {}) {
        let cursor = col.find(filter);
        if (sort) cursor = cursor.sort(sort);
        if (skip) cursor = cursor.skip(skip);
        if (limit) cursor = cursor.limit(limit);
        return cursor.toArray();
      },
      findOne(filter = {}) {
        return col.findOne(filter);
      },
      count(filter = {}) {
        return col.countDocuments(filter);
      },
      async insert(doc) {
        await col.insertOne(doc);
        return doc;
      },
      async insertMany(docs) {
        if (!docs.length) return [];
        await col.insertMany(docs);
        return docs;
      },
      async update(filter, update) {
        const normalized = normalizeUpdate(update);
        const res = await col.findOneAndUpdate(filter, normalized, { returnDocument: 'after' });
        return res?.value ?? res ?? null;
      },
      async updateMany(filter, update) {
        const res = await col.updateMany(filter, normalizeUpdate(update));
        return res.modifiedCount;
      },
      async upsert(filter, update, defaults = {}) {
        const normalized = normalizeUpdate(update);
        const setOnInsert = { ...defaults, ...filter };
        for (const key of Object.keys(normalized.$set || {})) delete setOnInsert[key];
        const res = await col.findOneAndUpdate(
          filter,
          Object.keys(setOnInsert).length ? { ...normalized, $setOnInsert: setOnInsert } : normalized,
          { returnDocument: 'after', upsert: true }
        );
        return res?.value ?? res ?? null;
      },
      async remove(filter) {
        const res = await col.deleteMany(filter);
        return res.deletedCount;
      },
      async drop() {
        await col.deleteMany({});
      }
    };
  }

  return {
    driver: 'mongodb',
    label: `MongoDB (${uri}/${dbName})`,
    collection,
    close: () => client.close()
  };
}

/** Wraps a bare replacement object in `$set` so callers can use either form. */
function normalizeUpdate(update) {
  const operators = {};
  const plain = {};
  for (const [key, value] of Object.entries(update)) {
    if (key.startsWith('$')) operators[key] = value;
    else plain[key] = value;
  }
  if (Object.keys(plain).length) {
    operators.$set = { ...(operators.$set || {}), ...plain };
  }
  return operators;
}
