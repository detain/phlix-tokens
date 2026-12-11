/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// Tests for the consumer-reference gate (scripts/check-consumer-refs.mjs,
// S-tokens-14, finding phlix-tokens-003).
//
// Two layers, by design:
//
// (1) REAL-TREE PINS — the gate run over the actual sibling checkouts on this
// host. The DEFERRED roster is transcribed HERE as literal [name, uses]
// pairs, measured from disk 2026-12-11 (staircase: 2026-11-27 original,
// rotated at the v0.2.4 release boundary from measured reds), and asserted
// 1:1 against the gate's
// output — the script's own EXPECTED_DEFERRED is never imported as input to
// itself (anti-tautology: editing one side's roster convicts the other).
// The roster pins both directions of drift: a consumer fix that removes a
// name, and growth of a deferred name's occurrence count, each redden here
// and force a same-commit re-bless. Volatile census (files, total use-sites,
// local-defs) is deliberately NOT pinned — it moves with unrelated
// consumer commits and would fire false alarms; the undefined/deferred/new
// facts are the load-bearing ones.
//
// (2) MECHANICS TEETH — scratch trees only (never the real repos, which are
// read-only to this lane): planting a bare undefined var(--x) reddens the
// gate; the same name with a fallback must not count; local definitions
// (CSS declaration, quoted inline-style key, setProperty) must subtract; a
// rostered deferred name passes; absent repos produce loud SKIP-SAFE lines,
// never a silent green; a missing tokens file is a usage error (exit 2).
//
// On a bare clone without the sibling repos the real-tree pins self-skip
// (estate cross-repo-guard convention, like contracts' verify:cites and
// syncplay's dialectSsot); the mechanics teeth always run.

import { describe, it, expect, afterAll } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GATE = join(REPO, 'scripts', 'check-consumer-refs.mjs');
const ESTATE = join(REPO, '..');

const SIBLING_SRCS = ['phlix-ui', 'phlix-tizen-client', 'phlix-console-client'].map(
  (r) => join(ESTATE, r, 'src'),
);
const SIBLINGS_PRESENT = SIBLING_SRCS.every(existsSync);

// Transcribed from the 2026-12-11 measured run against the real trees at
// phlix-tokens e8f6d9a0 (canonical set = every --* key in dist/tokens.json,
// the same 144 the naming-laws census pins) plus each consumer's local
// definitions. Sorted by name. This IS the phlix-tokens-003 residual roster;
// each row rides a consumer-side follow-up (plan soft-order note).
// Dated staircase: 2026-11-27 transcription had 21 names; the 2026-12-11
// rotation (measured reds at the v0.2.4 release boundary) retired
// --color-destructive, --color-error-subtle and --color-fg entirely and
// re-counted --color-accent 4→3 and --radius 2→1 from the live gate.
const DEFERRED_ROSTER = [
  ['--accent-alpha', 1],
  ['--bg-secondary', 1],
  ['--bg-tertiary', 1],
  ['--color-accent', 3],
  ['--color-accent-contrast', 1],
  ['--color-info-subtle', 1],
  ['--color-success-subtle', 1],
  ['--color-warning-subtle', 1],
  ['--green-11', 1],
  ['--green-5', 1],
  ['--primary', 3],
  ['--primary-alpha', 1],
  ['--radius', 1],
  ['--red-11', 1],
  ['--space-7', 2],
  ['--text-tertiary', 2],
  ['--transition-fast', 9],
  ['--transition-normal', 2],
];

// undefined/deferred/new per consumer, measured at the same time (the same
// 2026-12-11 rotation: phlix-ui 21/21/0 → 18/18/0 as its follow-up rows
// landed; tizen and console unchanged).
const REAL_FACTS = {
  'phlix-ui': { undefined: '18', deferred: '18', new: '0' },
  'phlix-tizen-client': { undefined: '0', deferred: '0', new: '0' },
  'phlix-console-client': { undefined: '0', deferred: '0', new: '0' },
};

