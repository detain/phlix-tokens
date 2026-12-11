/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// Executable pins for the README.md → "Naming" laws (phlix-tokens-006, via
// S-tokens-12). Before this file the grammar, the bare-head set, the
// first-segment inventory, the token census, the --phlix- ban and the
// --color-* pure-alias rule were prose only: a renamed, added or literal-
// backed token could silently falsify the README while every test stayed
// green. Each pin below reads the FINAL artifact bytes only — src/css/*.css,
// src/tokens.generated.json and dist/tokens.json — never README numbers as
// inputs to themselves, and each literal list is transcribed verbatim from
// the prose it enforces.
//
// Census figure: 144 at final bytes. The README said "140 at last census";
// S-tokens-13's alias extension re-declared --color-muted/--surface-1 per
// theme block and rotated the name set to 142, and the prose was never
// re-blessed. The prior test floor (test/token-reference.test.mjs) was
// `>= 140`, which the rotation slipped through unnoticed — the exact weak-
// floor failure this step converts to equality. Dated rotation: the PLATE-12u
// scrim mint (--scrim + --scrim-blur, colors.css theme blocks) moved 142 ->
// 144 in the same commit this pin rotates.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseRules } from '../scripts/lib/tokens.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const CSS_DIR = join(REPO, 'src', 'css');
const GEN_JSON = join(REPO, 'src', 'tokens.generated.json');
const DIST_JSON = join(REPO, 'dist', 'tokens.json');

// README → Naming, verbatim census figure (the `wc -l` of the re-count
// command at the end of the census sentence). Rotated 140 -> 142 by the
// S-tokens-13 alias landing f763b500; rotated 142 -> 144 by the PLATE-12u
// scrim pair; this pin is the same-commit re-bless.
const CENSUS = 144;

// README → Naming, the bare family-head list ("the bare family-head is a
// token in its own right — ... (12 at last census)").
const BARE_HEADS = [
  '--accent',
  '--ambient',
  '--bg',
  '--border',
  '--error',
  '--info',
  '--scrim',
  '--success',
  '--surface',
  '--text',
  '--vignette',
  '--warning',
];

// README → Naming, "the full set of first segments is 28" (parenthetical
// glosses dropped; the names are the claim).
const FIRST_SEGMENTS = [
  'accent',
  'amber',
  'ambient',
  'bg',
  'border',
  'color',
  'control',
  'dur',
  'ease',
  'error',
  'field',
  'font',
  'fw',
  'glow',
  'grain',
  'info',
  'leading',
  'radius',
  'scrim',
  'shadow',
  'space',
  'stack',
  'success',
  'surface',
  'text',
  'tracking',
  'vignette',
  'warning',
];

/** Distinct `--name:` declaration tokens across raw src/css bytes — the
 *  mechanical twin of the README's re-count command
 *  `grep -hoE -- '--[a-zA-Z0-9-]+:' src/css/*.css | sort -u | wc -l`
 *  (raw bytes, comments included, exactly like grep). */
function cssDeclarationNames() {
  const names = new Set();
  for (const file of readdirSync(CSS_DIR).filter((f) => f.endsWith('.css')).sort()) {
    const raw = readFileSync(join(CSS_DIR, file), 'utf8');
    for (const m of raw.matchAll(/--[a-zA-Z0-9-]+(?=:)/g)) names.add(m[0]);
  }
  return names;
}

/** Every custom-property key in a { tokens: ... } envelope map, variant
 *  tables included — same walk as test/token-reference.test.mjs's scan. */
function mapPropertyNames(envelope) {
  const names = new Set();
  for (const value of Object.values(envelope.tokens)) {
    for (const [key, inner] of Object.entries(value)) {
      if (inner !== null && typeof inner === 'object') {
        for (const name of Object.keys(inner)) {
          if (name.startsWith('--')) names.add(name);
        }
      } else if (key.startsWith('--')) {
        names.add(key);
      }
    }
  }
  return names;
}

const setEquals = (a, b) => a.size === b.size && [...a].every((n) => b.has(n));

