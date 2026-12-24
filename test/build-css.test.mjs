/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// Tests for scripts/build-css.mjs — the CSS artifact builder.
//
// The script resolves its SRC/DIST paths relative to its own __dirname, so a
// run writes into the repo layout beside the copy that executes. [S-tokens-10]
// this suite installs a byte-identical copy of the shipped script (plus the
// scripts/lib/tokens.mjs it imports NON_TOKEN_CSS from) into a throwaway
// os.tmpdir() fixture mirroring that layout (src/css/ +
// src/tokens.generated.json copied verbatim from the live tree) and spawns THE
// COPY: the real repo's dist/ is never written to. The old shape ran the real
// path against the real tree and patched the damage back with a best-effort
// backup/restore — a crash or Ctrl-C between the first spawn and the restore
// left dist/ mutated, and concurrent runs raced that window.
//
// Isolation is pinned twice over, from fingerprints of the whole real dist/
// taken at module load BEFORE any spawn exists: a sha256 content fingerprint
// (convicts any byte drift, added or removed file — the git-visible harm) and
// a per-file mtime fingerprint (convicts even an idempotent byte-identical
// rewrite, which git status would call clean). Every output assertion compares
// against bytes re-derived from the REAL src/ (pure-content comparison), so
// the fixture run still exercises the shipped logic on the shipped inputs.
//
// NOT covered by v8 subprocess coverage (CLI entry points run in child
// processes invisible to the parent process's v8 counters) — this is expected
// and intentional. See vite.config.ts coverage config comment.

import { describe, it, expect, afterAll } from 'vitest';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const BUILD_CSS_SCRIPT = join(REPO, 'scripts', 'build-css.mjs');
const SRC = join(REPO, 'src');
const SRC_CSS = join(SRC, 'css');
const DIST = join(REPO, 'dist');

// --- Real-dist fingerprints, captured at load, before any test spawns. -----

const sha256File = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

/** Sorted relative paths of every file under the real dist/ (recursive). */
function walkDistFiles() {
  if (!existsSync(DIST)) return [];
  const rels = [];
  const walk = (dir, rel) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const child = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(join(dir, entry.name), child);
      else rels.push(child);
    }
  };
  walk(DIST, '');
  return rels;
}

const distContentFingerprint = () =>
  walkDistFiles().map((r) => `${r}:${sha256File(join(DIST, r))}`).join('\n');

const distMtimeFingerprint = () =>
  walkDistFiles().map((r) => `${r}:${statSync(join(DIST, r)).mtimeMs}`).join('\n');

const DIST_CONTENT_BEFORE = distContentFingerprint();
const DIST_MTIME_BEFORE = distMtimeFingerprint();

// --- The tmpdir repo fixture: real script copy, verbatim src/ inputs. ------

/**
 * A throwaway os.tmpdir() repo mirroring the script's own layout: the shipped
 * scripts/build-css.mjs + scripts/lib/tokens.mjs (S-tokens-008 made the
 * builder import NON_TOKEN_CSS from it) and verbatim src/ inputs from the
 * live tree. `mutate`, when given, runs against the fresh copy before any
 * spawn — that is how the guard tests plant a defect without ever touching
 * the real repo.
 */
function makeFixtureRepo(mutate) {
  const dir = mkdtempSync(join(tmpdir(), 'phlix-tokens-build-css-'));
  mkdirSync(join(dir, 'scripts', 'lib'), { recursive: true });
  mkdirSync(join(dir, 'src', 'css'), { recursive: true });
  copyFileSync(BUILD_CSS_SCRIPT, join(dir, 'scripts', 'build-css.mjs'));
  copyFileSync(join(REPO, 'scripts', 'lib', 'tokens.mjs'), join(dir, 'scripts', 'lib', 'tokens.mjs'));
  for (const f of readdirSync(SRC_CSS)) {
    copyFileSync(join(SRC_CSS, f), join(dir, 'src', 'css', f));
  }
  copyFileSync(join(SRC, 'tokens.generated.json'), join(dir, 'src', 'tokens.generated.json'));
  if (mutate) mutate(dir);
  return dir;
}

const FIXTURE = makeFixtureRepo();
const FIXTURE_DIST = join(FIXTURE, 'dist');

function runFixtureBuild(fixtureDir = FIXTURE) {
  return spawnSync(process.execPath, [join(fixtureDir, 'scripts', 'build-css.mjs')], {
    encoding: 'utf8',
  });
}

afterAll(() => {
  rmSync(FIXTURE, { recursive: true, force: true });
});

