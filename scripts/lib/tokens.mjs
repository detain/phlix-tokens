/**
 * tokens.mjs — the pure token-model half of scripts/generate-tokens.mjs:
 * CSS parsing, `var()` resolution, token-family partitioning, the vacuity
 * assertions, and the two output renderers.
 *
 * This module is side-effect free BY CONSTRUCTION: it reads no files, writes no
 * files and lists no directories. Every input arrives as a string. That is the
 * whole point of the split, and it is the same split PR #11 applied to
 * scripts/add-copyright.mjs → scripts/lib/copyright.mjs.
 *
 * Why the split exists (the defect it removes): these functions used to live in
 * scripts/generate-tokens.mjs next to a `main()` that writes files, so that
 * `main()` had to be fenced off behind
 *   if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
 * to keep the unit test's import from rewriting the repo. That guard is a
 * silent-failure trap: `pathToFileURL()` does NOT resolve symlinks while
 * `import.meta.url` IS the resolved realpath. Reach the script through a
 * symlinked file, a symlinked directory component, or a package `bin` shim and
 * the two hrefs differ, the guard is false, and the whole run becomes a
 * zero-output, exit-0 no-op that looks exactly like success.
 *
 * That was worse than an ordinary bug because .github/workflows/ci.yml runs
 * `npm run generate` and then `git diff --exit-code` on the committed
 * artifacts. A generator that produces nothing makes that gate compare the
 * committed artifact against ITSELF, so the gate passed unconditionally — a
 * gate that could not fail. It is how the 9ec4298 token corruption stayed
 * green. With the pure code in its own module the CLI needs no guard at all,
 * so there is no guard left to be wrong; `assertNonVacuous()` below then makes
 * a vacuous run a loud non-zero exit rather than a quiet success.
 *
 * Selector model (unchanged):
 *   :root                         → base vars (theme-invariant + Nocturne defaults)
 *   [data-theme='nocturne']       → nocturne overrides   (also folded with :root,nocturne groups)
 *   [data-theme='daylight']       → daylight overrides
 *   [data-theme='midnight']       → midnight overrides
 *   [data-density='comfortable']  → density: comfortable
 *   [data-density='compact']      → density: compact
 *   anything else                 → ignored — but a selector that CONTAINS
 *                                   `[data-theme` yet classifies to nothing
 *                                   aborts the build (phlix-tokens-021); see
 *                                   the guard in buildTokens().
 *
 * `tokens.base` = all `:root`-scoped vars (across every css file), with var()
 * refs resolved against base only. Each theme object = the theme's own declared
 * vars resolved against (base ∪ that theme). `resolveTheme(name)` returns the
 * flat merge base ∪ theme. Because density.css folds `comfortable` into `:root`,
 * that flat map carries the COMFORTABLE density geometry (`--control-h` etc.);
 * there is no density parameter — a compact consumer spreads
 * `tokens.density.compact` over it (see the emitted docblock in renderTs()).
 *
 * The @copyright line below is HAND-MAINTAINED: `npm run copyright`'s walk()
 * covers only src/ and test/, so nothing under scripts/ is ever rewritten
 * automatically. scripts/lib/copyright.mjs holds the authoritative list of which
 * files under scripts/ carry a header and why (this file, that one and scripts/lib/token-reference.mjs do; the
 * four CLI entry points and tokens.d.mts do not) — update that list if you
 * change this line.
 *
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

/**
 * Canonical quote-tolerant attribute-selector pattern for one data-attribute
 * (phlix-tokens-024): `[attr='v']` and `[attr="v"]` both match; the closing
 * quote is tied to the opening one by backreference (mixed quote pairs never
 * match); group 2 is the value, classed to the `[\w-]+` theme/density roster.
 * This is THE single source of the selector dialect: the anchored
 * `THEME_SELECTOR_RE` below and the global value scan in
 * `test/selector-twins.test.ts` are both built from it, so the generator's
 * view and the test's view of the shipped CSS cannot drift into different
 * quote dialects — a double-quoted selector was once invisible to the test
 * round-trip while the generator still classified it.
 *
 * @param {string} attr the attribute name, e.g. 'data-theme'
 * @returns {string} unanchored regex source, ready for `new RegExp`
 */
function attributeSelectorPattern(attr) {
  return `\\[${attr}=(['"])([\\w-]+)\\1\\]`;
}

