/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// Tests for the pin-skew gate (scripts/check-pin-skew.mjs, S-tokens-16,
// finding phlix-tokens-013).
//
// Two layers, by design (the S-tokens-14 family shape):
//
// (1) REAL-TREE PINS — the gate run over the actual sibling checkouts and
// this repo's real manifest/tags. The anchor, the per-consumer statuses and
// the EXPECTED_DIRECT tolerance roster are transcribed HERE as literals,
// measured from disk 2026-11-27 — the script's own export is never imported
// as input to itself (anti-tautology: editing one side's roster convicts the
// other). The volatile `days`-style census is deliberately NOT pinned. This
// layer also guards the --root/--pkg defaults themselves (fixer-lane
// hardening, independently re-proven by the r2 review): the scan
// root and anchor manifest must stay a REPO-derived coherent pair, a
// sibling manifest substituted for the anchor must convict through the tag
// oracle, and the GIT probe's semver-only tag selection is pinned by its
// precondition (all current `v*` tags are semver, nothing is skipped).
//
// (2) MECHANICS TEETH — scratch trees only (never the real repos, which are
// read-only to this lane): an exact pin passes, the dated tolerance honors
// ONLY its measured value up to AND INCLUDING its expiry day and convicts
// the day after, a regressed or exotic pin convicts, a manifest declaring
// the package twice with divergent section values convicts PIN-DUAL while
// a byte-equal dual proceeds, a deleted direct pin convicts (anti-vacuity),
// absent repos SKIP-SAFE loudly, a manifest bumped past the published tag
// convicts ANCHOR-DIVERGENCE through the real git probe, and bad usage
// exits 2.
//
// On a bare clone without the sibling repos the real-tree pins self-skip
// (estate cross-repo-guard convention); the mechanics teeth always run.

import { describe, it, expect, afterAll } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GATE = join(REPO, 'scripts', 'check-pin-skew.mjs');
const ESTATE = join(REPO, '..');

const SIBLINGS_PRESENT = ['phlix-ui', 'phlix-tizen-client', 'phlix-windows-client', 'phlix-mobile-client']
  .every((r) => existsSync(join(ESTATE, r, 'package.json')));

// S-tokens-013 (tokens-026): the git probe's availability is hoisted to module
// scope so the two git-backed arms report a VISIBLE skip on a tags-less clone,
// in the same skipIf shape as the file's sibling real-tree arms. They
// previously `return`ed from inside the body when git was unprobeable, which
// vitest reported as a zero-assertion PASS — the silent-leg class this step
// cures. null = git unprobeable; [] = probeable but no `v*` tags.
const GIT_TAGS = (() => {
  const probe = spawnSync('git', ['-C', REPO, 'tag', '--list', 'v*'], { encoding: 'utf8' });
  if (probe.error || probe.status !== 0) return null; // git-unknown disclosed by the gate itself
  return probe.stdout.split('\n').map((s) => s.trim()).filter(Boolean);
})();
// Any `v*` tag present — enough for the semver skip-disclosure precondition.
const GIT_TAGS_PROBEABLE = Array.isArray(GIT_TAGS) && GIT_TAGS.length > 0;
// The published anchor lineage is probeable (v0.2.3 present) — the exact
// precondition the ANCHOR-DIVERGENCE-through-real-git arm had in its body.
const GIT_HAS_ANCHOR_TAGS = Array.isArray(GIT_TAGS) && GIT_TAGS.includes('v0.2.3');

// Transcribed from the 2026-12-11 measured run (staircase: 2026-11-27
// original single-entry v0.2.1 lag; mid-day rotation recorded the CONSUMED
// tolerance when the re-pin wave moved phlix-ui to #v0.2.3; post-ritual
// rotation below). The v0.2.4 cut moved the anchor ahead of BOTH direct
// importers' installed pins, so the debt ledger re-arms with two dated
// entries at the measured live value #v0.2.3 — re-pointed by the ritual
// itself, not quietly kept. expires stays 2027-03-31 (same quarter-end;
// VALUE rotation, not DATE extension). Later on 2026-12-11 (PLATE-12u42 /
// S-ui-design-42) phlix-ui CONSUMED the #v0.2.4 anchor, so its dated
// tolerance left the roster; the transcription below re-derived from disk.
// Still later, 2026-12-16 (dep-wave-1216): phlix-mobile-client CONSUMED
// the #v0.2.3 lag (its wave re-pinned to #v0.2.4), so the roster's sole
// entry rotated VALUE (not DATE) to the measured installed #v0.2.4 per the
// PLATE-12v rotation law, guarding the lag under the next tag; both real
// trees now classify EXACT. The transcription below re-derived from disk.
const TOLERANCE_ROSTER = [
  { repo: 'phlix-mobile-client', accepted: 'v0.2.4', expires: '2027-03-31' },
];

