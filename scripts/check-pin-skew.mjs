/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// Pin-skew gate (S-tokens-16, finding phlix-tokens-013).
//
// @phlix/tokens ships to the estate as a github-tag pin (`github:
// detain/phlix-tokens#vX.Y.Z`) — the S181-era law that tag-form pins are
// required. Finding phlix-tokens-013 measured that this law was enforced
// NOWHERE: phlix-ui sat on `#v0.2.1` while the published anchor was already
// `v0.2.3`, and nothing reddened. A silent split pin means two derivations
// of the same palette live in production — exactly the fork-drift class
// phlix-tokens-002 just burned down. This gate makes the split loud.
//
// Anchor resolution, two oracles that must agree:
//   - the package manifest version (`--pkg`, default: this repo's
//     package.json) — the file the release ritual bumps in the same commit
//     it tags, so it is hermetic and host-independent;
//   - the highest SEMVER `v*` git tag in this checkout (`git tag --list v*
//     --sort=-v:refname`, then filtered to `vX.Y.Z`) — the publish-side
//     truth. The glob takes any `v` prefix, so `v0.3.0-beta.1`, `v2` or a
//     stray `vault-test` must never become a broken latest-tag=/
//     divergence=yes status: non-semver matches are SKIPPED and disclosed
//     on the GIT line (`skipped-non-semver=`); a checkout whose only `v*`
//     tags are non-semver fails the probe as unknown, never guesses. When
//     git is unavailable (bare extraction, no .git) the line prints
//     `GIT-UNKNOWN ... NOT verified` — disclosed, never a silent cross-check
//     pass.
//   When both oracles speak and disagree, the release ritual itself is out
//   of sync: the `GIT` line prints `divergence=yes`, the skew tally counts
//   it, and the run exits 1. A master ahead of the newest tag is NORMAL
//   between rituals: `master-commits-since-anchor=N` is
//   printed for disclosure and never fails the gate — pinning to an
//   untagged master would be the S181 law's opposite, not its enforcement.
//
// Every consumer's DIRECT dependency on the package must name exactly
// `github:detain/phlix-tokens#v<anchor>` — no ranges, no branches, no
// registry semver. A `#master` or `^0.2.0` pin is `UNKNOWN-FORM`: tag-form
// is the estate law, and exotic forms are how split derivations hide.
//
// A manifest declaring the package in BOTH `dependencies` and
// `devDependencies` with divergent values is `PIN-DUAL`: npm installs
// `dependencies`, so a byte-different twin must never let the dev entry
// mask the pin that actually ships. Byte-equal dual declarations are the
// author's redundancy, not this gate's problem.
//
// EXPECTED_DIRECT is the grandfathered lag roster: a consumer that
// legitimately trails the anchor carries a DATED entry (repo, accepted
// pin, ISO expiry, reason). `expires` is the LAST day the lag is honored
// (equality with `--today` passes; the day after convicts `TOLERANCE-
// EXPIRED`). A lagging pin that is not the tolerated value convicts
// `PIN-SKEW` — the tolerance buys time for ONE measured value, not freedom
// to drift anywhere. Today this roster exists because the S-tokens-16
// pin-bump leg has no target: master is far ahead of `v0.2.3` untagged and
// tag cuts are owner release-ritual actions, so phlix-ui consumes the
// honest latest PUBLISHED derivation (`v0.2.1` was actually installed in
// its tree) and bumps when the next tag exists. When the bump lands the
// entry prints unsatisfied in the roster header — visible debt, never a
// silent green — until it is deliberately removed. (Staircase, PLATE-12v
// 2026-12-11: the tag exists now — `v0.2.4` — and the roster below carries
// the post-cut lag: both direct importers lawfully sit on `v0.2.3`, the
// value actually installed in their trees when this cut landed.)
//
// Non-npm anchors are NOT verified here and the line says so: phlix-server
// pins the CSS bytes through tests/Unit/Theming/ColorsCssParityTest.php
// (TOKENS_COMMIT/COLORS_CSS_SHA256) — that rotation belongs to the
// server's own re-pin lane, per the plan rider.
//
// Skip-safe: a consumer repo absent at --root prints a loud `SKIP-SAFE`
// line and is counted in `skipped-repos=` — the run is disclosed as
// partial, never reported as a clean green (a REQUIRED_PIN consumer
// cannot be skipped away silently either: `phlix-ui` missing means its
// RESULT is required-missing, exit 1). A present repo without
// package.json, or with malformed JSON, is a FAIL — those trees exist on
// the estate today; their absence is breakage, not variance.
//
// Usage: node scripts/check-pin-skew.mjs [--root DIR] [--pkg FILE]
//        [--today YYYY-MM-DD] [--no-git]
// Exit codes: 0 no skew (tolerances honored), 1 skew/violation,
// 2 usage/config error.

