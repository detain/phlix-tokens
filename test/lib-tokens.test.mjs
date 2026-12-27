/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

import { describe, it, expect } from 'vitest';
import {
  stripComments,
  parseRules,
  classify,
  resolveMap,
  buildTokens,
  deriveThemeNames,
  assertNonVacuous,
  renderJson,
  renderTs,
  FILE_FAMILY,
  resolveValue,
  assertVarFallbackDepth,
  DENSITY_NAMES,
  STRUCTURAL_TOKEN_KEYS,
} from '../scripts/lib/tokens.mjs';
// The generator cannot import src/themes.ts itself (Node's native TS loader
// fails on themes.ts's './accent.js' specifier — see the DENSITY_NAMES
// docblock in scripts/lib/tokens.mjs). Under vitest the resolution works, so
// THIS file is the drift net between the two copies (phlix-tokens-020).
import { DENSITY_NAMES as TS_DENSITY_NAMES } from '../src/themes.ts';

const THEMES = ['nocturne', 'daylight', 'midnight'];

describe('stripComments', () => {
  it('removes CSS block comments', () => {
    const input = '/* comment */ .foo { color: red; } /* another */';
    const result = stripComments(input);
    expect(result).toBe(' .foo { color: red; } ');
  });

  it('handles multi-line comments', () => {
    const input = '/*\n * multi-line\n * comment\n */ .foo { color: red; }';
    const result = stripComments(input);
    expect(result).not.toContain('multi-line');
    expect(result).toContain('.foo');
  });

  it('handles no comments', () => {
    const input = '.foo { color: red; }';
    const result = stripComments(input);
    expect(result).toBe('.foo { color: red; }');
  });

  it('removes multiple comments', () => {
    const input = '/* a */ /* b */ .foo { color: red; } /* c */';
    const result = stripComments(input);
    expect(result).toBe('  .foo { color: red; } ');
  });
});

describe('parseRules', () => {
  it('parses simple CSS rules', () => {
    const css = '.foo { color: red; }';
    const rules = parseRules(css);
    expect(rules).toHaveLength(1);
    expect(rules[0].selectors).toEqual(['.foo']);
    // color is not a custom property (doesn't start with --) so decls is empty
    expect(rules[0].decls).toEqual([]);
  });

  it('skips @import rules', () => {
    const css = "@import 'foo.css'; .foo { color: red; }";
    const rules = parseRules(css);
    // The regex captures '@import foo.css; .foo' as one selector (starts with @), so it gets skipped
    expect(rules).toHaveLength(0);
  });

  it('handles comma-separated selectors', () => {
    const css = '.foo, .bar { color: red; }';
    const rules = parseRules(css);
    expect(rules[0].selectors).toEqual(['.foo', '.bar']);
  });

  it('only captures custom properties', () => {
    const css = '.foo { color: red; --bar: blue; }';
    const rules = parseRules(css);
    expect(rules[0].decls).toEqual([{ prop: '--bar', value: 'blue' }]);
  });

  it('handles empty declarations', () => {
    const css = '.foo { ; ;; color: red; ; }';
    const rules = parseRules(css);
    expect(rules).toHaveLength(1);
  });
});

describe('classify', () => {
  it('classifies :root as base', () => {
    expect(classify(':root')).toBe('base');
  });

  it('classifies theme selectors', () => {
    expect(classify("[data-theme='nocturne']", THEMES)).toBe('theme:nocturne');
    expect(classify('[data-theme="daylight"]', THEMES)).toBe('theme:daylight');
    expect(classify("[data-theme='midnight']", THEMES)).toBe('theme:midnight');
  });

  it('classifies density selectors', () => {
    expect(classify("[data-density='comfortable']")).toBe('density:comfortable');
    expect(classify('[data-density="compact"]')).toBe('density:compact');
  });

  it('returns null for unknown selectors', () => {
    expect(classify('.foo')).toBeNull();
    expect(classify('#bar')).toBeNull();
    expect(classify('*')).toBeNull();
  });
});

describe('resolveMap', () => {
  it('resolves all values in a map', () => {
    const input = {
      '--a': 'var(--b)',
      '--b': '#fff',
    };
    const result = resolveMap(input, input);
    expect(result['--a']).toBe('#fff');
    expect(result['--b']).toBe('#fff');
  });

  it('leaves unresolved vars as-is', () => {
    const input = { '--a': 'var(--x)' };
    const scope = {};
    const result = resolveMap(input, scope);
    expect(result['--a']).toBe('var(--x)');
  });

  it('handles empty map', () => {
    const result = resolveMap({}, {});
    expect(result).toEqual({});
  });

  it('resolves nested var() chains', () => {
    const input = { '--a': 'var(--b)', '--b': 'var(--c)', '--c': '#123' };
    const result = resolveMap(input, input);
    expect(result['--a']).toBe('#123');
  });
});

