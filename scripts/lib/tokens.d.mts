/**
 * Type declarations for the pure helpers exported by `scripts/lib/tokens.mjs`.
 *
 * `scripts/lib/tokens.mjs` is side-effect free, so importing it from a test can
 * never write a file — which is why `scripts/generate-tokens.mjs` needs no
 * `import.meta.url === pathToFileURL(process.argv[1]).href` main-guard (that
 * idiom silently evaluates false through a symlink and turned the whole
 * generator into a zero-output, exit-0 no-op; see the header of
 * scripts/lib/tokens.mjs).
 *
 * This file declares only the surface imported from TYPESCRIPT (test/tokens.test.ts
 * and, since phlix-tokens-024, test/selector-twins.test.ts).
 * The module exports more than this — assertNonVacuous, classify, stripComments,
 * resolveMap, deriveThemeNames, DENSITY_NAMES, NON_TOKEN_CSS, FILE_FAMILY —
 * consumed by plain-`.mjs` callers (scripts/generate-tokens.mjs,
 * test/generate-tokens.test.mjs) that TypeScript never type-checks. Add a
 * declaration here BEFORE importing any of those from a `.ts` file; a
 * declaration with no TypeScript consumer is a lie waiting to drift, so the
 * list is kept deliberately short rather than exhaustive.
 */

/**
 * Resolve `var(--ref[, fallback])` chains within a single scope map. Throws via
 * `assertVarFallbackDepth` if a fallback nests parentheses deeper than the
 * single-level resolver supports (B4 — fail closed, never silently mis-resolve).
 */
export function resolveValue(
  value: string,
  scope: Record<string, string>,
  seen?: Set<string>,
): string;

/**
 * Throw if a `var()` fallback nests parentheses deeper than one level (which the
 * generator's single-level `varRe` cannot correctly capture). No-op otherwise.
 */
export function assertVarFallbackDepth(value: string): void;

/**
 * Parse a flat CSS string into `{ selectors, decls }` rule blocks (custom
 * properties only). Throws on any `@media`/`@supports`/`@layer`/`@document`/
 * `@keyframes`/`@font-face` BLOCK — the flat scan cannot model nesting and
 * would silently mis-scope or drop its contents (phlix-tokens-027). Bare
 * `@import` statements are skipped, not thrown. `label` names the source in
 * the error message.
 */
export function parseRules(
  css: string,
  label?: string,
): Array<{ selectors: string[]; decls: Array<{ prop: string; value: string }> }>;

/**
 * Canonical quote-tolerant attribute-selector pattern for one data-attribute
 * (phlix-tokens-024): `[attr='v']` and `[attr="v"]`, closing quote tied to the
 * opening one by backreference, value class `[\w-]+` (group 2). Single source
 * for the generator's anchored `THEME_SELECTOR_RE` and the
 * `test/selector-twins.test.ts` value scan, so the two views of the shipped
 * CSS cannot drift dialects. Returns unanchored regex source.
 */
export function attributeSelectorPattern(attr: string): string;

/**
 * Global-scan RegExp ('g') over a CSS blob collecting one attribute's
 * selector values (group 2); same dialect as `attributeSelectorPattern`.
 */
export function attributeSelectorScan(attr: string): RegExp;

/**
 * Anchored full-selector match for a bare `[data-theme='x']` /
 * `[data-theme="x"]` selector; group 2 is the theme name. Built from
 * `attributeSelectorPattern` (phlix-tokens-024).
 */
export const THEME_SELECTOR_RE: RegExp;

/**
 * The token model produced by `buildTokens`: `tokens` keyed by family
 * (`base`, per-theme, spacing/radius/motion/typography, and the two
 * per-name sub-maps `shadow` / `density`), plus `themes` — the flat
 * base-∪-theme merge per theme name that both renderers consume.
 * (S-tokens-09: declared for the in-repo regeneration-drift pin in
 * test/tokens.test.ts, which re-derives the committed artifacts with these
 * exact functions.)
 */
export interface BuiltTokens {
  tokens: Record<string, Record<string, string> | Record<string, Record<string, string>>>;
  themes: Record<string, Record<string, string>>;
}

/**
 * Fold parsed per-file rule blocks into the token model. Pure — every input
 * arrives as a string; reads no files, writes nothing. Throws on a
 * `[data-theme`-bearing selector that classifies to nothing
 * (phlix-tokens-021) and on over-nested var() fallbacks (B4).
 */
export function buildTokens(files: Array<{ name: string; css: string }>): BuiltTokens;

/** Render src/tokens.generated.json content: JSON.stringify 2-space + '\n'. Pure. */
export function renderJson(built: BuiltTokens): string;

/** Render src/tokens.generated.ts content (AUTO-GENERATED banner + consts). Pure. */
export function renderTs(built: BuiltTokens): string;