import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const PKG_NAME = '@phlix/tokens';

// JS consumers that COULD declare a direct pin (package.json manifest).
// Out of this roster BY TYPE, not by oversight (r1 cure):
//   - phlix-console-client — a PHP TUI with no package.json at all; it
//     mirrors the palette through its own src/Ui/Theme.php, not npm;
//   - phlix-server / phlix-hub — PHP hosts whose only npm manifest is the
//     vendored web-ui SPA, which declares no pin for this package; their
//     non-npm anchor (ColorsCssParityTest) is stated above and verified in
//     the server's own lane;
//   - phlix-syncplay — a JS package on its own published train (v0.1.x)
//     whose manifest pins the sibling @phlix/contracts, not this package.
// Disclosed in README "Pin-skew gate".
const CONSUMERS = ['phlix-ui', 'phlix-tizen-client', 'phlix-windows-client', 'phlix-mobile-client'];

// Consumers whose src IMPORTS the package directly: their pin must exist.
// (Verified 2026-11-27: only phlix-ui imports @phlix/tokens from src;
// tizen/windows/mobile consume it transitively inside @phlix/ui's bundle.
// Re-verified 2026-12-11 (PLATE-12v gate-currency): the S-tokens-18 re-pin
// wave added '@phlix/tokens' to phlix-mobile-client's devDependencies AND
// its src/theme/serverTheme.ts imports resolveTheme directly — mobile is a
// first-class required importer from that day. tizen/windows still consume
// transitively inside @phlix/ui's bundle, nothing to pin there.)
const REQUIRED_PIN = ['phlix-ui', 'phlix-mobile-client'];

// Measured 2026-11-27 against the real trees: the honest lag roster.
// Transcribed EXACT (repo/accepted/expires) by test/pin-skew.test.mjs —
// the script's own export is never imported as input to itself.
// Dated staircase (PLATE-12v, 2026-12-11): the v0.2.3-era single-entry lag
// on phlix-ui was CONSUMED when the S-tokens-18 wave re-pinned ui to
// #v0.2.3; the v0.2.4 cut re-opens the lag for BOTH direct importers at
// their measured installed value. expires stays 2027-03-31 deliberately:
// the boundary tests key on that pair and the date is the same quarter's
// end either way — rotation of the VALUE, not extension of the DATE.
//
// Dated staircase, later 2026-12-11 (PLATE-12u42 / S-ui-design-42): the
// phlix-ui lag is CONSUMED — ui adopted `#v0.2.4` with its scrim-token
// step, so its dated entry leaves the tolerance roster here (a consumed
// exemption must not print ACTIVE forever). phlix-mobile-client keeps its
// `#v0.2.3` lag; the expiry is unchanged.
//
// Dated staircase, 2026-12-16 (dep-wave-1216): the phlix-mobile-client
// `#v0.2.3` lag is CONSUMED too — the mobile wave re-pinned to `#v0.2.4`
// (mobile e4978f5 atop 24fa7f44), so both direct importers now sit EXACT
// at the anchor. Rather than delete the roster's sole member (PLATE-12v
// rotation law: rotate the VALUE, keep the DATE; the boundary tests key on
// this pair), the tolerance re-points to the measured installed `#v0.2.4`
// and guards the lag under the NEXT tag: when the anchor moves past
// v0.2.4, mobile's `#v0.2.4` is the dated-tolerated value until the
// owner-ritual bump or the expiry. expires stays 2027-03-31.
export const EXPECTED_DIRECT = [
  {
    repo: 'phlix-mobile-client',
    accepted: 'v0.2.4',
    expires: '2027-03-31',
    reason: 'lagging — bump at next tokens tag after v0.2.4 (owner ritual)',
  },
];

const TODAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TAG_PIN_RE = /^github:detain\/phlix-tokens#(v\d+\.\d+\.\d+)$/;

function gitProbe(anchorRef) {
  let tags;
  try {
    const r = spawnSync('git', ['-C', REPO, 'tag', '--list', 'v*', '--sort=-v:refname'], {
      encoding: 'utf8',
    });
    if (r.error || r.status !== 0) return { ok: false, error: (r.error && r.error.code) || `git tag exit ${r.status}` };
    tags = r.stdout.split('\n').map((s) => s.trim()).filter(Boolean);
  } catch (e) {
    return { ok: false, error: e.code || String(e.message).slice(0, 40) };
  }
  if (tags.length === 0) return { ok: false, error: 'zero v* tags in checkout' };
  // The glob admits any `v` prefix; only vX.Y.Z is a release tag (r1 cure).
  // Non-semver matches are skipped and disclosed, never guessed around.
  const SEMVER_TAG = /^v\d+\.\d+\.\d+$/;
  const skipped = [];
  let latest = null;
  for (const tag of tags) {
    if (SEMVER_TAG.test(tag)) {
      latest = tag;
      break;
    }
    skipped.push(tag);
  }
  if (latest === null) {
    return { ok: false, error: `no semver v* tag (non-semver candidates: ${skipped.join(',')})` };
  }
  let since = 'unknown';
  try {
    const r = spawnSync('git', ['-C', REPO, 'rev-list', '--count', `${latest}..HEAD`], { encoding: 'utf8' });
    if (!r.error && r.status === 0) since = r.stdout.trim();
  } catch {
    /* disclosed as unknown below */
  }
  return { ok: true, latest, since, skipped, matchesAnchor: latest === anchorRef };
}

/** Map a raw dependency value to {kind, ref}; kind: tag|unknown|none. */
export function classifyPin(raw) {
  if (typeof raw !== 'string') return { kind: 'none', ref: null };
  const m = TAG_PIN_RE.exec(raw);
  if (m) return { kind: 'tag', ref: m[1] };
  return { kind: 'unknown', ref: raw };
}

/** Print a manifest value space-free so RESULT fields stay token-parseable. */
// INFO (r1 cure): the space-free JSON.stringify(v) form is used ONLY by the
// PIN-DUAL line's pin=/dev-pin= fields — an npm spec is single-token by
// grammar, so a non-string value can only ever be noise: stringify it
// compactly rather than let `[object Object]` or spaced JSON enter the line.
function showVal(value) {
  return typeof value === 'string' ? value : String(JSON.stringify(value) ?? 'undefined');
}

function parseArgv(argv) {
  const opts = { root: join(REPO, '..'), pkg: join(REPO, 'package.json'), today: null, git: true };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--root') opts.root = resolve(argv[(i += 1)] ?? '');
    else if (argv[i] === '--pkg') opts.pkg = resolve(argv[(i += 1)] ?? '');
    else if (argv[i] === '--today') opts.today = argv[(i += 1)] ?? '';
    else if (argv[i] === '--no-git') opts.git = false;
    else {
      process.stderr.write(`usage error: unknown argument ${argv[i]}\n`);
      process.exit(2);
    }
  }
  return opts;
}