/**
 * Global-scan RegExp over a CSS blob collecting one attribute's selector
 * values (group 2). Same dialect as `attributeSelectorPattern`; flags: 'g'.
 *
 * @param {string} attr
 * @returns {RegExp}
 */
function attributeSelectorScan(attr) {
  return new RegExp(attributeSelectorPattern(attr), 'g');
}

/**
 * Matches a bare `[data-theme='x']` / `[data-theme="x"]` selector; group 2 is
 * the theme name. Built from `attributeSelectorPattern`, so this anchored
 * matcher and the test-side scan share one quote-tolerant dialect
 * (phlix-tokens-024); the compiled source is byte-identical to the former
 * literal. The theme list is DERIVED from the stylesheets (see
 * `deriveThemeNames`) rather than hand-listed here, so a theme added to or
 * removed from src/css can never leave this generator's list stale. The TS-side
 * union (src/themes.ts) stays hand-maintained; test/selector-twins.test.ts and
 * test/tokens.test.ts are the drift nets that pin it to the CSS.
 */
const THEME_SELECTOR_RE = new RegExp(`^${attributeSelectorPattern('data-theme')}$`);
/**
 * The density list (phlix-tokens-020). The canonical source is
 * `DENSITY_NAMES` in `src/themes.ts`; this mirrors it as a plain array
 * literal because a genuine import is mechanically impossible for this
 * library, measured not assumed:
 *  - the generator runs under Node's native TypeScript loader, and
 *    `src/themes.ts`'s own `import './accent.js'` specifier has no `.js`
 *    twin on disk — `import('./src/themes.ts')` fails ERR_MODULE_NOT_FOUND;
 *  - flipping that specifier to `./accent.ts` makes Node load it, but TS
 *    6.0.3 then emits `import { type AccentScheme } from './accent.ts'`
 *    unrewritten into the published `dist/themes.d.ts`, breaking consumer
 *    resolution;
 *  - a static import would also crash `test/generate-tokens.test.mjs`,
 *    whose scratch-tree fixtures copy `scripts/` and `src/css/` only — no
 *    `src/*.ts` at all.
 * Drift is closed from the test side instead: `test/lib-tokens.test.mjs`
 * imports both copies and pins them equal, order-sensitive.
 */
const DENSITY_NAMES = ['comfortable', 'compact'];

/**
 * The `tokens` object's non-theme top-level keys (phlix-tokens-022):
 * `buildTokens` emits `{ base, ...themeResolved, spacing, radius, shadow,
 * motion, density, typography }`, so a theme named like one of these would
 * silently overwrite it (or be overwritten, by spread order) in the artifact
 * while still parsing as valid CSS. `assertNonVacuous` refuses such a model;
 * `renderTs` re-emits exactly these member lines in the `Tokens` interface.
 */
const STRUCTURAL_TOKEN_KEYS = ['base', 'spacing', 'radius', 'shadow', 'motion', 'density', 'typography'];

/**
 * Stylesheets that carry no tokens and are skipped by `buildTokens`. index.css
 * only `@import`s its siblings and holds reset rules.
 */
const NON_TOKEN_CSS = new Set(['index.css']);

/**
 * Which token family each source stylesheet contributes to, for the
 * `tokens.spacing/radius/shadow/motion/typography` convenience objects. `null`
 * = contributes to no family (its vars live only in `tokens.base` / the theme
 * maps).
 *
 * The family is derived from the var's SOURCE FILE, not from a key-prefix
 * guess. That fixes B1: colors.css declares `--text`, `--text-muted`,
 * `--text-subtle`, `--text-faint`, `--text-on-accent`, which a prefix scheme
 * mis-read as `typography` because of the `--text-` prefix. It also closes CQ2:
 * a new `*.css` token family maps cleanly with one lookup entry and never
 * silently lands in the wrong (or no) family.
 *
 * One documented exception (phlix-tokens-025): the per-theme `tokens.shadow`
 * ladder is NOT partitioned through this table — `buildTokens` selects each
 * theme block's shadow/glow entries by the `--shadow-`/`--glow-` KEY PREFIXES
 * (see the ladder loop there), because `themeResolved` mixes every theme var
 * from every file into one map per theme and the ladder's partition axis is
 * base-vs-theme, not source file. That prefixing is file-exact today: every
 * `--shadow-*` / `--glow-*` declaration in src/css lives in shadow.css
 * (measured per-file, incl. the theme blocks). Should a future file declare
 * shadow-prefixed keys outside shadow.css, this table still governs the flat
 * `tokens.<family>` maps; only the per-theme ladder follows the prefixes.
 */
