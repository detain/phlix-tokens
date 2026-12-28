/**
 * @phlix/tokens — framework-agnostic design tokens for Phlix.
 * @copyright 2026 Joe Huss <detain@interserver.net>
 *
 * The single source of truth for theme tokens shared across web clients
 * (phlix-ui directly; windows and tizen via its bundle) and the React Native
 * phlix-mobile-client (JS map), and INTENDED for the Roku adoption still
 * outstanding — the JS/JSON maps exist for exactly that non-CSS adoption;
 * Roku does not depend on this package yet.
 * Pure TypeScript: NO dependency on Vue / Pinia / vue-router.
 *
 *   Web:  import '@phlix/tokens/style.css';
 *   RN:   import { tokens, resolveTheme } from '@phlix/tokens';
 *
 * This list is hand-curated, so it is pinned: `test/barrel-exports.test.ts`
 * derives every module's named exports from source and requires set-equality
 * with the clauses below in both directions. The two const-tuple rosters
 * (`THEME_NAMES`, `DENSITY_NAMES`) are the ONLY deliberate exemptions — they
 * carry `@internal` docblocks and are in the test's pinned exemption roster,
 * so the published JS surface is exactly these 22 values + 7 types and the
 * next forgotten export reddens the suite instead of hiding here (S-tokens-011
 * / phlix-tokens-019).
 */

export {
  tokens,
  resolveTheme,
  type Tokens,
} from './tokens.generated.js';

export {
  type ThemeName,
  type Density,
  THEMES,
  DENSITIES,
  THEME_SCHEMES,
  DEFAULT_THEME,
  DEFAULT_DENSITY,
  DATA_THEME,
  DATA_DENSITY,
  DATA_REDUCED_MOTION,
  type TokenAttributeOptions,
  type TokenTarget,
  applyTokenAttributes,
} from './themes.js';

export {
  type RGB,
  parseHex,
  toHex,
  lighten,
  darken,
  rgba,
  luminance,
  ACCENT_KEYS,
  ACCENT_INK_DARK,
  ACCENT_INK_LIGHT,
  type AccentScheme,
  type AccentRole,
  LIGHT_TEXT_REFERENCE,
  deriveAccentVars,
} from './accent.js';
