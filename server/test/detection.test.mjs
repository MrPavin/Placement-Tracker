/**
 * Skill-detection regression tests.
 *
 * The scoring engine attributes certificates and projects to skills by matching
 * aliases against free text, so a sloppy alias silently corrupts every score
 * derived from it. The "false positives" block below is the important half:
 * each case here is a bug that actually shipped at some point.
 *
 *   node test/detection.test.mjs
 */
import { detectSkills } from '../src/services/skillCatalog.js';

let pass = 0;
let fail = 0;

const check = (name, text, expected = [], forbidden = []) => {
  const got = detectSkills(text).map((hit) => hit.slug);
  const missing = expected.filter((slug) => !got.includes(slug));
  const wrong = forbidden.filter((slug) => got.includes(slug));

  if (!missing.length && !wrong.length) {
    pass += 1;
    console.log(`  PASS  ${name}`);
    return;
  }
  fail += 1;
  console.log(`  FAIL  ${name}`);
  console.log(`        got: [${got}]`);
  if (missing.length) console.log(`        missing: [${missing}]`);
  if (wrong.length) console.log(`        false positive: [${wrong}]`);
};

console.log('\nSkill detection — true positives');
check('Java Spring project', 'A REST API built with Java, Spring Boot and MySQL', ['java', 'sql', 'backend']);
check('React stack', 'React, Redux and Tailwind frontend', ['react', 'frontend']);
check('Node stack', 'Node.js and Express.js backend service', ['nodejs', 'backend']);
check('Deep learning cert', 'DeepLearning.AI TensorFlow Developer Certificate', ['deep-learning']);
check('AWS cert', 'AWS Certified Solutions Architect - Associate', ['cloud']);
check('Security cert', 'Certified Ethical Hacker (CEH)', ['cybersecurity']);
check('UX cert', 'Google UX Design Professional Certificate', ['ui-ux']);
check('DSA', 'Dynamic programming and graph theory practice', ['dsa']);
check('Kubernetes', 'Certified Kubernetes Application Developer', ['devops']);
check('C language', 'Embedded C programming for microcontrollers', ['c']);
check('C++', 'Competitive programming in C++ with STL', ['cpp']);
check('Android', 'Kotlin and Jetpack Compose Android app', ['mobile', 'kotlin']);
check('Data analytics', 'Power BI dashboards and SQL reporting', ['data-science', 'sql']);

console.log('\nSkill detection — false positives');
check('"REST API" in a Java project is not Node.js',
  'A REST API for a bank ledger built with Java and Spring Boot', ['java'], ['nodejs']);
check('A linked-list "node" is not Node.js',
  'Implemented a linked list node and tree node traversal', [], ['nodejs']);
check('"CSE" does not contain the C language', 'B.E. CSE at Anna University', [], ['c']);
check('"C++" does not also match C', 'Solved problems in C++', ['cpp'], ['c']);
check('"HTML" does not contain ML', 'HTML and CSS layout work', ['frontend'], ['machine-learning']);
check('"Science" does not contain C', 'Bachelor of Science in Data Science', ['data-science'], ['c']);
check('The verb "go" is not Golang', 'I go to college and study algorithms', ['dsa'], ['go']);
check('"soundcloud" is not a cloud platform', 'Built a soundcloud clone', [], ['cloud']);
check('A bare participation line proves no skill', 'Certificate of participation', [], []);

console.log(`\n  ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
