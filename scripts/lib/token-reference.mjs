/**
 * token-reference.mjs — the PURE half of the docs generator: render every
 * custom property from the generated token map into a markdown reference
 * table (docs/token-reference.md). No fs, no clock, no network: importing
 * this module can never write a file, which is why (per the repo's
 * no-symlink-unsafe-main-guard law, see generate-tokens.mjs) the CLI half
 * lives in ../generate-token-reference.mjs and the rendering here is
 * unit-testable directly.
 *
 * Data source: the parsed `src/tokens.generated.json` — the SAME resolved
 * map that ships as `dist/tokens.json`. The doc is therefore provably equal
 * to what consumers read, never a hand-copied approximation of it.
 *
 * Ordering law (stated in the rendered header too): sections follow the
 * generated map's canonical family key order (identical to dist/tokens.json);
 * rows preserve declaration order within each source block; theme- and
 * density-keyed families collapse to one row per token, columns in
 * canonical order.
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// Canonical column groups. A section's value is either a flat
// Record<name, value> or a Record<variant, Record<name, value>> keyed by
// these names in this order.
const THEME_SECTION_ORDER = ['nocturne', 'daylight', 'midnight'];
const DENSITY_SECTION_ORDER = ['comfortable', 'compact'];

/** Escape the only byte that can corrupt a markdown table row. */
function mdCell(value) {
  return String(value).split('|').join('\\|');
}

/**
 * Assert the shape this renderer depends on, fail-loud. Called before any
 * rendering: a generated map that grew a fourth theme, a new cross-family, or
 * a per-variant section with mismatched key lists must stop the build with a
 * description, not render a subtly wrong table (and a vacuous renderer must
 * never exit 0 — same doctrine as the token generator).
 */
export function assertReferenceable(tokens) {
  if (!tokens || typeof tokens !== 'object' || Object.keys(tokens).length === 0) {
    throw new Error('token-reference: empty or missing `tokens` map — refusing to render a vacuous reference');
  }
  const themeBlock = tokens.nocturne;
  if (!themeBlock || Object.keys(themeBlock).length === 0) {
    throw new Error('token-reference: `tokens.nocturne` missing or empty — the colors.css model drifted');
  }
  for (const theme of THEME_SECTION_ORDER) {
    if (!tokens[theme] || Object.keys(tokens[theme]).length === 0) {
      throw new Error(`token-reference: theme block \`${theme}\` missing or empty`);
    }
    const a = Object.keys(tokens.nocturne).join(',');
    const b = Object.keys(tokens[theme]).join(',');
    if (a !== b) {
      throw new Error(
        `token-reference: theme blocks \`nocturne\` and \`${theme}\` disagree on key list (name-set AND order); ` +
          `the per-theme colors.css blocks must declare the same properties in the same order`,
      );
    }
  }
  for (const density of DENSITY_SECTION_ORDER) {
    if (!tokens.density?.[density]) {
      throw new Error(`token-reference: density variant \`${density}\` missing under tokens.density`);
    }
    const a = Object.keys(tokens.density.comfortable).join(',');
    const b = Object.keys(tokens.density[density]).join(',');
    if (a !== b) {
      throw new Error(`token-reference: density variants disagree on key list (\`${density}\` vs \`comfortable\`)`);
    }
  }
  // Flat sections must not carry nested records (would silently drop keys).
  for (const [key, value] of Object.entries(tokens)) {
    if (THEME_SECTION_ORDER.includes(key) || key === 'density' || key === 'shadow') continue;
    for (const inner of Object.values(value)) {
      if (inner !== null && typeof inner === 'object') {
        throw new Error(`token-reference: flat section \`${key}\` carries a nested record — the model grew beyond this renderer`);
      }
    }
  }
}

function flatRows(section) {
  return Object.entries(section).map(([name, value]) => `| \`${mdCell(name)}\` | \`${mdCell(value)}\` |`);
}

function variantRows(tables, variantOrder) {
  const base = tables[variantOrder[0]];
  return Object.keys(base).map((name) => {
    const cells = variantOrder.map((v) => `\`${mdCell(tables[v][name])}\``);
    return `| \`${mdCell(name)}\` | ${cells.join(' | ')} |`;
  });
}

/** Count distinct custom properties across the whole map (variants merged). */
export function distinctPropertyCount(tokens) {
  const names = new Set();
  for (const value of Object.values(tokens)) {
    for (const [key, inner] of Object.entries(value)) {
      if (inner !== null && typeof inner === 'object') {
        // variant table (theme- or density-keyed): the real names are inside
        for (const name of Object.keys(inner)) {
          if (name.startsWith('--')) names.add(name);
        }
      } else if (key.startsWith('--')) {
        names.add(key);
      }
    }
  }
  return names.size;
}

