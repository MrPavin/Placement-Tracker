/**
 * Tests for the coding-profile algorithm: per-problem scoring, automatic
 * language detection, and cohort-relative placement.
 *
 *   node test/coding.test.mjs
 */
import {
  pointsForRating, normalizeLanguage, analyzeProfile, rawAchievement, absoluteCodingScore
} from '../src/services/codingAnalyzer.js';
import {
  buildCohortSnapshot, relativeScore, relativeWeight, normalCdf
} from '../src/services/cohort.js';

let pass = 0;
let fail = 0;

const ok = (name, condition, detail = '') => {
  if (condition) { pass += 1; console.log(`  PASS  ${name}`); }
  else { fail += 1; console.log(`  FAIL  ${name}${detail ? `\n        ${detail}` : ''}`); }
};
const near = (a, b, tolerance = 0.05) => Math.abs(a - b) <= tolerance;

// ---------------------------------------------------------------------------
console.log('\nPer-problem scoring');
// ---------------------------------------------------------------------------
ok('a Codeforces 800 is the unit problem', pointsForRating(800) === 1);
ok('difficulty is superlinear, not proportional',
  pointsForRating(1600) > pointsForRating(800) * 3,
  `1600 scored ${pointsForRating(1600)}, 800 scored ${pointsForRating(800)}`);
ok('one 2400 outweighs ten 800s', pointsForRating(2400) > 10, `got ${pointsForRating(2400)}`);
ok('unrated problems fall back to mid difficulty', pointsForRating(null) === 2.6);
ok('points are capped so one absurd rating cannot dominate', pointsForRating(99999) <= 60);

// ---------------------------------------------------------------------------
console.log('\nAutomatic language detection');
// ---------------------------------------------------------------------------
const langCases = [
  ['Java', 'java'], ['Java 11', 'java'], ['Java 8', 'java'],
  ['C++', 'cpp'], ['GNU C++17 (64)', 'cpp'], ['Cpp', 'cpp'],
  ['C#', 'csharp'], ['Mono C# .NET', 'csharp'],
  ['C', 'c'], ['GNU C11', 'c'],
  ['Python3', 'python'], ['PyPy 3-64', 'python'],
  ['JavaScript', 'javascript'], ['TypeScript', 'javascript'],
  ['MySQL', 'sql'], ['MS SQL Server', 'sql'], ['Oracle', 'sql'],
  ['Kotlin', 'kotlin'], ['Go', 'go'], ['Rust', 'rust']
];
for (const [input, expected] of langCases) {
  ok(`"${input}" -> ${expected}`, normalizeLanguage(input) === expected, `got ${normalizeLanguage(input)}`);
}
ok('C++ is never mistaken for C', normalizeLanguage('GNU C++20') === 'cpp');
ok('JavaScript is never mistaken for Java', normalizeLanguage('JavaScript') === 'javascript');
ok('an untracked language returns null', normalizeLanguage('Brainfuck') === null);

// ---------------------------------------------------------------------------
console.log('\nProfile analysis');
// ---------------------------------------------------------------------------
const exactProfile = analyzeProfile({
  platform: 'codeforces',
  handle: 'x',
  stats: { rating: 1900 },
  detail: {
    problems: [
      { id: '1-A', name: 'Watermelon', rating: 800, language: 'GNU C++17' },
      { id: '2-B', name: 'Theatre', rating: 1600, language: 'GNU C++17' },
      { id: '3-C', name: 'Hard one', rating: 2200, language: 'Java 11' }
    ]
  }
});
ok('exact path counts every problem', exactProfile.solvedCount === 3);
ok('exact path flags itself as exact', exactProfile.exact === true);
ok('exact path prices problems individually',
  near(exactProfile.volumePoints, 1 + pointsForRating(1600) + pointsForRating(2200), 0.2),
  `got ${exactProfile.volumePoints}`);
ok('exact path attributes points to the language each problem was solved in',
  near(exactProfile.byLanguagePoints.get('cpp'), 1 + pointsForRating(1600), 0.2)
    && near(exactProfile.byLanguagePoints.get('java'), pointsForRating(2200), 0.2),
  `cpp=${exactProfile.byLanguagePoints.get('cpp')} java=${exactProfile.byLanguagePoints.get('java')}`);
ok('one hard problem outweighs two easy ones, even across languages',
  exactProfile.byLanguagePoints.get('java') > exactProfile.byLanguagePoints.get('cpp'),
  'a single 2200 should beat an 800 plus a 1600');
ok('hardest problems are surfaced first',
  exactProfile.hardestProblems[0].name === 'Hard one');

const bucketProfile = analyzeProfile({
  platform: 'leetcode',
  handle: 'y',
  stats: { easy: 100, medium: 100, hard: 100, solved: 300 },
  detail: { languages: [{ name: 'Java', solved: 240 }, { name: 'Python3', solved: 60 }] }
});
ok('bucket path prices by difficulty', near(bucketProfile.volumePoints, 100 + 260 + 550, 1));
ok('bucket path splits points by detected language share',
  near(bucketProfile.byLanguagePoints.get('java') / bucketProfile.volumePoints, 0.8, 0.01),
  `java share ${(bucketProfile.byLanguagePoints.get('java') / bucketProfile.volumePoints).toFixed(2)}`);