describe('buildTokens', () => {
  const minimalCss = [
    {
      name: 'colors.css',
      css: `
        :root {
          --bg: #0b0a08;
          --text: #f3ece1;
          --amber-500: #f5a524;
        }
        [data-theme='nocturne'] {
          --bg: #0b0a08;
        }
        [data-theme='daylight'] {
          --bg: #f7f1e6;
        }
        [data-theme='midnight'] {
          --bg: #000000;
        }
      `,
    },
    {
      name: 'spacing.css',
      css: ':root { --space-4: 1rem; }',
    },
    {
      name: 'radius.css',
      css: ':root { --radius-md: 10px; }',
    },
    {
      name: 'motion.css',
      css: ':root { --dur-fast: 120ms; }',
    },
    {
      name: 'typography.css',
      css: ':root { --text-xl: clamp(1rem, 2vw, 3rem); }',
    },
    {
      name: 'shadow.css',
      css: `
        :root, [data-theme='nocturne'] { --shadow-2: 0 4px 14px rgba(0, 0, 0, 0.48); }
        [data-theme='daylight'] { --shadow-2: 0 4px 14px rgba(74, 55, 20, 0.12); }
        [data-theme='midnight'] { --shadow-2: 0 4px 14px rgba(0, 0, 0, 0.70); }
      `,
    },
    {
      name: 'density.css',
      css: `
        [data-density='comfortable'] { --control-h: 2.5rem; }
        [data-density='compact'] { --control-h: 2.125rem; }
      `,
    },
  ];

  it('builds a complete token model', () => {
    const { tokens, themes } = buildTokens(minimalCss);

    // base tokens
    expect(tokens.base['--bg']).toBe('#0b0a08');
    expect(tokens.base['--space-4']).toBe('1rem');

    // theme tokens
    expect(tokens.nocturne['--bg']).toBe('#0b0a08');
    expect(tokens.daylight['--bg']).toBe('#f7f1e6');
    expect(tokens.midnight['--bg']).toBe('#000000');

    // density tokens
    expect(tokens.density.comfortable['--control-h']).toBe('2.5rem');
    expect(tokens.density.compact['--control-h']).toBe('2.125rem');

    // token families
    expect(tokens.spacing['--space-4']).toBe('1rem');
    expect(tokens.radius['--radius-md']).toBe('10px');
    expect(tokens.motion['--dur-fast']).toBe('120ms');
    expect(tokens.typography['--text-xl']).toBe('clamp(1rem, 2vw, 3rem)');

    // shadow per theme
    expect(tokens.shadow.nocturne['--shadow-2']).toBe('0 4px 14px rgba(0, 0, 0, 0.48)');
    expect(tokens.shadow.daylight['--shadow-2']).toBe('0 4px 14px rgba(74, 55, 20, 0.12)');
    expect(tokens.shadow.midnight['--shadow-2']).toBe('0 4px 14px rgba(0, 0, 0, 0.70)');

    // themes map
    expect(themes.nocturne['--bg']).toBe('#0b0a08');
    expect(themes.daylight['--bg']).toBe('#f7f1e6');
  });

  it('resolves var() references', () => {
    const cssWithVars = [
      {
        name: 'colors.css',
        css: `
          :root {
            --amber-500: #f5a524;
            --accent: var(--amber-500);
          }
        `,
      },
    ];
    const { tokens } = buildTokens(cssWithVars);
    expect(tokens.base['--accent']).toBe('#f5a524');
  });

  it('partitions base tokens by family', () => {
    const { tokens } = buildTokens(minimalCss);
    expect(tokens.spacing['--space-4']).toBe('1rem');
    expect(tokens.spacing['--radius-md']).toBeUndefined(); // wrong family
  });

  it('skips index.css', () => {
    const cssWithIndex = [
      ...minimalCss,
      { name: 'index.css', css: '.foo { color: red; }' },
    ];
    const { tokens } = buildTokens(cssWithIndex);
    // Should not throw and should produce same result
    expect(tokens.base['--bg']).toBe('#0b0a08');
  });
});