function runGate(args) {
  const r = spawnSync('node', [GATE, ...args], { encoding: 'utf8' });
  if (r.error) throw r.error;
  return { code: r.status, out: r.stdout, err: r.stderr };
}

function facts(line) {
  const out = {};
  if (!line) return out;
  const kvStart = line.split(/\s+/).slice(1);
  for (const kv of kvStart) {
    const eq = kv.indexOf('=');
    if (eq > 0) out[kv.slice(0, eq)] = kv.slice(eq + 1);
  }
  return out;
}

function resultLine(out, repo) {
  const line = out.split('\n').find((l) => l.startsWith(`RESULT repo=${repo} `));
  expect(line, `RESULT line for ${repo}`).toBeTruthy();
  return facts(line);
}

function summary(out) {
  return facts(out.split('\n').find((l) => l.startsWith('SUMMARY ')));
}

function scratchConsumer(root, repo, pin) {
  const dir = join(root, repo);
  mkdirSync(dir, { recursive: true });
  if (pin === 'malformed') {
    writeFileSync(join(dir, 'package.json'), '{ this is not json');
    return;
  }
  const deps = pin === 'none' ? {} : { dependencies: { '@phlix/tokens': pin } };
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: repo, ...deps }, null, 2) + '\n');
}

function scratchPkg(root, version) {
  const file = join(root, 'anchor-package.json');
  writeFileSync(file, JSON.stringify({ name: '@phlix/tokens', version }, null, 2) + '\n');
  return file;
}

// A consumer manifest declaring the package in BOTH dependency sections —
// the masking shape npm resolves by installing `dependencies`
// (fixer-lane hardening; r2 scratch probe (d) re-proved the conviction).
function scratchDualConsumer(root, repo, dep, dev) {
  const dir = join(root, repo);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify(
      { name: repo, dependencies: { '@phlix/tokens': dep }, devDependencies: { '@phlix/tokens': dev } },
      null,
      2,
    ) + '\n',
  );
}