const FILE_FAMILY = {
  'spacing.css': 'spacing',
  'radius.css': 'radius',
  'shadow.css': 'shadow',
  'motion.css': 'motion',
  'typography.css': 'typography',
  'colors.css': null,
  'density.css': null, // density is emitted separately as a per-variant map
};

/** Strip CSS block comments. */
function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/**
 * Parse a CSS string into an array of { selectors:[], decls:[{prop,value}] }
 * rule blocks. Only flat top-level rules are needed (token files have no nesting
 * besides @import which we skip). Handles comma-separated selector lists.
 *
 * The scan below is FLAT and cannot represent at-rule BLOCKS: for
 * `@media`/`@supports`/`@layer`/`@document`/`@keyframes`/`@font-face` the
 * brace-pair regex re-syncs on the INNER rules, so an in-scope selector inside
 * such a block is parsed as if it were top level (silent mis-scope) and an
 * out-of-scope one vanishes from every artifact (the phlix-tokens-027 drop).
 * Token stylesheets are contractually flat, so any block at-rule reaching the
 * parser is a bug — fail loud naming the construct instead of shipping silent
 * output errors. Bare `@import` STATEMENTS remain a skipped construct (they
 * carry no block body; test/lib-tokens.test.mjs pins that contract).
 */
const BLOCK_AT_RULE_RE = /@(media|supports|layer|document|keyframes|font-face)\b/i;

function parseRules(css, label = 'stylesheet') {
  const out = [];
  const src = stripComments(css);
  const at = BLOCK_AT_RULE_RE.exec(src);
  if (at) {
    const snippet = src.slice(at.index, at.index + 60).replace(/\s+/g, ' ').trim();
    throw new Error(
      `generate-tokens: ${label} contains an @${at[1]} block — the flat token parser ` +
        `would silently mis-scope or drop its contents (phlix-tokens-027); ` +
        `token stylesheets must stay flat. Near: "${snippet}"`,
    );
  }
  const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = ruleRe.exec(src)) !== null) {
    const rawSel = m[1].trim();
    if (!rawSel || rawSel.startsWith('@')) continue; // skip @import etc.
    const selectors = rawSel.split(',').map((s) => s.trim()).filter(Boolean);
    const decls = [];
    for (const part of m[2].split(';')) {
      const idx = part.indexOf(':');
      if (idx === -1) continue;
      const prop = part.slice(0, idx).trim();
      const value = part.slice(idx + 1).trim();
      if (!prop.startsWith('--')) continue; // only custom properties
      decls.push({ prop, value });
    }
    out.push({ selectors, decls });
  }
  return out;
}

/**
 * Derive the theme names from the `[data-theme='…']` selectors the stylesheets
 * declare, in first-appearance order over the name-sorted, token-carrying files
 * (colors.css first, so the canonical nocturne, daylight, midnight order holds).
 * Pure.
 *
 * @param {Array<{name: string, css: string}>} files
 * @returns {string[]}
 */
function deriveThemeNames(files) {
  const names = [];
  const ordered = [...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const file of ordered) {
    if (NON_TOKEN_CSS.has(file.name)) continue;
    for (const rule of parseRules(file.css, `src/css/${file.name}`)) {
      for (const sel of rule.selectors) {
        const m = THEME_SELECTOR_RE.exec(sel);
        if (m && !names.includes(m[2])) names.push(m[2]);
      }
    }
  }
  return names;
}

/**
 * Classify a selector into a token group key, or null to ignore.
 *
 * @param {string} selector
 * @param {string[]} themeNames the theme names to recognise (from `deriveThemeNames`)
 */
function classify(selector, themeNames) {
  if (selector === ':root') return 'base';
  const tm = THEME_SELECTOR_RE.exec(selector);
  if (tm && themeNames.includes(tm[2])) return `theme:${tm[2]}`;
  for (const d of DENSITY_NAMES) {
    if (selector === `[data-density='${d}']` || selector === `[data-density="${d}"]`) return `density:${d}`;
  }
  return null;
}