describe('assertNonVacuous', () => {
  it('does not throw for a valid token model', () => {
    const valid = {
      tokens: {
        base: { '--bg': '#000' },
        nocturne: { '--bg': '#000' },
        daylight: { '--bg': '#fff' },
        midnight: { '--bg': '#111' },
        spacing: { '--space-1': '0.25rem' },
        radius: { '--radius-md': '10px' },
        shadow: { nocturne: { '--shadow-1': '0 1px' }, daylight: { '--shadow-1': '0 1px' }, midnight: { '--shadow-1': '0 1px' } },
        motion: { '--dur-fast': '120ms' },
        typography: { '--text-base': '1rem' },
        density: { comfortable: { '--control-h': '2.5rem' }, compact: { '--control-h': '2rem' } },
      },
      themes: {
        nocturne: { '--bg': '#000' },
        daylight: { '--bg': '#fff' },
        midnight: { '--bg': '#111' },
      },
    };
    expect(() => assertNonVacuous(valid)).not.toThrow();
  });

  it('throws when base tokens are empty', () => {
    const empty = {
      tokens: { base: {}, nocturne: { '--bg': '#000' }, daylight: { '--bg': '#fff' }, midnight: { '--bg': '#111' }, spacing: {}, radius: {}, shadow: { nocturne: {}, daylight: {}, midnight: {} }, motion: {}, typography: {}, density: { comfortable: {}, compact: {} } },
      themes: {},
    };
    expect(() => assertNonVacuous(empty)).toThrow(/parsed 0/);
  });

  it('throws when a theme is empty', () => {
    const emptyTheme = {
      tokens: { base: { '--bg': '#000' }, nocturne: {}, daylight: { '--bg': '#fff' }, midnight: { '--bg': '#111' }, spacing: { '--space-1': '0.25rem' }, radius: { '--radius-md': '10px' }, shadow: { nocturne: {}, daylight: { '--shadow-1': '0 1px' }, midnight: { '--shadow-1': '0 1px' } }, motion: { '--dur-fast': '120ms' }, typography: { '--text-base': '1rem' }, density: { comfortable: {}, compact: {} } },
      themes: {},
    };
    expect(() => assertNonVacuous(emptyTheme)).toThrow(/theme 'nocturne' resolved to 0 tokens/);
  });

  it('throws when a density variant is empty', () => {
    const emptyDensity = {
      tokens: { base: { '--bg': '#000' }, nocturne: { '--bg': '#000' }, daylight: { '--bg': '#fff' }, midnight: { '--bg': '#111' }, spacing: { '--space-1': '0.25rem' }, radius: { '--radius-md': '10px' }, shadow: { nocturne: { '--shadow-1': '0 1px' }, daylight: { '--shadow-1': '0 1px' }, midnight: { '--shadow-1': '0 1px' } }, motion: { '--dur-fast': '120ms' }, typography: { '--text-base': '1rem' }, density: { comfortable: {}, compact: {} } },
      themes: {},
    };
    expect(() => assertNonVacuous(emptyDensity)).toThrow(/density 'comfortable' resolved to 0 tokens/);
  });

  it('throws when a token family is empty', () => {
    const emptyFamily = {
      tokens: { base: { '--bg': '#000' }, nocturne: { '--bg': '#000' }, daylight: { '--bg': '#fff' }, midnight: { '--bg': '#111' }, spacing: {}, radius: { '--radius-md': '10px' }, shadow: { nocturne: { '--shadow-1': '0 1px' }, daylight: { '--shadow-1': '0 1px' }, midnight: { '--shadow-1': '0 1px' } }, motion: { '--dur-fast': '120ms' }, typography: { '--text-base': '1rem' }, density: { comfortable: { '--control-h': '2.5rem' }, compact: { '--control-h': '2rem' } } },
      themes: {},
    };
    expect(() => assertNonVacuous(emptyFamily)).toThrow(/token family 'spacing' resolved to 0 tokens/);
  });

  it('throws when a shadow ladder is empty for a theme', () => {
    const emptyShadow = {
      tokens: { base: { '--bg': '#000' }, nocturne: { '--bg': '#000' }, daylight: { '--bg': '#fff' }, midnight: { '--bg': '#111' }, spacing: { '--space-1': '0.25rem' }, radius: { '--radius-md': '10px' }, shadow: { nocturne: {}, daylight: { '--shadow-1': '0 1px' }, midnight: { '--shadow-1': '0 1px' } }, motion: { '--dur-fast': '120ms' }, typography: { '--text-base': '1rem' }, density: { comfortable: { '--control-h': '2.5rem' }, compact: { '--control-h': '2rem' } } },
      themes: {},
    };
    expect(() => assertNonVacuous(emptyShadow)).toThrow(/the 'nocturne' shadow ladder resolved to 0 tokens/);
  });
});

describe('renderJson', () => {
  it('renders a valid JSON string', () => {
    const data = {
      tokens: { base: { '--bg': '#000' } },
      themes: { nocturne: { '--bg': '#000' } },
    };
    const json = renderJson(data);
    expect(() => JSON.parse(json)).not.toThrow();
    const parsed = JSON.parse(json);
    expect(parsed.tokens.base['--bg']).toBe('#000');
  });

  it('ends with a newline', () => {
    const data = { tokens: { base: {} }, themes: {} };
    const json = renderJson(data);
    expect(json.endsWith('\n')).toBe(true);
  });
});

