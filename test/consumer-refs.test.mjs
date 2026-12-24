/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// Tests for the consumer-reference gate (scripts/check-consumer-refs.mjs,
// S-tokens-14, finding phlix-tokens-003; plugin-theme roster joined by
// S-tokens-020, finding tokens-034).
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
// Every roster entry is DATED (S-tokens-005, the check-pin-skew shape):
// the expiry shape is pinned from the script source, and the boundary teeth
// (red-first, kept) prove a hit entry passes up to AND INCLUDING its expiry
// day and convicts DEFERRED-EXPIRED the day after.
//
// On a bare clone without the sibling repos the real-tree pins self-skip
// (estate cross-repo-guard convention, like contracts' verify:cites and
// syncplay's dialectSsot); the mechanics teeth always run.

import { describe, it, expect, afterAll } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GATE = join(REPO, 'scripts', 'check-consumer-refs.mjs');
const ESTATE = join(REPO, '..');

// The gate roster as this test transcribes it (S-tokens-020, finding
// tokens-034: the prospective plugin-theme blind spot — the eleven theme
// checkouts ship payloads the purely syntactic server-side
// ThemeTokenValidator never value-checks, so this gate's roster is the
// estate's only scan over their src/). Pinned against the script's own
// CONSUMERS const below — anti-tautology, same shape as the DEFERRED
// roster pin.
const JS_CONSUMERS = ['phlix-ui', 'phlix-tizen-client', 'phlix-console-client'];
const THEME_CONSUMERS = [
  'phlix-plugin-arctic-jade-theme',
  'phlix-plugin-emerald-abyss-theme',
  'phlix-plugin-jade-theme',
  'phlix-plugin-mystic-jade-theme',
  'phlix-plugin-obsidian-flame-theme',
  'phlix-plugin-phantom-mint-theme',
  'phlix-plugin-phantom-violet-theme',
  'phlix-plugin-sample-theme',
  'phlix-plugin-spectral-dusk-theme',
  'phlix-plugin-void-bloom-theme',
  'phlix-plugin-volcanic-ember-theme',
];
const CONSUMER_REPOS = [...JS_CONSUMERS, ...THEME_CONSUMERS];

const SIBLING_SRCS = CONSUMER_REPOS.map((r) => join(ESTATE, r, 'src'));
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
// Dated staircase, 2026-12-23 (S-tokens-005): every entry carries a dated
// expiry — the LAST day the deferred use is honored, the check-pin-skew
// tolerance shape; the day after, a still-hit entry convicts
// DEFERRED-EXPIRED and the gate fails. 2027-03-31 (quarter end, same date
// the pin-skew roster deliberately holds) is the consumer-side debt clock.
const DEFERRED_ROSTER = [
  ['--accent-alpha', 1, '2027-03-31'],
  ['--bg-secondary', 1, '2027-03-31'],
  ['--bg-tertiary', 1, '2027-03-31'],
  ['--color-accent', 3, '2027-03-31'],
  ['--color-accent-contrast', 1, '2027-03-31'],
  ['--color-info-subtle', 1, '2027-03-31'],
  ['--color-success-subtle', 1, '2027-03-31'],
  ['--color-warning-subtle', 1, '2027-03-31'],
  ['--green-11', 1, '2027-03-31'],
  ['--green-5', 1, '2027-03-31'],
  ['--primary', 3, '2027-03-31'],
  ['--primary-alpha', 1, '2027-03-31'],
  ['--radius', 1, '2027-03-31'],
  ['--red-11', 1, '2027-03-31'],
  ['--space-7', 2, '2027-03-31'],
  ['--text-tertiary', 2, '2027-03-31'],
  ['--transition-fast', 9, '2027-03-31'],
  ['--transition-normal', 2, '2027-03-31'],
];

