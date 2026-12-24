/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// Cross-repo guard skip census (S-tokens-006, finding phlix-tokens-005).
//
// WHY THIS EXISTS: the estate cross-repo guards — test/themes-vocabulary.test.mjs,
// test/consumer-refs.test.mjs and test/pin-skew.test.mjs — resolve their
// siblings as ../<repo> and self-skip on a single-repo clone (the estate
// cross-repo-guard convention). That made hosted CI green while executing
// ZERO of those legs, and the only run of them was a README-assigned human
// duty ("run it on an estate dev checkout before cascading") that nothing
// recorded or enforced. Finding tokens-005.
//
// This script is the loud half of the cure. It reads a vitest JSON report
// (the `test` job's `--reporter=json` artifact) and counts skipped/pending
// assertions inside the three guard files:
//
//   * default mode (single-repo push CI): any skipped guard leg emits a
//     `::warning::` naming the count — the suite still passes, but the run
//     is now disclosed as partial instead of silently green.
//   * --require-zero (the scheduled `cross-repo` job, which clones the
//     siblings so every leg MUST run): any skip is a `::error::` and exit 1.
//     A leg that skipped on a job whose whole purpose is executing them is
//     exactly the silent-leg class this step cures — never a green.
//   * --summary FILE appends a markdown census block to $GITHUB_STEP_SUMMARY
//     so the scheduled run REPORTS the executed counts, not just their
//     absence of skips.
//
// The count is measured from the report, never hardcoded: the leg roster
// grows (tokens-005 counted 15 before S-tokens-013 hoisted the git arms into
// visible skipIf legs), and a stale literal threshold is how a warning stops
// firing while looking maintained. A missing/corrupt report exits 2 — a
// broken census is never read as a green one (ceiling-silence law, the
// audit-gate shape).

import { appendFileSync, readFileSync } from 'node:fs';

const GUARD_FILES = [
  'test/themes-vocabulary.test.mjs',
  'test/consumer-refs.test.mjs',
  'test/pin-skew.test.mjs',
];

// Vitest reports skipIf/it.skip as "skipped"; "pending"/"todo" are the other
// non-executed shapes — count all of them, a guard leg that never ran is
// never a leg that passed.
const SKIP_STATUSES = new Set(['skipped', 'pending', 'todo']);

function fail2(msg) {
  console.log(`::error::cross-repo skip census: ${msg}`);
  process.exit(2);
}

const argv = process.argv.slice(2);
let reportPath = null;
let requireZero = false;
let summaryPath = null;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--require-zero') requireZero = true;
  else if (a === '--summary') {
    summaryPath = argv[++i];
    if (!summaryPath) fail2('--summary needs a file path');
  } else if (a.startsWith('-')) fail2(`unknown flag ${a}`);
  else if (reportPath === null) reportPath = a;
  else fail2(`unexpected argument ${a}`);
}
if (reportPath === null) {
  console.error('usage: node scripts/cross-repo-skip-census.mjs <vitest-json-report> [--require-zero] [--summary FILE]');
  process.exit(2);
}

let report;
try {
  report = JSON.parse(readFileSync(reportPath, 'utf8'));
} catch (e) {
  fail2(`cannot read vitest JSON report ${reportPath} (${e.message})`);
}
if (!report || !Array.isArray(report.testResults)) {
  fail2(`${reportPath} is not a vitest JSON report (no testResults array) — the census cannot verify what it cannot see`);
}

// One row per guard file; a guard file absent from the report is structural
// (the suite did not run it), so the census refuses rather than reporting 0.
const rows = [];
for (const guard of GUARD_FILES) {
  const file = report.testResults.find((f) => typeof f.name === 'string' && f.name.endsWith(guard));
  if (!file) fail2(`guard file ${guard} is missing from ${reportPath} — the census would be vacuous`);
  const assertions = Array.isArray(file.assertionResults) ? file.assertionResults : [];
  const skipped = assertions.filter((a) => SKIP_STATUSES.has(a.status));
  rows.push({ guard, total: assertions.length, skipped });
}

const skippedTotal = rows.reduce((n, r) => n + r.skipped.length, 0);
const assertionsTotal = rows.reduce((n, r) => n + r.total, 0);

for (const r of rows) {
  console.log(`census ${r.guard}: ${r.total - r.skipped.length}/${r.total} executed, ${r.skipped.length} skipped`);
  for (const a of r.skipped) console.log(`  SKIPPED: ${a.fullName ?? a.title}`);
}

if (summaryPath) {
  const lines = [
    '',
    '## Cross-repo guard skip census',
    '',
    '| guard file | executed | skipped |',
    '| --- | ---: | ---: |',
    ...rows.map((r) => `| \`${r.guard}\` | ${r.total - r.skipped.length} | ${r.skipped.length} |`),
    `| **total** | **${assertionsTotal - skippedTotal}** | **${skippedTotal}** |`,
    '',
    skippedTotal === 0
      ? `All ${assertionsTotal} cross-repo guard legs executed.`
      : `**${skippedTotal} of ${assertionsTotal}** cross-repo guard legs did not execute — this run is partial.`,
    '',
  ];
  try {
    appendFileSync(summaryPath, lines.join('\n'));
  } catch (e) {
    // The summary is disclosure sugar; failing the gate over an unwritable
    // annotation file would let the cosmetic half veto the load-bearing one.
    console.log(`::warning::cross-repo skip census: could not write summary to ${summaryPath} (${e.message})`);
  }
}

if (skippedTotal === 0) {
  console.log(`cross-repo skip census: 0 skipped — all ${assertionsTotal} guard-file legs executed.`);
  process.exit(0);
}

const message =
  `${skippedTotal} cross-repo guard legs skipped (of ${assertionsTotal} in ` +
  `${GUARD_FILES.join(', ')}) — the estate pins did NOT run in this checkout. ` +
  (requireZero
    ? 'This job clones the siblings precisely so these legs execute: a skip here is drift or a broken estate layout, never a pass.'
    : 'Hosted single-repo CI clones phlix-tokens alone; the weekly scheduled cross-repo job (or an estate checkout) is what executes them.');

if (requireZero) {
  console.log(`::error::${message}`);
  process.exit(1);
}
console.log(`::warning::${message}`);
process.exit(0);