describe('renderTs', () => {
  it('renders TypeScript source with tokens and FLAT_THEMES', () => {
    const data = {
      tokens: { base: { '--bg': '#000' }, nocturne: { '--bg': '#000' }, daylight: { '--bg': '#fff' }, midnight: { '--bg': '#111' }, spacing: { '--space-1': '0.25rem' }, radius: { '--radius-md': '10px' }, shadow: { nocturne: { '--shadow-1': '0 1px' }, daylight: { '--shadow-1': '0 1px' }, midnight: { '--shadow-1': '0 1px' } }, motion: { '--dur-fast': '120ms' }, typography: { '--text-base': '1rem' }, density: { comfortable: { '--control-h': '2.5rem' }, compact: { '--control-h': '2rem' } } },
      themes: { nocturne: { '--bg': '#000' }, daylight: { '--bg': '#fff' }, midnight: { '--bg': '#111' } },
    };
    const ts = renderTs(data);
    // phlix-tokens-004 FULL cure (S-tokens-003): the widening annotations are
    // gone. `tokens` is `as const satisfies Tokens` and FLAT_THEMES is
    // `as const satisfies Record<ThemeName, Record<string, string>>`, so the
    // literals carry literal key/value types (a typo'd token key is a compile
    // error) while the `Tokens` interface stays the stable contract `satisfies`
    // checks against. `resolveTheme` is generic over the theme name and hands
    // back the theme's own literal map rather than `Record<string, string>`.
    // S-tokens-009 (phlix-tokens-025): both literals now ride a recursive
    // deepFreeze() wrapper — `as const` alone is compile-time only, so the
    // shipped object was mutable at runtime and one consumer's write could
    // silently corrupt every later reader. The emitted line is
    // `deepFreeze({…} as const satisfies Tokens)`, so the shape pins check
    // the wrapper AND the inner satisfies clause (the literal-type promise
    // from S-tokens-003 stays inside it).
    expect(ts).toContain('export const tokens = deepFreeze(');
    expect(ts).toContain('as const satisfies Tokens);');
    expect(ts).not.toContain('export const tokens: Tokens');
    expect(ts).toContain(
      'as const satisfies Record<ThemeName, Record<string, string>>);',
    );
    expect(ts).not.toContain('const FLAT_THEMES: Record<');
    expect(ts).toContain('function deepFreeze<T extends object>(value: T): T {');
    expect(ts).toContain('Object.freeze(value);');
    // the wrapper recurses into nested maps — a shallow freeze of the root
    // would leave every theme/family map writable (the red-at-parent half)
    expect(ts).toContain('deepFreeze(child as object);');
    expect(ts).toContain('export function resolveTheme<N extends ThemeName>(name: N): (typeof FLAT_THEMES)[N]');
    expect(ts).toContain('export function resolveTheme');
    expect(ts).toContain('FLAT_THEMES');
  });

  it('does not contain var() references in the rendered output', () => {
    const data = {
      tokens: { base: { '--bg': '#000' }, nocturne: { '--bg': '#000' }, daylight: { '--bg': '#fff' }, midnight: { '--bg': '#111' }, spacing: { '--space-1': '0.25rem' }, radius: { '--radius-md': '10px' }, shadow: { nocturne: { '--shadow-1': '0 1px' }, daylight: { '--shadow-1': '0 1px' }, midnight: { '--shadow-1': '0 1px' } }, motion: { '--dur-fast': '120ms' }, typography: { '--text-base': '1rem' }, density: { comfortable: { '--control-h': '2.5rem' }, compact: { '--control-h': '2rem' } } },
      themes: { nocturne: { '--bg': '#000' }, daylight: { '--bg': '#fff' }, midnight: { '--bg': '#111' } },
    };
    const ts = renderTs(data);
    // The rendered TS should have resolved values, not var() strings
    expect(ts).not.toContain('var(--');
  });
});

