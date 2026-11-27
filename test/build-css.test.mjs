/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// Tests for scripts/build-css.mjs — the CSS artifact builder.
//
// The script resolves its SRC/DIST paths relative to its own __dirname, so a
// run writes into the repo layout beside the copy that executes. [S-tokens-10]
// this suite installs a byte-identical copy of the shipped script into a
// throwaway os.tmpdir() fixture mirroring that layout (src/css/ +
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

const FIXTURE = mkdtempSync(join(tmpdir(), 'phlix-tokens-build-css-'));
const FIXTURE_SCRIPT = join(FIXTURE, 'scripts', 'build-css.mjs');
const FIXTURE_DIST = join(FIXTURE, 'dist');
mkdirSync(join(FIXTURE, 'scripts'), { recursive: true });
mkdirSync(join(FIXTURE, 'src', 'css'), { recursive: true });
copyFileSync(BUILD_CSS_SCRIPT, FIXTURE_SCRIPT);
for (const f of readdirSync(SRC_CSS)) {
  copyFileSync(join(SRC_CSS, f), join(FIXTURE, 'src', 'css', f));
}
copyFileSync(join(SRC, 'tokens.generated.json'), join(FIXTURE, 'src', 'tokens.generated.json'));

function runFixtureBuild() {
  return spawnSync(process.execPath, [FIXTURE_SCRIPT], { encoding: 'utf8' });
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
    // Five fixture builds run in this file; one more here, then the proof.
    // The fixture-output guard keeps the isolation assertion from passing
    // vacuously if the spawn ever stops doing real work.
    const r = runFixtureBuild();
    expect(r.status, r.stderr).toBe(0);
    expect(existsSync(join(FIXTURE_DIST, 'style.css'))).toBe(true);
    expect(distContentFingerprint()).toBe(DIST_CONTENT_BEFORE);
    expect(distMtimeFingerprint()).toBe(DIST_MTIME_BEFORE);
  });
});
