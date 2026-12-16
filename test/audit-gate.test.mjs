/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// @vitest-environment node
//
// Guard tests for the npm-audit gate wired as the standalone audit job of
// .github/workflows/ci.yml (estate CI sweep L-tokens-1210, 2026-12-10). The
// pure half under test lives in scripts/lib/audit-gate-lib.mjs — the repo's
// symlink-safe structural law (test/generate-tokens.test.mjs) forbids an
// is-main guard, so the CLI at scripts/audit-gate.mjs runs unconditionally on
// import and only the side-effect-free lib can be exercised in-process.
// Before this gate the repo shipped NO audit leg
// at all, so the two advisory classes measured at the founding — cross-spawn
// 7.0.6 under GHSA-ghv9-86vm-4v8m (critical) + GHSA-m6qr-m48x-3xhh (high) +
// GHSA-w3gc-668g-rf8f (high), and minimatch 11.0.9 under GHSA-3924-r96c-gp9w
// (low) — sat unwatched. Both were cured in-parent-range the same day with a
// lock-only `npm update` (package.json untouched): cross-spawn took 7.1.2,
// minimatch took 11.0.12, `npm audit` now reports zero. The allow-list has
// never admitted an entry and stays EMPTY (maximum strictness): every one of
// the four founding ids below keeps a must-stay-gone fail-loud test, so a lock
// regression (or a GitHub advisory re-extension) reddens CI instead of
// silently re-exposing the dev chain. Dependabot PR #18 (minimatch 11.0.10,
// LOW-only) stays the owner's call — the standing lock is already one line
// above it, so merging or closing the PR cannot flip any test here.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ALLOWED_ADVISORIES,
  AuditGateError,
  EXIT_OK,
  EXIT_STRUCTURE_ERROR,
  EXIT_VIOLATION,
  collectAdvisoryIds,
  decide,
} from '../scripts/lib/audit-gate-lib.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');

// The four advisory ids the 2026-12-10 lock-only cure removed. They must
// NEVER ride the allow-list: each has a patched release inside its declared
// parent range (cross-spawn ^7.0.6 admits 7.1.2; the minimatch ^11.0.8
// override admits 11.0.12). Any that reappears in a report is a regression.
const CS_CRITICAL = 'GHSA-ghv9-86vm-4v8m'; // command injection on Windows, batch files
const CS_BACKSLASH = 'GHSA-m6qr-m48x-3xhh'; // argument injection via backslashes
const CS_COMMAND = 'GHSA-w3gc-668g-rf8f'; // command injection, non-plain program name
const MM_CACHEKEY = 'GHSA-3924-r96c-gp9w'; // proto key bypasses cache-key weighting
const CURED_IDS = [
  [CS_CRITICAL, 'cross-spawn'],
  [CS_BACKSLASH, 'cross-spawn'],
  [CS_COMMAND, 'cross-spawn'],
  [MM_CACHEKEY, 'minimatch'],
];

const SYNTH = 'GHSA-synth-etst-0001';

/** v3 npm-audit advisory object for an arbitrary GHSA (url carries the id). */
function advisory(ghsa, name = 'some-package', severity = 'high') {
  return {
    source: 1,
    name,
    dependency: name,
    title: `synthetic ${ghsa}`,
    url: `https://github.com/advisories/${ghsa}`,
    severity,
    range: '*',
  };
}

/** Minimal v3 report (auditReportVersion 3, `vulnerabilities` keyed by package). */
function v3Report(entries) {
  const vulnerabilities = {};
  for (const [pkg, vias] of Object.entries(entries)) {
    vulnerabilities[pkg] = { name: pkg, severity: 'high', isDirect: false, via: vias, effects: [] };
  }
  return { auditReportVersion: 3, vulnerabilities, metadata: { vulnerabilities: { total: 1, high: 1 } } };
}

const json = (report) => JSON.stringify(report);