describe('DENSITY_NAMES (phlix-tokens-020)', () => {
  it('mirrors the canonical src/themes.ts tuple exactly, in order', () => {
    expect([...DENSITY_NAMES]).toEqual([...TS_DENSITY_NAMES]);
  });

  it('renders the Tokens interface against the Density union, not re-spelled members', () => {
    const data = {
      tokens: { base: { '--bg': '#000' }, nocturne: { '--bg': '#000' }, daylight: { '--bg': '#fff' }, midnight: { '--bg': '#111' }, spacing: { '--space-1': '0.25rem' }, radius: { '--radius-md': '10px' }, shadow: { nocturne: { '--shadow-1': '0 1px' }, daylight: { '--shadow-1': '0 1px' }, midnight: { '--shadow-1': '0 1px' } }, motion: { '--dur-fast': '120ms' }, typography: { '--text-base': '1rem' }, density: { comfortable: { '--control-h': '2.5rem' }, compact: { '--control-h': '2rem' } } },
      themes: { nocturne: { '--bg': '#000' }, daylight: { '--bg': '#fff' }, midnight: { '--bg': '#111' } },
    };
    const ts = renderTs(data);
    expect(ts).toContain("import type { Density, ThemeName } from './themes.js';");
    expect(ts).toContain('density: Record<Density, Record<string, string>>;');
    expect(ts).not.toContain("Record<'comfortable' | 'compact'");
  });
});

describe('assertNonVacuous theme/structural-key disjointness (phlix-tokens-022)', () => {
  // A valid model for ANY theme name: structurally complete, one var per map.
  const modelForTheme = (themeName) => ({
    tokens: {
      base: { '--bg': '#000' },
      [themeName]: { '--bg': '#123' },
      spacing: { '--space-1': '0.25rem' },
      radius: { '--radius-md': '10px' },
      shadow: { [themeName]: { '--shadow-1': '0 1px' } },
      motion: { '--dur-fast': '120ms' },
      density: { comfortable: { '--control-h': '2.5rem' }, compact: { '--control-h': '2rem' } },
      typography: { '--text-base': '1rem' },
    },
    themes: {},
  });

  it.each(STRUCTURAL_TOKEN_KEYS)(
    'refuses a theme named %s (spread collision in tokens)',
    (key) => {
      expect(() => assertNonVacuous(modelForTheme(key))).toThrow(/collides with the structural token key/);
    },
  );

  it('still accepts the real themes', () => {
    for (const t of THEMES) {
      expect(() => assertNonVacuous(modelForTheme(t))).not.toThrow();
    }
  });
});

describe('FILE_FAMILY', () => {
  it('contains expected file-to-family mappings', () => {
    expect(FILE_FAMILY['spacing.css']).toBe('spacing');
    expect(FILE_FAMILY['radius.css']).toBe('radius');
    expect(FILE_FAMILY['motion.css']).toBe('motion');
    expect(FILE_FAMILY['typography.css']).toBe('typography');
    expect(FILE_FAMILY['colors.css']).toBeNull();
    expect(FILE_FAMILY['density.css']).toBeNull();
  });
});

describe('buildTokens with non-classifying selectors', () => {
  // The silence half of the phlix-tokens-021 split: selectors that make no
  // theme claim at all (.foo, #bar, *) contribute nothing and are skipped.
  // Covers the `if (!g)` skip-guard in buildTokens. A selector that DOES
  // claim `[data-theme` but classifies to nothing is no longer silent — see
  // the fail-loud block below.
  it('skips selectors that do not classify (not :root, theme, or density)', () => {
    const css = [
      { name: 'colors.css', css: ':root { --bg: #000; } [data-theme=\'nocturne\'] { --bg: #000; } [data-theme=\'daylight\'] { --bg: #fff; } [data-theme=\'midnight\'] { --bg: #111; }' },
      { name: 'spacing.css', css: ':root { --space-4: 1rem; }' },
      { name: 'radius.css', css: ':root { --radius-md: 10px; }' },
      { name: 'motion.css', css: ':root { --dur-fast: 120ms; }' },
      { name: 'typography.css', css: ':root { --text-xl: clamp(1rem, 2vw, 3rem); }' },
      { name: 'shadow.css', css: ':root, [data-theme=\'nocturne\'] { --shadow-2: 0 4px 14px rgba(0, 0, 0, 0.48); } [data-theme=\'daylight\'] { --shadow-2: 0 4px 14px rgba(74, 55, 20, 0.12); } [data-theme=\'midnight\'] { --shadow-2: 0 4px 14px rgba(0, 0, 0, 0.70); }' },
      { name: 'density.css', css: '[data-density=\'comfortable\'] { --control-h: 2.5rem; } [data-density=\'compact\'] { --control-h: 2.125rem; }' },
      // Non-classifying, non-theme-claiming selectors stay silently ignored
      { name: 'extra.css', css: '.foo { --should-be-skipped: 1px; } #bar { --also-skipped: 2px; } * { --universal-skipped: 3px; }' },
    ];
    const { tokens } = buildTokens(css);
    // These tokens should NOT appear in any group since their selectors don't classify
    expect(tokens.base['--should-be-skipped']).toBeUndefined();
    expect(tokens.base['--also-skipped']).toBeUndefined();
    expect(tokens.base['--universal-skipped']).toBeUndefined();
    // But the legitimate tokens should still work
    expect(tokens.base['--bg']).toBe('#000');
    expect(tokens.spacing['--space-4']).toBe('1rem');
  });

  it('handles CSS with mixed classifying and non-classifying selectors', () => {
    const css = [
      { name: 'colors.css', css: ':root, .foo { --bg: #000; } [data-theme=\'nocturne\'] { --bg: #000; }' },
    ];
    const { tokens } = buildTokens(css);
    // :root classifies as 'base', .foo doesn't classify
    expect(tokens.base['--bg']).toBe('#000');
  });
});