/**
 * The static appendix: the six-key `--accent*` block law (tokens-042) and the
 * theme-id × web-accent × terminal-accent cross-surface table (tokens-036).
 * Hand-maintained prose, not rendered from the map: the derivation law lives
 * in `src/accent.ts` (pinned there by `test/tokens.test.ts`), while the plugin
 * and console columns are dated readings of OTHER repos (their
 * `providedThemes()` payloads / `src/Ui/Theme.php`) — estate facts this
 * generator must never grow a dependency on.
 */
function accentLawAppendix() {
  return [
    '## Accent derivation law — the six-key `--accent*` block',
    '',
    '_Static appendix maintained beside this renderer (`scripts/lib/token-reference.mjs`),',
    'not rendered from the token map. It states the law `deriveAccentVars` (`src/accent.ts`)',
    'implements and gives theme repos a pin target for their hand-copied blocks._',
    '',
    'The server\'s `ThemeTokenAllowlist` publishes exactly six `--accent*` names —',
    '`--accent`, `--accent-hover`, `--accent-active`, `--accent-soft`, `--accent-ring`,',
    '`--accent-text` — and every ui-theme plugin hand-copies that six-key block. The',
    'package derives the same six from a single hue via `deriveAccentVars(hex, scheme?)`,',
    'plus a seventh package-only role (`--accent-contrast`, the ink laid on the accent',
    'fill). Nothing cross-repo checks a plugin\'s copy against this law — this section is',
    'the pin target a theme-repo follow-up test asserts its block against.',
    '',
    '### The dark-scheme law (what the plugin blocks copy)',
    '',
    '| role | derivation | alpha / amount |',
    '| --- | --- | --- |',
    '| `--accent` | the hue itself, normalized to `#rrggbb` | — |',
    '| `--accent-hover` | `lighten(hue, 0.12)` — mix 12% white into the hue | 0.12 |',
    '| `--accent-active` | `darken(hue, 0.12)` — mix 12% black into the hue | 0.12 |',
    '| `--accent-soft` | `rgba(hue, 0.14)` — the raw hue as a background wash | 0.14 |',
    '| `--accent-ring` | `rgba(hue, 0.55)` — the raw hue as the focus ring | 0.55 |',
    '| `--accent-text` | the hue itself (AA on the theme\'s dark surfaces) | — |',
    '| `--accent-contrast` (package-only) | ink picked across the whole ramp from `#2a1804` / `#fff8ec`, else the higher worst case of `#fff` / `#000` | — |',
    '',
    'Worked example, the package\'s own amber `#f5a524`: derived hover `#f6b03e`, active',
    '`#d89120`, soft `rgba(245, 165, 36, 0.14)`, ring `rgba(245, 165, 36, 0.55)`, text',
    '`#f5a524`, contrast `#2a1804`. The static nocturne block ships the discrete ramp',
    'steps `#fbab36` / `#d98209` for hover/active — the derived fill pair is the',
    'continuous approximation of that ramp (`src/accent.ts`, same as the picker path).',
    '',
    '### The daylight exception (light scheme)',
    '',
    '`THEME_SCHEMES` routes `daylight` through a second branch; `nocturne`, `midnight`',
    'and every dark plugin theme stay on the law above. On light surfaces the raw hue',
    'measures only 1.82–2.01:1 as text, so three roles change (the dark-hue',
    '`--accent-text` law is the exception the daylight block had to make):',
    '',
    '| role | light-scheme law | alpha | daylight static bytes |',
    '| --- | --- | --- | --- |',
    '| `--accent-text` | darken the hue in 10% steps until it clears AA (≥ 4.5:1) against `LIGHT_TEXT_REFERENCE` `#e8dcc6` (daylight `--surface-3`, the darkest shipped light background) | — | `#924d10` (amber-800) |',
    '| `--accent-ring` | darken the hue until `rgba(hue, 0.85)` composites to ≥ 3:1 (WCAG 2.1 non-text) on the same reference | 0.85 | `rgba(146, 77, 16, 0.85)` |',
    '| `--accent-soft` | lift the hue toward white in 5% steps until the derived text still clears AA painted through the wash | 0.12 | `rgba(255, 191, 92, 0.12)` |',
    '',
    'The fill roles (`--accent`, `--accent-hover`, `--accent-active`) stay',
    'scheme-independent. Amber on the light branch derives text `#825813`, ring',
    '`rgba(145, 97, 21, 0.85)`, soft `rgba(248, 192, 102, 0.12)` — the continuous form',
    'of the static daylight bytes above.',
    '',
    '### Package values vs the drifted plugin copies',
    '',
    'The package law is soft `0.14` / ring `0.55` (dark scheme). Every ui-theme plugin',
    'hand-mints its own six-key block; measured 2026-12-27 from each repo\'s',
    '`providedThemes()`, none matches both alphas:',
    '',
    '| theme-id | `--accent` | soft α | ring α | drift vs 0.14 / 0.55 |',
    '| --- | --- | --- | --- | --- |',
    '| arctic-jade | `#00e5c0` | 0.12 | 0.55 | soft |',
    '| emerald-abyss | `#2dd4a8` | 0.15 | 0.50 | both |',
    '| jade | `#50c878` | 0.15 | 0.55 | soft; ring painted from the hover hue, not the accent hue |',
    '| mystic-jade | `#2dd4bf` | 0.12 | 0.60 | both (ring lifted to clear its 3:1 adjacency law) |',
    '| obsidian-flame | `#ff6b35` | 0.12 | 0.65 | both |',
    '| phantom-mint | `#00e5a0` | 0.12 | 0.55 | soft |',
    '| phantom-violet | `#a78bfa` | 0.12 | 0.70 | both |',
    '| sample-theme | `#6ea8fe` | 0.14 | 0.65 | ring |',
    '| spectral-dusk | `#00e5cc` | 0.12 | 0.45 | both |',
    '| void-bloom | `#ff6b6b` | 0.15 | 0.70 | both |',
    '| volcanic-ember | `#ff6b4a` | 0.14 | 0.70 | ring |',
    '',
    'The fill roles drift too — arctic-jade ships hover `#33edd2` where the law derives',
    '`#1fe8c8` from its hue, and mystic-jade\'s `--accent-text` `#5eead4` is its hover',
    'step, not the hue. Each of these repos carries its own `tests/TokenContrastTest.php',
    'AA legs (accent-text on its grounds, ink on its fill, ring adjacency), so the',
    'unchecked gap is not legibility but grammar: no theme test asserts its block',
    'equals the block this law derives for its hue. That assertion is the follow-up',
    'this section exists to enable; a deliberate deviation (mystic\'s ring alpha) should',
    'say so beside the pin.',
    '',
    '### Cross-surface table: theme-id × web accent × terminal accent',
    '',
    '| theme-id | web `--accent` | console terminal accent | pinned by |',
    '| --- | --- | --- | --- |',
    '| nocturne | `#f5a524` | — (null: terminal default) | `test/themes-vocabulary.test.mjs` pins the id set three ways |',
    '| daylight | `#f5a524` | `#005f87` | console `src/Ui/Theme.php` preset; `ThemePaletteSoleSourceTest` fences its hexes |',
    '| midnight | `#f5a524` | `#5fafff` | idem |',
    '| plugin themes | each theme\'s own hue | — (no console preset) | the console vocabulary is the three built-ins only |',
    '',
    'The terminal hexes are hand-tuned for terminal surfaces — a different medium with',
    'its own legibility math — deliberately divergent from the web accent and never to',
    'be diffed against this package (README → adoption: "Ids in lockstep; values',
    'deliberately divergent"). This table exists so a future consumer does not re-audit',
    'that divergence as drift (tokens-036, measured 2026-12-27).',
    '',
    '### `deriveAccentBlock(hex)` JSON fixture — DECLINED-for-now',
    '',
    'tokens-042\'s alternative fix — publish a derived fixture (or a `deriveAccentBlock`',
    'export) alongside `tokens.generated.json` so theme tests could pin against a',
    'machine-read artifact instead of this prose — is recorded as DECLINED for this',
    'cut: an artifact addition moves `dist`, the frozen-surface class that forces the',
    'tag re-cut and the consumer re-pin wave (README → Install). Kept as the next-cut',
    'option; the law above is the interim pin target.',
  ];
}