// undefined/deferred/new per consumer, measured at the same time (the same
// 2026-12-11 rotation: phlix-ui 21/21/0 → 18/18/0 as its follow-up rows
// landed; tizen and console unchanged).
// S-tokens-020 roster addition: the eleven plugin-theme trees join the pin
// table, measured CLEAN at the join (2026-12-23): zero bare var() uses in
// their src/ at all — every var(--x) mention there is PHP comment prose,
// stripped by the comment law — so the addition lands with an empty delta,
// no roster entries and no deferrals. A planted dead name in a theme
// payload reddens here and forces a deliberate same-commit re-bless.
const REAL_FACTS = {
  'phlix-ui': { undefined: '18', deferred: '18', new: '0' },
  'phlix-tizen-client': { undefined: '0', deferred: '0', new: '0' },
  'phlix-console-client': { undefined: '0', deferred: '0', new: '0' },
  'phlix-plugin-arctic-jade-theme': { undefined: '0', deferred: '0', new: '0' },
  'phlix-plugin-emerald-abyss-theme': { undefined: '0', deferred: '0', new: '0' },
  'phlix-plugin-jade-theme': { undefined: '0', deferred: '0', new: '0' },
  'phlix-plugin-mystic-jade-theme': { undefined: '0', deferred: '0', new: '0' },
  'phlix-plugin-obsidian-flame-theme': { undefined: '0', deferred: '0', new: '0' },
  'phlix-plugin-phantom-mint-theme': { undefined: '0', deferred: '0', new: '0' },
  'phlix-plugin-phantom-violet-theme': { undefined: '0', deferred: '0', new: '0' },
  'phlix-plugin-sample-theme': { undefined: '0', deferred: '0', new: '0' },
  'phlix-plugin-spectral-dusk-theme': { undefined: '0', deferred: '0', new: '0' },
  'phlix-plugin-void-bloom-theme': { undefined: '0', deferred: '0', new: '0' },
  'phlix-plugin-volcanic-ember-theme': { undefined: '0', deferred: '0', new: '0' },
};