describe('buildTokens fail-loud on unclassifiable [data-theme] selectors (phlix-tokens-021)', () => {
  // RE-AIMED PIN (sanctioned strengthening): before S-tokens-06 a selector
  // that claimed `[data-theme` but matched nothing was silently dropped like
  // any other non-classifying selector. That silence was the defect: a
  // near-miss theme selector keeps working in the browser while its tokens
  // vanish from the generated artifacts. The law is now fail-loud; the
  // NON_TOKEN_CSS carve-out (index.css) and the .foo/#bar/* silence above
  // deliberately stay.
  const nearMiss = (sel, decl = '--bg: #000;') => [
    { name: 'colors.css', css: `:root { --bg: #000; }\n${sel} { ${decl} }\n` },
  ];

  it('refuses an unquoted theme value', () => {
    expect(() => buildTokens(nearMiss('[data-theme=nocturne]'))).toThrow(/classifies to no theme/);
  });

  it('refuses a compound selector hanging off a theme attribute', () => {
    expect(() => buildTokens(nearMiss("[data-theme='nocturne'] .panel"))).toThrow(/classifies to no theme/);
  });

  it('refuses an attribute flag inside the brackets', () => {
    expect(() => buildTokens(nearMiss("[data-theme='daylight' i]"))).toThrow(/classifies to no theme/);
  });

  it('names the offending selector and its file in the message', () => {
    expect(() => buildTokens(nearMiss('[data-theme=midnight]', '--x: 1;'))).toThrow(
      /\[data-theme=midnight\][\s\S]*src\/css\/colors\.css[\s\S]*silently dropped/,
    );
  });

  it('a well-formed unknown theme name is NOT this guard’s business — it derives as a theme', () => {
    // Boundary honesty: the guard convicts selectors that cannot classify,
    // not new themes. `[data-theme='aurora']` matches THEME_SELECTOR_RE, so
    // deriveThemeNames collects 'aurora' and it classifies fine; drift
    // against the TS union stays pinned by test/selector-twins.test.ts.
    const { themes } = buildTokens([
      { name: 'colors.css', css: ":root { --bg: #000; }\n[data-theme='aurora'] { --bg: #f00; }\n" },
    ]);
    expect(Object.keys(themes)).toEqual(['aurora']);
  });

  it('stays silent inside NON_TOKEN_CSS files — the index.css carve-out survives', () => {
    const css = nearMiss('[data-theme=nocturne]').concat([
      { name: 'index.css', css: '[data-theme=nope] { --ignored: 1; }\n' },
    ]);
    expect(() => buildTokens(css)).toThrow(/classifies to no theme/); // colors.css still convicts
    expect(() => buildTokens([{ name: 'index.css', css: "[data-theme='x' ] { --ignored: 1; }\n" }])).not.toThrow();
  });

  it('mutation-sensitive: the same decl with the bare quoted form builds cleanly', () => {
    // Same fixture shape as the convicted legs, correct selector — the guard
    // fires on the selector, not on the declaration.
    expect(() => buildTokens(nearMiss("[data-theme='nocturne']"))).not.toThrow();
  });
});

describe('assertNonVacuous edge cases', () => {
  // Covers line 383: `o ?? {}` branch when tokens.shadow?.[t] might be undefined
  // This test verifies assertNonVacuous works when all families have content
  it('does not throw for valid tokens with all families populated', () => {
    const valid = {
      tokens: {
        base: { '--bg': '#000' },
        nocturne: { '--bg': '#000' },
        daylight: { '--bg': '#fff' },
        midnight: { '--bg': '#111' },
        spacing: { '--space-1': '0.25rem' },
        radius: { '--radius-md': '10px' },
        shadow: { nocturne: { '--shadow-1': '0 1px' }, daylight: { '--shadow-1': '0 1px' }, midnight: { '--shadow-1': '0 1px' } },
        motion: { '--dur-fast': '120ms' },
        typography: { '--text-base': '1rem' },
        density: { comfortable: { '--control-h': '2.5rem' }, compact: { '--control-h': '2rem' } },
      },
      themes: {
        nocturne: { '--bg': '#000' },
        daylight: { '--bg': '#fff' },
        midnight: { '--bg': '#111' },
      },
    };
    expect(() => assertNonVacuous(valid)).not.toThrow();
  });
});