describe('collectAdvisoryIds', () => {
  it('dedupes the founding report down to exactly the four real advisories', () => {
    // The live 2026-12-10 shape: npm reported 4 vulnerable PACKAGES
    // (cross-spawn, minimatch, and the eslint / @eslint-config-array
    // transitive mentions) but the advisory SET was four GHSA ids reached
    // through two via-object nodes; string vias name dependents only. The
    // dedupe-by-id law this fixture guards is what makes today's empty-list
    // strictness possible.
    const report = v3Report({
      eslint: ['@eslint/config-array', 'cross-spawn', 'minimatch'],
      '@eslint/config-array': ['minimatch'],
      'cross-spawn': [advisory(CS_CRITICAL, 'cross-spawn', 'critical'), advisory(CS_BACKSLASH, 'cross-spawn'), advisory(CS_COMMAND, 'cross-spawn')],
      minimatch: [advisory(MM_CACHEKEY, 'minimatch', 'low')],
    });
    expect([...collectAdvisoryIds(json(report))].sort()).toEqual([CS_CRITICAL, CS_BACKSLASH, CS_COMMAND, MM_CACHEKEY].sort());
  });

  it('collects every distinct advisory id across packages', () => {
    const report = v3Report({
      a: [advisory(SYNTH, 'a')],
      b: [advisory('GHSA-aaaa-bbbb-cccc', 'b'), 'a'],
    });
    expect([...collectAdvisoryIds(json(report))].sort()).toEqual(['GHSA-aaaa-bbbb-cccc', SYNTH]);
  });

  it('falls back to a github_advisory_id field when the url lacks a GHSA path', () => {
    const report = v3Report({ a: [{ name: 'a', severity: 'high', github_advisory_id: 'GHSA-zzzz-zzzz-zzzz' }] });
    expect([...collectAdvisoryIds(json(report))]).toEqual(['GHSA-zzzz-zzzz-zzzz']);
  });

  it('reads the legacy v2 `advisories`-keyed shape', () => {
    const report = { auditReportVersion: 2, advisories: { 100: { github_advisory_id: MM_CACHEKEY, module_name: 'minimatch' } }, metadata: {} };
    expect([...collectAdvisoryIds(json(report))]).toEqual([MM_CACHEKEY]);
  });

  it('throws on unparseable output instead of guessing', () => {
    expect(() => collectAdvisoryIds('not json {{{')).toThrow(AuditGateError);
  });

  it('throws on a recognized-object report missing both known shapes', () => {
    expect(() => collectAdvisoryIds(json({ auditReportVersion: 9, message: 'future npm' }))).toThrow(/unrecognized npm audit JSON shape/);
  });

  it('throws on an advisory entry that carries no resolvable GHSA id', () => {
    expect(() => collectAdvisoryIds(json(v3Report({ a: [{ name: 'a', severity: 'high' }] })))).toThrow(/no resolvable GHSA id/);
  });
});

describe('decide — pass verdicts', () => {
  it('passes a clean audit (exit 0, no advisories) — the standing shape since the 2026-12-10 cure', () => {
    const verdict = decide({ exitCode: 0, stdout: json(v3Report({})) });
    expect(verdict.code).toBe(EXIT_OK);
    expect(verdict.clean).toBe(true);
    expect(verdict.allowed).toEqual([]);
  });

  it('passes an allowed-only report through the subset law (injected synthetic map; the production list has never admitted an entry)', () => {
    const allowList = new Map([[SYNTH, { package: 'some-package', justification: 'synthetic' }]]);
    const verdict = decide({
      exitCode: 0,
      allowList,
      stdout: json(v3Report({ 'some-package': [advisory(SYNTH, 'some-package', 'moderate')] })),
    });
    expect(verdict.code).toBe(EXIT_OK);
    expect(verdict.clean).toBe(false);
    expect(verdict.allowed).toEqual([SYNTH]);
  });

  it('matches allow-list entries case-insensitively (GHSA ids are case-insensitive by spec)', () => {
    const allowList = new Map([[SYNTH, { package: 'a', justification: 'synthetic' }]]);
    const verdict = decide({
      exitCode: 1,
      allowList,
      stdout: json(v3Report({ a: [advisory(SYNTH.toUpperCase(), 'a')] })),
    });
    expect(verdict.code).toBe(EXIT_OK);
    expect(verdict.allowed).toEqual([SYNTH]); // canonical key form surfaces downstream
  });
});