describe('pin-skew gate — real sibling trees', () => {
  it.skipIf(!SIBLINGS_PRESENT)('anchors on the released v0.2.4 manifest version', () => {
    const { code, out } = runGate(['--no-git', '--today', '2026-12-11']);
    expect(code).toBe(0);
    expect(facts(out.split('\n').find((l) => l.startsWith('ANCHOR ')))).toEqual({
      'pkg-version': '0.2.4',
      'expected-ref': 'v0.2.4',
    });
  });

  it.skipIf(!SIBLINGS_PRESENT)('the git oracle agrees with the manifest anchor (tag v0.2.4 published)', () => {
    const { code, out } = runGate(['--today', '2026-12-11']);
    expect(code).toBe(0);
    const git = facts(out.split('\n').find((l) => l.startsWith('GIT ')));
    expect(git['latest-tag']).toBe('v0.2.4');
    expect(git['anchor']).toBe('v0.2.4');
    expect(git['divergence']).toBe('no');
    // master-commits-since-anchor is intentionally NOT pinned: every landed
    // step grows it, and the line is informational by design.
  });

  it.skipIf(!SIBLINGS_PRESENT)('BOTH direct importers are CONSUMED (pin EXACT at the v0.2.4 anchor — ui via S-ui-design-42, mobile via dep-wave-1216); tizen/windows stay clean NO-DIRECT-PIN', () => {
    const { code, out } = runGate(['--no-git', '--today', '2026-12-11']);
    expect(code).toBe(0);
    // Disk fact measured 2026-12-16 (dep-wave-1216), re-derived after the
    // mobile re-pin: the v0.2.4 cut moved the anchor ahead of both direct
    // importers' installed #v0.2.3 pins, ui's scrim step (PLATE-12u42)
    // consumed the ui lag the same day, and the mobile wave then consumed
    // the mobile lag too — both trees read #v0.2.4 and classify EXACT
    // before any tolerance (mobile joined REQUIRED_PIN at the S-tokens-18
    // direct import). The roster's sole entry survives as the forward lag
    // guard at its rotated #v0.2.4 value (PLATE-12v rotation law: VALUE,
    // not DATE); the EXACT classification consumes it on the real trees.
    expect(resultLine(out, 'phlix-ui')).toMatchObject({ pin: 'v0.2.4', status: 'EXACT' });
    expect(out).not.toContain('TOLERANCE repo=phlix-ui');
    expect(resultLine(out, 'phlix-mobile-client')).toMatchObject({ pin: 'v0.2.4', status: 'EXACT' });
    expect(out).not.toContain('status=TOLERATED');
    for (const repo of ['phlix-tizen-client', 'phlix-windows-client']) {
      expect(resultLine(out, repo)).toMatchObject({ pin: 'none', status: 'NO-DIRECT-PIN' });
    }
    expect(out.split('\n')).toContain('VERDICT PASS');
    expect(summary(out)).toMatchObject({ exact: '2', tolerated: '0', 'no-pin': '2', skew: '0', 'missing-required': '0', 'skipped-repos': '0' });
  });

  it.skipIf(!SIBLINGS_PRESENT)('the tolerance roster is transcribed EXACT and prints ACTIVE 1:1', () => {
    const { out } = runGate(['--no-git', '--today', '2026-11-27']);
    const toleranceLines = out.split('\n').filter((l) => l.startsWith('TOLERANCE repo='));
    expect(toleranceLines.map((l) => {
      const f = facts(l);
      return { repo: f.repo, accepted: f.accepted, expires: f.expires };
    })).toEqual(TOLERANCE_ROSTER);
    expect(toleranceLines.every((l) => l.includes('state=ACTIVE'))).toBe(true);
    const header = facts(out.split('\n').find((l) => l.startsWith('TOLERANCES ')));
    expect(header).toMatchObject({ size: '1', hits: '1', unsatisfied: '0' });
  });

  it.skipIf(!SIBLINGS_PRESENT)('the real-calendar run honors the published anchor — both direct importers consume #v0.2.4 (S-ui-design-42 + dep-wave-1216 mobile re-pin), re-derived from disk 2026-12-16', () => {
    const { code, out } = runGate(['--no-git']);
    expect(code).toBe(0);
    // The 2026-11-27 transcription pinned a calendar-honored TOLERATED lag;
    // the mid-day 2026-12-11 reading was a consumed tolerance (ui EXACT);
    // the v0.2.4 ritual moved the anchor ahead again and re-armed BOTH
    // dated tolerances — then later that day PLATE-12u42 consumed the ui
    // lag, and the 2026-12-16 dep-wave consumed the mobile lag as well:
    // both measure pin=v0.2.4 status=EXACT on the real trees, nothing
    // rides the tolerance. Per this test's own law the transcription was
    // RE-DERIVED FROM DISK rather than date-extended — any status outside
    // {EXACT, TOLERATED, NO-DIRECT-PIN} here means an undated drift.
    expect(resultLine(out, 'phlix-ui')).toMatchObject({ pin: 'v0.2.4', status: 'EXACT' });
    expect(resultLine(out, 'phlix-mobile-client')).toMatchObject({ pin: 'v0.2.4', status: 'EXACT' });
    expect(out).not.toContain('status=PIN-SKEW');
    expect(out).toContain('VERDICT PASS');
  });

  // Fixer-lane cure (the misconfiguration class this lane observed while
  // building the gate, then made impossible here): the scan root and the
  // anchor manifest must stay a
  // coherent pair derived from the SCRIPT repo, never from a caller-side
  // assumption. Facts that make the misconfig loud (measured 2026-11-27):
  //   - the real phlix-ui/package.json carries sibling @phlix pins on
  //     separate published trains — dependencies '@phlix/contracts':
  //     'github:detain/phlix-contracts#v0.5.8' and '@phlix/syncplay':
  //     'github:detain/phlix-syncplay#v0.1.8', with '@phlix/tokens' in
  //     devDependencies — so a scan that lands on a sibling package.json
  //     instead of phlix-ui reads a pin for a DIFFERENT package (no entry
  //     at all for @phlix/tokens => required importer PIN-MISSING/SKIP-SAFE,
  //     never a silent pass);
  //   - phlix-syncplay's own manifest is version 0.1.9, so using it as the
  //     anchor yields ANCHOR v0.1.9 vs git-probe v0.2.3 => ANCHOR-DIVERGENCE
  //     exit 1. Either way the mistake convicts; these arms pin that.
  //   - 2026-12-11 re-measure (dated staircase, originals kept): the sibling
  //     trains advanced — live phlix-ui/package.json now carries
  //     '@phlix/contracts': 'github:detain/phlix-contracts#v0.5.9' and
  //     '@phlix/syncplay': 'github:detain/phlix-syncplay#v0.1.10', with
  //     '@phlix/tokens' still in devDependencies, and phlix-syncplay's own
  //     manifest is version 0.1.10. The convicting shape is unchanged: any
  //     sibling-as-anchor read diverges from this repo's git-probe.
  it.skipIf(!SIBLINGS_PRESENT)('defaults are coherent: root = parent of the SCRIPT repo, pkg = ITS package.json', () => {
    // Source-shape pin: if either default drifts off REPO (e.g. back to a
    // caller-cwd assumption or into a subdirectory), the old join(REPO,'..')
    // regex fails and the behavioral run below stops finding the real
    // phlix-ui. Both halves must agree for the no-flag invocation to mean
    // what it says: "scan the estate this script lives in, anchor on the
    // manifest of the package this gate guards".
    const src = readFileSync(GATE, 'utf8');
    expect(src).toMatch(/root:\s*join\(REPO, '\.\.'\)/);
    expect(src).toMatch(/pkg:\s*join\(REPO, 'package\.json'\)/);
    const { code, out } = runGate([]);
    expect(code).toBe(0);
    // 2026-12-11 rotation: the default-root run must read the REAL
    // phlix-ui and phlix-mobile-client manifests — measured fact at the
    // v0.2.4 cut was pin=v0.2.3 status=TOLERATED for both (the re-armed
    // dated lag), not the 2026-11-27 v0.2.1 line. Later reading 2026-12-11
    // (PLATE-12u42 / S-ui-design-42): ui adopted #v0.2.4 with its scrim
    // step. Later reading 2026-12-16 (dep-wave-1216): mobile adopted
    // #v0.2.4 too — both measure pin=v0.2.4 status=EXACT.
    expect(resultLine(out, 'phlix-ui')).toMatchObject({ pin: 'v0.2.4', status: 'EXACT' });
    expect(resultLine(out, 'phlix-mobile-client')).toMatchObject({ pin: 'v0.2.4', status: 'EXACT' });
    expect(out).toContain('VERDICT PASS');
  });

  it.skipIf(!SIBLINGS_PRESENT)("a sibling manifest passed as --pkg (r2-observed misconfig class) convicts via the tag oracle", () => {
    const { code, out } = runGate(['--pkg', join(ESTATE, 'phlix-syncplay', 'package.json')]);
    expect(code).toBe(1);
    expect(out).toContain('divergence=yes');
    expect(out).toContain('VERDICT FAIL');
  });

  it.skipIf(!GIT_TAGS_PROBEABLE)('every v* tag in this checkout is semver — the GIT skip-disclosure precondition', () => {
    // The probe SKIPS non-semver `v*` matches and discloses them
    // (`skipped-non-semver=`). Today there are none, so no run may print the
    // field; the day a `v0.3.0-beta.1`-style tag exists, this arm convicts
    // and its author must consciously visit the disclosure path instead of
    // the probe silently guessing around the garbage.
    //
    // S-tokens-013 (tokens-026): git availability is hoisted into the skipIf
    // above (shared GIT_TAGS probe), so a tags-less clone is a VISIBLE skip
    // matching the sibling real-tree arms. The old in-body
    // `if (probe.error || probe.status !== 0) return;` made the same
    // condition a zero-assertion PASS — the silent-leg class this step cures.
    expect(GIT_TAGS.every((t) => /^v\d+\.\d+\.\d+$/.test(t)), GIT_TAGS.join(',')).toBe(true);
    const { out } = runGate([]);
    expect(out).not.toContain('skipped-non-semver=');
  });
});