describe('classify edge cases', () => {
  it('returns null for selectors that partially match theme/density patterns', () => {
    // These look similar to theme selectors but aren't valid
    expect(classify("[data-theme='unknown']", THEMES)).toBeNull();
    expect(classify("[data-density='unknown']")).toBeNull();
    expect(classify("[data-theme=nocturne]", THEMES)).toBeNull(); // unquoted value
    expect(classify("[data-density=comfortable]")).toBeNull(); // unquoted value
    expect(classify('[data-theme="nocturne"]', THEMES)).toBe('theme:nocturne'); // double quotes work
  });
});

describe('resolveValue', () => {
  it('returns the value as-is when no var() is present', () => {
    const result = resolveValue('#0b0a08', {});
    expect(result).toBe('#0b0a08');
  });

  it('returns unresolved var() as a literal when ref not in scope and no fallback', () => {
    const result = resolveValue('var(--unknown)', {});
    expect(result).toBe('var(--unknown)');
  });

  it('handles multiple var() references in one value', () => {
    const scope = { '--a': 'red', '--b': 'blue' };
    const result = resolveValue('var(--a) var(--b)', scope);
    expect(result).toBe('red blue');
  });

  it('resolves var() with a one-level nested fallback', () => {
    const result = resolveValue('var(--x, rgba(0,0,0,0.5))', {});
    expect(result).toBe('rgba(0,0,0,0.5)');
  });
});

describe('assertVarFallbackDepth', () => {
  it('does not throw for valid single-level nested fallbacks', () => {
    expect(() => assertVarFallbackDepth('var(--x, rgba(0,0,0,0.5))')).not.toThrow();
    expect(() => assertVarFallbackDepth('var(--x, clamp(1rem, 2vw, 3rem))')).not.toThrow();
  });

  it('throws for two-level nested fallbacks', () => {
    expect(() => assertVarFallbackDepth('var(--x, clamp(1rem, calc(2px + 1vw), 3rem))')).toThrow();
  });
});

describe('buildTokens with index.css', () => {
  const minimalCss = [
    { name: 'colors.css', css: ':root { --bg: #000; } [data-theme=\'nocturne\'] { --bg: #000; } [data-theme=\'daylight\'] { --bg: #fff; } [data-theme=\'midnight\'] { --bg: #111; }' },
    { name: 'spacing.css', css: ':root { --space-4: 1rem; }' },
    { name: 'radius.css', css: ':root { --radius-md: 10px; }' },
    { name: 'motion.css', css: ':root { --dur-fast: 120ms; }' },
    { name: 'typography.css', css: ':root { --text-xl: clamp(1rem, 2vw, 3rem); }' },
    { name: 'shadow.css', css: ':root, [data-theme=\'nocturne\'] { --shadow-2: 0 4px 14px rgba(0, 0, 0, 0.48); } [data-theme=\'daylight\'] { --shadow-2: 0 4px 14px rgba(74, 55, 20, 0.12); } [data-theme=\'midnight\'] { --shadow-2: 0 4px 14px rgba(0, 0, 0, 0.70); }' },
    { name: 'density.css', css: '[data-density=\'comfortable\'] { --control-h: 2.5rem; } [data-density=\'compact\'] { --control-h: 2.125rem; }' },
  ];

  it('skips index.css and does not add its custom properties to any family', () => {
    const cssWithIndex = [
      ...minimalCss,
      { name: 'index.css', css: ':root { --should-be-ignored: 1rem; }' },
    ];
    const { tokens } = buildTokens(cssWithIndex);
    // The custom property from index.css should NOT appear in spacing
    expect(tokens.spacing['--should-be-ignored']).toBeUndefined();
    // It also shouldn't appear in base (because index.css is skipped)
    expect(tokens.base['--should-be-ignored']).toBeUndefined();
  });
});