function runGate(args, gate = GATE) {
  const r = spawnSync('node', [gate, ...args], { encoding: 'utf8' });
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
      const [, name, uses, expires] = l.split(/\s+/);
      return [name, Number(uses.split('=')[1]), expires.split('=')[1]];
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

  it.skipIf(!SIBLINGS_PRESENT)('prints the grandfathered roster 1:1 — names, occurrence counts AND expiries', () => {
    const { out } = runGate([]);
    expect(deferredLines(out)).toEqual(DEFERRED_ROSTER);
    const header = out
      .split('\n')
      .find((l) => l.startsWith('DEFERRED-ROSTER '));
    expect(facts(header)).toEqual({
      size: String(DEFERRED_ROSTER.length),
      hits: String(DEFERRED_ROSTER.length),
      unsatisfied: '0',
      expired: '0',
    });
    expect(out.split('\n')).toContain('VERDICT PASS');
  });

  it('expiry-shape pin: every EXPECTED_DEFERRED entry carries an ISO expiry (S-tokens-005)', () => {
    // Textual pin on the script source — the file runs main() on load by
    // the scripts/ family convention, so its export is never imported.
    const src = readFileSync(GATE, 'utf8');
    const start = src.indexOf('export const EXPECTED_DEFERRED = [');
    expect(start).toBeGreaterThan(-1);
    const roster = src.slice(start, src.indexOf('];', start));
    const entries = roster.match(/\['--[A-Za-z0-9-]+', \d+, '\d{4}-\d{2}-\d{2}'\]/g) ?? [];
    expect(entries.length).toBe(18);
    // Every entry's expiry is a real calendar date, not just a shape.
    for (const entry of entries) {
      const expires = /'(\d{4}-\d{2}-\d{2})'\]$/.exec(entry)[1];
      const d = new Date(expires + 'T00:00:00Z');
      expect(Number.isNaN(d.getTime()), entry).toBe(false);
      expect(d.toISOString().slice(0, 10), entry).toBe(expires);
    }
    // The transcription above is triples too — a 2-tuple sneaking back in
    // would pass the gate run but fail here.
    for (const [name, uses, expires] of DEFERRED_ROSTER) {
      expect(/^--[A-Za-z0-9-]+$/.test(name), name).toBe(true);
      expect(Number.isInteger(uses) && uses > 0, name).toBe(true);
      expect(/^\d{4}-\d{2}-\d{2}$/.test(expires), name).toBe(true);
    }
  });

  it('roster-shape pin: CONSUMERS is the three JS consumers plus all eleven plugin themes (S-tokens-020)', () => {
    // Textual pin on the script source (the file runs main() on load, so its
    // consts are never importable) — anti-tautology against the transcription
    // above: dropping a theme from the gate's roster reddens here even on a
    // bare clone without the sibling checkouts.
    const src = readFileSync(GATE, 'utf8');
    const start = src.indexOf('const CONSUMERS = [');
    expect(start).toBeGreaterThan(-1);
    const roster = src.slice(start, src.indexOf('];', start));
    const listed = [...roster.matchAll(/'(phlix-[A-Za-z0-9_-]+)'/g)].map((m) => m[1]);
    expect(listed).toEqual(CONSUMER_REPOS);
    expect(listed.filter((r) => r.startsWith('phlix-plugin-') && r.endsWith('-theme'))).toHaveLength(11);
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
    expect(resultLine(out, 'phlix-plugin-sample-theme').skipped).toBe('1');
    const skips = out.split('\n').filter((l) => l.startsWith('SKIP-SAFE '));
    expect(skips.map((l) => l.split(' ')[1].replace(':', '')).sort()).toEqual(
      CONSUMER_REPOS.filter((r) => r !== 'phlix-ui').sort(),
    );
    expect(skips.every((l) => l.includes('NOT verified'))).toBe(true);
    expect(facts(out.split('\n').find((l) => l.startsWith('SUMMARY ')))['skipped-repos']).toBe('13');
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
    writeFileSync(probe, '<style>.x { transition: color var(--transition-fast); }</style>');
    const { code, out } = runGate(['--root', scratch]);
    expect(code).toBe(0);
    expect(deferredLines(out)).toEqual([['--transition-fast', 1, '2027-03-31']]);
    expect(resultLine(out, 'phlix-ui')).toMatchObject({ undefined: '1', deferred: '1', new: '0' });
    const header = out.split('\n').find((l) => l.startsWith('DEFERRED-ROSTER '));
    expect(facts(header)).toEqual({ size: '18', hits: '1', unsatisfied: '17', expired: '0' });
  });

  it('a hit roster entry passes up to AND INCLUDING its expiry day, convicts the day after', () => {
    // Red-first teeth (S-tokens-005): the gate must fail LOUD the day any
    // entry's expiry passes — same boundary law as check-pin-skew.
    // Scratch copy of the script with ONE entry re-pointed at a planted
    // name (the real repos stay read-only to this lane; --tokens keeps the
    // real canonical set since the copy lives outside the repo).
    const src = readFileSync(GATE, 'utf8');
    const mutated = src.replace("['--transition-fast', 9, '2027-03-31'],", "['--s14-expiring', 1, '2027-03-31'],");
    expect(mutated).not.toBe(src);
    const scratchGate = join(scratch, 'gate-expiry.mjs');
    writeFileSync(scratchGate, mutated);
    writeFileSync(probe, '<style>.x { color: var(--s14-expiring); }</style>');
    const tokens = join(REPO, 'dist', 'tokens.json');

    const onExpiry = runGate(['--root', scratch, '--tokens', tokens, '--today', '2027-03-31'], scratchGate);
    expect(onExpiry.code).toBe(0);
    expect(deferredLines(onExpiry.out)).toEqual([['--s14-expiring', 1, '2027-03-31']]);
    expect(onExpiry.out.split('\n')).toContain('VERDICT PASS');

    const dayAfter = runGate(['--root', scratch, '--tokens', tokens, '--today', '2027-04-01'], scratchGate);
    expect(dayAfter.code).toBe(1);
    expect(
      dayAfter.out
        .split('\n')
        .some((l) => l.startsWith('DEFERRED-EXPIRED --s14-expiring uses=1 expires=2027-03-31 today=2027-04-01')),
    ).toBe(true);
    expect(facts(dayAfter.out.split('\n').find((l) => l.startsWith('DEFERRED-ROSTER ')))).toEqual({
      size: '18', hits: '1', unsatisfied: '17', expired: '1',
    });
    expect(facts(dayAfter.out.split('\n').find((l) => l.startsWith('SUMMARY ')))['expired']).toBe('1');
    expect(dayAfter.out.split('\n')).toContain('VERDICT FAIL');
  });

  it('rejects a malformed --today LOUD (usage error, exit 2)', () => {
    const { code, err } = runGate(['--today', '03-31-2027']);
    expect(code).toBe(2);
    expect(err).toContain('--today must be YYYY-MM-DD');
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