describe('decide — fail-loud verdicts', () => {
  it('rejects EVERY cured founding advisory — the cross-spawn trio and the minimatch low must never ride the empty production list', () => {
    // cross-spawn: the trio was cleared by taking 7.1.2 inside eslint's
    // declared ^7.0.6. minimatch: GHSA-3924-r96c-gp9w flags >=11.0.6 <=11.0.9
    // and was cleared by taking 11.0.12 inside the ^11.0.8 override. If the
    // lock ever regresses, or GitHub re-extends a range, npm names the id
    // again and the production allow-list (which names NOTHING) does not
    // cover it — the gate reddens on every one of the four.
    for (const [ghsa, pkg] of CURED_IDS) {
      const verdict = decide({
        exitCode: 1,
        stdout: json(v3Report({ [pkg]: [advisory(ghsa, pkg)] })),
      });
      expect(verdict.code, ghsa).toBe(EXIT_VIOLATION);
      expect(verdict.unknown, ghsa).toEqual([ghsa]);
    }
  });

  it('rejects the full founding report — all four ids together, the pre-cure CI shape, is a violation not a tolerance', () => {
    const verdict = decide({
      exitCode: 1,
      stdout: json(v3Report({
        'cross-spawn': [advisory(CS_CRITICAL, 'cross-spawn', 'critical'), advisory(CS_BACKSLASH, 'cross-spawn'), advisory(CS_COMMAND, 'cross-spawn')],
        minimatch: [advisory(MM_CACHEKEY, 'minimatch', 'low')],
      })),
    });
    expect(verdict.code).toBe(EXIT_VIOLATION);
    expect(verdict.unknown).toEqual(CURED_IDS.map(([id]) => id).sort());
    expect(verdict.allowed).toEqual([]);
  });

  it('reddens when a curable id is joined by ANY new id — a non-allow-listed id exits 1 (injected map)', () => {
    const allowList = new Map([[SYNTH, { package: 'a', justification: 'synthetic' }]]);
    const verdict = decide({
      exitCode: 1,
      allowList,
      stdout: json(v3Report({
        a: [advisory(SYNTH, 'a')],
        evil: [advisory('GHSA-dead-beef-cafe', 'evil')],
      })),
    });
    expect(verdict.code).toBe(EXIT_VIOLATION);
    expect(verdict.unknown).toEqual(['GHSA-dead-beef-cafe']);
    expect(verdict.problems.join(' ')).toMatch(/NOT on the allow-list: GHSA-dead-beef-cafe/);
    expect(verdict.allowed).toEqual([SYNTH]); // still reported for context
  });

  it('reddens even when npm itself exits 0 below its --audit-level threshold (stricter than a bare step)', () => {
    // This is exactly how the minimatch LOW hides: `npm audit
    // --audit-level=high` exits 0 on a low-only report. The gate does not.
    const verdict = decide({ exitCode: 0, stdout: json(v3Report({ a: [advisory('GHSA-aaaa-bbbb-cccc', 'a', 'low')] })) });
    expect(verdict.code).toBe(EXIT_VIOLATION);
    expect(verdict.unknown).toEqual(['GHSA-aaaa-bbbb-cccc']);
  });

  it('refuses to treat a failed spawn as clean', () => {
    const verdict = decide({ exitCode: -1, stdout: '', spawnError: Object.assign(new Error('ENOENT npm'), {}) });
    expect(verdict.code).toBe(EXIT_STRUCTURE_ERROR);
    expect(verdict.problems.join(' ')).toMatch(/could not be executed/);
  });

  it('refuses a nonzero audit exit that reports zero advisories (anti-neutering)', () => {
    const verdict = decide({ exitCode: 1, stdout: json(v3Report({})) });
    expect(verdict.code).toBe(EXIT_STRUCTURE_ERROR);
    expect(verdict.problems.join(' ')).toMatch(/ZERO advisories/);
    expect(verdict.problems.join(' ')).toMatch(/broken audit/);
  });

  it('refuses unparseable output on a nonzero exit', () => {
    const verdict = decide({ exitCode: 1, stdout: '<html>registry error</html>' });
    expect(verdict.code).toBe(EXIT_STRUCTURE_ERROR);
    expect(verdict.problems.join(' ')).toMatch(/unparseable/);
  });

  it('refuses an npm error envelope that parses but names no advisory shape', () => {
    const verdict = decide({ exitCode: 1, stdout: json({ message: '404 Not Found - registry', 'npm-id': 'x' }) });
    expect(verdict.code).toBe(EXIT_STRUCTURE_ERROR);
    expect(verdict.problems.join(' ')).toMatch(/unrecognized npm audit JSON shape/);
  });

  it('refuses an advisory it cannot name', () => {
    const verdict = decide({ exitCode: 1, stdout: json(v3Report({ a: [{ name: 'a', severity: 'high' }] })) });
    expect(verdict.code).toBe(EXIT_STRUCTURE_ERROR);
    expect(verdict.problems.join(' ')).toMatch(/no resolvable GHSA id/);
  });
});

