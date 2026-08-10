/**
 * A tiny subset of the MongoDB query language, implemented in memory so the
 * JSON file store accepts exactly the same filters the Mongo driver does.
 * Supported: equality, $in, $nin, $ne, $gte, $gt, $lte, $lt, $exists,
 * $regex (with $options), plus top-level $or / $and.
 */

function getPath(doc, dottedPath) {
  return dottedPath.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), doc);
}

function matchOperators(value, ops) {
  return Object.entries(ops).every(([op, operand]) => {
    switch (op) {
      case '$in':
        return Array.isArray(value)
          ? value.some((v) => operand.includes(v))
          : operand.includes(value);
      case '$nin':
        return Array.isArray(value)
          ? !value.some((v) => operand.includes(v))
          : !operand.includes(value);
      case '$ne':
        return value !== operand;
      case '$gt':
        return value != null && value > operand;
      case '$gte':
        return value != null && value >= operand;
      case '$lt':
        return value != null && value < operand;
      case '$lte':
        return value != null && value <= operand;
      case '$exists':
        return (value !== undefined) === Boolean(operand);
      case '$regex': {
        const flags = ops.$options || '';
        return new RegExp(operand, flags).test(String(value ?? ''));
      }
      case '$options':
        return true; // handled alongside $regex
      default:
        return false;
    }
  });
}

export function matches(doc, filter = {}) {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === '$or') return condition.some((sub) => matches(doc, sub));
    if (key === '$and') return condition.every((sub) => matches(doc, sub));

    const value = getPath(doc, key);

    if (condition && typeof condition === 'object' && !Array.isArray(condition)) {
      const keys = Object.keys(condition);
      if (keys.some((k) => k.startsWith('$'))) return matchOperators(value, condition);
    }

    if (Array.isArray(value) && !Array.isArray(condition)) return value.includes(condition);
    if (Array.isArray(condition)) return JSON.stringify(value) === JSON.stringify(condition);
    return value === condition;
  });
}

export function sortDocs(docs, sort) {
  if (!sort) return docs;
  const entries = Object.entries(sort);
  return docs.slice().sort((a, b) => {
    for (const [field, dir] of entries) {
      const av = getPath(a, field);
      const bv = getPath(b, field);
      if (av === bv) continue;
      if (av == null) return 1;
      if (bv == null) return -1;
      return (av > bv ? 1 : -1) * (dir < 0 ? -1 : 1);
    }
    return 0;
  });
}

/** Applies a `{ $set, $inc, $push, $pull }` style update to a plain object. */
export function applyUpdate(doc, update) {
  const next = { ...doc };
  const { $set, $inc, $push, $pull, $unset, ...replace } = update;

  Object.assign(next, replace);

  if ($set) {
    for (const [key, value] of Object.entries($set)) setPath(next, key, value);
  }
  if ($unset) {
    for (const key of Object.keys($unset)) setPath(next, key, undefined);
  }
  if ($inc) {
    for (const [key, value] of Object.entries($inc)) {
      setPath(next, key, (getPath(next, key) || 0) + value);
    }
  }
  if ($push) {
    for (const [key, value] of Object.entries($push)) {
      const current = getPath(next, key);
      setPath(next, key, [...(Array.isArray(current) ? current : []), value]);
    }
  }
  if ($pull) {
    for (const [key, value] of Object.entries($pull)) {
      const current = getPath(next, key);
      if (Array.isArray(current)) setPath(next, key, current.filter((item) => !matches({ v: item }, { v: value })));
    }
  }
  return next;
}

function setPath(target, dottedPath, value) {
  const parts = dottedPath.split('.');
  let cursor = target;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const key = parts[i];
    if (typeof cursor[key] !== 'object' || cursor[key] === null) cursor[key] = {};
    else cursor[key] = { ...cursor[key] };
    cursor = cursor[key];
  }
  const last = parts[parts.length - 1];
  if (value === undefined) delete cursor[last];
  else cursor[last] = value;
}