function runGate(args) {
  const r = spawnSync('node', [GATE, ...args], { encoding: 'utf8' });
  if (r.error) throw r.error;
  return { code: r.status, out: r.stdout, err: r.stderr };
}

function facts(line) {
  const out = {};
  for (const kv of line.split(/\s+/).slice(1)) {
    const eq = kv.indexOf('=');
    if (eq > 0) out[kv.slice(0, eq)] = kv.slice(eq + 1);
  }
  return out;
}

function resultLine(out, repo) {
  const line = out.split('\n').find((l) => l.startsWith(`RESULT ${repo} `));
  expect(line, `RESULT line for ${repo}`).toBeTruthy();
  return facts(line);
}

function deferredLines(out) {
  return out
    .split('\n')
    .filter((l) => l.startsWith('DEFERRED --'))
    .map((l) => {
      const [, name, uses] = l.split(/\s+/);
      return [name, Number(uses.split('=')[1])];
    });
}

describe('consumer-reference gate — real sibling trees', () => {
  it.skipIf(!SIBLINGS_PRESENT)('resolves against the exact canonical census of 144', () => {
    const { code, out } = runGate([]);
    expect(code).toBe(0);
    const header = out.split('\n').find((l) => l.startsWith('root='));
    expect(facts(header)['canonical-token-names']).toBe('144');
  });

  it.skipIf(!SIBLINGS_PRESENT)('pins each consumer undefined/deferred/new exactly', () => {
    const { code, out } = runGate([]);
    expect(code).toBe(0);
    for (const [repo, pinned] of Object.entries(REAL_FACTS)) {
      const got = resultLine(out, repo);
      expect({ undefined: got.undefined, deferred: got.deferred, new: got.new }, repo).toEqual(pinned);
      expect(got.skipped).toBe('0');
    }
  });

  it.skipIf(!SIBLINGS_PRESENT)('prints the grandfathered roster 1:1 — names AND occurrence counts', () => {
    const { out } = runGate([]);
    expect(deferredLines(out)).toEqual(DEFERRED_ROSTER);
    const header = out
      .split('\n')
      .find((l) => l.startsWith('DEFERRED-ROSTER '));
    expect(facts(header)).toEqual({
      size: String(DEFERRED_ROSTER.length),
      hits: String(DEFERRED_ROSTER.length),
      unsatisfied: '0',
    });
    expect(out.split('\n')).toContain('VERDICT PASS');
  });

  it.skipIf(!SIBLINGS_PRESENT)('has zero NEW-VIOLATION lines (tizen and console are clean)', () => {
    const { out } = runGate([]);
    expect(out.split('\n').filter((l) => l.startsWith('NEW-VIOLATION '))).toEqual([]);
    expect(out.split('\n').filter((l) => l.startsWith('SKIP-SAFE '))).toEqual([]);
    expect(facts(out.split('\n').find((l) => l.startsWith('SUMMARY ')))['skipped-repos']).toBe('0');
  });
});

