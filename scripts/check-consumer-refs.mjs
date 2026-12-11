/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// Consumer-reference gate (S-tokens-14, finding phlix-tokens-003).
//
// Every `var(--x)` WITHOUT a fallback expression in the three CSS-bearing
// consumer sources — phlix-ui/src, phlix-tizen-client/src,
// phlix-console-client/src — must resolve to a name the package defines
// (dist/tokens.json, all custom-property keys at any depth) or to a token
// the consumer defines locally (CSS declaration `--x:`, inline-style object
// key `'--x':`, or Element.style.setProperty('--x', ...)). A bare reference
// to a name nothing defines is silent dead CSS: the declaration resolves to
// nothing and styling is invisibly wrong in production while every
// same-repo drift gate stays green.
//
// Extraction rules (deterministic, host-independent):
//   - comment forms are stripped first: CSS/HTML block comments and whole
//     lines whose trimmed start is a line-comment marker; a var(--x) in
//     prose is not a reference;
//   - a use matches `var(\s*--name\s*)` exactly — `var(--x, fb)` has a
//     fallback and never counts; a nested bare `var(--y)` inside someone
//     else's fallback DOES count (conservative: it is still a bare name);
//   - a fallback-bearing use of an undefined name is legal CSS and legal
//     here: the browser resolves the fallback, nothing is silently dead;
//   - repo absent at --root: loud SKIP-SAFE line, disclosed count — the
//     result is "not verified", never a silent green.
//
// EXPECTED_DEFERRED is the grandfathered defect roster left by
// phlix-tokens-003 after the S-tokens-13 alias landings: each name rides its
// own consumer-side follow-up row (plan soft-order note: "file follow-up
// rows per name") and the roster itself is re-measured on disk — first
// transcribed 2026-11-27, rotated 2026-12-11 (see the staircase note at the
// const).
// Names outside this roster that resolve nowhere are NEW VIOLATIONS and
// fail the gate; the roster itself is pinned EXACT (names and occurrence
// counts) by test/consumer-refs.test.mjs, so a consumer fix, a fix-forward
// re-bless, or fresh drift all redden there — the roster can never quietly
// rot stale.
//
// Usage: node scripts/check-consumer-refs.mjs [--root DIR] [--tokens FILE]
// Exit codes: 0 no new violations, 1 new violation(s), 2 usage/config error.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');