/**
 * Guard against a `var()` whose fallback nests parentheses deeper than the
 * single-level `varRe` below can capture. `varRe`'s fallback pattern
 * (`[^()]*(?:\([^()]*\)[^()]*)*`) matches at most ONE level of nested parens
 * inside the fallback; a two-level nest such as
 * `var(--x, clamp(1rem, calc(2px + 1vw), 3rem))` would be mis-captured and
 * could silently resolve to the wrong substring. No current token hits this
 * (B4 is a latent defect), so rather than silently mis-resolve we fail closed:
 * scan each `var(` occurrence with a balanced-paren walker and THROW if its
 * fallback contains a parenthesis nested more than one level deep. This keeps
 * generation deterministic and a no-op on the real CSS while making any future
 * over-nested fallback a loud, clear generator error instead of a silent bug.
 *
 * @param {string} value the raw declaration value being resolved
 */
function assertVarFallbackDepth(value) {
  // Walk to each `var(` token, then scan its parenthesised body, tracking the
  // nesting depth of parens that appear AFTER the fallback comma (the part the
  // single-level regex is responsible for). Depth 1 = the fallback's own
  // function call (e.g. `clamp(...)`) — supported. Depth ≥ 2 = a nested call
  // inside that (e.g. `calc(...)` inside `clamp(...)`) — unsupported by varRe.
  for (let i = value.indexOf('var('); i !== -1; i = value.indexOf('var(', i + 1)) {
    let depth = 0; // paren depth relative to this var('s opening paren
    let sawComma = false; // have we passed the fallback comma at depth 1 yet?
    let fallbackDepth = 0; // paren depth measured from the start of the fallback
    for (let j = i + 3; j < value.length; j++) {
      const ch = value[j];
      if (ch === '(') {
        depth++;
        if (sawComma) {
          fallbackDepth++;
          if (fallbackDepth > 1) {
            throw new Error(
              `generate-tokens: var() fallback nests parentheses deeper than the ` +
                `single-level resolver supports (would silently mis-resolve). ` +
                `Value: ${value.trim()}`,
            );
          }
        }
      } else if (ch === ')') {
        if (sawComma && fallbackDepth > 0) fallbackDepth--;
        depth--;
        if (depth === 0) break; // closed this var()
      } else if (ch === ',' && depth === 1) {
        sawComma = true; // first comma at the var()'s own level = fallback start
      }
    }
  }
}

/**
 * Resolve `var(--ref[, fallback])` chains within a single scope map. Iterative
 * with a fixpoint; unresolved refs fall through to their fallback or are left
 * as a literal var() string (e.g. a ref to a property that lives in another
 * scope). Deterministic.
 *
 * `varRe` captures at most one level of nested parens inside a fallback; a
 * deeper nest is rejected up-front by `assertVarFallbackDepth` so it can never
 * silently mis-resolve (B4).
 */
function resolveValue(value, scope, seen = new Set()) {
  assertVarFallbackDepth(value);
  const varRe = /var\(\s*(--[\w-]+)\s*(?:,([^()]*(?:\([^()]*\)[^()]*)*))?\)/;
  let v = value;
  let guard = 0;
  while (varRe.test(v) && guard < 50) {
    guard++;
    v = v.replace(varRe, (_full, ref, fallback) => {
      if (Object.prototype.hasOwnProperty.call(scope, ref) && !seen.has(ref)) {
        const next = new Set(seen);
        next.add(ref);
        return resolveValue(scope[ref], scope, next);
      }
      if (fallback !== undefined) return resolveValue(fallback.trim(), scope, seen);
      return `var(${ref})`; // leave unresolved literal
    });
  }
  return v.trim();
}

/** Resolve every entry of a raw map against a resolution scope. */
function resolveMap(rawMap, scope) {
  /** @type {Record<string,string>} */
  const out = {};
  for (const key of Object.keys(rawMap)) {
    out[key] = resolveValue(rawMap[key], scope);
  }
  return out;
}

/**
 * Build the whole token model from already-read stylesheets. Pure: takes
 * `[{ name, css }]` (name = the bare filename, used for family attribution) and
 * returns `{ tokens, themes }` with the exact key insertion order the emitted
 * artifacts depend on.
 *
 * @param {Array<{name: string, css: string}>} files
 */