/**
 * Render the full markdown document (terminating newline included, matching
 * the repo's file idiom). Deterministic: byte-identical for the same input.
 */
export function renderReference(tokens) {
  assertReferenceable(tokens);

  const lines = [];
  lines.push('<!-- GENERATED FILE — DO-NOT-EDIT.');
  lines.push('     Source:  src/tokens.generated.json (the same resolved map shipped as dist/tokens.json).');
  lines.push('     Rebuild: npm run generate:reference');
  lines.push('     Law:     sections follow the generated map\'s canonical family order (identical to');
  lines.push('              dist/tokens.json key order); rows preserve declaration order within each');
  lines.push('              source block; theme- and density-keyed families collapse to one row per');
  lines.push('              token, columns in canonical order; the accent-derivation-law appendix at');
  lines.push('              the end is static text maintained in the renderer. -->');
  lines.push('');
  lines.push('# Token reference');
  lines.push('');
  lines.push(
    `${distinctPropertyCount(tokens)} distinct custom properties. ` +
      'Values are the resolved ones (every `var(--ref)` is collapsed), exactly as `resolveTheme()` and the CSS ship them. ' +
      'Sections mirror the shape of the generated map (`tokens.base`, per-theme, per-family views), so a property may be listed more than once — ' +
      'with the same value wherever one scope applies (the `:root` section holds the Nocturne default; the per-theme and per-density sections show each variant’s own resolved value). ' +
      'Which of these plugin themes may override is governed by the server\'s `ThemeTokenAllowlist` (cross-repo contract; see README → Naming).',
  );

  const flatHeader = (title, note) => {
    lines.push('');
    lines.push(`## ${title}`);
    if (note) lines.push(`_${note}_`);
    lines.push('');
    lines.push('| token | value |');
    lines.push('| --- | --- |');
  };

  let emittedThemeSection = false;
  for (const [key, value] of Object.entries(tokens)) {
    if (THEME_SECTION_ORDER.includes(key)) {
      if (emittedThemeSection) continue;
      emittedThemeSection = true;
      lines.push('');
      lines.push('## Color — per-theme overrides');
      lines.push('_Every theme’s full resolved value (inherited `:root` values included) from the `[data-theme=…]` blocks in `src/css/colors.css`; columns in canonical theme order._');
      lines.push('');
      lines.push(`| token | ${THEME_SECTION_ORDER.join(' | ')} |`);
      lines.push(`| --- | ${THEME_SECTION_ORDER.map(() => '---').join(' | ')} |`);
      lines.push(...variantRows(tokens, THEME_SECTION_ORDER));
      continue;
    }
    if (key === 'density') {
      lines.push('');
      lines.push('## Density');
      lines.push('_From the `[data-density=…]` blocks in `src/css/density.css`._');
      lines.push('');
      lines.push(`| token | ${DENSITY_SECTION_ORDER.join(' | ')} |`);
      lines.push(`| --- | ${DENSITY_SECTION_ORDER.map(() => '---').join(' | ')} |`);
      lines.push(...variantRows(tokens.density, DENSITY_SECTION_ORDER));
      continue;
    }
    if (key === 'shadow') {
      lines.push('');
      lines.push('## Shadow / glow');
      lines.push('_Theme-scoped (`src/css/shadow.css` declares distinct ladders per theme)._');
      lines.push('');
      lines.push(`| token | ${THEME_SECTION_ORDER.join(' | ')} |`);
      lines.push(`| --- | ${THEME_SECTION_ORDER.map(() => '---').join(' | ')} |`);
      lines.push(...variantRows(tokens.shadow, THEME_SECTION_ORDER));
      continue;
    }
    switch (key) {
      case 'base':
        flatHeader(
          'Color and geometry — resolved `:root` defaults',
          'The full resolved map for a page with no `data-*` attributes set (the `:root` blocks fold the Nocturne defaults); the per-theme and per-family sections below regroup the same names. Theme-scoped `--shadow-*`/`--glow-*` and the `--color-*` legacy aliases are re-declared inside every `[data-theme=…]` block (CSS var() substitution resolves on the same element).',
        );
        lines.push(...flatRows(value));
        break;
      case 'spacing':
        flatHeader('Spacing', 'From `src/css/spacing.css`.');
        lines.push(...flatRows(value));
        break;
      case 'radius':
        flatHeader('Radius', 'From `src/css/radius.css`.');
        lines.push(...flatRows(value));
        break;
      case 'motion':
        flatHeader('Motion', 'From `src/css/motion.css`.');
        lines.push(...flatRows(value));
        break;
      case 'typography':
        flatHeader('Typography', 'From `src/css/typography.css` — both `--text-*` families live here: type SIZES (`--text-2xs` … `--text-hero`); the text COLOR roles live in the Color sections above (README → Naming).');
        lines.push(...flatRows(value));
        break;
      default:
        throw new Error(`token-reference: unexpected section \`${key}\` in the generated map — update this renderer deliberately, never silently`);
    }
  }

  // Static law appendix (tokens-036 + tokens-042): hand-maintained, emitted
  // after every map-derived section so the generated tables keep byte order.
  lines.push(...accentLawAppendix());

  return `${lines.join('\n')}\n`;
}