// The @import list of the REAL src/css/index.css, in source order — the
// expected inline markers, derived independently of the script's own regex.
const INDEX_SRC = readFileSync(join(SRC_CSS, 'index.css'), 'utf8');
const IMPORTED = [...INDEX_SRC.matchAll(/@import\s+['"]\.\/([\w.-]+\.css)['"]/g)].map(
  (m) => m[1],
);

describe('build-css CLI (fixture run — the real dist/ is never a target)', () => {
  it('exits 0 and emits a descriptive stdout line', () => {
    const r = runFixtureBuild();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/built dist\/style\.css \+ dist\/tokens\.json/);
  });

  it('writes dist/style.css with inlined @imports from index.css', () => {
    runFixtureBuild();
    const stylePath = join(FIXTURE_DIST, 'style.css');
    expect(existsSync(stylePath)).toBe(true);
    const style = readFileSync(stylePath, 'utf8');
    // The inlined markers are exactly the real index.css's @import list, in
    // source order — nothing skipped, nothing invented.
    const markers = [...style.matchAll(/\/\* ---- inlined: ([\w.-]+\.css) ---- \*\//g)].map(
      (m) => m[1],
    );
    expect(IMPORTED.length).toBeGreaterThan(0);
    expect(markers).toEqual(IMPORTED);
    // Self-contained: no relative @import survives the build.
    expect(style).not.toMatch(/@import\s+['"]\.\/[\w.-]+\.css['"]/);
    // Every inlined body is the verbatim bytes of its real src/css file.
    for (const name of markers) {
      const body = readFileSync(join(SRC_CSS, name), 'utf8');
      expect(style.includes(body), `style.css must inline ${name} verbatim`).toBe(true);
    }
  });

  it('copies each src/css/*.css file verbatim to dist/css/', () => {
    runFixtureBuild();
    const names = readdirSync(SRC_CSS).filter((f) => f.endsWith('.css')).sort();
    expect(names.length).toBeGreaterThan(0);
    expect(readdirSync(join(FIXTURE_DIST, 'css')).sort()).toEqual(names);
    for (const name of names) {
      expect(readFileSync(join(FIXTURE_DIST, 'css', name), 'utf8')).toBe(
        readFileSync(join(SRC_CSS, name), 'utf8'),
      );
    }
  });

  it('copies src/tokens.generated.json to dist/tokens.json', () => {
    runFixtureBuild();
    const tokensPath = join(FIXTURE_DIST, 'tokens.json');
    expect(existsSync(tokensPath)).toBe(true);
    expect(readFileSync(tokensPath, 'utf8')).toBe(
      readFileSync(join(SRC, 'tokens.generated.json'), 'utf8'),
    );
  });

  it('never mutates the real dist/ — content and mtime fingerprints hold', () => {
    // Five fixture builds run in the CLI suite above; one more here, then the
    // proof. (The guard suite below spawns only private fixture repos.)
    // The fixture-output guard keeps the isolation assertion from passing
    // vacuously if the spawn ever stops doing real work.
    const r = runFixtureBuild();
    expect(r.status, r.stderr).toBe(0);
    expect(existsSync(join(FIXTURE_DIST, 'style.css'))).toBe(true);
    expect(distContentFingerprint()).toBe(DIST_CONTENT_BEFORE);
    expect(distMtimeFingerprint()).toBe(DIST_MTIME_BEFORE);
  });
});

// The two fail-loud guards S-tokens-008 added to the builder (findings
// phlix-tokens-013 and phlix-tokens-030). Each test plants its defect into a
// private fixture repo and spawns the copied script there — the real tree is
// never the target, same isolation law as the suite above.
describe('build-css fail-loud guards (S-tokens-008)', () => {
  it('fails loud when a src/css file is missing from index.css\'s @import set', () => {
    // phlix-tokens-013: borders2.css without an index.css import would ship
    // in dist/css/ and the token maps while being silently absent from the
    // self-contained dist/style.css every web client imports.
    const dir = makeFixtureRepo((d) =>
      writeFileSync(join(d, 'src', 'css', 'borders2.css'), ':root {\n    --border-w: 1px;\n}\n'),
    );
    try {
      const r = runFixtureBuild(dir);
      expect(r.status, 'an unimported token file must abort the build').not.toBe(0);
      expect(r.stderr).toMatch(/build-css/);
      expect(r.stderr).toMatch(/borders2\.css/);
      expect(r.stderr).toMatch(/@import/);
      // The pin runs before any write: a rejected build leaves no half-built
      // dist/ behind.
      expect(existsSync(join(dir, 'dist'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it.each([
    ['@import url(…) form', "@import url('./colors.css');"],
    ['nested relative path', "@import './sub/x.css';"],
  ])('fails loud listing surviving lines for an unmatchable %s', (_label, plant) => {
    // phlix-tokens-030: the inliner only matches the quoted relative
    // './name.css' dialect; anything else would dangle unresolvably in the
    // standalone style.css consumers import, so it must abort, naming lines.
    const dir = makeFixtureRepo((d) => {
      const idx = join(d, 'src', 'css', 'index.css');
      writeFileSync(idx, `${readFileSync(idx, 'utf8')}\n${plant}\n`);
    });
    try {
      const r = runFixtureBuild(dir);
      expect(r.status, 'a surviving @import must abort the build').not.toBe(0);
      expect(r.stderr).toMatch(/NOT self-contained/);
      expect(r.stderr).toMatch(/style\.css:[0-9]+: @import/);
      expect(existsSync(join(dir, 'dist'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('the clean fixture tree still builds exit 0 with no dist/ leftovers', () => {
    // Anti-tautology for the two guards above: with nothing planted, the same
    // fixture shape passes both pins — the aborts convict the plant, not the
    // fixture.
    const dir = makeFixtureRepo();
    try {
      const r = runFixtureBuild(dir);
      expect(r.status, r.stderr).toBe(0);
      expect(r.stdout).toMatch(/built dist\/style\.css/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
