/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 *
 * S-tokens-011 (phlix-tokens-019) — barrel ↔ module tripwire.
 *
 * `src/index.ts` is a hand-curated re-export list, and until this file
 * nothing pinned it against the named exports of the modules it barrels:
 * `DENSITY_NAMES` sat exported-but-unreachable with zero tripwire (the
 * finding's omission), and the next forgotten export would have joined it
 * silently. This guard derives each module's surface from the SOURCE TEXT
 * (runtime + type declarations, minus any `@internal`-tagged one) and
 * asserts set-equality with the barrel's export clauses in BOTH directions
 * — a module export missing from the barrel reddens, and a barrel entry no
 * module declares reddens too.
 *
 * The chosen resolution for the `*NAMES` tuples is `@internal`, not
 * re-export (the step's contract NOTE: the published JS surface stays
 * frozen, no dist entry move). The exemption roster below is pinned
 * EXACTLY, so a future `@internal` tag on any other name is a deliberate,
 * test-visible decision rather than a way to hide an omission from this
 * guard.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import * as barrel from '../src/index';
import * as themesNS from '../src/themes';
import * as accentNS from '../src/accent';
import * as generatedNS from '../src/tokens.generated';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

/** The module files the barrel re-exports (src/<name>.ts). */
const MODULES = ['themes', 'accent', 'tokens.generated'] as const;

/** The names the barrel deliberately does NOT publish. Pinned exactly. */
const INTERNAL_ROSTER = ['DENSITY_NAMES', 'THEME_NAMES'];

/** Namespace object of each module, for the runtime cross-check. */
const NAMESPACES: Record<(typeof MODULES)[number], Record<string, unknown>> = {
  themes: themesNS,
  accent: accentNS,
  'tokens.generated': generatedNS,
};

interface Parsed {
  runtime: string[];
  types: string[];
  internal: string[];
}

/**
 * Extract the named exports of one module from its source text.
 * Declaration kind decides runtime vs type (`interface`/`type` are erased);
 * a JSDoc block attached directly above (no blank line) carrying
 * `@internal` exempts the name. The regex is line-anchored, so the barrel's
 * multi-line `export { … } from` clauses in index.ts can never match it.
 */
function parseModule(name: string): Parsed {
  const lines = readFileSync(join(SRC, `${name}.ts`), 'utf8').split('\n');
  const parsed: Parsed = { runtime: [], types: [], internal: [] };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const m =
      /^export\s+(?:declare\s+)?(const|let|var|function|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/.exec(
        line,
      );
    const kind = m?.[1];
    const exportName = m?.[2];
    if (!kind || !exportName) continue;
    // Walk up the contiguous comment block immediately above the export.
    let doc = '';
    let j = i - 1;
    if (j >= 0 && (lines[j] ?? '').trimEnd().endsWith('*/')) {
      while (j >= 0) {
        doc = `${lines[j]}\n${doc}`;
        if ((lines[j] ?? '').trimStart().startsWith('/**')) break;
        j--;
      }
    }
    if (doc.includes('@internal')) parsed.internal.push(exportName);
    else if (kind === 'interface' || kind === 'type') parsed.types.push(exportName);
    else parsed.runtime.push(exportName);
  }
  return parsed;
}

/**
 * Extract the barrel's re-export clauses from src/index.ts: every
 * `export { A, type B } from './<module>.js'` entry, split into runtime vs
 * type-only by the `type` prefix. An entry in neither shape fails loud
 * rather than vanishing from the comparison.
 */
function parseBarrel(): { runtime: string[]; types: string[] } {
  const text = readFileSync(join(SRC, 'index.ts'), 'utf8');
  const runtime: string[] = [];
  const types: string[] = [];
  const clauseRe = /export\s*\{([^}]*)\}\s*from\s*'\.\/([\w.]+)\.js'/g;
  const seenModules = new Set<string>();
  for (const m of text.matchAll(clauseRe)) {
    seenModules.add(m[2] ?? '');
    for (const raw of (m[1] ?? '').split(',')) {
      const entry = raw.trim();
      if (!entry) continue;
      const typeOnly = /^type\s+([A-Za-z_$][\w$]*)$/.exec(entry);
      if (typeOnly?.[1]) types.push(typeOnly[1]);
      else if (/^[A-Za-z_$][\w$]*$/.test(entry)) runtime.push(entry);
      else throw new Error(`unparsed barrel export entry: ${entry}`);
    }
  }
  // The clause scan must have seen every module this guard parses.
  expect([...seenModules].sort()).toEqual([...MODULES].sort());
  return { runtime, types };
}

const sorted = (xs: string[]): string[] => [...xs].sort();

describe('barrel ↔ module export tripwire (phlix-tokens-019)', () => {
  const parsed = MODULES.map((name) => ({ name, ...parseModule(name) }));
  const barrelClauses = parseBarrel();

  const moduleRuntime = parsed.flatMap((p) => p.runtime);
  const moduleTypes = parsed.flatMap((p) => p.types);
  const moduleInternal = parsed.flatMap((p) => p.internal);

  it('the @internal exemption roster is exactly the two *NAMES tuples', () => {
    // Teeth: this pin is what stops @internal becoming a side door around
    // the guard. Adding it to a third name reddens here, in review.
    expect(sorted(moduleInternal)).toEqual(sorted(INTERNAL_ROSTER));
  });

  it('every @internal name is a real runtime export of its module', () => {
    // Non-vacuity for the exemption: a typo'd @internal tag must not
    // silently un-pin a name the barrel also forgot.
    for (const name of INTERNAL_ROSTER) {
      const owner = parsed.find((p) => p.internal.includes(name));
      expect(owner, `${name} is not @internal-tagged in any module`).toBeDefined();
      const mod = owner?.name;
      expect(mod).toBeTruthy();
      expect(
        Object.keys(mod ? NAMESPACES[mod] : {}),
        `${name} is not a runtime export of ${mod}`,
      ).toContain(name);
      expect(barrelClauses.runtime, `${name} leaked into the barrel`).not.toContain(name);
    }
  });

  it('the barrel re-exports every public runtime name of the modules (set-equal)', () => {
    expect(sorted(barrelClauses.runtime)).toEqual(sorted(moduleRuntime));
  });

  it('the barrel re-exports every public type name of the modules (set-equal)', () => {
    expect(sorted(barrelClauses.types)).toEqual(sorted(moduleTypes));
  });

  it('the barrel namespace at runtime carries exactly the public runtime names', () => {
    // Source-parse ↔ shipped-object equality: catches a clause naming a
    // binding no module actually exports, and pins the published value
    // surface itself. Non-vacuity: the roster is the 22 values the README
    // counts, never an empty comparison.
    expect(barrelClauses.runtime.length).toBe(22);
    expect(sorted(Object.keys(barrel))).toEqual(sorted(barrelClauses.runtime));
    // The widened views stay published while the tuples stay internal:
    expect(barrel).toHaveProperty('THEMES');
    expect(barrel).toHaveProperty('DENSITIES');
    expect(Object.keys(barrel)).not.toContain('THEME_NAMES');
    expect(Object.keys(barrel)).not.toContain('DENSITY_NAMES');
  });

  for (const name of MODULES) {
    it(`${name}: source-parsed runtime names match the live namespace`, () => {
      const p = parseModule(name);
      const live = Object.keys(NAMESPACES[name] ?? {}).filter((k) => !p.internal.includes(k));
      expect(sorted(live)).toEqual(sorted(p.runtime));
      expect(p.runtime.length, `${name} must declare runtime exports`).toBeGreaterThan(0);
    });
  }
});