describe('naming laws (README → Naming, executable)', () => {
  it('the three surfaces carry one identical name census, exactly 144 strong', () => {
    const css = cssDeclarationNames();
    const gen = mapPropertyNames(JSON.parse(readFileSync(GEN_JSON, 'utf8')));
    const dist = mapPropertyNames(JSON.parse(readFileSync(DIST_JSON, 'utf8')));
    // Exact equality (count AND membership) across CSS bytes and both JSON
    // forms: the README's "zero drift between the CSS and JS/JSON forms" is
    // now measured, not narrated, and the count is a hard pin, not a floor.
    expect(setEquals(css, gen)).toBe(true);
    expect(setEquals(gen, dist)).toBe(true);
    expect(gen.size).toBe(CENSUS);
  });

  it('every name follows the --<family>[-<role>[-<variant>]] grammar', () => {
    const names = mapPropertyNames(JSON.parse(readFileSync(GEN_JSON, 'utf8')));
    const grammar = /^--[a-z0-9]+(?:-[a-z0-9]+){0,2}$/;
    const offenders = [...names].filter((n) => !grammar.test(n));
    expect(offenders).toEqual([]);
    // Anti-vacuity: the grammar must be exercised, not asserted over nothing.
    expect(names.size).toBe(CENSUS);
  });

  it('bare family-heads are exactly the README 12', () => {
    const names = mapPropertyNames(JSON.parse(readFileSync(GEN_JSON, 'utf8')));
    const bare = [...names].filter((n) => !n.slice(2).includes('-')).sort();
    expect(bare).toEqual([...BARE_HEADS].sort());
    expect(bare.length).toBe(12);
  });

  it('first segments are exactly the README 28', () => {
    const names = mapPropertyNames(JSON.parse(readFileSync(GEN_JSON, 'utf8')));
    const segments = new Set([...names].map((n) => n.slice(2).split('-')[0]));
    expect([...segments].sort()).toEqual([...FIRST_SEGMENTS].sort());
    expect(segments.size).toBe(28);
  });

  it('no --phlix- prefix anywhere in the census or the artifact bytes', () => {
    // Names: no census name carries the prefix on any surface.
    for (const names of [
      cssDeclarationNames(),
      mapPropertyNames(JSON.parse(readFileSync(GEN_JSON, 'utf8'))),
      mapPropertyNames(JSON.parse(readFileSync(DIST_JSON, 'utf8'))),
    ]) {
      expect([...names].filter((n) => n.startsWith('--phlix-'))).toEqual([]);
    }
    // Bytes: the frozen-contract bare-name law holds in the shipped files
    // themselves, so a prefixed reference hiding inside a value or comment
    // cannot pass while the name set stays clean.
    const bytes = [
      readFileSync(GEN_JSON, 'utf8'),
      readFileSync(DIST_JSON, 'utf8'),
      readFileSync(join(REPO, 'dist', 'style.css'), 'utf8'),
    ];
    for (const blob of bytes) expect(blob.includes('--phlix-')).toBe(false);
  });

  it('every --color-* declaration is a pure var() alias of a canonical name', () => {
    // The README bans literals in the legacy namespace ("pure aliases of the
    // canonical names ... never add new tokens there" reads through this
    // law). parseRules is the generator's own flat scanner, comment-stripped:
    // multi-declaration lines and folded blocks both parse true here.
    const census = cssDeclarationNames();
    const aliasDeclCount = new Map();
    let declsSeen = 0;
    for (const file of readdirSync(CSS_DIR).filter((f) => f.endsWith('.css')).sort()) {
      const raw = readFileSync(join(CSS_DIR, file), 'utf8');
      for (const rule of parseRules(raw, `src/css/${file}`)) {
        for (const { prop, value } of rule.decls) {
          if (!prop.startsWith('--color-')) continue;
          declsSeen += 1;
          aliasDeclCount.set(prop, (aliasDeclCount.get(prop) || 0) + 1);
          // Pure alias: exactly one var() reference, no fallback literal,
          // canonical target inside the grammar...
          expect(value).toMatch(/^var\(--[a-z0-9]+(?:-[a-z0-9]+){0,2}\)$/);
          const target = value.slice(4, -1);
          // ...which is itself not a legacy alias (no chained aliases: an
          // alias of an alias smuggles a literal one hop away)...
          expect(target.startsWith('--color-')).toBe(false);
          // ...and exists in the census (no alias to a phantom name).
          expect(census.has(target)).toBe(true);
        }
      }
    }
    // Anti-vacuity: every legacy name in the census must have been OBSERVED
    // as an alias declaration — a scan that matched nothing cannot pass.
    const legacyNames = [...census].filter((n) => n.startsWith('--color-'));
    expect(legacyNames.length).toBeGreaterThan(0);
    expect(declsSeen).toBeGreaterThan(0);
    for (const name of legacyNames) expect(aliasDeclCount.has(name)).toBe(true);
  });
});