export function main(argv = process.argv.slice(2)) {
  const opts = parseArgv(argv);
  if (!existsSync(opts.root)) {
    process.stderr.write(`usage error: --root does not exist: ${opts.root}\n`);
    return 2;
  }
  if (opts.today !== null && !TODAY_RE.test(opts.today)) {
    process.stderr.write(`usage error: --today must be YYYY-MM-DD, got: ${opts.today}\n`);
    return 2;
  }
  const today = opts.today ?? new Date().toISOString().slice(0, 10);

  let pkgJson;
  try {
    pkgJson = JSON.parse(readFileSync(opts.pkg, 'utf8'));
  } catch (error) {
    process.stderr.write(`usage error: cannot read package file ${opts.pkg}: ${error.message}\n`);
    return 2;
  }
  const version = typeof pkgJson.version === 'string' ? pkgJson.version : '';
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    process.stderr.write(`usage error: package file ${opts.pkg} has no sane version: ${JSON.stringify(pkgJson.version)}\n`);
    return 2;
  }
  const anchorRef = 'v' + version;

  const lines = [];
  lines.push('pin-skew gate — every direct @phlix/tokens pin must equal the release anchor unless dated-tolerated');
  lines.push(`root=${opts.root.split(sep).slice(-2).join(sep)} today=${today}`);
  lines.push(`ANCHOR pkg-version=${version} expected-ref=${anchorRef}`);

  let anchorDivergence = false;
  if (opts.git) {
    const probe = gitProbe(anchorRef);
    if (!probe.ok) {
      lines.push(`GIT-UNKNOWN error=${probe.error} — tag cross-check NOT verified, manifest anchor used (disclosed skip)`);
    } else {
      anchorDivergence = !probe.matchesAnchor;
      lines.push(
        `GIT latest-tag=${probe.latest} anchor=${anchorRef} divergence=${anchorDivergence ? 'yes' : 'no'} ` +
        `master-commits-since-anchor=${probe.since}` +
        (probe.skipped.length ? ` skipped-non-semver=${probe.skipped.join(',')}` : '') +
        ` (informational: untagged master is normal between owner rituals)`,
      );
    }
  } else {
    lines.push('GIT skipped=1 (--no-git) — tag cross-check NOT performed');
  }

  const tolerances = new Map(EXPECTED_DIRECT.map((t) => [t.repo, t]));
  let exact = 0;
  let tolerated = 0;
  let skew = 0;
  let missingRequired = 0;
  let skipped = 0;
  let noPin = 0;
  const unsatisfiedTolerances = new Set(EXPECTED_DIRECT.map((t) => t.repo));

  for (const repo of CONSUMERS) {
    const repoDir = join(opts.root, repo);
    if (!existsSync(repoDir)) {
      skipped += 1;
      lines.push(`SKIP-SAFE ${repo}: repo absent at ${opts.root} — NOT verified, disclosed skip`);
      if (REQUIRED_PIN.includes(repo)) {
        // The sole direct importer missing from the scanned root means the gate
        // verified nothing about the pin it exists to guard — fail loud, never vacuous.
        missingRequired += 1;
        skew += 1;
      }
      continue;
    }
    const manifestPath = join(repoDir, 'package.json');
    if (!existsSync(manifestPath)) {
      skew += 1;
      lines.push(`FAIL-REASON ${repo}: package.json absent in a present JS consumer — broken tree, not variance`);
      continue;
    }
    let manifest;
    try {
      manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    } catch (error) {
      skew += 1;
      lines.push(`FAIL-REASON ${repo}: malformed package.json (${error.message})`);
      continue;
    }
    const deps = manifest.dependencies ?? {};
    const devDeps = manifest.devDependencies ?? {};
    const inDeps = Object.hasOwn(deps, PKG_NAME);
    const inDevDeps = Object.hasOwn(devDeps, PKG_NAME);
    if (inDeps && inDevDeps && deps[PKG_NAME] !== devDeps[PKG_NAME]) {
      // npm resolves a duplicate declaration by installing `dependencies` —
      // a merged read would let the dev twin mask the pin that really ships.
      skew += 1;
      lines.push(
        `RESULT repo=${repo} pin=${showVal(deps[PKG_NAME])} status=PIN-DUAL dev-pin=${showVal(devDeps[PKG_NAME])} ` +
        `— ${PKG_NAME} declared in BOTH dependencies and devDependencies with divergent values; ` +
        'npm installs dependencies, so the devDependencies entry was masking the effective pin — ' +
        'collapse to one section (byte-equal duals pass)',
      );
      continue;
    }
    const raw = inDeps ? deps[PKG_NAME] : devDeps[PKG_NAME];
    const pin = classifyPin(raw);
    if (pin.kind === 'none') {
      if (REQUIRED_PIN.includes(repo)) {
        missingRequired += 1;
        skew += 1;
        lines.push(`RESULT repo=${repo} pin=none status=PIN-MISSING — src imports @phlix/tokens directly; a deleted pin while still importing is vacuous-gate bait`);
      } else {
        noPin += 1;
        lines.push(`RESULT repo=${repo} pin=none status=NO-DIRECT-PIN — transitive via @phlix/ui bundle, nothing to pin here`);
      }
      continue;
    }
    if (pin.kind === 'unknown') {
      skew += 1;
      lines.push(`RESULT repo=${repo} pin=${raw} status=UNKNOWN-FORM — tag-form github:detain/phlix-tokens#vX.Y.Z is the estate law; ranges and branches hide split derivations`);
      continue;
    }
    if (pin.ref === anchorRef) {
      exact += 1;
      unsatisfiedTolerances.delete(repo);
      lines.push(`RESULT repo=${repo} pin=${pin.ref} status=EXACT`);
      continue;
    }
    const tol = tolerances.get(repo);
    if (tol && pin.ref === tol.accepted) {
      unsatisfiedTolerances.delete(repo);
      if (today <= tol.expires) {
        tolerated += 1;
        lines.push(`RESULT repo=${repo} pin=${pin.ref} status=TOLERATED expires=${tol.expires} reason=${tol.reason}`);
      } else {
        skew += 1;
        lines.push(`RESULT repo=${repo} pin=${pin.ref} status=TOLERANCE-EXPIRED expires=${tol.expires} today=${today} — bump to ${anchorRef} or re-date the tolerance DELIBERATELY; silent drift is what this gate exists to kill`);
      }
      continue;
    }
    skew += 1;
    lines.push(
      `RESULT repo=${repo} pin=${pin.ref} status=PIN-SKEW expected=${anchorRef}` +
      (tol ? ` tolerated-value=${tol.accepted}` : '') +
      ' — measured divergence; fix the pin or add a dated tolerance in the SAME change, never an undated excuse',
    );
  }

  lines.push(`TOLERANCES size=${EXPECTED_DIRECT.length} hits=${EXPECTED_DIRECT.length - unsatisfiedTolerances.size} unsatisfied=${unsatisfiedTolerances.size}`);
  for (const t of EXPECTED_DIRECT) {
    let state = 'ACTIVE';
    if (unsatisfiedTolerances.has(t.repo)) {
      state = 'UNCONSUMED (no consumed pin matches this tolerance — check-pin-skew only classifies pins it reads, so the entry may be stale after a bump or rename; remove or re-point it deliberately)';
    } else if (today > t.expires) {
      // Display clarity only (r1 INFO-2): the conviction rides the RESULT
      // line, the summary and the exit code — never this word.
      state = 'ACTIVE-EXPIRED';
    }
    lines.push(`TOLERANCE repo=${t.repo} accepted=${t.accepted} expires=${t.expires} state=${state}`);
  }
  if (anchorDivergence) skew += 1;
  lines.push(`SUMMARY exact=${exact} tolerated=${tolerated} no-pin=${noPin} skew=${skew} missing-required=${missingRequired} skipped-repos=${skipped}`);
  const verdict = skew === 0 ? 'PASS' : 'FAIL';
  lines.push(`VERDICT ${verdict}`);
  process.stdout.write(lines.join('\n') + '\n');
  return skew === 0 ? 0 : 1;
}

// Runs on load, CLI-style — the scripts/ family convention (see
// test/generate-tokens.test.mjs 'scripts/ carry no symlink-unsafe main-guard'):
// no is-main comparison here because any argv-vs-import.meta.url check
// misfires through symlinks. Only node may invoke this file; nothing imports
// it (test/pin-skew.test.mjs spawns it and pins its literal output).
process.exitCode = main();
