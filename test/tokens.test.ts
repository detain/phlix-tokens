/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  tokens,
  resolveTheme,
  THEMES,
  DENSITIES,
  DEFAULT_THEME,
  DEFAULT_DENSITY,
  DATA_THEME,
  DATA_DENSITY,
  DATA_REDUCED_MOTION,
  applyTokenAttributes,
  type TokenTarget,
  ACCENT_KEYS,
  ACCENT_INK_DARK,
  ACCENT_INK_LIGHT,
  type AccentRole,
  type AccentScheme,
  deriveAccentVars,
  parseHex,
  toHex,
  lighten,
  darken,
  rgba,
  luminance,
} from '../src/index';

// S-tokens-013 (tokens-028): reuse the generator's canonical quote-tolerant
// selector dialect rather than a test-local single-quote literal — the same
// single-source pattern selector-twins.test.ts consumes, so the test's view of
// the shipped CSS and the generator's view cannot drift into different quote
// dialects.
import { attributeSelectorPattern } from '../scripts/lib/tokens.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * LW-073/LW-074: colors.css is the visual SSOT. These tests read it directly
 * so the JS accent contract and the contrast claims cannot drift from the CSS
 * again — the bug classes this wave cures are exactly "CSS declares a role the
 * roster forgot" and "a comment asserts a ratio nothing enforces".
 */
const COLORS_CSS = readFileSync(join(__dirname, '..', 'src', 'css', 'colors.css'), 'utf8');
const COLORS_CSS_STRIPPED = COLORS_CSS.replace(/\/\*[\s\S]*?\*\//g, '');

/** Accent custom-property names colors.css DECLARES (line-start declarations
 *  in comment-stripped CSS; legacy `var(--accent…)` alias bodies never match,
 *  and neither do the cased `--color-accent…` aliases). */
function cssAccentNames(): string[] {
  return [
    ...new Set(
      [...COLORS_CSS_STRIPPED.matchAll(/^\s*(--accent[a-z-]*)\s*:/gm)]
        .map((m) => m[1])
        .filter((n): n is string => n !== undefined),
    ),
  ].sort();
}

/** WCAG contrast ratio between two hex colors: (Lmax + 0.05) / (Lmin + 0.05). */
function contrastRatio(hexA: string, hexB: string): number {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  if (!a || !b) throw new Error(`unparseable hex in contrast pair: ${hexA} / ${hexB}`);
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/** Alpha-composite an `rgba(r,g,b,a)` declaration string over a solid hex
 *  base — what the eye actually sees through a translucent fill (the math the
 *  --accent-ring guard and the S-tokens-03 --accent-soft pairs run). */
function compositeOver(rgbaDecl: string, baseHex: string): string {
  const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(rgbaDecl);
  if (!m) throw new Error(`unparseable rgba composite source: ${rgbaDecl}`);
  const r = Number(m[1]);
  const g = Number(m[2]);
  const b = Number(m[3]);
  const a = Number(m[4]);
  const s = parseHex(baseHex);
  if (!s) throw new Error(`unparseable composite base hex: ${baseHex}`);
  return toHex({ r: a * r + (1 - a) * s.r, g: a * g + (1 - a) * s.g, b: a * b + (1 - a) * s.b });
}

/**
 * S-tokens-004: the one narrowing point for every deriveAccentVars call site
 * that used to wear a string-keyed Record cast. The null return is
 * surfaced HERE, as an assertion naming the rejected hex — the old cast wall
 * deferred it to a TypeError on whichever key access came first. The typed
 * `Record<AccentRole, string>` return is what makes the cast unnecessary:
 * every key these tests read is an ACCENT_KEYS member by construction, so a
 * role missing from the roster (or an eighth derived role missing from
 * ACCENT_KEYS) fails the compile, not the grep.
 */
function mustDerive(hex: string, scheme: AccentScheme = 'dark'): Record<AccentRole, string> {
  const vars = deriveAccentVars(hex, scheme);
  expect(vars, `deriveAccentVars('${hex}', '${scheme}') returned null`).not.toBeNull();
  // Unreachable when the expect above has already failed; vitest matchers
  // carry no `asserts` signature, so the narrowing needs its own guard.
  if (!vars) throw new Error(`unreachable: null roster for ${hex}`);
  return vars;
}

/**
 * The best WORST-case contrast ratio any ink can reach against a set of fills
 * — the ceiling the phlix-tokens-001 sweep law is measured against, derived
 * here independently of `src/accent.ts` so the test cannot ratify the
 * implementation's own arithmetic. A fill's contrast against an ink depends on
 * the ink only through its luminance, so with `a` = darkest fill luminance +
 * 0.05 and `b` = lightest + 0.05, an ink of luminance x scores:
 *   x ≤ darkest  -> a / (x + 0.05)   decreasing, best at x = 0 (black)  -> a/0.05
 *   x ≥ lightest -> (x + 0.05) / b   increasing, best at x = 1 (white)  -> 1.05/b
 *   between      -> min((x+0.05)/a, b/(x+0.05)), flat-topped where the two
 *                   cross at x = sqrt(a*b) − 0.05, worth sqrt(b/a) there
 * The mid-grey arm only outranks both extremes when the ramp spans an enormous
 * luminance range (it needs b/a ≥ 20.25 with a near-black floor), which a
 * ±12% hover/active step never produces — measured: 0 of the 668 straddling
 * ramps in the sweep below are won by a grey. So `max()` of the live arms is
 * the true optimum, and a ratio beneath 4.5 here is a proof that no ink of any
 * colour could clear AA on that ramp — not a missed pick.
 */
function bestPossibleInkRatio(fills: string[]): number {
  const lums = fills.map((f) => {
    const rgb = parseHex(f);
    if (!rgb) throw new Error(`unparseable fill in ramp: ${f}`);
    return luminance(rgb);
  });
  const a = Math.min(...lums) + 0.05;
  const b = Math.max(...lums) + 0.05;
  const scores = [a / 0.05, 1.05 / b];
  const split = Math.sqrt(a * b) - 0.05;
  if (split >= 0 && split <= 1) scores.push(Math.sqrt(b / a));
  return Math.max(...scores);
}

/** HSL (h degrees, s/l 0–1) to #rrggbb — input generator for the ink sweep. */
function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number): string => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** A minimal in-memory TokenTarget for asserting applyTokenAttributes. */
function makeTarget(): TokenTarget & {
  attrs: Record<string, string>;
  props: Record<string, string>;
} {
  const attrs: Record<string, string> = {};
  const props: Record<string, string> = {};
  return {
    attrs,
    props,
    setAttribute: (n, v) => {
      attrs[n] = v;
    },
    removeAttribute: (n) => {
      delete attrs[n];
    },
    style: {
      setProperty: (p, v) => {
        props[p] = v;
      },
      removeProperty: (p) => {
        delete props[p];
      },
    },
  };
}

describe('themes metadata', () => {
  it('has exactly 3 themes in canonical order', () => {
    expect(THEMES).toEqual(['nocturne', 'daylight', 'midnight']);
    expect(THEMES).toHaveLength(3);
  });

  it('has 2 densities and the right defaults', () => {
    expect(DENSITIES).toEqual(['comfortable', 'compact']);
    expect(DEFAULT_THEME).toBe('nocturne');
    expect(DEFAULT_DENSITY).toBe('comfortable');
  });

  it('exposes the DOM attribute contract', () => {
    expect(DATA_THEME).toBe('data-theme');
    expect(DATA_DENSITY).toBe('data-density');
    expect(DATA_REDUCED_MOTION).toBe('data-reduced-motion');
  });
});

describe('resolveTheme', () => {
  it('leaves no unresolved var() anywhere in tokens.base', () => {
    const base: Record<string, string> = tokens.base;
    const keys = Object.keys(base);
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      expect(base[key]).not.toContain('var(');
    }
  });

  for (const t of THEMES) {
    it(`resolves --bg/--accent/--text to concrete (non-var) values for ${t}`, () => {
      // Widened view: the key loop below indexes with plain strings. The
      // literal artifact types (S-tokens-003) reject that on purpose; the
      // probe's value here is runtime, so it reads through Record.
      const m: Record<string, string> = resolveTheme(t);
      for (const key of ['--bg', '--accent', '--text']) {
        expect(m[key]).toBeTruthy();
        expect(m[key]).not.toContain('var(');
      }
    });

    it(`leaves no unresolved var() in any resolved value for ${t}`, () => {
      const m: Record<string, string> = resolveTheme(t);
      const keys = Object.keys(m);
      expect(keys.length).toBeGreaterThan(0);
      for (const key of keys) {
        expect(m[key]).not.toContain('var(');
      }
    });
  }

  it('nocturne --bg/--accent/--text are the expected concrete values', () => {
    const m = resolveTheme('nocturne');
    expect(m['--bg']).toBe('#0b0a08');
    expect(m['--accent']).toBe('#f5a524'); // resolved from var(--amber-500)
    expect(m['--text']).toBe('#f3ece1');
    expect(m['--accent-soft']).toBe('rgba(245, 165, 36, 0.14)'); // rgba preserved
    expect(m['--color-bg']).toBe('#0b0a08'); // legacy alias resolved
  });

  it('daylight differs from nocturne where expected', () => {
    expect(resolveTheme('daylight')['--bg']).toBe('#f7f1e6');
    expect(resolveTheme('midnight')['--bg']).toBe('#000000');
  });

  it('includes resolved shadow ladder from the theme block', () => {
    expect(resolveTheme('nocturne')['--shadow-2']).toBe('0 4px 14px rgba(0, 0, 0, 0.48)');
  });

  it('returns a fresh copy each call (no shared mutation)', () => {
    // Widened view: this probe WRITES, and the literal artifact type is
    // readonly (S-tokens-003). resolveTheme's spread copy is mutable at
    // runtime, which is what the test measures.
    const a: Record<string, string> = resolveTheme('nocturne');
    a['--bg'] = 'MUTATED';
    expect(resolveTheme('nocturne')['--bg']).toBe('#0b0a08');
  });
});

describe('tokens object', () => {
  it('preserves clamp() typography strings verbatim', () => {
    expect(tokens.typography['--text-xl']).toBe('clamp(1.4rem, 1.1rem + 1.2vw, 1.75rem)');
  });

  // B1 regression guard: color tokens declared in colors.css (`--text-muted`,
  // `--text-subtle`, `--text-faint`, `--text-on-accent`) must NOT leak into
  // tokens.typography just because they share the `--text-` prefix.
  it('tokens.typography contains no hex / color values', () => {
    const hexRe = /#[0-9a-fA-F]{3,8}\b/;
    for (const [key, value] of Object.entries(tokens.typography)) {
      expect(value, `${key} should not be a hex color`).not.toMatch(hexRe);
      expect(value.startsWith('rgb'), `${key} should not be rgb/rgba`).toBe(false);
      expect(value.startsWith('hsl'), `${key} should not be hsl/hsla`).toBe(false);
    }
    // the specific leaked keys are gone — probed through a widened view:
    // these are DELIBERATE typo keys, and the literal artifact types shipped
    // by S-tokens-003 now make them compile errors (the point of the step),
    // so the runtime absence check reads the family as Record.
    const leaked: Record<string, string | undefined> = tokens.typography;
    expect(leaked['--text-muted']).toBeUndefined();
    expect(leaked['--text-subtle']).toBeUndefined();
    expect(leaked['--text-faint']).toBeUndefined();
    expect(leaked['--text-on-accent']).toBeUndefined();
  });

  it('tokens.typography still contains the real type scale', () => {
    expect(tokens.typography['--text-xl']).toBe('clamp(1.4rem, 1.1rem + 1.2vw, 1.75rem)');
    expect(tokens.typography['--font-sans']).toContain('Hanken Grotesk');
    expect(tokens.typography['--font-bold']).toBe('700');
    expect(tokens.typography['--tracking-caps']).toBe('0.12em');
    expect(tokens.typography['--leading-normal']).toBe('1.55');
  });

  // The color names were only RECATEGORIZED, not dropped: they remain reachable
  // through the base / theme maps via resolveTheme (the CSS keys are unchanged,
  // so phlix-ui and other consumers still resolve them).
  it('keeps the recategorized color names reachable via resolveTheme', () => {
    expect(resolveTheme('nocturne')['--text-muted']).toBe('#b8ab98');
    expect(resolveTheme('nocturne')['--text-subtle']).toBe('#9a8c79');
    expect(resolveTheme('nocturne')['--text-faint']).toBe('#544a3f');
    expect(resolveTheme('nocturne')['--text-on-accent']).toBe('#2a1804');
    // also present on tokens.base (theme-invariant declarations resolved against base)
    expect(tokens.base['--text-muted']).toBe('#b8ab98');
  });

  it('has spacing/radius/motion families', () => {
    expect(tokens.spacing['--space-4']).toBe('1rem');
    expect(tokens.radius['--radius-full']).toBe('9999px');
    expect(tokens.motion['--dur-base']).toBe('200ms');
  });
  it('has both density variants', () => {
    expect(tokens.density.comfortable['--control-h']).toBe('2.5rem');
    expect(tokens.density.compact['--control-h']).toBe('2.125rem');
  });
  it('exposes the three theme objects', () => {
    expect(tokens.nocturne['--bg']).toBe('#0b0a08');
    expect(tokens.daylight['--bg']).toBe('#f7f1e6');
    expect(tokens.midnight['--bg']).toBe('#000000');
  });

  // CQ3: tokens.shadow is now a PER-THEME map (Record<ThemeName, …>) mirroring
  // tokens.density, instead of only the Nocturne ladder. A non-CSS consumer
  // (React Native / Roku) gets the right shadow ladder for the active theme.
  it('exposes a per-theme shadow map (CQ3 — theme-aware)', () => {
    // shape: one entry per theme, each a string→string map
    expect(Object.keys(tokens.shadow).sort()).toEqual(
      ['daylight', 'midnight', 'nocturne'].sort(),
    );
    // nocturne ladder is the prior default and unchanged
    expect(tokens.shadow.nocturne['--shadow-2']).toBe('0 4px 14px rgba(0, 0, 0, 0.48)');
    // daylight is a distinct (brown-tinted, softer) ladder → proves theme-awareness
    expect(tokens.shadow.daylight['--shadow-2']).not.toBe(tokens.shadow.nocturne['--shadow-2']);
    expect(tokens.shadow.daylight['--shadow-2']).toBe('0 4px 14px rgba(74, 55, 20, 0.12)');
    expect(tokens.shadow.midnight['--shadow-2']).toBe('0 4px 14px rgba(0, 0, 0, 0.70)');
    // glow + legacy aliases are surfaced per theme too
    expect(tokens.shadow.nocturne['--glow-amber']).toContain('rgba(245, 165, 36');
    expect(tokens.shadow.nocturne['--shadow-md']).toBe(tokens.shadow.nocturne['--shadow-2']);
  });
});

