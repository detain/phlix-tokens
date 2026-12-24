/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 *
 * M-TOKENS-16 — the reduced-motion twin, made executable.
 *
 * `src/themes.ts` states the DOM-attribute contract (`data-theme`,
 * `data-density`, `data-reduced-motion`) and promises the token CSS "must
 * stay in lockstep with src/css/*.css". Until this file that promise was
 * prose: `tokens.test.ts` pins the constants' VALUES, and nothing anywhere
 * asserted that each `[data-*='…'] selector actually exists in the shipped
 * CSS — or that the CSS declares no selector VALUE the TS unions don't know.
 * A selector rename on either side was a silent estate-wide miss.
 *
 * Method mirrors the house idiom in tokens.test.ts: read the real
 * `src/css/*.css`, STRIP comments first (comment prose names the attributes —
 * e.g. the reducedMotion='on' note in index.css — so an uncommented scan
 * would match its own docs), then assert verbatim presence both directions.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  THEMES,
  DENSITIES,
  DATA_THEME,
  DATA_DENSITY,
  DATA_REDUCED_MOTION,
} from '../src/themes';

import {
  attributeSelectorPattern,
  attributeSelectorScan,
  THEME_SELECTOR_RE,
} from '../scripts/lib/tokens.mjs';

const CSS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'css');

/** Concatenated, comment-stripped source CSS — the real shipped surface. */
function strippedCss(): string {
  const files = readdirSync(CSS_DIR).filter((f) => f.endsWith('.css')).sort();
  expect(files.length, 'src/css must contain css files').toBeGreaterThanOrEqual(8);
  return files
    .map((f) => readFileSync(join(CSS_DIR, f), 'utf8'))
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '');
}

/**
 * Unique values the CSS uses for one attribute inside selector brackets.
 * phlix-tokens-024: the scan is the lib's canonical quote-tolerant dialect
 * (`attributeSelectorScan` — group 2 is the value), NOT a test-local regex.
 * The old literal here matched `[attr='…']` only, while the generator's
 * THEME_SELECTOR_RE accepted both quote styles: a double-quoted selector was
 * invisible to the round-trip below (a fabricated value could hide in `"`
 * quotes, and a legitimately double-quoted theme would evade the union pin
 * while still entering every artifact). Holding no regex literal of our own
 * makes the two views un-driftable by construction.
 */
function cssSelectorValues(code: string, attr: string): string[] {
  const re = attributeSelectorScan(attr);
  // Group 2 always participates in this pattern, but the RegExpMatchArray
  // index type says otherwise under noUncheckedIndexedAccess (S-tokens-010) —
  // narrow it away rather than assert it away.
  return [...new Set([...code.matchAll(re)].map((m) => m[2]).filter((x): x is string => x !== undefined))].sort();
}

describe('theme/density/motion attribute twins (themes.ts ↔ src/css)', () => {
  const code = strippedCss();

  // Non-vacuity for the comment strip: this phrase exists ONLY inside the
  // reduced-motion comment block in index.css, so its absence proves the
  // matches below come from real selectors, not from explanatory prose.
  it('comment strip ran (docs-only phrase absent)', () => {
    expect(code, 'comment strip did not run').not.toContain('usePreferencesStore');
    expect(code, 'selectors survive the strip').toContain(`[${DATA_THEME}='`);
  });

  it('every theme/density union member and the motion activation exist as CSS selectors', () => {
    for (const t of THEMES) {
      expect(code, `[data-theme='${t}'] selector missing from src/css`).toContain(
        `[${DATA_THEME}='${t}']`,
      );
    }
    for (const d of DENSITIES) {
      expect(code, `[data-density='${d}'] selector missing from src/css`).toContain(
        `[${DATA_DENSITY}='${d}']`,
      );
    }
    // The reduced-motion twin is the pairing this batch exists for: the JS
    // constant forces the string 'true' (themes.ts applyTokenAttributes) and
    // the attribute selector activates the CSS kill-switch. LW-075 made the
    // rule element-scoped like the [data-theme='…']/[data-density='…'] blocks
    // it sits beside — the kill-switch applies to the subtree carrying the
    // attribute, not only when the attribute happens to land on <html>. The
    // html-prefix ban below is the tooth: re-narrowing reddens this file.
    expect(code, `[${DATA_REDUCED_MOTION}='true'] selector missing`).toContain(
      `[${DATA_REDUCED_MOTION}='true']`,
    );
    expect(code, 'reduced-motion kill-switch must not be narrowed to <html>').not.toContain(
      `html[${DATA_REDUCED_MOTION}`,
    );
  });

  it('the CSS declares no selector values the TS unions do not know', () => {
    expect(cssSelectorValues(code, DATA_THEME)).toEqual([...THEMES].sort());
    expect(cssSelectorValues(code, DATA_DENSITY)).toEqual([...DENSITIES].sort());
    expect(cssSelectorValues(code, DATA_REDUCED_MOTION)).toEqual(['true']);
  });

  it('value scan shares the lib quote-tolerant dialect (phlix-tokens-024)', () => {
    // Teeth anchor: under the retired single-quote-only literal every
    // expectation below except the mixed/unclassed rejects would return [] —
    // a fabricated double-quoted value hid from the round-trip above.
    expect(cssSelectorValues(`[data-theme='bogus']`, DATA_THEME)).toEqual(['bogus']);
    expect(cssSelectorValues(`[data-theme="bogus"]`, DATA_THEME)).toEqual(['bogus']);
    // The backreference is kept: a mismatched quote pair matches nothing.
    expect(cssSelectorValues(`[data-theme="bogus']`, DATA_THEME)).toEqual([]);
    // The value class is the lib's `[\w-]+` roster, not `[^']+`: names the
    // generator cannot classify (dots, spaces) are invisible to BOTH views —
    // the dialect is shared in both directions, per t07's pinned roster law.
    expect(cssSelectorValues(`[data-theme="bog.us"]`, DATA_THEME)).toEqual([]);
    expect(cssSelectorValues(`[data-theme='a b']`, DATA_THEME)).toEqual([]);
    // Single-source proof: the anchored generator matcher and the scan are
    // built from one pattern. If either is re-hand-rolled away from the
    // builder, these pins redden (t05's order-sensitive drift-pin precedent).
    expect(THEME_SELECTOR_RE.source).toBe(`^${attributeSelectorPattern('data-theme')}$`);
    expect(attributeSelectorScan('data-theme').source).toBe(attributeSelectorPattern('data-theme'));
    expect(THEME_SELECTOR_RE.flags).toBe('');
    expect(attributeSelectorScan(DATA_THEME).flags).toBe('g');
  });
});
