/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// npm-audit gate CLI (estate CI sweep L-tokens-1210, 2026-12-10).
//
// WHY THIS EXISTS: this repo shipped no audit leg at all — the founding run
// measured two live advisory classes sitting in the dev chain that no gate
// could have caught: cross-spawn 7.0.6 under GHSA-ghv9-86vm-4v8m (critical),
// GHSA-m6qr-m48x-3xhh (high) and GHSA-w3gc-668g-rf8f (high), plus minimatch
// 11.0.9 under GHSA-3924-r96c-gp9w (low). Both classes were curable inside
// the declared parent ranges, and the same lane took them: a lock-only
// `npm update cross-spawn minimatch` (npm@11.19.1, scrubbed userconfig,
// package.json untouched) moved the lock to cross-spawn@7.1.2 and
// minimatch@11.0.12 — `npm audit` now reports zero advisories. This gate
// lands so the class can never silently return: wired as the `audit` job of
// .github/workflows/ci.yml, it fails the build on ANY advisory not explicitly
// allow-listed — at ANY severity, lows included, which the bare threshold
// step hides — and refuses to read a broken audit as a green one.
//
// The pure decision half (subset law, report parsing, allow-list) lives in
// scripts/lib/audit-gate-lib.mjs — importable by test/audit-gate.test.mjs
// with zero side effects. This file is the side-effecting half only.
//
// Exit codes: 0 pass (clean or allowed-only) · 1 allow-list violation ·
// 2 audit itself failed (structural — the verdict is unusable, not "clean").

import { spawnSync } from 'node:child_process';

import { ALLOWED_ADVISORIES, EXIT_OK, decide } from './lib/audit-gate-lib.mjs';

const AUDIT_ARGS = ['audit', '--json', '--audit-level=high'];
const MAX_BUFFER_BYTES = 64 * 1024 * 1024;

/** Run the real `npm audit --json` the way the bare step in other repos does. */
export function runAudit() {
  // A Windows dev box executing this step hits the npm.cmd shim, which Node
  // refuses to spawn without a shell since the CVE-2024-27980 hardening. The
  // argv is a fixed constant — no interpolation, no injection surface.
  const result = spawnSync('npm', AUDIT_ARGS, {
    encoding: 'utf8',
    maxBuffer: MAX_BUFFER_BYTES,
    shell: process.platform === 'win32',
  });
  return {
    exitCode: result.status ?? -1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    spawnError: result.error ?? null,
  };
}

export function main() {
  const audit = runAudit();
  const verdict = decide(audit);

  for (const id of verdict.allowed) {
    const entry = ALLOWED_ADVISORIES.get(id);
    console.log(`audit-gate: ALLOWED ${id} (${entry.package}) — ${entry.justification}`);
  }
  for (const problem of verdict.problems) {
    console.error(`audit-gate: ${problem}`);
  }
  if (verdict.code === EXIT_OK) {
    console.log(
      verdict.clean
        ? 'audit-gate: PASS — npm audit clean (0 advisories, exit 0)'
        : `audit-gate: PASS — ${verdict.allowed.length} advisory id(s) reported, every one allow-listed (npm audit exit ${audit.exitCode})`,
    );
  }
  return verdict.code;
}

// no is-main comparison here because any argv-vs-import.meta.url check
// misjudges through symlinks (the 9ec4298 vacuity class; see
// test/generate-tokens.test.mjs). The pure half is in scripts/lib/, so the
// CLI can simply run.
process.exitCode = main();