describe('consumer-reference gate — scratch mechanics (mutation teeth)', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'phlix-s14-gate-'));
  const uiSrc = join(scratch, 'phlix-ui', 'src');
  mkdirSync(uiSrc, { recursive: true });
  const probe = join(uiSrc, 'probe.vue');

  afterAll(() => rmSync(scratch, { recursive: true, force: true }));

  it('accepts canonical and all three local-definition forms; skips absent repos LOUD', () => {
    writeFileSync(
      probe,
      '<script setup>\n' +
        "const el = { '--s14-quoted-def': '2px' };\n" +
        "node.style.setProperty('--s14-set-def', 'red');\n" +
        '</script>\n' +
        '<style>\n' +
        '.a { color: var(--bg); }\n' + // canonical package token
        '.b { --s14-css-def: 4px; padding: var(--s14-css-def); }\n' + // CSS declaration
        '.c { border-width: var(--s14-quoted-def); }\n' + // inline-style object key (quoted)
        '.d { color: var(--s14-set-def); }\n' + // setProperty form
        '.e { border-color: var(--s14-with-fallback, #fff); }\n' + // fallback: NOT a bare use
        '/* var(--s14-in-block-comment) */\n' + // comment: not a reference
        '// var(--s14-in-line-comment)\n' +
        '</style>\n',
    );
    const { code, out } = runGate(['--root', scratch]);
    expect(code).toBe(0);
    expect(resultLine(out, 'phlix-ui')).toMatchObject({ undefined: '0', new: '0', skipped: '0' });
    expect(resultLine(out, 'phlix-tizen-client').skipped).toBe('1');
    expect(resultLine(out, 'phlix-console-client').skipped).toBe('1');
    const skips = out.split('\n').filter((l) => l.startsWith('SKIP-SAFE '));
    expect(skips.map((l) => l.split(' ')[1].replace(':', '')).sort()).toEqual(['phlix-console-client', 'phlix-tizen-client']);
    expect(skips.every((l) => l.includes('NOT verified'))).toBe(true);
    expect(facts(out.split('\n').find((l) => l.startsWith('SUMMARY ')))['skipped-repos']).toBe('2');
  });

  it('reddens on a planted bare undefined var in a scratch consumer copy', () => {
    writeFileSync(probe, '<style>.x { background: var(--s14-planted-xyz); }</style>\n');
    const { code, out } = runGate(['--root', scratch]);
    expect(code).toBe(1);
    expect(out.split('\n')).toContain('NEW-VIOLATION phlix-ui --s14-planted-xyz uses=1');
    expect(resultLine(out, 'phlix-ui')).toMatchObject({ undefined: '1', deferred: '0', new: '1' });
    expect(out.split('\n')).toContain('VERDICT FAIL');
  });

  it('the SAME planted name WITH a fallback does not count (law, not taste)', () => {
    writeFileSync(probe, '<style>.x { background: var(--s14-planted-xyz, 4px); }</style>\n');
    const { code, out } = runGate(['--root', scratch]);
    expect(code).toBe(0);
    expect(out.split('\n').filter((l) => l.startsWith('NEW-VIOLATION '))).toEqual([]);
    expect(resultLine(out, 'phlix-ui')).toMatchObject({ undefined: '0', new: '0' });
    expect(out.split('\n')).toContain('VERDICT PASS');
  });

  it('counts a rostered deferred name as DEFERRED, not as a new violation', () => {
    writeFileSync(probe, '<style>.x { transition: color var(--transition-fast); }</style>\n');
    const { code, out } = runGate(['--root', scratch]);
    expect(code).toBe(0);
    expect(deferredLines(out)).toEqual([['--transition-fast', 1]]);
    expect(resultLine(out, 'phlix-ui')).toMatchObject({ undefined: '1', deferred: '1', new: '0' });
    const header = out.split('\n').find((l) => l.startsWith('DEFERRED-ROSTER '));
    expect(facts(header)).toEqual({ size: '18', hits: '1', unsatisfied: '17' });
  });

  it('multiple bare sites of one planted name are counted per occurrence', () => {
    writeFileSync(
      probe,
      '<style>.x { color: var(--s14-twice); box-shadow: 0 0 0 1px var(--s14-twice); }</style>\n',
    );
    const { out } = runGate(['--root', scratch]);
    expect(out.split('\n')).toContain('NEW-VIOLATION phlix-ui --s14-twice uses=2');
  });

  it('a missing tokens file fails LOUD (usage error, exit 2)', () => {
    const { code, err } = runGate(['--tokens', join(scratch, 'no-such-tokens.json')]);
    expect(code).toBe(2);
    expect(err).toContain('cannot read tokens file');
  });
});