function buildTokens(files) {
  /** raw declarations per group, last-write-wins within a group. */
  const themeNames = deriveThemeNames(files);
  const groups = { base: {} };
  for (const t of themeNames) groups[`theme:${t}`] = {};
  for (const d of DENSITY_NAMES) groups[`density:${d}`] = {};

  /**
   * Source file for each `base` (`:root`) declaration, last-write-wins in lockstep
   * with `groups.base` above. Used to categorize base vars by their originating
   * file (e.g. typography.css → typography) instead of by guessing from the key
   * prefix — see `categoryFor` below. This is what keeps colors.css keys such as
   * `--text-muted` out of `tokens.typography` (B1) and makes adding a new token
   * family a one-file affair (CQ2).
   */
  const baseSource = {};

  // Sort by name so the walk order is deterministic regardless of the order the
  // caller listed the directory in.
  const ordered = [...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  for (const file of ordered) {
    if (NON_TOKEN_CSS.has(file.name)) continue; // index only @imports + has reset rules (no tokens)
    for (const rule of parseRules(file.css, `src/css/${file.name}`)) {
      for (const sel of rule.selectors) {
        const g = classify(sel, themeNames);
        if (!g) {
          // phlix-tokens-021 fail-loud, widened by S-tokens-007 to
          // [data-density]. A well-formed `[data-theme='x']` can
          // never land here: `deriveThemeNames` collects every THEME_SELECTOR_RE
          // match from this same file walk, so its name is by construction in
          // `themeNames`. Reaching this branch with `[data-theme` in the
          // selector therefore means a NEAR-MISS — an unquoted value
          // (`[data-theme=nocturne]`), an attribute flag (`[data-theme='x' i]`),
          // a compound selector (`[data-theme='x'] .panel`), a stray space —
          // whose `--` declarations would otherwise be dropped in total silence
          // while the browser still applies them. The committed artifacts then
          // quietly diverge from the CSS, which is exactly how a mis-scoped
          // theme override becomes invisible to every non-CSS consumer. Refuse
          // the run, in the same fail-closed family as assertVarFallbackDepth
          // and assertNonVacuous. Non-[data-theme selectors (.foo, #bar, reset
          // rules) stay ignored by design, and the NON_TOKEN_CSS carve-out
          // above keeps exempting index.css wholesale.
          //
          // The density arm carried the identical silent-drop hole until
          // S-tokens-007, and its convictable set is WIDER than the theme
          // arm's by construction: density names are the fixed DENSITY_NAMES
          // roster, never derived from the walk, so even the well-formed
          // `[data-density='roomy']` classifies to nothing. A new density is
          // a deliberate src/themes.ts + DENSITY_NAMES edit (selector-twins
          // pins the CSS to that roster), so an off-roster block is always a
          // mistake — exactly the tokens-012 finding. The roster is named in
          // the message because, unlike a theme near-miss, the fix here is
          // usually a wrong value rather than a wrong spelling.
          const claim =
            sel.includes('[data-theme')
              ? { attr: 'data-theme', noun: 'theme', roster: null }
              : sel.includes('[data-density')
                ? { attr: 'data-density', noun: 'density', roster: DENSITY_NAMES }
                : null;
          if (claim) {
            throw new Error(
              `generate-tokens: selector ${JSON.stringify(sel)} in src/css/${file.name} ` +
                `contains \`[${claim.attr}\` but classifies to no ${claim.noun} — its custom ` +
                'properties would be silently dropped from the token model. The parser ' +
                `only reads the bare form [${claim.attr}='name'] (quoted value, no ` +
                'attribute flags, no combinators or compound selectors)' +
                (claim.roster
                  ? `; the ${claim.noun} roster is ${claim.roster.map((d) => `'${d}'`).join(', ')}`
                  : '') +
                '; fix the selector or move the rule out of the token stylesheets.',
            );
          }
          continue; // not :root, not theme, not density — contributes nothing by design
        }
        for (const d of rule.decls) {
          groups[g][d.prop] = d.value;
          if (g === 'base') baseSource[d.prop] = file.name;
        }
      }
    }
  }

  // Base resolves against itself.
  const baseResolved = resolveMap(groups.base, groups.base);

  // A theme's own declared vars resolve against base ∪ theme-raw.
  const themeResolved = {};
  for (const t of themeNames) {
    const themeRaw = groups[`theme:${t}`];
    const scope = { ...groups.base, ...themeRaw };
    themeResolved[t] = resolveMap(themeRaw, scope);
  }

  // Density groups resolve against base ∪ that density (rem literals, no var refs today).
  const densityResolved = {};
  for (const d of DENSITY_NAMES) {
    const dRaw = groups[`density:${d}`];
    densityResolved[d] = resolveMap(dRaw, { ...groups.base, ...dRaw });
  }

  // Categorized base subsets — partition base vars by token family for the
  // `tokens.spacing/radius/shadow/motion/typography` convenience objects. The
  // family comes from FILE_FAMILY (source file), never from a key prefix; an
  // unknown source file maps to null (ignored) rather than being guessed into a
  // family, so a new file is a deliberate FILE_FAMILY add.
  const categoryFor = (key) => {
    const file = baseSource[key];
    if (file === undefined) return null;
    return Object.prototype.hasOwnProperty.call(FILE_FAMILY, file) ? FILE_FAMILY[file] : null;
  };
  const spacing = {};
  const radius = {};
  const motion = {};
  const typography = {};
  for (const key of Object.keys(baseResolved)) {
    const cat = categoryFor(key);
    if (cat === 'spacing') spacing[key] = baseResolved[key];
    else if (cat === 'radius') radius[key] = baseResolved[key];
    else if (cat === 'motion') motion[key] = baseResolved[key];
    else if (cat === 'typography') typography[key] = baseResolved[key];
  }
  // Shadows live in theme blocks (not base): shadow.css declares distinct
  // ladders per theme (daylight is brown-tinted + softer, midnight is heavier).
  // Emit `tokens.shadow` as a PER-THEME map (mirroring `tokens.density`'s shape)
  // so a non-CSS consumer (React Native / Roku) gets the correct ladder for the
  // active theme instead of always the Nocturne dark ladder (CQ3). Each theme's
  // own resolved `--shadow-*` / `--glow-*` keys are surfaced — the one
  // prefix-keyed partition, documented on FILE_FAMILY (phlix-tokens-025).
  const shadow = {};
  for (const t of themeNames) {
    shadow[t] = {};
    for (const key of Object.keys(themeResolved[t])) {
      if (key.startsWith('--shadow-') || key.startsWith('--glow-')) {
        shadow[t][key] = themeResolved[t][key];
      }
    }
  }

  const tokens = {
    base: baseResolved,
    ...themeResolved,
    spacing,
    radius,
    shadow,
    motion,
    density: densityResolved,
    typography,
  };

  // Flat per-theme resolved map = base ∪ theme.
  const themes = {};
  for (const t of themeNames) {
    themes[t] = { ...baseResolved, ...themeResolved[t] };
  }

  return { tokens, themes };
}

/**
 * Throw unless the built model actually contains tokens.
 *
 * This is the second half of the silent-no-op fix. Removing the main-guard
 * makes `main()` always run; this makes a run that produced NOTHING a loud
 * non-zero exit instead of a quiet success. Without it, `npm run generate` can
 * still write two structurally valid but empty artifacts (all-`{}` maps) and
 * report success — and CI's `git diff --exit-code` gate would then be comparing
 * two files that no longer describe the CSS at all. Fail closed, exactly as
 * `assertVarFallbackDepth` does for an unresolvable value.
 *
 * What is asserted: first, that no derived theme name collides with one of
 * the `STRUCTURAL_TOKEN_KEYS` spread around it in the emitted object
 * (phlix-tokens-022); then `tokens.base`, each of the three themes, each of
 * the two density variants, and every token FAMILY declared with a non-null
 * value in
 * `FILE_FAMILY` (`spacing`, `radius`, `motion`, `typography`, plus `shadow` per
 * theme). The family checks are derived from `FILE_FAMILY` itself rather than
 * hardcoded, so adding a token family stays the single-entry change CQ2 made it:
 * the new family gets its vacuity assertion for free. They close a real hole —
 * with `typography.css` deleted the generator emitted `tokens.typography = {}`
 * and exited 0, which CI's drift gate catches only if nobody commits the
 * regenerated artifact.
 *
 * Deliberate strictness, recorded here so a future refactor is not misdiagnosed
 * as a bug in this function: the per-theme check requires each theme to declare
 * at least one of its OWN vars, which is stricter than semantically necessary for
 * whichever theme doubles as the `:root` default. A Nocturne expressed purely as
 * `:root` defaults, with no `[data-theme='nocturne']` block anywhere, is a
 * coherent design and would still fail here. It is safe today only because this
 * repo's established idiom is the FOLDED selector `:root, [data-theme='nocturne']`
 * (colors.css, shadow.css — and density.css does the same for `comfortable`),
 * which populates the base group and the theme group from one block. If the CSS
 * ever moves to `:root`-only defaults, RELAX THIS ASSERTION DELIBERATELY (assert
 * on `themes[t]`, the flat base ∪ theme merge, instead of `tokens[t]`) rather
 * than treating the failure as an assertion bug.
 *
 * @param {{tokens: Record<string, unknown>, themes: Record<string, unknown>}} built
 */
function assertNonVacuous(built) {
  // tokens.shadow is keyed by exactly the derived theme names (buildTokens
  // seeds one entry per theme), so it carries the list without a new field.
  const themeNames = Object.keys(built.tokens?.shadow ?? {});
  const { tokens } = built;
  const count = (o) => Object.keys(o ?? {}).length;

  // A theme named like a structural key would collide inside the emitted
  // `tokens` object (phlix-tokens-022): `{ base, ...themeResolved, spacing,
  // … }` means one silently overwrites the other by spread order, the CSS
  // still parses, and the artifact quietly loses a whole theme's (or
  // family's) values. Refuse the model before anything is written.
  for (const t of themeNames) {
    if (STRUCTURAL_TOKEN_KEYS.includes(t)) {
      throw new Error(
        `generate-tokens: theme '${t}' collides with the structural token key ` +
          `'${t}' — in the emitted \`tokens\` object one silently overwrites the ` +
          `other depending on spread order. Rename the [data-theme='${t}'] ` +
          `selector in src/css/*.css.`,
      );
    }
  }

  if (count(tokens.base) === 0) {
    throw new Error(
      'generate-tokens: parsed 0 `:root` custom properties — refusing to write an empty ' +
        'token artifact and report success. Check that src/css/*.css still declares `:root { --… }`.',
    );
  }
  if (themeNames.length === 0) {
    throw new Error(
      'generate-tokens: derived 0 themes — refusing to write a theme-less token artifact and ' +
        "report success. Check that src/css/*.css still declares [data-theme='…'] { --… }.",
    );
  }
  for (const t of themeNames) {
    if (count(tokens[t]) === 0) {
      throw new Error(
        `generate-tokens: theme '${t}' resolved to 0 tokens — refusing to write an empty ` +
          `theme map and report success. Check that src/css/*.css still declares ` +
          `[data-theme='${t}'] { --… }.`,
      );
    }
  }
  for (const d of DENSITY_NAMES) {
    if (count(tokens.density?.[d]) === 0) {
      throw new Error(
        `generate-tokens: density '${d}' resolved to 0 tokens — refusing to write an empty ` +
          `density map and report success. Check that src/css/density.css still declares ` +
          `[data-density='${d}'] { --… }.`,
      );
    }
  }
  // Every token family FILE_FAMILY declares must have produced at least one
  // token. Driven off FILE_FAMILY so a new family is still a one-entry change.
  for (const [file, family] of Object.entries(FILE_FAMILY)) {
    if (family === null) continue; // contributes to no family map by design
    if (family === 'shadow') {
      // tokens.shadow is a PER-THEME map (CQ3), not a flat base subset, so each
      // theme's ladder is asserted separately.
      for (const t of themeNames) {
        if (count(tokens.shadow?.[t]) === 0) {
          throw new Error(
            `generate-tokens: the '${t}' shadow ladder resolved to 0 tokens — refusing to ` +
              `write an empty family map and report success. Check that src/css/${file} still ` +
              `declares --shadow-… / --glow-… under [data-theme='${t}'].`,
          );
        }
      }
      continue;
    }
    if (count(tokens[family]) === 0) {
      throw new Error(
        `generate-tokens: token family '${family}' resolved to 0 tokens — refusing to write ` +
          `an empty family map and report success. Check that src/css/${file} still exists and ` +
          `declares :root { --… }.`,
      );
    }
  }
}

/** Render src/tokens.generated.json. Pure. */
function renderJson({ tokens, themes }) {
  return JSON.stringify({ tokens, themes }, null, 2) + '\n';
}

/**
 * Render src/tokens.generated.ts. Pure.
 *
 * S-tokens-009 (phlix-tokens-025): both emitted literals ride a recursive
 * `deepFreeze()` wrapper. `as const` is a COMPILE-TIME promise only — the
 * shipped object was fully mutable at runtime, so one consumer writing
 * `tokens.shadow.nocturne['--x'] = 'y'` silently corrupted every LATER reader
 * of the shared module instance (the finding's defect). The emitted freeze
 * runs at module init over parents AND nested maps: a shallow
 * `Object.freeze(tokens)` would leave each theme/family map writable, which is
 * exactly the half-freeze the red-at-parent test convicts. Strict-mode ESM
 * consumers get a TypeError on such a write; even a sloppy-mode one gets a
 * silent no-op — the artifact can never drift under a reader.
 * `resolveTheme()` keeps its mutable surface: it returns a fresh spread copy,
 * so per-consumer mutation of the COPY (the documented pattern, incl. the
 * compact-density overlay) is unaffected. JSON bytes are deliberately NOT
 * frozen or otherwise changed — `renderJson` output and therefore
 * dist/tokens.json and the data md5 semantics stay exactly as they were; only
 * the generated TS literals move, and per the seat NOTE they ride the next
 * tag cut with the ui/mobile re-vendor wave.
 */
function renderTs({ tokens, themes }) {
  return (
    `/* AUTO-GENERATED by scripts/generate-tokens.mjs — DO NOT EDIT BY HAND.\n` +
    `   Regenerate with \`npm run generate\`. Source of truth: src/css/*.css. */\n\n` +
    `import type { Density, ThemeName } from './themes.js';\n\n` +
    `export interface Tokens {\n` +
    `  base: Record<string, string>;\n` +
    Object.keys(tokens.shadow)
      .map((t) => `  ${t}: Record<string, string>;\n`)
      .join('') +
    `  spacing: Record<string, string>;\n` +
    `  radius: Record<string, string>;\n` +
    `  shadow: Record<ThemeName, Record<string, string>>;\n` +
    `  motion: Record<string, string>;\n` +
    `  density: Record<Density, Record<string, string>>;\n` +
    `  typography: Record<string, string>;\n` +
    `}\n\n` +
    `/**\n` +
    ` * Recursive runtime freeze (phlix-tokens-025). \`as const\` keeps mutation out\n` +
    ` * of the TYPE system only; freezing here keeps it out of the RUNTIME too,\n` +
    ` * parents AND nested maps alike, so no consumer can write through a shared\n` +
    ` * reference and corrupt later readers of this module instance. The return\n` +
    ` * type is T unchanged: the literal key/value types survive the wrapper.\n` +
    ` */\n` +
    `function deepFreeze<T extends object>(value: T): T {\n` +
    `  Object.freeze(value);\n` +
    `  for (const child of Object.values(value)) {\n` +
    `    if (child !== null && typeof child === 'object') {\n` +
    `      deepFreeze(child as object);\n` +
    `    }\n` +
    `  }\n` +
    `  return value;\n` +
    `}\n\n` +
    `export const tokens = deepFreeze(${JSON.stringify(tokens, null, 2)} as const satisfies Tokens);\n\n` +
    `/** Flat resolved custom-property map per theme (base vars ∪ theme overrides). */\n` +
    `const FLAT_THEMES = deepFreeze(${JSON.stringify(themes, null, 2)} as const satisfies Record<ThemeName, Record<string, string>>);\n\n` +
    `/**\n` +
    ` * Flat resolved token map for a theme — concrete values (var() refs resolved),\n` +
    ` * for React Native / Roku / any non-CSS consumer. clamp()/rgba() strings are\n` +
    ` * preserved as-is.\n` +
    ` *\n` +
    ` * Keys and values are LITERAL types (phlix-tokens-004): the returned map's\n` +
    ` * key set is the theme's own custom properties, so a typo'd key is a compile\n` +
    ` * error instead of a \`string\`-typed \`undefined\`. Read it as a\n` +
    ` * \`Record<string, string>\` when you need to index it dynamically.\n` +
    ` *\n` +
    ` * Density: the map carries the COMFORTABLE density values (\`--control-h\`,\n` +
    ` * \`--control-pad-x\`, …), because density.css folds \`comfortable\` into \`:root\`.\n` +
    ` * There is no density parameter; for compact, spread the variant over it:\n` +
    ` *   \`{ ...resolveTheme(name), ...tokens.density.compact }\`\n` +
    ` */\n` +
    `export function resolveTheme<N extends ThemeName>(name: N): (typeof FLAT_THEMES)[N] {\n` +
    `  return { ...FLAT_THEMES[name] } as (typeof FLAT_THEMES)[N];\n` +
    `}\n`
  );
}

export {
  attributeSelectorPattern,
  attributeSelectorScan,
  THEME_SELECTOR_RE,
  deriveThemeNames,
  DENSITY_NAMES,
  STRUCTURAL_TOKEN_KEYS,
  NON_TOKEN_CSS,
  FILE_FAMILY,
  stripComments,
  parseRules,
  classify,
  assertVarFallbackDepth,
  resolveValue,
  resolveMap,
  buildTokens,
  assertNonVacuous,
  renderJson,
  renderTs,
};