// ---------------------------------------------------------------------------
// S-tokens-009 / phlix-tokens-025 — the runtime freeze.
//
// `as const` (S-tokens-003) is a COMPILE-TIME promise only: the shipped object
// stayed fully mutable at runtime, so one consumer writing
// `tokens.shadow.nocturne['--x'] = 'y'` silently corrupted every LATER reader
// of the shared module instance. The generator now wraps both emitted literals
// in a recursive `deepFreeze()`, so the promise holds at runtime too.
//
// RED-AT-PARENT: every `isFrozen` leg below is false against the pre-fix
// artifact (the parent mutation succeeds) and true at this tip, where the tip
// maps are frozen as well as the root — a shallow `Object.freeze(tokens)` would
// leave `tokens.shadow` and each theme ladder writable and still pass a
// root-only check. The write-through leg measures the consequence the finding
// names, not just the flag.
// ---------------------------------------------------------------------------
describe('runtime freeze (S-tokens-009 / phlix-tokens-025)', () => {
  it('the root map AND every nested map are frozen (parents and tips)', () => {
    expect(Object.isFrozen(tokens), 'tokens root').toBe(true);
    expect(Object.isFrozen(tokens.base), 'tokens.base').toBe(true);
    for (const t of THEMES) {
      expect(Object.isFrozen(tokens[t]), `tokens.${t}`).toBe(true);
      // the tip of the two-level ladder is the exact key the finding probes
      expect(Object.isFrozen(tokens.shadow[t]), `tokens.shadow.${t}`).toBe(true);
    }
    expect(Object.isFrozen(tokens.shadow), 'tokens.shadow').toBe(true);
    expect(Object.isFrozen(tokens.density), 'tokens.density').toBe(true);
    for (const f of ['spacing', 'radius', 'motion', 'typography'] as const) {
      expect(Object.isFrozen(tokens[f]), `tokens.${f}`).toBe(true);
    }
    for (const d of DENSITIES) {
      expect(Object.isFrozen(tokens.density[d]), `tokens.density.${d}`).toBe(true);
    }
  });

  it('a write through tokens.shadow.nocturne cannot corrupt later readers', () => {
    // The finding's own probe. Vitest loads this file as strict-mode ESM, so the
    // assignment throws; a sloppy-mode consumer's write is a silent no-op
    // instead. Either way the shared bytes survive, which is what acceptance
    // actually requires — the freeze must not depend on the consumer's mode.
    const ladder: Record<string, string | undefined> = tokens.shadow.nocturne;
    const before = ladder['--shadow-2'];
    let threw = false;
    try {
      // Same frozen object the cast used to reach — `ladder` is its typed
      // alias, so the illegal write needs no bridge anymore (S-tokens-004
      // retired the last non-derive cast on this line).
      ladder['--x'] = 'y';
    } catch {
      threw = true;
    }
    expect(threw, 'a strict-mode write on a frozen map must throw').toBe(true);
    expect(ladder['--x'], 'the injected key leaked into the shared ladder').toBeUndefined();
    expect(ladder['--shadow-2'], 'an existing value moved').toBe(before);
    // and a later reader still sees the pristine artifact
    expect(tokens.shadow.nocturne['--shadow-2']).toBe('0 4px 14px rgba(0, 0, 0, 0.48)');
  });

  it('resolveTheme still hands out a MUTABLE fresh copy (freeze is not over-reach)', () => {
    // The documented consumer pattern is
    // `{ ...resolveTheme(name), ...tokens.density.compact }` — per-consumer
    // mutation of the COPY stays legal. Only the shared module literals freeze;
    // widening the freeze to resolveTheme's return would break the overlay idiom.
    const copy: Record<string, string> = resolveTheme('nocturne');
    expect(Object.isFrozen(copy), 'resolveTheme copy must stay writable').toBe(false);
    copy['--bg'] = 'MUTATED';
    expect(resolveTheme('nocturne')['--bg']).toBe('#0b0a08');
    expect(tokens.nocturne['--bg']).toBe('#0b0a08');
  });
});

// ---------------------------------------------------------------------------
// S-tokens-09 / phlix-tokens-005 — FULL regeneration-drift pin.
//
// The guard this replaces SAMPLED the generated json: three keys against the
// runtime import. Sampling is exactly the blind spot the finding names — a
// drift on any un-sampled key (the 9ec4298 class, values changing without the
// commit subject saying so) sailed through, and the exit-0 no-op generator era
// made CI's own `git diff --exit-code` gate compare the artifact against
// ITSELF. These pins move the whole loop INSIDE the battery: every committed
// artifact that the build produces from repo sources is re-derived in memory
// with the repo's own pure pipeline functions (scripts/lib/tokens.mjs —
// side-effect free by construction, so importing it can never touch the tree)
// and compared byte-for-byte. Any future generator/template/CSS change that
// does not re-bless the committed artifacts reddens HERE, on every key.
//
//   src/css/*.css --buildTokens→renderJson--> src/tokens.generated.json
//   ...           --buildTokens→renderTs  --> src/tokens.generated.ts
//   (build-css copy law)-------------------> dist/tokens.json, dist/css/*.css
//   src/css/index.css + relative @imports -> dist/style.css
//
// The vite-built JS bundles (dist/phlix-tokens.{js,cjs}, *.d.ts) need the real
// toolchain; `npm run build && git diff --exit-code` in ci.yml owns that half,
// unchanged.
// ---------------------------------------------------------------------------
import { buildTokens, renderJson, renderTs } from '../scripts/lib/tokens.mjs';

const CSS_DIR = join(__dirname, '..', 'src', 'css');
const DIST_DIR = join(__dirname, '..', 'dist');

/** Fresh in-memory regeneration of the token model from the CSS SSOT —
 *  the exact input list scripts/generate-tokens.mjs feeds buildTokens. */
function regenerate() {
  const names = readdirSync(CSS_DIR).filter((f) => f.endsWith('.css')).sort();
  expect(names.length, 'src/css must contain the family stylesheets').toBeGreaterThanOrEqual(8);
  return buildTokens(names.map((name) => ({ name, css: readFileSync(join(CSS_DIR, name), 'utf8') })));
}

