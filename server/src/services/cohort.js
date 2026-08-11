/**
 * ===========================================================================
 *  Cohort-relative scoring
 * ===========================================================================
 *  A student's coding score is their standing against the rest of the batch:
 *  the average student scores 5/10, and everyone else is placed by how far
 *  from that average they sit.
 *
 *  Three things make this behave sensibly on real data:
 *
 *  1. LOG TRANSFORM. Problem counts are heavily right-skewed — a handful of
 *     students solve ten times what the median does. Taking ln(1 + raw) before
 *     any averaging stops those few from dragging the mean so far right that
 *     two thirds of the batch land below "average".
 *
 *  2. WINSORISING. The extreme 10% at each end are pulled to the 10th/90th
 *     percentile before computing the mean and spread, so one outlier cannot
 *     compress everybody else into a narrow band.
 *
 *  3. BLENDING. A percentile is meaningless in a batch of two. Below 4
 *     students the score is purely absolute; it fades into fully relative as
 *     the batch reaches 10. This is what stops the first student to sign up
 *     from being told they are exactly average.
 * ===========================================================================
 */

const MIN_COHORT_FOR_ANY_RELATIVE = 4;
const COHORT_FOR_FULL_RELATIVE = 10;

/**
 * Points per standard deviation. At 2.0 the average student sits on 5/10, one
 * standard deviation above lands on 7, and two above on 9 — so the full range
 * is used without a merely-above-average student reading as exceptional.
 */
const Z_SCORE_SLOPE = 2;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round1 = (value) => Math.round(value * 10) / 10;

/** Abramowitz & Stegun 7.1.26 — good to ~1.5e-7, plenty for a 0-10 score. */
function erf(x) {
  const sign = x < 0 ? -1 : 1;
  const abs = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * abs);
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  return sign * (1 - poly * Math.exp(-abs * abs));
}

/** Standard normal CDF: probability a value falls below z. */
export const normalCdf = (z) => 0.5 * (1 + erf(z / Math.SQRT2));

function percentileValue(sorted, fraction) {
  if (!sorted.length) return 0;
  const position = clamp(fraction, 0, 1) * (sorted.length - 1);
  const low = Math.floor(position);
  const high = Math.ceil(position);
  if (low === high) return sorted[low];
  return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

/**
 * Builds the distribution every relative score is measured against.
 *
 * @param {Array<{studentId: string, raw: number, byLanguagePoints?: Map|object}>} entries
 *        Only students who have actually linked a profile belong here — a
 *        student with no coding profile has nothing to rank and is excluded.
 */
export function buildCohortSnapshot(entries = []) {
  const active = entries.filter((entry) => (entry.raw || 0) > 0);

  const overall = distributionOf(active.map((entry) => entry.raw));

  // Per-language distributions, so "good at Java" is judged against the
  // students who actually write Java rather than against the whole batch.
  const languageValues = new Map();
  for (const entry of active) {
    const points = toMap(entry.byLanguagePoints);
    for (const [slug, value] of points) {
      if (!(value > 0)) continue;
      if (!languageValues.has(slug)) languageValues.set(slug, []);
      languageValues.get(slug).push(value);
    }
  }

  const byLanguage = {};
  for (const [slug, values] of languageValues) {
    byLanguage[slug] = distributionOf(values);
  }

  return {
    overall,
    byLanguage,
    size: active.length,
    totalStudents: entries.length,
    computedAt: new Date().toISOString()
  };
}

/** Mean/spread of ln(1 + x), after winsorising the tails. */
function distributionOf(values = []) {
  const clean = values.filter((value) => Number.isFinite(value) && value > 0).map((value) => Math.log1p(value));
  const n = clean.length;
  if (!n) return { n: 0, mean: 0, stdev: 0, meanRaw: 0, medianRaw: 0 };

  const sorted = clean.slice().sort((a, b) => a - b);
  const low = percentileValue(sorted, 0.1);
  const high = percentileValue(sorted, 0.9);
  const winsorised = clean.map((value) => clamp(value, low, high));

  const mean = winsorised.reduce((sum, value) => sum + value, 0) / n;
  const variance = winsorised.reduce((sum, value) => sum + (value - mean) ** 2, 0) / n;

  return {
    n,
    mean,
    stdev: Math.sqrt(variance),
    meanRaw: round1(Math.expm1(mean)),
    medianRaw: round1(Math.expm1(percentileValue(sorted, 0.5))),
    p90Raw: round1(Math.expm1(high))
  };
}

/** How much of the final score comes from the batch rather than the curve. */
export function relativeWeight(cohortSize) {
  if (cohortSize < MIN_COHORT_FOR_ANY_RELATIVE) return 0;
  const span = COHORT_FOR_FULL_RELATIVE - MIN_COHORT_FOR_ANY_RELATIVE;
  return clamp((cohortSize - MIN_COHORT_FOR_ANY_RELATIVE) / span, 0, 1);
}

/**
 * Places one raw value inside a distribution.
 *
 * @param {number} raw           the student's absolute achievement
 * @param {object} distribution  from buildCohortSnapshot
 * @param {number} absolute      absolute 0-10 fallback for small cohorts
 * @returns {{score, percentile, z, mode, weight}}
 */
export function relativeScore(raw, distribution, absolute = 0) {
  if (!raw || raw <= 0) {
    return { score: 0, percentile: 0, z: null, mode: 'none', weight: 0 };
  }

  const weight = relativeWeight(distribution?.n || 0);
  if (weight === 0) {
    return { score: round1(absolute), percentile: null, z: null, mode: 'absolute', weight: 0 };
  }

  // Everyone identical (or a single distinct value): no spread to rank within.
  if (!distribution.stdev || distribution.stdev < 1e-6) {
    const blended = weight * 5 + (1 - weight) * absolute;
    return { score: round1(blended), percentile: 50, z: 0, mode: 'flat', weight };
  }

  const z = (Math.log1p(raw) - distribution.mean) / distribution.stdev;
  const percentile = normalCdf(z);

  // Score from the z-score rather than the percentile. Both put the average
  // student at 5/10, but percentile-linear mapping exaggerates tiny gaps in
  // the crowded middle of a batch and flattens real gaps at the ends — and it
  // forces the weakest student to ~0 however much they have actually done.
  // A T-score keeps the spacing proportional to genuine distance from average.
  const relative = 5 + z * Z_SCORE_SLOPE;
  const blended = weight * clamp(relative, 0, 10) + (1 - weight) * absolute;

  return {
    score: round1(clamp(blended, 0, 10)),
    percentile: Math.round(percentile * 100),
    z: Math.round(z * 100) / 100,
    mode: weight >= 1 ? 'relative' : 'blended',
    weight: Math.round(weight * 100) / 100
  };
}

/**
 * Convenience wrapper: score a student against a snapshot, overall and per
 * language, in one call.
 */
export function placeStudent({ raw, byLanguagePoints }, snapshot, absoluteFn) {
  const overall = relativeScore(raw, snapshot.overall, absoluteFn(raw));

  const languages = {};
  for (const [slug, points] of toMap(byLanguagePoints)) {
    if (!(points > 0)) continue;
    languages[slug] = relativeScore(points, snapshot.byLanguage?.[slug] || null, absoluteFn(points));
  }

  return { overall, languages };
}

function toMap(value) {
  if (!value) return new Map();
  if (value instanceof Map) return value;
  return new Map(Object.entries(value));
}

/** Maps are not JSON — flatten for storage. */
export const mapToObject = (map) => (map instanceof Map ? Object.fromEntries(map) : (map || {}));
