import { col, COLLECTIONS, stamp } from '../db/index.js';

export async function notify(userId, { type = 'info', title, message, link = null }) {
  if (!userId || !title) return null;
  return col(COLLECTIONS.notifications).insert(stamp({ userId, type, title, message, link, read: false }));
}

export async function listNotifications(userId, { limit = 30 } = {}) {
  return col(COLLECTIONS.notifications).find({ userId }, { sort: { createdAt: -1 }, limit });
}

export async function markRead(userId, id) {
  return col(COLLECTIONS.notifications).update({ _id: id, userId }, { $set: { read: true } });
}

export async function markAllRead(userId) {
  return col(COLLECTIONS.notifications).updateMany({ userId, read: false }, { $set: { read: true } });
}