describe('allow-list integrity', () => {
  it('pins the EXACT reviewed set — EMPTY since the 2026-12-10 founding; any admission is a reviewed-decision violation', () => {
    expect([...ALLOWED_ADVISORIES.keys()]).toEqual([]);
  });

  it('keys every entry in the canonical npm-reported GHSA form', () => {
    for (const key of ALLOWED_ADVISORIES.keys()) {
      expect(key).toMatch(/^GHSA-[0-9a-z]+-[0-9a-z]+-[0-9a-z]+$/);
    }
  });

  it('requires a non-empty justification on every entry', () => {
    for (const [key, entry] of ALLOWED_ADVISORIES) {
      expect(entry.justification, key).toBeTruthy();
      expect(entry.package, key).toBeTruthy();
    }
  });

  it('carries removal-plan evidence on every entry (advisory URL + removal ritual + Re-verify-by date, per the header law)', () => {
    // Vacuously green while the list stays empty; the moment an entry is
    // admitted this test enforces the curated-removal ritual on it — an entry
    // without URL, removal plan and re-verify date cannot land silently.
    for (const [key, entry] of ALLOWED_ADVISORIES) {
      expect(entry.justification, key).toContain(`https://github.com/advisories/${key}`);
      expect(entry.justification, key).toMatch(/removal plan/i);
      expect(entry.justification, key).toMatch(/Re-verify .* by \d{4}-\d{2}-\d{2}/);
    }
  });
});

describe('the 2026-12-10 lock-only cure stands in the lock', () => {
  // The must-stay-gone tests above convict a REPORTED regression; these
  // convict the underlying lock regression at its source: the hoisted
  // cross-spawn node below 7.1.x (patched floor for the trio) or a hoisted
  // minimatch inside the 11.0.6–11.0.9 advisory window. Transitive floors,
  // not latest-is-good piety — re-derive only from a measured re-cure.
  // Dated staircase (2026-12-16): the 'updated libs' carrier commit moved
  // the lock's minimatch 11.0.12 -> 11.0.13 (still inside the ^11.0.8
  // override, still above the advisory ceiling); the pin below rotated
  // from that measured red, same discipline as the founding cure.
  const lock = JSON.parse(readFileSync(join(REPO, 'package-lock.json'), 'utf8'));

  it('holds cross-spawn at 7.1.2 — above the <7.1.0 and <7.1.1 patched thresholds', () => {
    const cs = lock.packages['node_modules/cross-spawn'];
    expect(cs.version).toBe('7.1.2');
    expect(cs.resolved).toContain('cross-spawn-7.1.2.tgz');
  });

  it('holds minimatch at 11.0.13 — above the <=11.0.9 advisory ceiling', () => {
    const mm = lock.packages['node_modules/minimatch'];
    expect(mm.version).toBe('11.0.13');
    expect(mm.resolved).toContain('minimatch-11.0.13.tgz');
  });

  it('keeps both nodes dev-only — the estate posture the cure preserved', () => {
    expect(lock.packages['node_modules/cross-spawn'].dev).toBe(true);
    expect(lock.packages['node_modules/minimatch'].dev).toBe(true);
  });
});

describe('ci.yml wiring — the gate is wired fail-loud', () => {
  const workflow = readFileSync(join(REPO, '.github', 'workflows', 'ci.yml'), 'utf8');

  /** Text of one job: from its 2-space header (inside `jobs:`) to the next job header or EOF. */
  function jobBlock(name) {
    const jobsStart = workflow.indexOf('\njobs:\n');
    if (jobsStart === -1) throw new Error('ci.yml has no jobs: key');
    const match = new RegExp(`^ {2}${name}:$`, 'm').exec(workflow.slice(jobsStart));
    if (!match) return null;
    const rest = workflow.slice(jobsStart + match.index + match[0].length);
    const nextHeader = /^ {2}[A-Za-z0-9_-]+:$/m.exec(rest);
    return nextHeader ? rest.slice(0, nextHeader.index) : rest;
  }

  it('runs node scripts/audit-gate.mjs as its own audit job', () => {
    const block = jobBlock('audit');
    expect(block, 'ci.yml must carry an `audit:` job').not.toBeNull();
    expect(block).toMatch(/node scripts\/audit-gate\.mjs/);
  });

  it('carries no neutering vectors in the audit job (no continue-on-error, no || true)', () => {
    const block = jobBlock('audit');
    expect(block).not.toBeNull();
    expect(block).not.toMatch(/continue-on-error/);
    expect(block).not.toMatch(/\|\|\s*true/);
  });

  it('installs from the lock (npm ci) before the audit so the gate reads the shipped tree', () => {
    const block = jobBlock('audit');
    expect(block).not.toBeNull();
    expect(block.slice(0, block.indexOf('audit-gate'))).toMatch(/npm ci/);
  });
});