// Sorted exact roster: [name, occurrence-count] re-measured 2026-12-11
// against phlix-ui/src, phlix-tizen-client/src, phlix-console-client/src at
// these tips, resolved against dist/tokens.json plus each consumer's local
// definitions. Every entry is a genuine dead-CSS reference (zero defs in
// the package AND zero defs in the consumer, src-wide and outside-src).
// Dated staircase: transcribed 2026-11-27 (21 names, phlix-tokens 23adbd39);
// rotated 2026-12-11 from measured reds at the v0.2.4 release boundary —
// the live tree no longer hits --color-destructive, --color-error-subtle or
// --color-fg at all (three whole names retired by consumer-side fixes) and
// reports --color-accent at 3 uses (was 4) and --radius at 1 (was 2); each
// remaining name re-verified count-for-count against the live gate output.
// The roster is the debt ledger and shrinks exactly when the debt is paid.
export const EXPECTED_DEFERRED = [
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

const CONSUMERS = ['phlix-ui', 'phlix-tizen-client', 'phlix-console-client'];

const SCAN_EXTENSIONS = new Set([
  '.css', '.scss', '.sass', '.less', '.styl', '.vue', '.svelte',
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx',
  '.html', '.htm', '.php', '.brs',
]);

// One pass, three sanctioned definition shapes; a trailing COMMA is not a
// definition (a JS array of token names for a tripwire is not a stylesheet).
const USE_RE = /var\(\s*(--[A-Za-z0-9_-]+)\s*\)/g;
const DEF_RE =
  /(?:^|[\s;{}(,])--([A-Za-z0-9_-]+)\s*:|['"`]--([A-Za-z0-9_-]+)['"`]\s*:|setProperty\(\s*['"`]--([A-Za-z0-9_-]+)['"`]/g;

/** Remove CSS/HTML block comments, then //, # and * continuation lines. */
export function stripComments(text) {
  const noBlocks = text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  return noBlocks
    .split('\n')
    .map((line) => (/^\s*(?:\/\/|#|\*)/.test(line) ? '' : line))
    .join('\n');
}

/** Every --custom-property key anywhere in the tokens JSON (names only). */
export function canonicalNamesFrom(json) {
  const names = new Set();
  const walk = (node) => {
    if (node && typeof node === 'object' && !Array.isArray(node)) {
      for (const [key, value] of Object.entries(node)) {
        if (key.startsWith('--')) names.add(key);
        walk(value);
      }
    }
  };
  walk(json);
  return names;
}

function scanFiles(dir, root, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.git') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      scanFiles(full, root, out);
    } else if (SCAN_EXTENSIONS.has(entry.slice(entry.lastIndexOf('.')))) {
      out.push(full);
    }
  }
  void root;
  return out.sort();
}

/**
 * Scan one consumer src tree.
 * @returns {{ files: number, useSites: number, distinctUses: number,
 *   localDefs: number, occurrences: Map<string, number>,
 *   undefinedNames: string[] }} undefinedNames sorted; occurrences counts
 *   every bare-use match site.
 */
export function scanConsumer(srcDir) {
  const files = scanFiles(srcDir, srcDir);
  const occurrences = new Map();
  const defs = new Set();
  let useSites = 0;
  for (const file of files) {
    const text = stripComments(readFileSync(file, 'utf8'));
    for (const match of text.matchAll(USE_RE)) {
      useSites += 1;
      occurrences.set(match[1], (occurrences.get(match[1]) ?? 0) + 1);
    }
    for (const match of text.matchAll(DEF_RE)) {
      defs.add('--' + (match[1] ?? match[2] ?? match[3]));
    }
  }
  return {
    files: files.length,
    useSites,
    distinctUses: occurrences.size,
    localDefs: defs.size,
    occurrences,
    undefinedNames: [...occurrences.keys()]
      .filter((n) => !canonicalSet.has(n) && !defs.has(n))
      .sort(),
  };
}

let canonicalSet = new Set();

function parseArgv(argv) {
  const opts = { root: join(REPO, '..'), tokens: join(REPO, 'dist', 'tokens.json') };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--root') opts.root = resolve(argv[(i += 1)] ?? '');
    else if (argv[i] === '--tokens') opts.tokens = resolve(argv[(i += 1)] ?? '');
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
  let tokensJson;
  try {
    tokensJson = JSON.parse(readFileSync(opts.tokens, 'utf8'));
  } catch (error) {
    process.stderr.write(`usage error: cannot read tokens file ${opts.tokens}: ${error.message}\n`);
    return 2;
  }
  canonicalSet = canonicalNamesFrom(tokensJson);
  const deferred = new Map(EXPECTED_DEFERRED);

  const lines = [];
  lines.push('consumer-reference gate — no-fallback var(--x) in ui/tizen/console must resolve');
  lines.push(`root=${opts.root.split(sep).slice(-2).join(sep)} canonical-token-names=${canonicalSet.size}`);

  let newViolations = 0;
  let deferredHits = 0;
  let skipped = 0;
  const rosterHits = new Map();
  const violatorDetail = [];

  for (const repo of CONSUMERS) {
    const srcDir = join(opts.root, repo, 'src');
    if (!existsSync(srcDir)) {
      skipped += 1;
      lines.push(`SKIP-SAFE ${repo}: src absent at ${opts.root} — NOT verified, disclosed skip`);
      lines.push(`RESULT ${repo} skipped=1`);
      continue;
    }
    const scan = scanConsumer(srcDir);
    const fresh = scan.undefinedNames.filter((n) => !deferred.has(n));
    for (const name of scan.undefinedNames) {
      if (deferred.has(name)) {
        deferredHits += 1;
        rosterHits.set(name, scan.occurrences.get(name));
      } else {
        newViolations += 1;
        violatorDetail.push({ repo, name, count: scan.occurrences.get(name) });
      }
    }
    lines.push(
      `RESULT ${repo} files=${scan.files} use-sites=${scan.useSites} ` +
      `distinct-uses=${scan.distinctUses} local-defs=${scan.localDefs} ` +
      `undefined=${scan.undefinedNames.length} deferred=${scan.undefinedNames.length - fresh.length} ` +
      `new=${fresh.length} skipped=0`
    );
  }

  lines.push(`DEFERRED-ROSTER size=${EXPECTED_DEFERRED.length} hits=${deferredHits} unsatisfied=${EXPECTED_DEFERRED.length - deferredHits}`);
  for (const name of [...rosterHits.keys()].sort()) {
    lines.push(`DEFERRED ${name} uses=${rosterHits.get(name)}`);
  }
  for (const v of violatorDetail.sort((a, b) => (a.repo + a.name).localeCompare(b.repo + b.name))) {
    lines.push(`NEW-VIOLATION ${v.repo} ${v.name} uses=${v.count}`);
  }
  lines.push(`SUMMARY new-violations=${newViolations} deferred-hits=${deferredHits} skipped-repos=${skipped}`);
  const verdict = newViolations === 0 ? 'PASS' : 'FAIL';
  lines.push(`VERDICT ${verdict}`);
  process.stdout.write(lines.join('\n') + '\n');
  return newViolations === 0 ? 0 : 1;
}

// Runs on load, CLI-style — the scripts/ family convention (see
// test/generate-tokens.test.mjs 'scripts/ carry no symlink-unsafe main-guard'):
// no is-main comparison here because any argv-vs-import.meta.url check
// misfires through symlinks. Only node may invoke this file; nothing imports
// it (test/consumer-refs.test.mjs spawns it and pins its literal output).
process.exitCode = main();