describe('regeneration drift — committed bytes vs in-memory rebuild (S-tokens-09)', () => {
  it('src/tokens.generated.json is the FULL renderJson of a fresh buildTokens', () => {
    const committed = readFileSync(join(__dirname, '..', 'src', 'tokens.generated.json'), 'utf8');
    expect(committed).toBe(renderJson(regenerate()));
  });

  it('dist/tokens.json is byte-identical to the same regeneration (build-css copy law)', () => {
    const committed = readFileSync(join(DIST_DIR, 'tokens.json'), 'utf8');
    expect(committed).toBe(renderJson(regenerate()));
  });

  it('src/tokens.generated.ts is the FULL renderTs of a fresh buildTokens', () => {
    const committed = readFileSync(join(__dirname, '..', 'src', 'tokens.generated.ts'), 'utf8');
    expect(committed).toBe(renderTs(regenerate()));
  });

  it('the committed JSON deep-equals the runtime exports on EVERY key (supersedes the sampled round-trip)', () => {
    const data = JSON.parse(
      readFileSync(join(__dirname, '..', 'src', 'tokens.generated.json'), 'utf8'),
    ) as {
      tokens: typeof tokens;
      themes: Record<string, Record<string, string>>;
    };
    // was: one sampled key per leg; now: the whole map, every family, every value
    expect(data.tokens).toEqual(tokens);
    // the theme-key ORDER law carried over verbatim from the sampled guard
    expect(Object.keys(data.themes)).toEqual(['nocturne', 'daylight', 'midnight']);
    expect(data.themes).toEqual({
      nocturne: resolveTheme('nocturne'),
      daylight: resolveTheme('daylight'),
      midnight: resolveTheme('midnight'),
    });
  });

  it('dist/css/*.css are verbatim byte copies of src/css/*.css — same set, no orphans', () => {
    const srcNames = readdirSync(CSS_DIR).filter((f) => f.endsWith('.css')).sort();
    const distNames = readdirSync(join(DIST_DIR, 'css')).filter((f) => f.endsWith('.css')).sort();
    expect(distNames).toEqual(srcNames); // a stale/extra shipped stylesheet reddens here
    for (const name of srcNames) {
      expect(
        readFileSync(join(DIST_DIR, 'css', name), 'utf8'),
        `dist/css/${name} drifted from its src/css twin`,
      ).toBe(readFileSync(join(CSS_DIR, name), 'utf8'));
    }
  });

  it('dist/style.css is index.css with its relative @imports inlined — and carries none left', () => {
    const committed = readFileSync(join(DIST_DIR, 'style.css'), 'utf8');
    // Same transform as scripts/build-css.mjs step 2, kept here deliberately
    // small: build-css is CLI-and-write, so it cannot be imported; if its
    // inlining law changes, this mirror reddens in the SAME commit that would
    // change the artifact — which is the point of the pin.
    const indexSrc = readFileSync(join(CSS_DIR, 'index.css'), 'utf8');
    const importRe = /@import\s+['"]\.\/([\w.-]+\.css)['"];?\s*/g;
    const inlined = indexSrc.replace(importRe, (_m, rel: string) => {
      const body = readFileSync(join(CSS_DIR, rel), 'utf8');
      return `/* ---- inlined: ${rel} ---- */\n${body}\n`;
    });
    expect(committed).toBe(inlined);
    // self-containment: no raw @import statement survives into the shipped sheet
    expect(/^\s*@import\s/m.test(committed)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Font-family token case guard.
//
// INCIDENT: 7a8cb32 ("fix: codacy issues and findings") lower-cased `Georgia`
// to `georgia` in src/css/typography.css. It was the ONLY src/ change in that
// commit; the rest was .caliber/ + .claude/ files. The value then rode into
// src/tokens.generated.{ts,json} and all of dist/ under 2f2b703, whose subject
// is "提升测试覆盖率" ("improve test coverage") — so the token change was
// invisible in the log. Nothing in the CHANGELOG mentioned it.
//
// WHY IT HAPPENED: a `value-keyword-case` style rule (Codacy runs stylelint
// server-side; there is no stylelint in this repo's own toolchain, so
// `npm run lint` — eslint — cannot see CSS at all) reports an unquoted family
// name as a value keyword that "should be lowercase". Inside a CUSTOM property
// the rule has no way to know `--font-display` holds a font stack, so its
// font-family exemption does not apply. Note it hit only `Georgia` and left
// `Menlo` / `SFMono-Regular` alone, so it was applied by hand, not wholesale.
//
// WHY IT MATTERS: harmless in CSS — family-name matching is ASCII
// case-insensitive (measured in Chrome: 'DejaVu Serif', 'dejavu serif',
// 'DEJAVU SERIF' and unquoted `dejavu serif` all render identically, while a
// bogus family renders at a different width, so that check was not vacuous).
// But this file is the source for src/tokens.generated.json, which the non-CSS
// clients (React Native / Roku) read, and a font name matched exactly there
// would miss. An unreviewed value change in a published token is the defect
// regardless of whether this particular one rendered.
//
// This suite pins the exact strings so `--fix`-style casing damage reds CI.
// Assert against the DISK artifact, not just the imported object, so a stale
// generated file cannot hide the drift.
// ---------------------------------------------------------------------------
describe('font family tokens', () => {
  const EXPECTED: Record<string, string> = {
    '--font-display': "'Fraunces', 'Fraunces Fallback', Georgia, 'Times New Roman', serif",
    '--font-sans':
      "'Hanken Grotesk', 'Hanken Grotesk Fallback', system-ui, -apple-system, 'Segoe UI', sans-serif",
    '--font-mono':
      "'JetBrains Mono', 'JetBrains Mono Fallback', ui-monospace, SFMono-Regular, Menlo, monospace",
  };

  /** Family names that MUST keep their capitals. Lower-casing any is the bug. */
  const CASED_FAMILIES = ['Fraunces', 'Fraunces Fallback', 'Georgia', 'Times New Roman',
    'Hanken Grotesk', 'Segoe UI', 'JetBrains Mono', 'SFMono-Regular', 'Menlo'];

  it('typography.css declares the family stacks verbatim, capitals intact', () => {
    const css = readFileSync(join(__dirname, '..', 'src', 'css', 'typography.css'), 'utf8');
    // Strip comments first: the explanatory block above these declarations
    // names every family, so an uncommented scan would match its own docs.
    const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
    // Non-vacuity: a phrase that exists ONLY in that comment must be gone, so
    // we know the strip ran and the matches below come from real declarations.
    expect(code, 'comment strip did not run').not.toContain('value-keyword-case');
    const norm = code.replace(/[ \t]+/g, ' ');
    for (const [key, value] of Object.entries(EXPECTED)) {
      expect(norm, `${key} declaration in typography.css`).toContain(`${key}: ${value};`);
    }
  });

  it('the exported tokens carry the exact family strings', () => {
    // Widened views: EXPECTED's keys are plain strings, which the literal
    // artifact types (S-tokens-003) no longer accept as indexers.
    const typography: Record<string, string> = tokens.typography;
    for (const [key, value] of Object.entries(EXPECTED)) {
      expect(typography[key], `tokens.typography[${key}]`).toBe(value);
      for (const t of THEMES) {
        const flat: Record<string, string> = resolveTheme(t);
        expect(flat[key], `resolveTheme('${t}')[${key}]`).toBe(value);
      }
    }
  });

  it('the committed JSON artifact carries the exact family strings', () => {
    const jsonPath = join(__dirname, '..', 'src', 'tokens.generated.json');
    const raw = readFileSync(jsonPath, 'utf8');
    const data = JSON.parse(raw) as {
      tokens: { typography: Record<string, string> };
      themes: Record<string, Record<string, string>>;
    };
    for (const [key, value] of Object.entries(EXPECTED)) {
      expect(data.tokens.typography[key], `json tokens.typography[${key}]`).toBe(value);
      for (const t of THEMES) {
        const themeVals = data.themes[t] ?? {};
        expect(themeVals[key], `json themes.${t}[${key}]`).toBe(value);
      }
    }
    // No lower-cased spelling of a cased family may appear ANYWHERE in the
    // artifact — this is what actually catches a `--fix` sweep.
    for (const family of CASED_FAMILIES) {
      expect(raw, `lower-cased "${family}" leaked into tokens.generated.json`)
        .not.toContain(family.toLowerCase());
      expect(raw, `"${family}" missing from tokens.generated.json`).toContain(family);
    }
  });
});

describe('deriveAccentVars / accent helpers', () => {
  it('returns exactly the ACCENT_KEYS', () => {
    const vars = mustDerive('#f5a524');
    expect(Object.keys(vars).sort()).toEqual([...ACCENT_KEYS].sort());
  });

  it('derives concrete hex + rgba roles from a hex', () => {
    const vars = mustDerive('#f5a524');
    expect(vars['--accent']).toBe('#f5a524');
    expect(vars['--accent-soft']).toBe('rgba(245, 165, 36, 0.14)');
    // Derivation-engine shape pin (output format), NOT focus-ring contrast
    // coverage — legibility of every theme's --accent-ring is measured by the
    // composited-contrast it() in the contrast describe below (S-tokens-04).
    expect(vars['--accent-ring']).toBe('rgba(245, 165, 36, 0.55)');
    // light accent → dark ink contrast (canonical ACCENT_INK_DARK)
    expect(vars['--accent-contrast']).toBe('#2a1804');
    expect(vars['--accent-contrast']).toBe(ACCENT_INK_DARK);
  });

  it('picks light ink for a dark accent', () => {
    const vars = mustDerive('#101010');
    expect(vars['--accent-contrast']).toBe('#fff8ec');
    expect(vars['--accent-contrast']).toBe(ACCENT_INK_LIGHT);
  });

  // phlix-tokens-001, first shape: the old `luminance > 0.45` cutoff disagreed
  // with the curated inks' true equal-contrast crossover (accent luminance
  // ≈ 0.197), so every mid-tone accent shipped a failing ink — exactly the
  // state-level hues the accent picker exposes. The rule compares both inks'
  // real ratios and keeps the higher; when both curated inks fail AA, the
  // #fff/#000 extremes take the text. Second shape (this step): those ratios are
  // now measured against the WHOLE derived ramp, not the resting fill — see the
  // sweep below — which moved one golden in this roster (#ef5e57, disclosed).
  it('state-level hues take the higher-contrast curated ink; both-fail hues take an extreme', () => {
    const inkOf = (hex: string): string => mustDerive(hex)['--accent-contrast'];
    // Measured at authoring: the cutoff rule gave these the LIGHT ink at
    // 2.04–3.10:1 on their own fill; the dark ink measures 5.89–7.91:1 worst-case
    // across the ramp and wins.
    for (const hex of ['#e8a33d', '#61c073', '#5aa9d6']) {
      expect(inkOf(hex), hex).toBe(ACCENT_INK_DARK);
      expect(contrastRatio(inkOf(hex), hex), hex).toBeGreaterThanOrEqual(4.5);
    }
    // #ef5e57 is the one golden this step moved. Its dark ink measures 5.21:1 on
    // the resting fill — AA — but only 4.13:1 on its own --accent-active
    // (#d2534d), and black covers the whole ramp (6.41 / 7.31 / 5.08). The
    // curated ink used to win on the fill the law never looked past.
    expect(inkOf('#ef5e57')).toBe('#000000');
    // The README's own example: light ink 4.43, dark ink 3.64 — both fail AA,
    // so the fallback carries it; white (4.68) outranks black (4.49) here.
    expect(inkOf('#3366ff')).toBe('#ffffff');
    expect(contrastRatio(inkOf('#3366ff'), '#3366ff')).toBeGreaterThanOrEqual(4.5);
    // The extremes and pure dark/light fills stay on the curated inks:
    expect(inkOf('#000000')).toBe(ACCENT_INK_LIGHT);
    expect(inkOf('#ffffff')).toBe(ACCENT_INK_DARK);
    expect(inkOf(ACCENT_INK_LIGHT)).toBe(ACCENT_INK_DARK);
    expect(inkOf(ACCENT_INK_DARK)).toBe(ACCENT_INK_LIGHT);
  });

  /** The three fills deriveAccentVars lays its ink on, in contract order. */
  function accentRamp(hex: string): [string, string, string] {
    const v = mustDerive(hex);
    return [v['--accent'], v['--accent-hover'], v['--accent-active']];
  }

  // The convicted class from the finding, named and measured. One hue is cured
  // outright — its ramp now carries an ink AA on all three fills — and three sit
  // in the straddling band the sweep proves no ink of ANY colour can cover; they
  // keep the resting fill's AA and take the best worst-case the roster allows.
  it('convicted mid-tones clear AA across the ramp or take its best-achievable ink (phlix-tokens-001)', () => {
    const inkOf = (hex: string): string => mustDerive(hex)['--accent-contrast'];
    // #8c8c8c shipped #2a1804: 5.07:1 at rest, 4.03:1 on its --accent-active.
    // Black covers the whole ramp, so this one is a real cure, not a carve-out.
    expect(inkOf('#8c8c8c')).toBe('#000000');
    for (const fill of accentRamp('#8c8c8c')) {
      expect(contrastRatio('#000000', fill), fill).toBeGreaterThanOrEqual(4.5);
    }
    // [hex, ink, resting, hover, active] — the last three are the ratios this
    // step measured, pinned so a ramp-percentage edit shows up as a moved
    // number rather than a silently weaker law.
    for (const [hex, ink, resting, hover, active] of [
      ['#3366ff', '#ffffff', 4.68, 3.87, 5.75],
      ['#737373', '#ffffff', 4.74, 3.74, 5.83],
      ['#777777', '#000000', 4.69, 5.85, 3.83],
      ['#9f6060', '#ffffff', 4.87, 3.87, 5.98],
    ] as const) {
      const [fill, hoverFill, activeFill] = accentRamp(hex);
      expect(inkOf(hex), hex).toBe(ink);
      expect(contrastRatio(ink, fill), `${hex} resting`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(ink, fill), `${hex} resting`).toBeCloseTo(resting, 2);
      expect(contrastRatio(ink, hoverFill), `${hex} hover`).toBeCloseTo(hover, 2);
      expect(contrastRatio(ink, activeFill), `${hex} active`).toBeCloseTo(active, 2);
      expect(
        bestPossibleInkRatio([fill, hoverFill, activeFill]),
        `${hex} — the ramp is coverable, so the picker owes it an AA ink`,
      ).toBeLessThan(4.5);
    }
  });

  // The whole claim as a sweep: EVERY hue on the wheel, at saturated, muted and
  // near-neutral ramps, gets an --accent-contrast that measures AA (4.5) against
  // its own fill — the property the cutoff rule violated — AND, since the second
  // shape of phlix-tokens-001, against the --accent-hover / --accent-active steps
  // emitted beside it, which is the law the static CSS already pins for
  // --text-on-accent on all three themes. The hover/active leg is asserted on
  // every ramp where an AA ink EXISTS; `bestPossibleInkRatio` proves per combo
  // when none can, and the counts below pin how many combos are in each class.
  it('hue sweep: every swept accent gets an AA-clearing ink across its ramp (phlix-tokens-001)', () => {
    const AA = 4.5;
    let extremesUsed = 0;
    let swept = 0;
    let rampCovered = 0;
    let rampStraddling = 0;
    for (let h = 0; h < 360; h += 5) {
      for (const s of [0, 0.25, 0.5, 0.75, 1]) {
        for (const l of [0.1, 0.2, 0.3, 0.4, 0.45, 0.5, 0.55, 0.6, 0.7, 0.8, 0.9]) {
          const hex = hslToHex(h, s, l);
          const vars = mustDerive(hex);
          const ink = vars['--accent-contrast'];
          const where = `ink ${ink} on accent ${hex} (h=${h} s=${s} l=${l})`;
          // The resting-fill law is unchanged and still holds universally.
          expect(contrastRatio(ink, hex), `${where} — resting fill`).toBeGreaterThanOrEqual(AA);
          const ramp = accentRamp(hex);
          const worst = Math.min(...ramp.map((fill) => contrastRatio(ink, fill)));
          if (bestPossibleInkRatio(ramp) >= AA) {
            rampCovered++;
            expect(worst, `${where} — whole ramp`).toBeGreaterThanOrEqual(AA);
          } else {
            // AA on all three fills is arithmetically out of reach here, so the
            // picker keeps the law that IS satisfiable (the resting fill's AA)
            // and takes the best worst-case among the inks that keep it — the
            // same maximin recomputed here from the four candidate hexes, not
            // from accent.ts's branch order.
            rampStraddling++;
            const allowed = [ACCENT_INK_DARK, ACCENT_INK_LIGHT, '#ffffff', '#000000'].filter(
              (candidate) => contrastRatio(candidate, hex) >= AA,
            );
            const bestAchievable = Math.max(
              ...allowed.map((candidate) => Math.min(...ramp.map((fill) => contrastRatio(candidate, fill)))),
            );
            expect(worst, `${where} — straddling ramp, best achievable`).toBeCloseTo(bestAchievable, 10);
          }
          swept++;
          if (ink === '#ffffff' || ink === '#000000') extremesUsed++;
        }
      }
    }
    // The sweep is real, and the both-fail fallback arm is exercised, not dead:
    expect(swept).toBe(360 / 5 * 5 * 11);
    expect(extremesUsed).toBeGreaterThan(0);
    // The curated pair still covers the majority of the wheel.
    expect(extremesUsed).toBeLessThan(swept);
    // 3,292 of the 3,960 swept ramps admit an ink AA on all three fills and every
    // one of them gets one; the 668 straddlers are the arithmetic floor. Rotate
    // these two numbers together with the ±12% ramp percentages in accent.ts —
    // their sum must stay the swept count.
    expect(rampCovered).toBe(3292);
    expect(rampStraddling).toBe(668);
    expect(rampCovered + rampStraddling).toBe(swept);
  });

  // B2 single-source-of-truth regression guard: the runtime accent-picker path
  // (deriveAccentVars) and the static CSS `--accent-contrast` must agree for the
  // default amber. If colors.css and accent.ts ever drift again, this fails.
  it('agrees with the CSS --accent-contrast for the default amber (single source of truth)', () => {
    const vars = mustDerive('#f5a524');
    expect(vars['--accent-contrast']).toBe(resolveTheme('nocturne')['--accent-contrast']);
    expect(vars['--accent-contrast']).toBe(ACCENT_INK_DARK);
  });

  // phlix-tokens-023 (S-tokens-08): the light-side mirror of the B2 guard
  // above. accent.ts documents ACCENT_INK_LIGHT as the ramp's own --amber-50,
  // but until now that equality was asserted only against the JS literal/const
  // — a circle with no CSS edge, so the colors.css ↔ accent.ts claim stayed
  // documentation-only while the dark half already had its cross-pin. This
  // chains the same independent sources the dark guard leans on: the runtime
  // derivation (a dark accent must resolve to the light ink), the hand-written
  // ACCENT_INK_LIGHT constant, and the colors.css ramp bytes as flattened into
  // every theme's resolveTheme map (the amber ramp is theme-invariant, so all
  // three blocks are pinned — editing the ramp step, the constant, or the
  // ink-selection arm reddens this test, not a docblock).
  it('agrees with the CSS --amber-50 for the light ink (light-side parity, single source of truth)', () => {
    const vars = mustDerive('#101010');
    for (const t of THEMES) {
      const amber50 = resolveTheme(t)['--amber-50'];
      expect(amber50, `${t}: --amber-50 drifted from the ACCENT_INK_LIGHT claim`).toBe(ACCENT_INK_LIGHT);
      expect(vars['--accent-contrast'], `${t}: derived light ink drifted from --amber-50`).toBe(amber50);
    }
  });

  // LW-073: --accent-text was declared by colors.css in every theme block but
  // missing from ACCENT_KEYS and deriveAccentVars, so an accent override
  // painted the fill roles and left the text role on the theme ramp — broken
  // accent/text pairing on the two-tone theme (daylight), plus a stale roster
  // for consumers clearing an override. The roster is now pinned to colors.css
  // itself: a new accent role cannot hide from the JS side again.
  it('ACCENT_KEYS equals the accent names colors.css declares', () => {
    expect(cssAccentNames()).toEqual([...ACCENT_KEYS].sort());
  });

  it('derives --accent-text as the accent itself for the dark scheme', () => {
    const vars = mustDerive('#f5a524');
    // The colors.css dark blocks declare `--accent-text: var(--amber-500)` —
    // the accent hue itself, which measures AA on their bg/surface.
    expect(vars['--accent-text']).toBe('#f5a524');
    expect(vars['--accent-text']).toBe(resolveTheme('nocturne')['--accent-text']);
    expect(vars['--accent-text']).toBe(resolveTheme('midnight')['--accent-text']);
  });

  it('derives --accent-text darkened-to-AA for the light scheme', () => {
    const daylight = resolveTheme('daylight');
    const surfaces = ['--bg', '--surface', '--surface-2', '--surface-3'] as const;
    // Amber-as-text measures 1.82–2.01:1 on the light surfaces; the colors.css
    // daylight block answers with a darkened ramp step (`var(--amber-800)`).
    // The derivation is the continuous form of that law — same relationship
    // hover/active already have to the ramp: darken the hue until AA clears
    // against --surface-3, the darkest shipped light background (a dark
    // foreground's ratio only rises as the background lightens, so clearing
    // there clears bg/surface/surface-2 and white too).
    const amber = mustDerive('#f5a524', 'light');
    for (const s of surfaces) {
      expect(
        contrastRatio(amber['--accent-text'], daylight[s] ?? ''),
        `derived amber on ${s}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
    // The FILL roles (--accent/hover/active) stay scheme-independent; the two
    // translucent WASH roles are not fills — their bytes are defined against
    // the surfaces underneath and follow the scheme law (phlix-tokens-002,
    // pinned by its it() below and measured in the contrast describe).
    expect(amber['--accent']).toBe('#f5a524');
    // Hues that already clear AA are returned byte-identical (no-op darkening):
    expect(mustDerive('#924d10', 'light')['--accent-text']).toBe('#924d10');
    expect(mustDerive('#000000', 'light')['--accent-text']).toBe('#000000');
    // Pale, mid and off-white hues all clear after the bounded walk:
    for (const h of ['#ffffff', '#ffedcc', '#ef5e57', '#c7d6ff', '#e8dcc6', '#2a1804']) {
      const d = mustDerive(h, 'light');
      for (const s of surfaces) {
        expect(
          contrastRatio(d['--accent-text'], daylight[s] ?? ''),
          `${h} derived on ${s}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  // phlix-tokens-002: the two translucent WASH roles join the text role under
  // the scheme law. The colors.css daylight block ships amber-800 @ .85 as its
  // focus ring and amber-300 @ .12 as its soft wash (the S-tokens-03 AA lift);
  // the derived path shipped the dark-block treatment — raw hue at .55/.14 —
  // for every scheme, which over the light surfaces measures 1.27–1.48:1 for
  // the default amber ring: a focus ring you cannot see. The light branch now
  // walks the hue to the same laws the static block's comment asserts.
  it('derives scheme-aware light ring/soft washes honoring the ≥3:1 focus-ring law (phlix-tokens-002)', () => {
    const daylight = resolveTheme('daylight');
    const surfaces = ['--bg', '--surface', '--surface-2', '--surface-3'] as const;
    const amber = mustDerive('#f5a524', 'light');
    // Golden bytes: the ring walk darkens amber to #916115 (5 × 10% passes) at
    // daylight's .85 ring alpha; the soft walk lifts the wash hue to #f8c066
    // (6 × 5% steps) at .12 so the derived text still clears AA through it.
    expect(amber['--accent-ring']).toBe('rgba(145, 97, 21, 0.85)');
    expect(amber['--accent-soft']).toBe('rgba(248, 192, 102, 0.12)');
    for (const s of surfaces) {
      expect(
        contrastRatio(compositeOver(amber['--accent-ring'], daylight[s] ?? ''), daylight[s] ?? ''),
        `derived amber ring over ${s}`,
      ).toBeGreaterThanOrEqual(3);
      expect(
        contrastRatio(amber['--accent-text'], compositeOver(amber['--accent-soft'], daylight[s] ?? '')),
        `derived amber text on soft over ${s}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
    // The FILL roles stay scheme-independent (the pin at the scheme-text test
    // — narrowed in this commit to say exactly that): only the washes move.
    expect(amber['--accent']).toBe('#f5a524');
    expect(amber['--accent-hover']).toBe(deriveAccentVars('#f5a524')?.['--accent-hover']);
    expect(amber['--accent-active']).toBe(deriveAccentVars('#f5a524')?.['--accent-active']);
    // Hues that already clear the floor ship their own hue unchanged — the
    // walk is a floor, not a re-cut. #924d10 IS daylight's static ring hue
    // (amber-800): reached from amber in 5 passes, returned in 0.
    expect(deriveAccentVars('#924d10', 'light')?.['--accent-ring']).toBe('rgba(146, 77, 16, 0.85)');
    expect(deriveAccentVars('#000000', 'light')?.['--accent-ring']).toBe('rgba(0, 0, 0, 0.85)');
    // Pure white is the measured worst case: 9 passes to #636363.
    expect(deriveAccentVars('#ffffff', 'light')?.['--accent-ring']).toBe('rgba(99, 99, 99, 0.85)');
    // A raw wash already carrying the derived text clears at zero lift:
    expect(deriveAccentVars('#000000', 'light')?.['--accent-soft']).toBe('rgba(0, 0, 0, 0.12)');
    expect(deriveAccentVars('#ffffff', 'light')?.['--accent-soft']).toBe('rgba(255, 255, 255, 0.12)');
    // The dark scheme ships the dark-block bytes untouched — every 1-argument
    // caller keeps its old contract (the shape pins above at :598/:602).
    const dark = mustDerive('#f5a524');
    expect(dark['--accent-ring']).toBe('rgba(245, 165, 36, 0.55)');
    expect(dark['--accent-soft']).toBe('rgba(245, 165, 36, 0.14)');
    // Roster: every hue the neighbouring tests exercise, both laws, all four
    // light surfaces — including the convicted mid-tones and the straddler set.
    for (const hex of [
      '#f5a524', '#e8a33d', '#61c073', '#5aa9d6', '#ef5e57', '#924d10',
      '#ffffff', '#ffedcc', '#c7d6ff', '#e8dcc6', '#2a1804', '#000000',
      '#101010', '#3366ff', '#737373', '#777777', '#8c8c8c', '#9f6060',
    ]) {
      const d = mustDerive(hex, 'light');
      for (const s of surfaces) {
        expect(
          contrastRatio(compositeOver(d['--accent-ring'], daylight[s] ?? ''), daylight[s] ?? ''),
          `${hex} derived ring over ${s}`,
        ).toBeGreaterThanOrEqual(3);
        expect(
          contrastRatio(d['--accent-text'], compositeOver(d['--accent-soft'], daylight[s] ?? '')),
          `${hex} derived text on soft over ${s}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps the one-argument call shape on the dark-scheme default', () => {
    // Existing consumers call deriveAccentVars(hex) — the default must equal
    // the explicit dark branch, and the returned keys must be the roster.
    expect(deriveAccentVars('#3366ff')).toEqual(deriveAccentVars('#3366ff', 'dark'));
    expect(Object.keys(mustDerive('#3366ff'))).toHaveLength(ACCENT_KEYS.length);
  });

  it('THEME_SCHEMES matches the color-scheme each colors.css block declares', async () => {
    // Dynamic read so the failure names the missing export — a static import
    // of a not-yet-existing binding would break the file's whole link step.
    // S-tokens-013 (tokens-028): the scan is built from the lib's canonical
    // quote-tolerant pattern (selector-twins' single source), so a
    // `[data-theme="x"]` block's color-scheme is visible to this leg — the
    // old single-quote-only literal silently skipped it. Near-miss
    // [data-theme] selectors still abort generation in buildTokens (t06
    // 021-guard) before this test can under-report.
    // Groups: 1 = quote, 2 = theme name, 3 = block body.
    const mod = (await import('../src/index')) as { THEME_SCHEMES?: Record<string, string> };
    expect(mod.THEME_SCHEMES, 'THEME_SCHEMES is not exported').toBeDefined();
    const declared: Record<string, string> = {};
    const blockRe = new RegExp(`${attributeSelectorPattern('data-theme')}[^{]*\\{([^}]*)\\}`, 'g');
    for (const m of COLORS_CSS_STRIPPED.matchAll(blockRe)) {
      const cs = /color-scheme:\s*(\w+)/.exec(m[3] ?? '');
      if (cs && m[2] && cs[1]) declared[m[2]] = cs[1];
    }
    expect(Object.keys(declared).sort()).toEqual([...THEMES].sort());
    expect({ ...mod.THEME_SCHEMES }).toEqual(declared);
  });

  it('returns null for unparseable input', () => {
    expect(deriveAccentVars('nope')).toBeNull();
    expect(deriveAccentVars('#12')).toBeNull();
  });

  it('parseHex handles 3- and 6-digit, with/without #', () => {
    expect(parseHex('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseHex('000000')).toEqual({ r: 0, g: 0, b: 0 });
    expect(parseHex('#f5a524')).toEqual({ r: 245, g: 165, b: 36 });
    expect(parseHex('zzzzzz')).toBeNull();
  });

  it('toHex round-trips and clamps', () => {
    expect(toHex({ r: 245, g: 165, b: 36 })).toBe('#f5a524');
    expect(toHex({ r: 300, g: -5, b: 0 })).toBe('#ff0000');
  });

  it('lighten/darken move toward white/black', () => {
    expect(toHex(lighten({ r: 0, g: 0, b: 0 }, 1))).toBe('#ffffff');
    expect(toHex(darken({ r: 255, g: 255, b: 255 }, 1))).toBe('#000000');
  });

  it('rgba formats with clamped channels', () => {
    expect(rgba({ r: 245, g: 165, b: 36 }, 0.5)).toBe('rgba(245, 165, 36, 0.5)');
  });

  it('parseHex rejects the 4- and 8-digit alpha forms (#rgba/#rrggbbaa)', () => {
    // tokens-023 characterization for the RN audience: the CSS Color 4
    // alpha-hex forms parse to null TODAY (documented in the README's
    // "Deriving a custom accent" section). This pins the rejection so the
    // doc line cannot drift from the code.
    expect(parseHex('#f5a5')).toBeNull();
    expect(parseHex('#f5a524ff')).toBeNull();
    expect(deriveAccentVars('#ff000080')).toBeNull();
  });

  it('toHex/rgba throw on non-finite channels instead of emitting NaN strings', () => {
    // tokens-023: clamp(NaN) is NaN, so the old paths painted '#NaNNaNNaN'
    // and 'rgba(NaN, NaN, NaN, …)' into live custom properties. The public
    // lighten/darken feeds must now throw at the emitter instead.
    expect(() => toHex({ r: NaN, g: 0, b: 0 })).toThrow(/finite/);
    expect(() => toHex({ r: 0, g: Infinity, b: 0 })).toThrow(/finite/);
    expect(() => rgba({ r: 0, g: 0, b: NaN }, 0.5)).toThrow(/finite/);
    expect(() => toHex(lighten({ r: NaN, g: 100, b: 100 }, 0.12))).toThrow(/finite/);
    expect(() => rgba(darken({ r: NaN, g: 100, b: 100 }, 0.12), 0.55)).toThrow(/finite/);
    // Contract: failure mode only — valid-input bytes are unchanged, the
    // clamping behavior above still holds.
    expect(toHex({ r: 300, g: -5, b: 0 })).toBe('#ff0000');
    expect(rgba({ r: 245, g: 165, b: 36 }, 0.5)).toBe('rgba(245, 165, 36, 0.5)');
  });

  it('luminance ranks white > black', () => {
    expect(luminance({ r: 255, g: 255, b: 255 })).toBeGreaterThan(luminance({ r: 0, g: 0, b: 0 }));
    expect(luminance({ r: 0, g: 0, b: 0 })).toBe(0);
  });
});

describe('applyTokenAttributes', () => {
  afterEach(() => {
    // restore any global document stub
    delete (globalThis as { document?: unknown }).document;
  });

  it('sets data-theme + data-density on the target', () => {
    const t = makeTarget();
    applyTokenAttributes(t, { theme: 'midnight', density: 'compact' });
    expect(t.attrs[DATA_THEME]).toBe('midnight');
    expect(t.attrs[DATA_DENSITY]).toBe('compact');
  });

  it('sets data-reduced-motion when true, removes when false', () => {
    const t = makeTarget();
    applyTokenAttributes(t, { theme: 'nocturne', density: 'comfortable', reducedMotion: true });
    expect(t.attrs[DATA_REDUCED_MOTION]).toBe('true');
    applyTokenAttributes(t, { theme: 'nocturne', density: 'comfortable', reducedMotion: false });
    expect(t.attrs[DATA_REDUCED_MOTION]).toBeUndefined();
  });

  it('applies an accent override then clears it when accent is null', () => {
    const t = makeTarget();
    applyTokenAttributes(t, { theme: 'nocturne', density: 'comfortable', accent: '#3366ff' });
    expect(t.props['--accent']).toBe('#3366ff');
    applyTokenAttributes(t, { theme: 'nocturne', density: 'comfortable', accent: null });
    expect(t.props['--accent']).toBeUndefined();
    // LW-073 widened the clearing roster to ACCENT_KEYS — --accent-text must
    // never survive an override teardown as a stale inline property.
    expect(t.props['--accent-text']).toBeUndefined();
  });

  it('derives a scheme-correct --accent-text when overriding the accent (LW-073)', () => {
    // The two-tone gap this cures: on daylight the text role lives a full ramp
    // below the fill, so the override must derive it for the target theme's
    // scheme instead of leaving the theme's amber-800 under a foreign fill.
    const t = makeTarget();
    applyTokenAttributes(t, { theme: 'daylight', density: 'comfortable', accent: '#3366ff' });
    expect(t.props['--accent']).toBe('#3366ff');
    expect(typeof t.props['--accent-text'], 'override must paint the text role too').toBe('string');
    expect(t.props['--accent-text']).toBe(mustDerive('#3366ff', 'light')['--accent-text']);
    expect(t.props['--accent-text']).not.toBe('#3366ff');

    const d = makeTarget();
    applyTokenAttributes(d, { theme: 'nocturne', density: 'comfortable', accent: '#3366ff' });
    expect(d.props['--accent-text']).toBe('#3366ff'); // dark themes use the hue itself
  });

  it('clears accent vars when the hex is unparseable', () => {
    const t = makeTarget();
    t.props['--accent'] = 'stale';
    applyTokenAttributes(t, { theme: 'nocturne', density: 'comfortable', accent: 'garbage' });
    expect(t.props['--accent']).toBeUndefined();
  });

  it('is a no-op when no element and no document are available', () => {
    expect(() => applyTokenAttributes(null, { theme: 'nocturne', density: 'comfortable' })).not.toThrow();
  });

  it('falls back to document.documentElement when no element is passed', () => {
    const t = makeTarget();
    (globalThis as { document?: unknown }).document = { documentElement: t };
    applyTokenAttributes(undefined, { theme: 'daylight', density: 'comfortable' });
    expect(t.attrs[DATA_THEME]).toBe('daylight');
  });
});

// ---------------------------------------------------------------------------
// Step PARITY — light/dark theme parity CI guard.
// Every theme map (tokens.nocturne / daylight / midnight) must declare the SAME
// key set. This hardens against future B1-class drift (a token added to one
// theme block but not the others). There are currently NO intentional
// per-theme-only keys, so no allow-list is needed; if one is ever introduced,
// add it to THEME_ONLY_ALLOW below rather than weakening the assertion.
// ---------------------------------------------------------------------------
describe('theme parity', () => {
  // Intentional per-theme-only keys, by theme name. Keep empty unless a real
  // per-theme-only token is added — then list it explicitly here.
  const THEME_ONLY_ALLOW: Record<string, string[]> = {
    nocturne: [],
    daylight: [],
    midnight: [],
  };

  const expectedKeys = Object.keys(tokens.nocturne).sort();

  it('nocturne declares a non-empty key set', () => {
    expect(expectedKeys.length).toBeGreaterThan(0);
  });

  for (const t of THEMES) {
    it(`${t} declares the same key set as nocturne`, () => {
      const allow = new Set(THEME_ONLY_ALLOW[t] ?? []);
      const actual = Object.keys(tokens[t])
        .filter((k) => !allow.has(k))
        .sort();
      const expected = expectedKeys.filter(
        (k) => !(THEME_ONLY_ALLOW.nocturne ?? []).includes(k),
      );
      expect(actual).toEqual(expected);
    });
  }
});

// ---------------------------------------------------------------------------
// PLATE-12u — overlay scrim pair (--scrim / --scrim-blur).
// The scrim is the theme-tuned darkening layer + backdrop blur behind
// Modal/Sheet/CommandPalette, minted to un-gate S-ui-design-42 (the three
// scrims stop hand-rolling per-component rgba literals). Nocturne equals the
// de-facto estate scrim ui hand-rolled pre-design-42 (Modal.vue/Sheet.vue
// background rgba(0,0,0,0.6) + backdrop-filter blur(4px)); --scrim-blur is a
// px scalar so consumers write blur(var(--scrim-blur)).
// Teeth: strip any one theme block's declaration in src/css/colors.css and
// the per-block count reds (CSS bytes read here are comment-stripped, so a
// comment mention can never fake a declaration); drop it from one theme map
// and the per-theme resolve pin reds; edit one value and the roster reds.
// ---------------------------------------------------------------------------
describe('overlay scrim pair (PLATE-12u, un-gates S-ui-design-42)', () => {
  const SCRIM_VALUES: Record<(typeof THEMES)[number], string> = {
    nocturne: 'rgba(0, 0, 0, 0.60)',
    daylight: 'rgba(42, 32, 23, 0.45)',
    midnight: 'rgba(0, 0, 0, 0.70)',
  };

  it('--scrim and --scrim-blur are declared exactly once per theme block of colors.css', () => {
    for (const name of ['--scrim', '--scrim-blur'] as const) {
      const re = new RegExp(`^\\s*${name}:\\s*[^;]+;\\s*$`, 'gm');
      const hits = COLORS_CSS_STRIPPED.match(re) ?? [];
      // Three blocks: `:root,[data-theme='nocturne']`, daylight, midnight.
      expect(hits, `${name} must be declared exactly once per theme block`).toHaveLength(3);
    }
  });

  it.each(THEMES)('%s theme map carries the scrim pair (generated surface)', (theme) => {
    expect(tokens[theme]['--scrim']).toBe(SCRIM_VALUES[theme]);
    expect(tokens[theme]['--scrim-blur']).toBe('4px');
  });

  it.each(THEMES)('resolveTheme(%s) resolves the scrim pair (no leaked var())', (theme) => {
    const resolved = resolveTheme(theme);
    expect(resolved['--scrim'], `${theme}: --scrim missing`).toBe(SCRIM_VALUES[theme]);
    expect(resolved['--scrim-blur'], `${theme}: --scrim-blur missing`).toBe('4px');
  });

  it('dist/tokens.json ships the same per-theme scrim values (three-surface equality)', () => {
    const dist = JSON.parse(
      readFileSync(join(__dirname, '..', 'dist', 'tokens.json'), 'utf8'),
    ) as { tokens: Record<string, Record<string, string>> };
    for (const theme of THEMES) {
      const themeVals = dist.tokens[theme] ?? {};
      expect(themeVals['--scrim'], `dist --scrim (${theme})`).toBe(SCRIM_VALUES[theme]);
      expect(themeVals['--scrim-blur'], `dist --scrim-blur (${theme})`).toBe('4px');
    }
  });

  it('the three scrims are theme-tuned, not one literal pasted everywhere', () => {
    const set = new Set(THEMES.map((t) => tokens[t]['--scrim']));
    expect(set.size).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// Step CONTRAST — WCAG 2.1 contrast-pair CI guard.
// For each theme, compute the WCAG 2.1 contrast ratio between the key
// foreground/background pairs from the RESOLVED theme values and assert AA
// thresholds. (The relative-luminance formula is identical across
// WCAG 2.0–2.2, so the thresholds and claims carry across all three
// versions.) Uses the exported `parseHex` + `luminance` (see module-scope
// contrastRatio). A deliberately low-contrast pair (e.g. swapping --text for
// --text-faint) would trip these.
//
// Measured ratios (original pairs computed at authoring time 2026-06-28;
// extended 2026-11-06 under LW-074 with every pair whose ratio colors.css
// only asserted in a comment):
//   theme      text/bg  text/surface  on-accent/accent  muted/surface
//   nocturne    16.87      15.78           8.36              8.21
//   daylight    14.18      15.68           8.36              6.28
//   midnight    16.93      16.11           8.36              7.51
//   theme      accent-text/bg  accent-text/surface  subtle/bg  subtle/surface
//   nocturne        9.70              9.07             5.36        5.01
//   daylight        5.68              6.28             4.91        5.43
//   midnight       10.29              9.79             5.05        4.80
// All eight AA pairs × three themes clear 4.5:1 with margin (lowest =
// --text-subtle on --surface, midnight 4.80), so the full threshold is
// asserted everywhere — no large-text 3:1 relaxation required. Every
// theme's --accent-ring composites to ≥3:1 over its own four surfaces
// (≥3:1 non-text floor, its all-theme it() below; S-tokens-04 retired the
// old daylight-only pin that left the dark rings ratio-uncovered).
// Extended 2026-12-27 under S-tokens-02 (phlix-tokens-002): the ring/soft
// guards gained a derived leg — every hue run through
// deriveAccentVars(hex, 'light') must hold the ring ≥3:1 and the
// text-through-soft AA pair on all four daylight surfaces.
// --text-faint measures 1.88–2.29:1 — it is NOT an AA pair: it is pinned with
// deliberately-inverted assertions (ghost-tier by law; see its it() and the
// README's decorative-only declaration).
//
// Extended 2026-11-27 under S-tokens-02 (phlix-tokens-007/-008): each theme
// now additionally pins the four state-role foregrounds (--error, --success,
// --warning, --info — live as label/icon colors on elevated cards) on
// --surface-2/--surface-3, and --text-on-accent on the two interaction fills
// --accent-hover/--accent-active (the resting --accent fill was already in
// the eight). The guard moved values to pass: daylight's state ramp
// re-darkened a notch (measured on surface-3 4.25–4.33 before, 4.65–4.82
// after) and --amber-700 lifted #b4610a → #c4760e so the ink clears the
// pressed fill (3.78 → 4.83, still below the #d98209 hover's luminance —
// the press stays legible). The review-era dark-theme --error figures in the
// finding (nocturne surface-2/3 4.30/3.84, midnight surface-3 4.40) predate
// the 2026-11 surface-ramp drift: re-measured on disk they pass (5.16/4.62,
// 5.42) and the new pairs guard them either way. Floors across the extended
// matrix: state pairs 4.62 (nocturne --error on --surface-3); ink-on-fill
// 4.83 (daylight --accent-active), ceiling 8.92 (dark hover).
//
// Extended 2026-11-27 under S-tokens-03 (phlix-tokens-009): --text-subtle is
// a real foreground on elevated cards (.eyebrow paints it — typography.css
// :72-79) but the matrix only measured it on bg/--surface; on --surface-3
// every theme missed AA (nocturne 4.09, daylight 4.07, midnight 4.27) and
// --surface-2 passed paper-thin (4.54–4.58). The guard now pins subtle on all
// four surfaces plus --accent-text on the --accent-soft composite over each —
// a translucent wash the raw values never faced (daylight's badge text
// measured 4.29 through the amber-600 tint on --surface-3). The guard moved
// values: subtle lifted nocturne #918370 → #9a8c79 (4.09 → 4.61) and midnight
// #897a68 → #918270 (4.27 → 4.76), daylight darkened #746753 → #6c5f4b
// (4.07 → 4.59, still strictly lighter per channel than --text-muted); the
// --text-muted/--text-subtle tiers converge on daylight's darkest beige
// (4.71 vs 4.59 on --surface-3 — muted itself only clears 4.71 there, the
// structural cost of AA on that ramp). Daylight --accent-soft hue shifted
// amber-600 → amber-300 at unchanged alpha (composite floor 4.29 → 4.61).
// Floors across the 24-pair matrix: subtle pairs 4.59 (daylight on
// --surface-3); soft-composite pairs 4.61 (daylight over --surface-3), lowest
// dark-theme composite 5.59 (nocturne over --surface-3). The original-pairs
// table above records 2026-06-28/2026-11-06 authoring numbers — its
// --text-subtle row predates this lift (post-change bg/--surface range is
// 5.36–6.12).
// ---------------------------------------------------------------------------
describe('contrast', () => {
  const AA = 4.5;

  it('contrastRatio computes the canonical extremes', () => {
    // black on white is the maximal 21:1
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    // identical colors are 1:1
    expect(contrastRatio('#808080', '#808080')).toBeCloseTo(1, 5);
  });

  for (const t of THEMES) {
    it(`${t} meets WCAG 2.1 AA for the key foreground/background pairs`, () => {
      // The `?? ''`s are noUncheckedIndexedAccess (S-tokens-010) plumbing:
      // a missing token now types as undefined instead of lying about being a
      // string. contrastRatio() throws on an unparseable hex, so an absent
      // key still reddens the it() — the pin keeps its teeth.
      // Widened to Record (S-tokens-003): the loops below index with plain
      // string rosters (surfaces, roles, fills), not literal keys.
      const m: Record<string, string> = resolveTheme(t);
      const text = m['--text'] ?? '';
      const bg = m['--bg'] ?? '';
      const surface = m['--surface'] ?? '';
      const accent = m['--accent'] ?? '';
      const onAccent = m['--text-on-accent'] ?? '';
      const muted = m['--text-muted'] ?? '';
      const accentText = m['--accent-text'] ?? '';
      const subtle = m['--text-subtle'] ?? '';

      // --text on --bg and on --surface
      expect(
        contrastRatio(text, bg),
        `${t}: --text on --bg`,
      ).toBeGreaterThanOrEqual(AA);
      expect(
        contrastRatio(text, surface),
        `${t}: --text on --surface`,
      ).toBeGreaterThanOrEqual(AA);

      // --text-on-accent on --accent (the B2-unified ink, provably readable on amber)
      expect(
        contrastRatio(onAccent, accent),
        `${t}: --text-on-accent on --accent`,
      ).toBeGreaterThanOrEqual(AA);

      // --text-muted on --surface — current values clear full AA (no 3:1 relaxation)
      expect(
        contrastRatio(muted, surface),
        `${t}: --text-muted on --surface`,
      ).toBeGreaterThanOrEqual(AA);

      // --accent-text on --bg/--surface — LW-074: every theme block of
      // colors.css comments an AA claim for this token; the guard now
      // enforces the promise instead of leaving it prose.
      expect(
        contrastRatio(accentText, bg),
        `${t}: --accent-text on --bg`,
      ).toBeGreaterThanOrEqual(AA);
      expect(
        contrastRatio(accentText, surface),
        `${t}: --accent-text on --surface`,
      ).toBeGreaterThanOrEqual(AA);

      // --text-subtle on --bg/--surface — LW-074: measured 4.80–5.43 at
      // authoring; 5.36–6.12 after the S-tokens-03 lift (see header).
      expect(
        contrastRatio(subtle, bg),
        `${t}: --text-subtle on --bg`,
      ).toBeGreaterThanOrEqual(AA);
      expect(
        contrastRatio(subtle, surface),
        `${t}: --text-subtle on --surface`,
      ).toBeGreaterThanOrEqual(AA);

      // phlix-tokens-009 (S-tokens-03): --text-subtle is a real foreground on
      // the elevated card steps too (.eyebrow paints it), yet only bg and
      // --surface were pinned — every theme missed AA on --surface-3 before
      // the values were lifted here.
      for (const surf of ['--surface-2', '--surface-3']) {
        expect(
          contrastRatio(subtle, m[surf] ?? ''),
          `${t}: --text-subtle on ${surf}`,
        ).toBeGreaterThanOrEqual(AA);
      }

      // phlix-tokens-009 (S-tokens-03): --accent-soft is a translucent tint
      // painted over the surface before --accent-text rides it (badge/soft
      // layers); the ratio must be measured through the composite, not on the
      // bare background. Daylight failed amber-600 wash over --surface-3.
      for (const surf of ['--bg', '--surface', '--surface-2', '--surface-3']) {
        expect(
          contrastRatio(accentText, compositeOver(m['--accent-soft'] ?? '', m[surf] ?? '')),
          `${t}: --accent-text on --accent-soft over ${surf}`,
        ).toBeGreaterThanOrEqual(AA);
      }

      // phlix-tokens-007 (S-tokens-02): state-role colors are foregrounds on
      // elevated surfaces in real consumers (labels/icons on cards), yet the
      // eight-pair matrix never measured them against any surface. Pin the
      // two elevated steps per theme.
      for (const role of ['--error', '--success', '--warning', '--info']) {
        for (const surf of ['--surface-2', '--surface-3']) {
          expect(
            contrastRatio(m[role] ?? '', m[surf] ?? ''),
            `${t}: ${role} on ${surf}`,
          ).toBeGreaterThanOrEqual(AA);
        }
      }

      // phlix-tokens-008 (S-tokens-02): the ink rides the whole accent ramp.
      // Button-style :active states paint --accent-active with the same
      // --text-on-accent the resting --accent pin above already covers; the
      // interaction steps were unpinned, and daylight's pressed step
      // (amber-700) measured 3.78:1 with the ink before the S-tokens-02
      // ramp re-cut.
      for (const fill of ['--accent-hover', '--accent-active']) {
        expect(
          contrastRatio(onAccent, m[fill] ?? ''),
          `${t}: --text-on-accent on ${fill}`,
        ).toBeGreaterThanOrEqual(AA);
      }
    });
  }

  it('every theme --accent-ring composites to ≥3:1 over its own surfaces (LW-074, S-tokens-04)', () => {
    // phlix-tokens-036 (DSYS R-007): colors.css:102's comment claims "≥3:1
    // focus ring on light bg/surface/surface-2" and this ran that math for
    // daylight alone — the dark themes carried nothing but the alpha<1 shape
    // pin, so a palette edit could silently push a dark ring under the WCAG
    // 2.1 SC 1.4.11 non-text 3:1 floor while every test stayed green. What
    // the eye sees through a translucent ring is the alpha composite, so the
    // ratio is measured on the composite (same compositeOver discipline the
    // S-tokens-03 --accent-soft pairs run — not a second blender) over each
    // theme's OWN four surfaces. Measured here at the S-tokens-02/-03 final
    // surfaces (bg / surface / surface-2 / surface-3): nocturne
    // 3.55/3.53/3.43/3.25, daylight 4.19/4.57/3.96/3.64, midnight
    // 4.04/4.03/4.00/3.92 — every leg clears 3.0; tightest margin 0.25
    // (nocturne's rgba(245, 165, 36, 0.55) ring on --surface-3).
    for (const theme of THEMES) {
      // Widened (S-tokens-003): the key loop below indexes with plain strings.
      const m: Record<string, string> = resolveTheme(theme);
      for (const key of ['--bg', '--surface', '--surface-2', '--surface-3']) {
        expect(
          contrastRatio(compositeOver(m['--accent-ring'] ?? '', m[key] ?? ''), m[key] ?? ''),
          `${theme} --accent-ring over ${key}`,
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });

  // phlix-tokens-002: the ring-composite guard above, extended to the DERIVED
  // values per scheme. The static themes' bytes were measured; the picker's
  // light-scheme output was not — the exact gap that let a 1.27:1 "focus ring"
  // ship over daylight --surface-3. Every hue on the wheel goes through
  // deriveAccentVars(hex, 'light') and must hold BOTH wash laws on all four
  // daylight surfaces: the ring ≥3:1 on its composite (SC 1.4.11 non-text
  // floor), and --accent-text ≥4.5:1 through the soft wash (the S-tokens-03
  // pair law). The walks stop at LIGHT_TEXT_REFERENCE (surface-3, the darkest
  // light surface); a dark foreground's ratio only rises as the background
  // lightens, so the legs asserted here from the stop condition outward are
  // the binding ones. Same density as the phlix-tokens-001 ink sweep.
  it('hue sweep: every derived light ring clears 3:1 and every derived light soft carries its text to AA (phlix-tokens-002)', () => {
    // Widened (same plumbing as the static guards): the key loop below
    // indexes with plain strings.
    const daylight: Record<string, string> = resolveTheme('daylight');
    let swept = 0;
    let ringWalked = 0;
    let ringUnmoved = 0;
    let softLifted = 0;
    let softUnmoved = 0;
    for (let h = 0; h < 360; h += 5) {
      for (const s of [0, 0.25, 0.5, 0.75, 1]) {
        for (const l of [0.1, 0.2, 0.3, 0.4, 0.45, 0.5, 0.55, 0.6, 0.7, 0.8, 0.9]) {
          const hex = hslToHex(h, s, l);
          const d = mustDerive(hex, 'light');
          for (const key of ['--bg', '--surface', '--surface-2', '--surface-3']) {
            const surf = daylight[key] ?? '';
            expect(
              contrastRatio(compositeOver(d['--accent-ring'], surf), surf),
              `derived ${hex} ring over ${key}`,
            ).toBeGreaterThanOrEqual(3);
            expect(
              contrastRatio(d['--accent-text'], compositeOver(d['--accent-soft'], surf)),
              `derived ${hex} text on soft over ${key}`,
            ).toBeGreaterThanOrEqual(4.5);
          }
          swept++;
          // Both arms of each walk must be live — a law that never moves a
          // byte is a dead branch, not a guard.
          const raw = parseHex(hex);
          if (!raw) throw new Error(`sweep generated an unparseable hex: ${hex}`);
          if (d['--accent-ring'] === rgba(raw, 0.85)) ringUnmoved++;
          else ringWalked++;
          if (d['--accent-soft'] === rgba(raw, 0.12)) softUnmoved++;
          else softLifted++;
        }
      }
    }
    expect(swept).toBe(360 / 5 * 5 * 11);
    expect(ringWalked).toBeGreaterThan(0);
    expect(ringUnmoved).toBeGreaterThan(0);
    expect(softLifted).toBeGreaterThan(0);
    expect(softUnmoved).toBeGreaterThan(0);
    // The counts are the law's shape: most swept hues sit above the ring
    // floor's binding point and must walk (2,484 of 3,960 move; the 1,476
    // unmoved are the dark/mid hues colors.css already treats correctly),
    // while the soft wash needs a lift on the paler half (1,573 lifted).
    // Rotate these with the walk steps and the ±5% lift size.
    expect(ringWalked).toBeGreaterThan(ringUnmoved);
    expect(softUnmoved).toBeGreaterThan(softLifted);
  });

  it('pins --text-faint below 3:1 as the decorative-only tripwire (LW-074)', () => {
    // colors.css documents --text-faint as the ghost tier (measured
    // 1.88–2.29:1 on bg/surface — below AA AND below the 3:1 non-text floor).
    // The README therefore declares it decorative-only. These assertions are
    // INVERTED on purpose: if anyone lifts the faint values toward
    // readability, this test reddens so the README paragraph and the live
    // label sites (Login/Signup divider labels, SyncPlay placeholders) must
    // rotate in the same commit. A value move toward AA is an owner-gated
    // cascade (server ColorsCssParityTest pins colors.css bytes), never a
    // silent drive-by.
    for (const t of THEMES) {
      const m = resolveTheme(t);
      expect(
        contrastRatio(m['--text-faint'] ?? '', m['--bg'] ?? ''),
        `${t}: --text-faint on --bg stays ghost-tier`,
      ).toBeLessThan(3);
      expect(
        contrastRatio(m['--text-faint'] ?? '', m['--surface'] ?? ''),
        `${t}: --text-faint on --surface stays ghost-tier`,
      ).toBeLessThan(3);
    }
  });
});

// ---------------------------------------------------------------------------
// Step B4 — resolveValue nested-paren handling.
// The generator's `varRe` captures at most ONE level of nested parens inside a
// var() fallback. A two-level nest (e.g. clamp() containing calc()) would be
// mis-captured. resolveValue therefore fails closed: `assertVarFallbackDepth`
// throws on an over-nested fallback so it can never SILENTLY mis-resolve.
//
// These unit tests import the helpers from scripts/lib/tokens.mjs, which reads
// no files, writes no files and lists no directories, so importing it can never
// touch the tree. They used to import them from scripts/generate-tokens.mjs,
// which could only be safe because that file fenced its file-writing main()
// behind an `import.meta.url === pathToFileURL(process.argv[1]).href` guard —
// and that guard silently evaluated false through a symlink, turning
// `npm run generate` into a zero-output exit-0 no-op (see
// test/generate-tokens.test.mjs). The writing CLI now lives in
// scripts/generate-tokens.mjs with no guard at all and is not imported here.
// ---------------------------------------------------------------------------
import { resolveValue, assertVarFallbackDepth, parseRules } from '../scripts/lib/tokens.mjs';

describe('resolveValue nested-paren handling (B4)', () => {
  it('resolves a one-level nested fallback (supported by varRe)', () => {
    // --x is undefined in scope → fall through to the clamp() fallback, which
    // contains exactly one level of nested parens and must resolve verbatim.
    const out = resolveValue('var(--x, clamp(1rem, 2vw, 3rem))', {});
    expect(out).toBe('clamp(1rem, 2vw, 3rem)');
  });

  it('resolves a one-level fallback against the scope when the ref exists', () => {
    const out = resolveValue('var(--a, 0)', { '--a': 'var(--b, 1)', '--b': '#fff' });
    expect(out).toBe('#fff');
  });

  it('throws a clear error on a two-level nested var() fallback (no silent mis-resolve)', () => {
    // clamp() whose middle arg is calc() = two levels of nesting in the fallback.
    const deep = 'var(--x, clamp(1rem, calc(2px + 1vw), 3rem))';
    expect(() => resolveValue(deep, {})).toThrowError(
      /nests parentheses deeper than the single-level resolver supports/,
    );
    // the guard itself throws too (exercised directly)
    expect(() => assertVarFallbackDepth(deep)).toThrow(/silently mis-resolve/);
  });

  it('does not throw on plain values or non-fallback var()', () => {
    expect(() => assertVarFallbackDepth('#0b0a08')).not.toThrow();
    expect(() => assertVarFallbackDepth('var(--accent)')).not.toThrow();
    expect(() => assertVarFallbackDepth('clamp(1rem, calc(2px + 1vw), 3rem)')).not.toThrow();
    // a non-var() function with deep nesting is fine — the guard only inspects
    // the part of a var() AFTER its fallback comma.
    expect(() => assertVarFallbackDepth('var(--x, rgba(0,0,0,0.5))')).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// S-tokens-07 / phlix-tokens-027 — two legs:
//
// (1) parseRules at-rule BLOCK guard. The flat `([^{}]+)\{([^{}]*)\}` scan
// cannot model nesting: content inside @media/@supports/@layer/@document/
// @keyframes/@font-face is either silently re-attributed to top level (an
// in-scope inner selector) or silently absent from every artifact (the drop
// the finding names). Token stylesheets are contractually flat, so the guard
// in scripts/lib/tokens.mjs throws; bare `@import` STATEMENTS keep their
// pinned skip contract (test/lib-tokens.test.mjs owns that pin — this file
// only documents the carve-out side of it).
//
// (2) Value-format census over the shipped artifact src/tokens.generated.json:
// every string leaf must match exactly ONE known value shape, hex must be
// lowercase CSS hex, unit-bearing roles must carry units, and bare numbers are
// legal only on an exact unitless roster. The count pins make the census
// non-vacuous: adding, removing or reshaping any token value reddens here and
// forces the census (and the intention) to be re-blessed in the same commit.
// ---------------------------------------------------------------------------

describe('parseRules at-rule block guard (S-tokens-07 / phlix-tokens-027)', () => {
  it('throws naming the construct for every block at-rule kind', () => {
    const cases: Array<[string, RegExp]> = [
      ['@media (min-width: 600px) { :root { --x: 1px } }', /@media/],
      ['@supports (display: grid) { :root { --x: 1px } }', /@supports/],
      ['@layer base { :root { --x: 1px } }', /@layer/],
      ['@document domain(example.org) { :root { --x: 1px } }', /@document/],
      ['@keyframes fade { from { opacity: 0 } to { opacity: 1 } }', /@keyframes/],
      ['@font-face { font-family: X; src: url(x.woff2) }', /@font-face/],
    ];
    for (const [css, re] of cases) {
      expect(() => parseRules(css, 'src/css/probe.css'), css).toThrowError(re);
      expect(() => parseRules(css, 'src/css/probe.css')).toThrowError(/phlix-tokens-027/);
      expect(() => parseRules(css, 'src/css/probe.css')).toThrowError(/src\/css\/probe\.css/);
    }
  });

  it('the throw fires even when the guarded at-rule sits after valid rules', () => {
    const css = ':root { --a: 1rem }\n.card { --b: 2rem }\n@media print { :root { --a: 0 } }';
    expect(() => parseRules(css, 'tail.css')).toThrowError(/@media/);
  });

  it('is invisible to comments (strip-first) and passes flat token CSS shapes', () => {
    // The typography.css header comment literally mentions @font-face; the
    // guard runs AFTER stripComments, so documented CSS never convicts it.
    expect(() => parseRules('/* legacy note: we once used @media here */\n:root { --a: 1px }')).not.toThrow();
    const rules = parseRules(':root, [data-theme=\'x\'] { --a: 1rem; color: red }');
    expect(rules).toHaveLength(1);
    expect(rules[0]?.selectors).toEqual([':root', "[data-theme='x']"]);
    expect(rules[0]?.decls).toEqual([{ prop: '--a', value: '1rem' }]);
  });

  it('keeps the @import statement carve-out skipped, not thrown', () => {
    // Mirrors the pinned lib contract in test/lib-tokens.test.mjs: a bare
    // @import (no block body) must not hit the new throw — it is a statement,
    // not a nesting construct.
    expect(() => parseRules('@import "colors.css";')).not.toThrow();
    expect(parseRules('@import "colors.css";')).toEqual([]);
  });

  it('the real token stylesheets all pass the guard (non-vacuous control)', () => {
    // If this reddens, someone added a block at-rule to src/css — either the
    // generator aborts first (same guard inside parseRules via buildTokens)
    // or the artifact and this pin both demand a conscious re-bless.
    const dir = join(__dirname, '..', 'src', 'css');
    const files = ['colors.css', 'density.css', 'motion.css', 'radius.css', 'shadow.css', 'spacing.css', 'typography.css'];
    let checked = 0;
    for (const f of files) {
      expect(() => parseRules(readFileSync(join(dir, f), 'utf8'), `src/css/${f}`)).not.toThrow();
      checked++;
    }
    expect(checked).toBe(files.length);
  });
});

describe('generated token value-format census (S-tokens-07 / phlix-tokens-027)', () => {
  // The census runs on the SHIPPED artifact — every string leaf in
  // src/tokens.generated.json (base + per-theme + family maps).
  type ValueShape = 'hex' | 'rgba' | 'num' | 'dim' | 'clamp' | 'bezier' | 'shadow' | 'stack';

  const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/;
  const RGBA_RE = /^rgba\([0-9]{1,3}, [0-9]{1,3}, [0-9]{1,3}, (0|0?\.[0-9]{2})\)$/;
  const NUM_RE = /^-?[0-9]+(\.[0-9]+)?$/;
  const DIM_RE = /^-?[0-9]+(\.[0-9]+)?(px|rem|em|ms|s|%)$/;
  const CLAMP_RE = /^clamp\([^(),]+,[^(),]+,[^(),]+\)$/;
  const BEZIER_RE = /^cubic-bezier\(-?[0-9.]+, -?[0-9.]+, -?[0-9.]+, -?[0-9.]+\)$/;
  const SHADOW_LAYER =
    '(?:-?[0-9]+(?:\\.[0-9]+)?(?:px|rem|em)? ){2,3}-?[0-9]+(?:\\.[0-9]+)?(?:px|rem|em)? ' +
    'rgba\\([0-9]{1,3}, [0-9]{1,3}, [0-9]{1,3}, (?:0|0?\\.[0-9]{2})\\)';
  const SHADOW_RE = new RegExp('^' + SHADOW_LAYER + '(?:, ' + SHADOW_LAYER + ')*$');
  const STACK_RE = /^('[^']+'|[A-Za-z][A-Za-z0-9-]*|-{1,2}[a-z][A-Za-z0-9-]*)(, ('[^']+'|[A-Za-z][A-Za-z0-9-]*|-{1,2}[a-z][A-Za-z0-9-]*))*$/;

  const SHAPE_TESTS: Array<[ValueShape, (v: string) => boolean]> = [
    ['hex', (v) => v === v.toLowerCase() && HEX_RE.test(v)],
    ['rgba', (v) => RGBA_RE.test(v)],
    ['num', (v) => NUM_RE.test(v)],
    ['dim', (v) => DIM_RE.test(v)],
    ['clamp', (v) => CLAMP_RE.test(v)],
    ['bezier', (v) => BEZIER_RE.test(v)],
    ['shadow', (v) => SHADOW_RE.test(v)],
    ['stack', (v) => STACK_RE.test(v)],
  ];

  function classifyTokenValue(v: string): ValueShape | null {
    const hits = SHAPE_TESTS.filter(([, test]) => test(v)).map(([tag]) => tag);
    return hits.length === 1 ? hits[0] ?? null : null;
  }

  interface Leaf {
    path: string;
    key: string;
    value: string;
  }
  const artifact = JSON.parse(
    readFileSync(join(__dirname, '..', 'src', 'tokens.generated.json'), 'utf8'),
  ) as Record<string, Record<string, unknown>>;
  const leaves: Leaf[] = [];
  (function walk(obj: Record<string, unknown>, path: string) {
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'string') leaves.push({ path: `${path}.${k}`, key: k, value: v });
      else if (v && typeof v === 'object') walk(v as Record<string, unknown>, `${path}.${k}`);
      else throw new Error(`census: unexpected non-string leaf ${path}.${k}`);
    }
  })(artifact, '');

  it('every artifact value matches exactly one known shape — population pinned', () => {
    const anomalies: string[] = [];
    const counts: Partial<Record<ValueShape, number>> = {};
    for (const l of leaves) {
      const tag = classifyTokenValue(l.value);
      if (!tag) anomalies.push(`${l.path} = ${JSON.stringify(l.value)}`);
      else counts[tag] = (counts[tag] ?? 0) + 1;
    }
    expect(anomalies, `unclassifiable values: ${anomalies.join(' | ')}`).toEqual([]);
    // Non-vacuity: these pins ARE the census. Any token added/removed/
    // reshaped must rotate them in the same commit, consciously.
    // S-tokens-13 (phlix-tokens-034): +14 hex leaves — --color-muted and
    // --surface-1 declared in all three theme blocks, each landing in base
    // (nocturne's `:root,` selector), tokens.<theme> and themes.<theme>.
    // PLATE-12u: +14 leaves — --scrim (rgba) + --scrim-blur (dim px) declared
    // in all three theme blocks of colors.css, each materializing in base,
    // tokens.<theme> and themes.<theme>: rgba 98 -> 105, dim 190 -> 197.
    expect(leaves.length).toBe(882);
    expect(counts).toEqual({
      hex: 328, rgba: 105, num: 77, dim: 197, clamp: 30, bezier: 20, shadow: 110, stack: 15,
    });
  });

  it('hex values are lowercase full-form CSS hex literals', () => {
    const hexes = leaves.filter((l) => l.value.startsWith('#'));
    const bad = hexes.filter(
      (l) => l.value !== l.value.toLowerCase() || !HEX_RE.test(l.value),
    );
    expect(bad.map((l) => `${l.path}=${l.value}`), 'uppercase/malformed hex').toEqual([]);
    expect(hexes.length).toBe(328); // census cannot hide behind an empty filter
  });

  it('bare numbers are legal ONLY on the exact unitless roster', () => {
    // Values today proven unitless by role: opacity, zero-space, tracking
    // normal, leading-* and font-weight aliases. Anything else that decays to
    // a unitless number (e.g. `--control-h: 40`) reddens here.
    const UNITLESS_ROSTER = new Set([
      '--font-bold', '--font-medium', '--font-normal', '--font-semibold',
      '--fw-bold', '--fw-medium', '--fw-regular', '--fw-semibold',
      '--grain-opacity', '--leading-normal', '--leading-relaxed',
      '--leading-snug', '--leading-tight', '--space-0', '--tracking-normal',
    ]);
    const nums = leaves.filter((l) => NUM_RE.test(l.value));
    const off = nums.filter((l) => !UNITLESS_ROSTER.has(l.key));
    expect(off.map((l) => `${l.path}=${l.value}`), 'unitless values off-roster').toEqual([]);
    expect(nums.length).toBe(77);
    expect(new Set(nums.map((l) => l.key)).size).toBe(UNITLESS_ROSTER.size);
  });

  it('unit-bearing roles carry their required unit or function shape', () => {
    // TYPE-SCALE names are an explicit roster: --text-muted/subtle/faint/
    // on-accent are RECATEGORIZED COLOR roles that share the prefix (B1 law)
    // and are governed by the hex census, not the type-scale law.
    const TYPE_SCALE_RE = /^--text-(?:2xs|xs|sm|base|md|lg|xl|2xl|3xl|4xl|5xl|hero)$/;
    const violations: string[] = [];
    const check = (l: Leaf, ok: boolean, law: string) => {
      if (!ok) violations.push(`${l.path} = ${JSON.stringify(l.value)} — law: ${law}`);
    };
    const unit = (v: string) => /(?:px|rem|em|ms|s|%)$/.exec(v)?.[0];
    for (const l of leaves) {
      const k = l.key;
      if (/^--space-\d+$/.test(k)) {
        check(l, k === '--space-0' ? NUM_RE.test(l.value) : DIM_RE.test(l.value) && unit(l.value) === 'rem', 'space scales in rem (--space-0 unitless)');
      } else if (/^--radius-/.test(k)) {
        check(l, DIM_RE.test(l.value) && unit(l.value) === 'px', 'radius scales in px');
      } else if (/^--(control|field)-/.test(k) || /-gap$/.test(k)) {
        check(l, DIM_RE.test(l.value) && unit(l.value) === 'rem', 'control/field/gap scales in rem');
      } else if (/^--dur-/.test(k)) {
        check(l, DIM_RE.test(l.value) && (unit(l.value) === 'ms' || unit(l.value) === 's'), 'durations carry ms/s');
      } else if (TYPE_SCALE_RE.test(k)) {
        check(l, (DIM_RE.test(l.value) && unit(l.value) === 'rem') || CLAMP_RE.test(l.value), 'text scale is rem or clamp()');
      } else if (/^--tracking-/.test(k)) {
        check(l, (DIM_RE.test(l.value) && unit(l.value) === 'em') || NUM_RE.test(l.value), 'tracking is em or unitless');
      } else if (/^--leading-/.test(k)) {
        check(l, NUM_RE.test(l.value), 'leading is a unitless ratio');
      }
    }
    expect(violations, `role-unit violations: ${violations.join(' | ')}`).toEqual([]);
    // Non-vacuity: roles were actually exercised.
    const exercised = leaves.filter((l) =>
      /^--space-\d+$/.test(l.key) || /^--radius-/.test(l.key) || /^--(control|field)-/.test(l.key) ||
      /-gap$/.test(l.key) || /^--dur-/.test(l.key) || TYPE_SCALE_RE.test(l.key) ||
      /^--tracking-/.test(l.key) || /^--leading-/.test(l.key)).length;
    expect(exercised).toBe(250);
  });

  it('artifact hygiene: trimmed, separator-free, paren-balanced, single-spaced', () => {
    const bad: string[] = [];
    for (const l of leaves) {
      const v = l.value;
      if (v !== v.trim() || v.includes('\n') || v.includes('\t') || v.includes('  ') ||
          v.includes(';') || v.includes('{') || v.includes('}')) bad.push(l.path);
      let bal = 0;
      for (const ch of v) {
        if (ch === '(') bal++;
        if (ch === ')') bal--;
        if (bal < 0) break;
      }
      if (bal !== 0) bad.push(`${l.path} (unbalanced parens)`);
    }
    expect(bad, `hygiene violations: ${bad.join(' | ')}`).toEqual([]);
  });

  it('the runtime export equals the artifact per theme (census governs shipped bytes)', () => {
    for (const t of THEMES) {
      expect(
        resolveTheme(t),
        `resolveTheme('${t}') drifts from tokens.generated.json`,
      ).toEqual(artifact.themes?.[t] ?? {});
    }
  });

  it('the classifier itself has teeth (negative controls)', () => {
    expect(classifyTokenValue('#FFE')).toBeNull(); // uppercase hex
    expect(classifyTokenValue('rgba(1,2,3, 0.50)')).toBeNull(); // missing space after comma
    expect(classifyTokenValue('rgba(1, 2, 3')).toBeNull(); // unbalanced
    expect(classifyTokenValue('12pxx')).toBeNull(); // malformed unit
    expect(classifyTokenValue('0 1px 2px rgb(0, 0, 0)')).toBeNull(); // rgb not in the law
    expect(classifyTokenValue('')).toBeNull();
    expect(classifyTokenValue('clamp(1rem, calc(1px + 1vw), 3rem)')).toBeNull(); // nested parens
    expect(classifyTokenValue('clamp(1rem, 2vw, 3rem)')).toBe('clamp');
    expect(classifyTokenValue('0 0 0 1px rgba(245, 165, 36, 0.35), 0 10px 36px -8px rgba(245, 165, 36, 0.40)')).toBe('shadow');
    expect(classifyTokenValue("'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace")).toBe('stack');
  });
});

// ---------------------------------------------------------------------------
// S-tokens-13 / phlix-tokens-034 — the alias table.
//
// The finding lists 29 names as "genuinely dead". The disk census refutes
// part of that claim (classes C/D/E below): the amber ramp endpoints and the
// space steps are composed DYNAMICALLY — phlix-ui/src/dev/swatches.html
// iterates var(--amber-${n}) across 50..950 — the legacy --color-bg/-text
// pair is what index.css body paint and un-migrated consumers actually read,
// and --shadow-md/-lg carry live cross-consumer references. NOTHING is pruned
// in this step: S-tokens-14 owns the consumer-reference gate, and until it
// lands the DOCUMENTED_KEEP roster below turns any silent deletion into a red
// test (the artifact census rotates too — deletion is loudly re-blessed or
// refused).
//
// Two names phlix-tokens-003 verified as no-fallback phantom references DO
// have a true one-step target, and join the alias set here: --color-muted →
// --text-muted, --surface-1 → --surface-2. Declared inside EVERY theme block
// on the same per-subtree discipline the legacy cohort already follows, with
// --surface-1 deliberately aliasing the --surface-2 step: the elevation ladder
// is surface/-2/-3, there is no -1 tier to point at.
// ---------------------------------------------------------------------------

describe('alias table (S-tokens-13 / phlix-tokens-034)', () => {
	const NEAR_MISS: Array<[string, string]> = [
		['--color-muted', '--text-muted'],
		['--surface-1', '--surface-2'],
	];

	it.each(NEAR_MISS)(
		'%s is a pure var(--canonical) alias declared once per theme block',
		(alias, canonical) => {
			const re = new RegExp(`^\\s*${alias}:\\s*var\\(${canonical}\\);\\s*$`, 'gm');
			const hits = COLORS_CSS_STRIPPED.match(re) ?? [];
			// Three blocks: `:root,[data-theme='nocturne']`, daylight, midnight.
			expect(hits, `${alias} must be declared exactly once per theme block`).toHaveLength(3);
		},
	);

	it.each(THEMES)(
		'resolveTheme(%s) resolves both near-miss aliases to their concrete canonical hex',
		(theme) => {
			// Widened (S-tokens-003): NEAR_MISS aliases are plain strings.
			const resolved: Record<string, string> = resolveTheme(theme);
			for (const [alias, canonical] of NEAR_MISS) {
				expect(resolved[alias], `${theme}: ${alias} missing`).toBeDefined();
				expect(resolved[alias]).toBe(resolved[canonical]);
				expect(resolved[alias]).toMatch(/^#[0-9a-f]{6}$/); // resolved, not a leaked var()
			}
		},
	);

	it('every --color-* declaration in colors.css is a pure var() alias (cohort purity law)', () => {
		const decls = [...COLORS_CSS_STRIPPED.matchAll(/^\s*(--color-[a-z0-9-]+):\s*([^;]+);/gm)];
		expect(decls.length).toBeGreaterThan(0); // census cannot hide behind an empty filter
		const impure = decls
			.map((m) => [m[1] ?? '', (m[2] ?? '').trim()] as const)
			.filter(([, value]) => !/^var\(--[a-z0-9-]+\)$/.test(value))
			.map(([prop, value]) => `${prop}: ${value}`);
		expect(impure, `non-alias --color-* bodies: ${impure.join(' | ')}`).toEqual([]);
	});

	// Keep-classes. A = dead legacy aliases kept for un-migrated components
	// (deletion needs the S-tokens-14 consumer-reference gate first, and the
	// plan explicitly sequences it that way). B = ramp/scale completeness
	// steps (dynamically composed names; pinning a literal for each would
	// misstate how they are consumed). C = finding false-positives — the disk
	// census found real consumers. D = shadow-ladder endpoints kept so the
	// xs→2xl scale stays whole. E = density/motion/typography names the
	// finding lists but that live OUTSIDE this step's lock set (they are
	// single-declaration :root tokens with consumers or ladder duty).
	const DOCUMENTED_KEEP: Array<[string, string]> = [
		// A — dead legacy aliases (colors.css): kept until S-tokens-14 adjudicates consumers.
		['--color-primary', 'A'], ['--color-primary-hover', 'A'], ['--color-primary-active', 'A'],
		['--color-surface-hover', 'A'], ['--color-surface-elevated', 'A'], ['--color-surface-active', 'A'],
		['--color-text-subtle', 'A'], ['--color-border-subtle', 'A'],
		['--color-error-bg', 'A'], ['--color-success-bg', 'A'], ['--color-warning-bg', 'A'], ['--color-info-bg', 'A'],
		// B — ramp/scale completeness.
		['--amber-50', 'B'], ['--amber-100', 'B'], ['--amber-950', 'B'],
		['--space-0', 'B'], ['--space-24', 'B'],
		// C — finding false-positives (real consumers on disk).
		['--amber-800', 'C'], ['--space-20', 'C'],
		['--color-bg', 'C'], ['--color-surface', 'C'], ['--color-text', 'C'],
		['--color-text-secondary', 'C'], ['--color-text-muted', 'C'], ['--color-border', 'C'],
		['--shadow-md', 'C'], ['--shadow-lg', 'C'],
		// D — shadow ladder endpoints (scale completeness).
		['--shadow-xs', 'D'], ['--shadow-sm', 'D'], ['--shadow-xl', 'D'], ['--shadow-2xl', 'D'],
		// E — outside this step's lock set (density/motion/typography).
		['--control-gap', 'E'], ['--field-pad-y', 'E'], ['--stack-gap', 'E'],
		['--ease-in', 'E'], ['--fw-regular', 'E'], ['--text-hero', 'E'], ['--tracking-normal', 'E'],
	];

	it('the DOCUMENTED_KEEP roster covers the finding cohort exactly once (38 names)', () => {
		const names = DOCUMENTED_KEEP.map(([name]) => name);
		expect(new Set(names).size).toBe(38);
		expect(names.filter((n) => !/^--[a-z0-9-]+$/.test(n))).toEqual([]); // all parse as custom props
	});

	it.each(THEMES)(
		'resolveTheme(%s) carries every DOCUMENTED_KEEP name defined and concrete (deletion trips here)',
		(theme) => {
			// Widened (S-tokens-003): the roster names are plain strings, and
			// this pin deliberately probes for ABSENT keys at runtime.
			const resolved: Record<string, string | undefined> = resolveTheme(theme);
			const missing = DOCUMENTED_KEEP.filter(([name]) => resolved[name] === undefined).map(([name]) => name);
			expect(missing, `pruned without re-bless: ${missing.join(' | ')}`).toEqual([]);
			const leaked = DOCUMENTED_KEEP.filter(([name]) => String(resolved[name]).includes('var(')).map(([name]) => name);
			expect(leaked, `unresolved var() bodies: ${leaked.join(' | ')}`).toEqual([]);
		},
	);
});
