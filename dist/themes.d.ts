/**
 * Theme / density type unions + the DOM attribute contract, ported (Vue-free)
 * from phlix-ui's preferences store and `useTheme` composable.
 *
 * The attribute names below are the single source of truth for how a web client
 * reflects a theme onto an element (`<html>` in practice): `data-theme`,
 * `data-density`, `data-reduced-motion`. The token CSS is scoped to these exact
 * selectors, so they must stay in lockstep with `src/css/*.css`.
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */
import { type AccentScheme } from './accent.js';
export type ThemeName = 'nocturne' | 'daylight' | 'midnight';
export type Density = 'comfortable' | 'compact';
/** All selectable themes, in canonical order. */
export declare const THEMES: readonly ThemeName[];
/**
 * Density names as a const tuple — the single source for the density list
 * (phlix-tokens-020). `DENSITIES` is the widened readonly view of it; the
 * generator (`scripts/lib/tokens.mjs`) mirrors this tuple and its emitted
 * `Tokens` interface references the `Density` union instead of re-spelling
 * its members. `test/lib-tokens.test.mjs` pins the generator's mirror to
 * this tuple (order-sensitive), so drift reddens the suite.
 */
export declare const DENSITY_NAMES: readonly ["comfortable", "compact"];
/** All selectable densities, in canonical order. */
export declare const DENSITIES: readonly Density[];
/**
 * Which accent-text law each theme follows: 'dark' themes render accent text
 * with the accent hue itself, 'light' themes must darken it to clear AA on
 * their light surfaces (colors.css). This map mirrors each `[data-theme]`
 * block's own `color-scheme:` declaration — test/tokens.test.ts pins that
 * equality against the parsed colors.css, so a block renamed or re-schemed
 * without updating this map reddens the suite (LW-073). applyTokenAttributes
 * uses it to pick the derivation branch for an accent override.
 */
export declare const THEME_SCHEMES: Record<ThemeName, AccentScheme>;
/** First-time / fallback theme — Nocturne (the dark default `:root` resolves to). */
export declare const DEFAULT_THEME: ThemeName;
/** First-time / fallback density. */
export declare const DEFAULT_DENSITY: Density;
/** DOM attribute that selects the active theme block in the token CSS. */
export declare const DATA_THEME = "data-theme";
/** DOM attribute that selects the active density block in the token CSS. */
export declare const DATA_DENSITY = "data-density";
/** DOM attribute that forces the reduced-motion path (set to the string 'true'). */
export declare const DATA_REDUCED_MOTION = "data-reduced-motion";
/** Options for `applyTokenAttributes`. */
export interface TokenAttributeOptions {
    theme: ThemeName;
    density: Density;
    /** When true, sets data-reduced-motion='true'; when false, removes it. */
    reducedMotion?: boolean;
    /** Optional accent hex override. When provided + parseable, sets the accent
     *  custom properties inline; when null/omitted/unparseable the accent vars are
     *  cleared so the theme's default amber applies. */
    accent?: string | null;
}
/** Minimal element surface used by `applyTokenAttributes` — satisfied by an
 *  `HTMLElement` without pulling in the DOM lib at the type level. */
export interface TokenTarget {
    setAttribute(name: string, value: string): void;
    removeAttribute(name: string): void;
    style: {
        setProperty(prop: string, value: string): void;
        removeProperty(prop: string): void;
    };
}
/**
 * Reflect a theme/density/reduced-motion (+ optional accent override) onto a DOM
 * element. Pure aside from the element mutation, and a no-op when no DOM is
 * available (guarded via `typeof document`) and no explicit element is passed —
 * so it is safe to call in SSR / React Native bundles. Mirrors phlix-ui
 * `applyToRoot`, minus Vue reactivity.
 */
export declare function applyTokenAttributes(el: TokenTarget | null | undefined, opts: TokenAttributeOptions): void;