describe('pin-skew gate — scratch mechanics (mutation teeth)', () => {
  // 2026-12-11 (PLATE-12v): phlix-mobile-client joined REQUIRED_PIN (its src
  // imports @phlix/tokens directly since the S-tokens-18 re-pin), so the
  // scratch fixtures that previously exercised mobile as a no-pin/transitive
  // repo now carry a live pin — otherwise every "passes with code 0" arm
  // would convict its own fixture. The anti-vacuity arm below gained mobile's
  // matching PIN-MISSING teeth.
  // 2026-12-11 later (PLATE-12u42 / S-ui-design-42): phlix-ui left the
  // tolerance roster — its #v0.2.4 scrim adoption consumed the lag — so the
  // tolerance-mechanism arms run their dated-lag fixture through the
  // remaining roster member (mobile) with ui pinned EXACT at the anchor.
  // 2026-12-16 (dep-wave-1216): the roster's mobile entry rotated VALUE to
  // #v0.2.4 (forward lag guard under the next tag; PLATE-12v rotation law),
  // so the dated-lag fixtures below use #v0.2.4 against the scratch anchor
  // v9.9.9 — the tolerance mechanism's teeth are unchanged, only its key.
  const scratch = mkdtempSync(join(tmpdir(), 'phlix-s16-gate-'));
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));

  const ANCHOR = scratchPkg(scratch, '9.9.9');

  function fixture(consumers) {
    const root = join(scratch, `run-${Math.random().toString(36).slice(2)}`);
    mkdirSync(root, { recursive: true });
    for (const [repo, pin] of Object.entries(consumers)) {
      if (pin === 'absent-repo') continue;
      scratchConsumer(root, repo, pin);
    }
    return root;
  }
  const pinToAnchor = 'github:detain/phlix-tokens#v9.9.9';

  it('exact anchor pin passes with status EXACT', () => {
    const root = fixture({ 'phlix-ui': pinToAnchor, 'phlix-tizen-client': 'none', 'phlix-windows-client': 'none', 'phlix-mobile-client': pinToAnchor });
    const { code, out } = runGate(['--root', root, '--pkg', ANCHOR, '--no-git', '--today', '2026-11-27']);
    expect(code).toBe(0);
    expect(resultLine(out, 'phlix-ui')).toMatchObject({ pin: 'v9.9.9', status: 'EXACT' });
    expect(summary(out)).toMatchObject({ exact: '2', tolerated: '0', skew: '0' });
    expect(out).toContain('VERDICT PASS');
  });

  it('the tolerated value passes up to AND INCLUDING its expiry day, convicts the day after', () => {
    // PLATE-12u42: the remaining roster member (mobile) carries the lag arm.
    // dep-wave-1216: the arm's key follows the roster's rotated #v0.2.4.
    const root = fixture({ 'phlix-ui': pinToAnchor, 'phlix-tizen-client': 'none', 'phlix-windows-client': 'none', 'phlix-mobile-client': 'github:detain/phlix-tokens#v0.2.4' });
    const boundary = runGate(['--root', root, '--pkg', ANCHOR, '--no-git', '--today', '2027-03-31']);
    expect(boundary.code).toBe(0);
    expect(boundary.out).toContain('status=TOLERATED');
    const lapsed = runGate(['--root', root, '--pkg', ANCHOR, '--no-git', '--today', '2027-04-01']);
    expect(lapsed.code).toBe(1);
    expect(lapsed.out).toContain('status=TOLERANCE-EXPIRED');
    // INFO-2 display truth: a consumed-but-lapsed roster entry says so —
    // the conviction itself rides RESULT/SUMMARY/exit, not this word.
    expect(lapsed.out).toContain('state=ACTIVE-EXPIRED');
    expect(lapsed.out).toContain('VERDICT FAIL');
  });

  it('divergent dependencies+devDependencies entries convict PIN-DUAL — no silent masking', () => {
    // Fixer-lane hardening (independently re-proven by the r2 lane, scratch
    // probe (d)): the merge used to read devDependencies last, so a
    // tolerating dev twin hid a skewing (npm-installed) dependencies entry
    // behind a false-green. The effective pin must never be masked.
    const root = join(scratch, `run-${Math.random().toString(36).slice(2)}`);
    mkdirSync(root, { recursive: true });
    scratchDualConsumer(root, 'phlix-ui', 'github:detain/phlix-tokens#v0.2.0', 'github:detain/phlix-tokens#v0.2.3');
    for (const repo of ['phlix-tizen-client', 'phlix-windows-client']) {
      scratchConsumer(root, repo, 'none');
    }
    scratchConsumer(root, 'phlix-mobile-client', pinToAnchor);
    const { code, out } = runGate(['--root', root, '--pkg', ANCHOR, '--no-git', '--today', '2026-11-27']);
    expect(code).toBe(1);
    expect(resultLine(out, 'phlix-ui')).toMatchObject({
      pin: 'github:detain/phlix-tokens#v0.2.0',
      status: 'PIN-DUAL',
      'dev-pin': 'github:detain/phlix-tokens#v0.2.3',
    });
    expect(out).toContain('npm installs dependencies');
    expect(summary(out)).toMatchObject({ skew: '1', tolerated: '0' });
    expect(out).toContain('VERDICT FAIL');
  });

  it('byte-equal dual declarations proceed normally — PIN-DUAL measures divergence', () => {
    const root = join(scratch, `run-${Math.random().toString(36).slice(2)}`);
    mkdirSync(root, { recursive: true });
    // PLATE-12u42: the byte-equal dual arm follows the roster member;
    // dep-wave-1216 rotated the arm's key to the roster's #v0.2.4.
    scratchDualConsumer(root, 'phlix-mobile-client', 'github:detain/phlix-tokens#v0.2.4', 'github:detain/phlix-tokens#v0.2.4');
    for (const repo of ['phlix-tizen-client', 'phlix-windows-client']) {
      scratchConsumer(root, repo, 'none');
    }
    scratchConsumer(root, 'phlix-ui', pinToAnchor);
    const { code, out } = runGate(['--root', root, '--pkg', ANCHOR, '--no-git', '--today', '2026-11-27']);
    expect(code).toBe(0);
    expect(out).not.toContain('PIN-DUAL');
    // PLATE-12u42: the byte-equal dual arm follows the roster member;
    // dep-wave-1216 rotated its key to the roster's #v0.2.4.
    expect(resultLine(out, 'phlix-mobile-client')).toMatchObject({ pin: 'v0.2.4', status: 'TOLERATED' });
  });

  it('a regressed pin behind the tolerance convicts PIN-SKEW (tolerance ≠ free drift)', () => {
    const root = fixture({ 'phlix-ui': pinToAnchor, 'phlix-tizen-client': 'none', 'phlix-windows-client': 'none', 'phlix-mobile-client': 'github:detain/phlix-tokens#v0.2.0' });
    const { code, out } = runGate(['--root', root, '--pkg', ANCHOR, '--no-git', '--today', '2026-11-27']);
    expect(code).toBe(1);
    // PLATE-12u42: the regressed-behind-tolerance arm follows the roster;
    // dep-wave-1216 rotated the named tolerated value to #v0.2.4.
    expect(resultLine(out, 'phlix-mobile-client')).toMatchObject({ pin: 'v0.2.0', status: 'PIN-SKEW' });
    expect(out).toContain('tolerated-value=v0.2.4');
    expect(out).toContain('VERDICT FAIL');
  });

  it('an exotic form (#master, ranges) convicts UNKNOWN-FORM — tag-form is the law', () => {
    for (const bad of ['github:detain/phlix-tokens#master', '^0.2.1', 'latest']) {
      const root = fixture({ 'phlix-ui': bad, 'phlix-tizen-client': 'none', 'phlix-windows-client': 'none', 'phlix-mobile-client': pinToAnchor });
      const { code, out } = runGate(['--root', root, '--pkg', ANCHOR, '--no-git', '--today', '2026-11-27']);
      expect(code, bad).toBe(1);
      expect(out, bad).toContain('status=UNKNOWN-FORM');
    }
  });

  it('a deleted pin in the required importer convicts PIN-MISSING (anti-vacuity)', () => {
    const root = fixture({ 'phlix-ui': 'none', 'phlix-tizen-client': 'none', 'phlix-windows-client': 'none', 'phlix-mobile-client': pinToAnchor });
    const { code, out } = runGate(['--root', root, '--pkg', ANCHOR, '--no-git', '--today', '2026-11-27']);
    expect(code).toBe(1);
    expect(resultLine(out, 'phlix-ui')).toMatchObject({ pin: 'none', status: 'PIN-MISSING' });
    expect(summary(out)['missing-required']).toBe('1');
    // 2026-12-11: phlix-mobile-client is a required importer too — its
    // deleted pin must convict with the same teeth (S-tokens-18 made it a
    // direct src consumer; only ui used to be guarded here).
    const mobileRoot = fixture({ 'phlix-ui': pinToAnchor, 'phlix-tizen-client': 'none', 'phlix-windows-client': 'none', 'phlix-mobile-client': 'none' });
    const m = runGate(['--root', mobileRoot, '--pkg', ANCHOR, '--no-git', '--today', '2026-11-27']);
    expect(m.code).toBe(1);
    expect(resultLine(m.out, 'phlix-mobile-client')).toMatchObject({ pin: 'none', status: 'PIN-MISSING' });
    expect(summary(m.out)['missing-required']).toBe('1');
  });

  it('absent repos SKIP-SAFE loudly; a required importer absent still convicts', () => {
    const soft = fixture({ 'phlix-ui': pinToAnchor, 'phlix-tizen-client': 'absent-repo', 'phlix-windows-client': 'absent-repo', 'phlix-mobile-client': pinToAnchor });
    const { code, out } = runGate(['--root', soft, '--pkg', ANCHOR, '--no-git', '--today', '2026-11-27']);
    expect(code).toBe(0);
    const skips = out.split('\n').filter((l) => l.startsWith('SKIP-SAFE '));
    expect(skips.map((l) => l.split(' ')[1].replace(/:$/, '')).sort()).toEqual(['phlix-tizen-client', 'phlix-windows-client']);
    expect(skips.every((l) => l.includes('NOT verified'))).toBe(true);
    expect(summary(out)['skipped-repos']).toBe('2');

    const hard = fixture({ 'phlix-ui': 'absent-repo', 'phlix-tizen-client': 'none', 'phlix-windows-client': 'none', 'phlix-mobile-client': pinToAnchor });
    const r = runGate(['--root', hard, '--pkg', ANCHOR, '--no-git', '--today', '2026-11-27']);
    expect(r.code).toBe(1);
    expect(r.out).toContain('SKIP-SAFE phlix-ui');
    expect(summary(r.out)['missing-required']).toBe('1');
  });

  it('a present repo without or with malformed package.json fails LOUD (breakage, not variance)', () => {
    const root = fixture({ 'phlix-ui': 'malformed', 'phlix-tizen-client': 'none', 'phlix-windows-client': 'none', 'phlix-mobile-client': pinToAnchor });
    rmSync(join(root, 'phlix-tizen-client', 'package.json'));
    let { code, out } = runGate(['--root', root, '--pkg', ANCHOR, '--no-git', '--today', '2026-11-27']);
    expect(code).toBe(1);
    expect(out).toContain('FAIL-REASON phlix-ui: malformed package.json');
    const missingManifest = runGate(['--root', root, '--pkg', ANCHOR, '--no-git', '--today', '2026-11-27']);
    expect(missingManifest.out).toContain('FAIL-REASON phlix-tizen-client: package.json absent');
  });

  it.skipIf(!GIT_HAS_ANCHOR_TAGS)('tampering the manifest anchor past the published tag convicts ANCHOR-DIVERGENCE through real git', () => {
    // Runs on THIS host only when the repo's own tags are probeable — the
    // same skipIf-guarded shape as the real-tree pins.
    //
    // S-tokens-013 (tokens-026): the git precondition is hoisted into the
    // skipIf above (shared GIT_TAGS probe), so a tags-less clone is a VISIBLE
    // skip. The old in-body `return` on the same condition was a
    // zero-assertion PASS — the silent-leg class this step cures.
    // dep-wave-1216: the tolerated leg follows the roster's rotated #v0.2.4.
    const root = fixture({ 'phlix-ui': pinToAnchor, 'phlix-tizen-client': 'none', 'phlix-windows-client': 'none', 'phlix-mobile-client': 'github:detain/phlix-tokens#v0.2.4' });
    const { code, out } = runGate(['--root', root, '--pkg', scratchPkg(root, '9.9.9'), '--today', '2026-11-27']);
    expect(code).toBe(1);
    expect(out).toContain('divergence=yes');
    expect(summary(out)).toMatchObject({ skew: '1', tolerated: '1' });
    expect(out).toContain('VERDICT FAIL');
  });

  it('bad usage exits 2: missing --pkg, bad --today, unknown argument, missing --root', () => {
    const root = fixture({ 'phlix-ui': pinToAnchor });
    expect(runGate(['--pkg', join(scratch, 'no-such-package.json'), '--no-git']).code).toBe(2);
    expect(runGate(['--today', 'not-a-date', '--no-git']).code).toBe(2);
    expect(runGate(['--bogus-flag']).code).toBe(2);
    expect(runGate(['--root', join(scratch, 'no-such-dir'), '--no-git']).code).toBe(2);
    expect(runGate(['--pkg', join(scratch, 'no-such-package.json'), '--no-git']).err).toContain('cannot read package file');
    void root;
  });
});