ok('bucket path is not marked exact', bucketProfile.exact === false);

const manualProfile = analyzeProfile({
  platform: 'geeksforgeeks', handle: 'z',
  stats: { solved: 100 }, languages: ['java']
});
ok('a platform with no API still scores from typed-in stats', manualProfile.volumePoints > 0);
ok('and still attributes to the declared language', manualProfile.byLanguagePoints.get('java') > 0);

// ---------------------------------------------------------------------------
console.log('\nCohort placement');
// ---------------------------------------------------------------------------
const batch = [2390, 1100, 830, 700, 610, 400, 330, 300, 250, 164];
const snapshot = buildCohortSnapshot(batch.map((raw, i) => ({ studentId: `s${i}`, raw })));
const placed = batch.map((raw) => relativeScore(raw, snapshot.overall, absoluteCodingScore(raw)).score);

ok('the batch is fully ranked, best first',
  placed.every((score, i) => i === 0 || placed[i - 1] >= score), placed.join(' '));
ok('the top student scores well above the middle', placed[0] > placed[4] + 2);
ok('an average student lands near 5/10',
  near(relativeScore(snapshot.overall.medianRaw, snapshot.overall, 5).score, 5, 0.6),
  `median student got ${relativeScore(snapshot.overall.medianRaw, snapshot.overall, 5).score}`);
ok('nobody is crushed to zero just for being last', placed[placed.length - 1] > 0.5,
  `last place got ${placed[placed.length - 1]}`);
ok('every score stays inside 0-10', placed.every((s) => s >= 0 && s <= 10));

console.log('\nCohort edge cases');
const single = buildCohortSnapshot([{ studentId: 'a', raw: 500 }]);
ok('a cohort of one falls back to absolute',
  relativeScore(500, single.overall, absoluteCodingScore(500)).mode === 'absolute');
ok('and is not told it is exactly average',
  relativeScore(500, single.overall, absoluteCodingScore(500)).score !== 5);

const identical = buildCohortSnapshot(Array.from({ length: 8 }, (_, i) => ({ studentId: `i${i}`, raw: 400 })));
ok('zero variance does not divide by zero',
  Number.isFinite(relativeScore(400, identical.overall, absoluteCodingScore(400)).score));
ok('zero variance puts everyone at the middle',
  relativeScore(400, identical.overall, absoluteCodingScore(400)).percentile === 50);

ok('no coding profile scores zero, not "below average"',
  relativeScore(0, snapshot.overall, 0).score === 0);

const withOutlier = buildCohortSnapshot([...batch, 500000].map((raw, i) => ({ studentId: `o${i}`, raw })));
const medianBefore = relativeScore(610, snapshot.overall, absoluteCodingScore(610)).score;
const medianAfter = relativeScore(610, withOutlier.overall, absoluteCodingScore(610)).score;
ok('winsorising blunts a 500k outlier', Math.abs(medianBefore - medianAfter) < 1.5,
  `median moved ${medianBefore} -> ${medianAfter}`);

ok('relative weight ramps with cohort size',
  relativeWeight(1) === 0 && relativeWeight(3) === 0 && relativeWeight(10) === 1
    && relativeWeight(6) > 0 && relativeWeight(6) < 1);

ok('normalCdf is a valid CDF',
  near(normalCdf(0), 0.5, 0.001) && normalCdf(-3) < 0.002 && normalCdf(3) > 0.998);

// ---------------------------------------------------------------------------
console.log('\nWhole-student achievement');
// ---------------------------------------------------------------------------
const achievement = rawAchievement([
  { platform: 'leetcode', handle: 'a', stats: { easy: 150, medium: 350, hard: 100, rating: 2100, contests: 30, streak: 120 },
    detail: { languages: [{ name: 'Java', solved: 500 }, { name: 'Python3', solved: 100 }] } }
]);
ok('volume dominates the raw figure', achievement.volumePoints > achievement.ratingBonus * 3);
ok('contest bonus is bounded', achievement.ratingBonus <= 70, `got ${achievement.ratingBonus}`);
ok('consistency bonus is bounded', achievement.consistencyBonus <= 25, `got ${achievement.consistencyBonus}`);
ok('languages carry through to the student total', achievement.byLanguagePoints.get('java') > 0);
ok('an empty profile list is harmless', rawAchievement([]).raw === 0);

const beginner = rawAchievement([{ platform: 'leetcode', handle: 'b', stats: { easy: 30, medium: 5, hard: 0, solved: 35 } }]);
ok('a beginner scores far below a strong student', beginner.raw < achievement.raw / 8);
ok('absolute score is monotonic',
  absoluteCodingScore(beginner.raw) < absoluteCodingScore(achievement.raw));

console.log(`\n  ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