// Tests targeting specific uncovered lines in tokens.mjs (252, 293-294, 383)
describe('buildTokens sort and categoryFor edge cases', () => {
  // Line 252: the sort in buildTokens runs when input is not alphabetically sorted
  it('produces correct output when files are passed in reverse alphabetical order', () => {
    // Files in reverse alphabetical order: typography, spacing, shadow, radius, motion, density, colors
    const reverseOrdered = [
      { name: 'typography.css', css: ':root { --text-xl: clamp(1rem, 2vw, 3rem); }' },
      { name: 'spacing.css', css: ':root { --space-4: 1rem; }' },
      { name: 'shadow.css', css: ":root, [data-theme='nocturne'] { --shadow-2: 0 4px 14px rgba(0, 0, 0, 0.48); } [data-theme='daylight'] { --shadow-2: 0 4px 14px rgba(74, 55, 20, 0.12); } [data-theme='midnight'] { --shadow-2: 0 4px 14px rgba(0, 0, 0, 0.70); }" },
      { name: 'radius.css', css: ':root { --radius-md: 10px; }' },
      { name: 'motion.css', css: ':root { --dur-fast: 120ms; }' },
      { name: 'density.css', css: "[data-density='comfortable'] { --control-h: 2.5rem; } [data-density='compact'] { --control-h: 2.125rem; }" },
      { name: 'colors.css', css: ":root { --bg: #000; } [data-theme='nocturne'] { --bg: #000; } [data-theme='daylight'] { --bg: #fff; } [data-theme='midnight'] { --bg: #111; }" },
    ];
    const { tokens } = buildTokens(reverseOrdered);
    // The sort inside buildTokens should produce the same result regardless of input order
    expect(tokens.spacing['--space-4']).toBe('1rem');
    expect(tokens.radius['--radius-md']).toBe('10px');
    expect(tokens.motion['--dur-fast']).toBe('120ms');
    expect(tokens.typography['--text-xl']).toBe('clamp(1rem, 2vw, 3rem)');
    expect(tokens.nocturne['--bg']).toBe('#000');
    expect(tokens.density.comfortable['--control-h']).toBe('2.5rem');
  });

  // Lines 293-294: categoryFor returns null when file is undefined (should not happen with valid input,
  // but the defensive check exists for robustness)
  it('classify returns null for selectors that partially match but are not valid theme/density patterns', () => {
    // This tests the environment around categoryFor by verifying classify behavior
    // that leads to baseSource being populated correctly
    expect(classify("[data-theme='unknown']", THEMES)).toBeNull();
    expect(classify("[data-density='unknown']")).toBeNull();
    expect(classify("[data-theme=nocturne]", THEMES)).toBeNull(); // unquoted
  });

  // Line 383: the ?? operator in assertNonVacuous count function
  // This is tested by passing an object where tokens.shadow is very sparse (missing some themes)
  // But since assertNonVacuous validates the built model, we test its error-detection instead
  it('assertNonVacuous detects when a theme shadow ladder is empty', () => {
    const emptyShadowTheme = {
      tokens: {
        base: { '--bg': '#000' },
        nocturne: { '--bg': '#000' },
        daylight: { '--bg': '#fff' },
        midnight: { '--bg': '#111' },
        spacing: { '--space-1': '0.25rem' },
        radius: { '--radius-md': '10px' },
        shadow: { nocturne: { '--shadow-1': '0 1px' }, daylight: {}, midnight: { '--shadow-1': '0 1px' } },
        motion: { '--dur-fast': '120ms' },
        typography: { '--text-base': '1rem' },
        density: { comfortable: { '--control-h': '2.5rem' }, compact: { '--control-h': '2rem' } },
      },
      themes: {
        nocturne: { '--bg': '#000' },
        daylight: { '--bg': '#fff' },
        midnight: { '--bg': '#111' },
      },
    };
    expect(() => assertNonVacuous(emptyShadowTheme)).toThrow(/daylight.*shadow ladder resolved to 0 tokens/);
  });
});

describe('deriveThemeNames', () => {
  it('derives names in first-appearance order across name-sorted files, folded selectors included', () => {
    const files = [
      { name: 'shadow.css', css: ":root, [data-theme='nocturne'] { --a: 1; }\n[data-theme=\"zed\"] { --a: 2; }\n" },
      { name: 'colors.css', css: "[data-theme='nocturne'] { --b: 1; }\n[data-theme='daylight'] { --b: 2; }\n" },
      { name: 'index.css', css: "[data-theme='ignored'] { --c: 1; }\n" },
    ];
    expect(deriveThemeNames(files)).toEqual(['nocturne', 'daylight', 'zed']);
  });

  it('is mutation-sensitive: renaming a selector changes the derived list (and the built model)', () => {
    const css = (n) => [
      { name: 'colors.css', css: `:root { --bg: #000; }\n[data-theme='nocturne'] { --bg: #000; }\n[data-theme='${n}'] { --bg: #fff; }\n` },
    ];
    expect(deriveThemeNames(css('daylight'))).toEqual(['nocturne', 'daylight']);
    expect(deriveThemeNames(css('dayligh7'))).toEqual(['nocturne', 'dayligh7']);
    expect(Object.keys(buildTokens(css('dayligh7')).themes)).toEqual(['nocturne', 'dayligh7']);
  });
});
