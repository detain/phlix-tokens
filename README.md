# @phlix/tokens

[![CI](https://github.com/detain/phlix-tokens/actions/workflows/ci.yml/badge.svg)](https://github.com/detain/phlix-tokens/actions/workflows/ci.yml)
[![Version](https://img.shields.io/github/v/tag/detain/phlix-tokens?label=version&sort=semver)](https://github.com/detain/phlix-tokens/tags)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

Framework-agnostic **design tokens** for Phlix — the single source of truth
for the web theme tokens. Inside this package the CSS, JS and JSON forms are
generated from one source and CI-gated so they never drift.

That guarantee covers the package's own forms only. Plugin themes may still
override individual tokens at runtime through the server's
`ThemeTokenAllowlist`; that override layer lives in the theme repos, outside
this package's drift gate.

Across the estate, adoption is by mechanism:

- **Direct consumers:** phlix-ui (imports `@phlix/tokens/style.css`, reads the
  `./css/*` text in tests, and consumes `deriveAccentVars` from the JS entry —
  it does not import the JS/JSON token maps; pins
  `github:detain/phlix-tokens#v0.2.4`) , phlix-mobile-client (imports the JS
  map — `src/theme/serverTheme.ts` reads `resolveTheme`; joined the direct
  roster at the S-tokens-18 re-pin wave; pins
  `github:detain/phlix-tokens#v0.2.4`) and phlix-server
  (vendors the package through composer, pinned to the immutable commit-sha
  archive — `archive/<sha>.tar.gz` + `reference` + `shasum`; its
  `ColorsCssParityTest` byte-pins `src/css/colors.css`).
- **Indirect, via the phlix-ui bundle:** the windows and tizen clients — their
  shipped SPA bundles embed this package's CSS; they do not depend on the
  package themselves.
- **Deliberate terminal-palette mirror:** the console client
  (phlix-console-client). Its `src/Ui/Theme.php` hand-tunes ANSI hexes for
  terminal surfaces — a different medium with its own legibility math — so its
  values are NOT copied from here and must never be diffed against it. What IS
  shared is the vocabulary: `test/themes-vocabulary.test.mjs` pins the theme-id
  set (nocturne/daylight/midnight) set-equal across this package's `THEMES`,
  phlix-server's `BuiltInThemes::IDS` and the console's preset ids. Ids in
  lockstep; values deliberately divergent.
- **Not yet migrated:** Roku. It does **not** depend on `@phlix/tokens`
  today and keeps hand-maintained values; the resolved JS/JSON
  token maps exist for exactly that future adoption, and its current
  copies are not drift-protected by this package.

It has **no dependency on Vue, Pinia, or vue-router**, so it is safe to import
from a React Native bundle — phlix-mobile-client does — and stays safe for the
Roku adoption still outstanding.

The authoritative web artifact is the CSS in [`src/css/`](./src/css). These
files were extracted byte-for-byte from phlix-ui's `src/tokens/` at 0.1.0;
since phlix-ui #137 the direction is inverted — `phlix-ui/src/tokens/` no
longer holds the token CSS and instead imports this package's `style.css`.
The JS token objects in `src/tokens.generated.ts` are **generated** from that
CSS (var() references resolved to concrete values per theme), guaranteeing
zero drift between the CSS and JS/JSON forms shipped from here.

## Install

```sh
npm i github:detain/phlix-tokens#v0.2.4
```

Pin a tag: `phlix-tokens` is consumed by tag-pinned tarball across the estate.
The bare `github:detain/phlix-tokens` form resolves the moving default branch.
The npm-registry name is not published.

Dated dist-identity note (2026-12-24): a tag-pinned install gets the
**tag's** bytes, not master's current ones. `v0.2.4`'s dist identity is its
tag commit `9b210f98`: `git diff --name-only v0.2.4..HEAD -- dist/` moves
`phlix-tokens.cjs` and both source maps (the dep-wave 2026-12-16 carrier
rebuild `7aa6c5e` — esbuild/minifier generation only; `phlix-tokens.js`
and `tokens.json` are byte-identical across the range), and there was no
re-cut. Consumers pinned to `#v0.2.4` (ui, mobile, the server composer
archive at `9b210f98`) therefore resolve the pre-rebuild CJS. The split
self-heals at v0.2.5: the cut ritual re-runs the build at the exact tagged
tip, so the next tag's dist bytes are its own.

The consumers' own manifests are the living pin truth — phlix-ui
`package.json` (`@phlix/tokens`) and phlix-server `composer.json`
(`detain/phlix-tokens`); this README does not track them. One dated reading:
as measured 2026-11-12, the server vendors the `v0.2.3` tag archive and
byte-pins `src/css/colors.css`, while ui still pins `#v0.2.1` — the ui tag-pin
bump is the last leg of the coordinated release order below. Re-measured
2026-12-11 (PLATE-12v): the S-tokens-18 wave moved ui to `#v0.2.3` (consumed
that lag) and added the same direct pin to phlix-mobile-client; the `v0.2.4`
cut now sits ahead of both under fresh dated tolerances, and phlix-server
still vendors the `v0.2.3` archive — its re-pin (composer pair + parity sha)
is a booked duty of the server's own lane, opened by the `colors.css` move in
this range.

## Usage — web: CSS variables (custom properties)

A full generated enumeration — every custom property with its resolved value
(theme- and density-keyed families side by side) — lives in
[`docs/token-reference.md`](./docs/token-reference.md); rebuild it with
`npm run generate:reference`. The doc ends with the static **accent
derivation law** appendix: the six-key `--accent*` block law every plugin
theme hand-copies (with the drifted alpha inventory and the daylight
exception) and the theme-id × web-accent × terminal-accent cross-surface
table — that section is the pin target a theme repo's follow-up test asserts
its block against.

Import the self-contained stylesheet once at app entry. It declares the token
custom properties scoped to `:root` and the `[data-theme=…]` / `[data-density=…]`
blocks; the `[data-reduced-motion=…]` kill-switch is scoped the same way, to the
subtree carrying the attribute. Note that `style.css` = tokens **+ an opinionated global reset + two
utility classes**: the same file also ships `*, *::before, *::after` margin
zeroing and `box-sizing`, list/button/link resets, and the `.numeric` /
`.eyebrow` helpers. For tokens only, skip `style.css` and import the individual
family files instead (below):

```ts
import '@phlix/tokens/style.css';
```

Then select a theme/density on `<html>` (or any element) — either by setting the
attributes yourself or via the helper:

```ts
import { applyTokenAttributes } from '@phlix/tokens';

applyTokenAttributes(document.documentElement, {
  theme: 'nocturne',     // 'nocturne' | 'daylight' | 'midnight'
  density: 'comfortable', // 'comfortable' | 'compact'
  reducedMotion: false,
  accent: null,          // or a hex string to override the default amber
});
```

Individual token files are also exported if you want to import a subset:

```ts
import '@phlix/tokens/css/colors.css';
import '@phlix/tokens/css/spacing.css';
```

## Usage — non-CSS consumers (React Native / Roku, resolved values)

phlix-mobile-client imports the JS map today; Roku does not depend on this
package yet (see the adoption list above) — when it migrates, this is the
path. There are no CSS custom properties in React
Native, so read the **flat resolved map** for a theme. Every `var(--ref)` is
already resolved to a concrete value; `clamp()` / `rgba()` strings are
preserved as-is (they are CSS functional notation, not parseable numbers).

```ts
import { tokens, resolveTheme } from '@phlix/tokens';

const t = resolveTheme('nocturne');
t['--bg'];     // '#0b0a08'
t['--accent']; // '#f5a524'
t['--text'];   // '#f3ece1'

tokens.spacing['--space-4'];   // '1rem'
tokens.radius['--radius-lg'];  // '14px'
tokens.density.compact['--control-h']; // '2.125rem'
tokens.shadow.nocturne['--shadow-2'];  // '0 4px 14px rgba(0, 0, 0, 0.48)'
```

`resolveTheme()` maps carry the **comfortable** density values (`--control-h`
etc. come from the `:root` fold); for compact, spread the variant over the flat
map: `{ ...resolveTheme('nocturne'), ...tokens.density.compact }`.

`tokens.shadow` is keyed by theme name (`Record<ThemeName, Record<string, string>>`)
so each theme's `--shadow-*` / `--glow-*` ladder resolves correctly.

**Fonts: stacks here, faces elsewhere.** The `--font-display` / `--font-sans` /
`--font-mono` stacks name **Fraunces**, **Hanken Grotesk** and **JetBrains Mono**,
but this package ships the *stacks only* — the `@font-face` declarations live in
the app shell (`phlix-ui/src/assets/fonts/fonts.css`), not in this repo. Resolved
values handed to a React Native or Roku consumer therefore reference family names
the platform does not know: register the fonts on that platform yourself, or
accept the stack's system fallbacks.

The same data is also available as JSON. The document's top-level envelope is
`{ tokens, themes }`: `data.tokens` is the same map as the `tokens` import
(a bare `data` is **not** the same shape), and `data.themes` carries the flat
per-theme resolved maps behind `resolveTheme`:

```ts
import data from '@phlix/tokens/tokens.json' with { type: 'json' };
```

The `with { type: 'json' }` import attribute is mandatory under Node ESM (without it the load throws `ERR_IMPORT_ATTRIBUTE_MISSING`); bundlers such as Vite accept the bare form too, but the attributed form works on both.

### Deriving a custom accent

`deriveAccentVars(hex, scheme?)` produces the full accent role set
(hover/active/soft/ring/text/contrast) from a single hex — the same pure logic
phlix-ui's accent picker uses:

```ts
import { deriveAccentVars } from '@phlix/tokens';

deriveAccentVars('#3366ff');          // dark-scheme target (default)
deriveAccentVars('#3366ff', 'light'); // light-scheme target (e.g. daylight)
// { '--accent': '#3366ff', …, '--accent-text': …, '--accent-contrast': '#ffffff' }
```

`parseHex` — and therefore `deriveAccentVars`, which returns `null` on
unparseable input — accepts only the 3- and 6-digit forms (`#rgb`, `#rrggbb`,
with or without the `#`). The CSS Color 4 alpha-hex forms `#rgba` and
`#rrggbbaa` parse to **null today**: the trailing alpha nibbles are not split
off, the string fails the 6-digit test, and the whole call yields `null`
rather than a color. A React Native or Roku consumer that needs alpha-hex
input must strip the alpha channels itself before calling in. On the emitting
side the failure mode is the opposite on purpose: `toHex` and `rgba` throw on
a non-finite channel (NaN/Infinity) instead of painting `'#NaNNaNNaN'` or
`'rgba(NaN, …, NaN, a)'` into a live custom property.

`--accent-contrast` is picked from `ACCENT_INK_DARK` / `ACCENT_INK_LIGHT` (also
exported), the single source of truth shared with `--accent-contrast` in
`src/css/colors.css` — or, when both curated inks fail AA on the fill, from
the `#fff`/`#000` extreme with the higher measured ratio (`pickAccentInk` in
`src/accent.ts`); `#3366ff` is exactly such a hue — light ink 4.43:1, dark ink
3.64:1 — so its example prints `#ffffff`. The text role `--accent-text` follows the per-scheme law
the colors.css blocks encode: dark themes use the accent hue itself (AA on
their dark surfaces); a `light` target darkens the hue in bounded steps until
it clears AA against `LIGHT_TEXT_REFERENCE` (daylight `--surface-3`, the
darkest shipped light background) — the continuous form of the ramp law by
which daylight ships `var(--amber-800)` under its amber-500 fill, where the
raw hue measures only 1.82–2.01:1 as text. `THEME_SCHEMES` maps each theme to
its branch (pinned against colors.css's own `color-scheme:` declarations), and
`applyTokenAttributes` consults it so an accent override re-paints the text
role per the target scheme's law (dark: the hue itself; light: the AA-darkened
step) instead of leaving it on the theme ramp.

## Public API

Two distinct surfaces live here; only the first is consumer-visible. The
package `exports` map publishes `.`, `./style.css`, `./css/*`, `./tokens.json`
and `./package.json` — nothing under `scripts/` is reachable from outside this
repo.

**Package entry `@phlix/tokens`** (`src/index.ts` → `dist/index.d.ts`) — 22
runtime values + 7 types, declared across three modules:

| module (`src/`) | runtime exports | type exports |
| --- | --- | --- |
| `themes.ts` | `THEMES`, `DENSITIES`, `THEME_SCHEMES`, `DEFAULT_THEME`, `DEFAULT_DENSITY`, `DATA_THEME`, `DATA_DENSITY`, `DATA_REDUCED_MOTION`, `applyTokenAttributes` | `ThemeName`, `Density`, `TokenAttributeOptions`, `TokenTarget` |
| `accent.ts` | `parseHex`, `toHex`, `lighten`, `darken`, `rgba`, `luminance`, `ACCENT_KEYS`, `ACCENT_INK_DARK`, `ACCENT_INK_LIGHT`, `LIGHT_TEXT_REFERENCE`, `deriveAccentVars` | `RGB`, `AccentScheme` |
| `tokens.generated.ts` (generated) | `tokens`, `resolveTheme` | `Tokens` |

The `tokens` object carries the structural families (`base`, `spacing`,
`radius`, `shadow`, `motion`, `density`, `typography` — the canonical list is
`STRUCTURAL_TOKEN_KEYS` in `scripts/lib/tokens.mjs`) plus one flat resolved map
per theme name; `resolveTheme(name)` returns the `base ∪ theme` fold
(comfortable density geometry — see "Usage — non-CSS consumers").

`themes.ts` is load-bearing in a way the old prose never surfaced: its header
declares the `DATA_*` constants **"the single source of truth for how a web
client reflects a theme onto an element"** (`<html>` in practice), and the
token CSS is scoped to those exact selectors — the constants and `src/css/*.css`
"must stay in lockstep." That promise was once only prose; today
`test/selector-twins.test.ts` pins it in both directions (every
`[data-*='…']` selector in the shipped CSS vs the TS unions), so a rename on
either side reddens the suite instead of silently orphaning a picker.
`THEME_NAMES` and `DENSITY_NAMES` (the const tuples `THEMES` and `DENSITIES`
widen, and the `ThemeName`/`Density` unions derive from) are deliberately
module-level exports tagged `@internal` and not re-exported through the
package entry: they are the roster SSOT anchors — the generator's mirror is
pinned by `test/lib-tokens.test.mjs` — and keeping them out of the entry
freezes the published JS surface (no dist move). The barrel itself is now
tripwired: `test/barrel-exports.test.ts` derives each module's named exports
from source and requires set-equality with `src/index.ts`'s clauses both
ways, with the two `*NAMES` tuples as the ONLY pinned exemptions, so the next
forgotten export reddens the suite instead of hiding (phlix-tokens-019).

**Repo-internal generator library** `scripts/lib/tokens.mjs` — 18 named
exports, side-effect-free by construction (every input arrives as a string;
this is the split that retired the symlink-untrustable `import.meta.url` main()
guard). The CLI `scripts/generate-tokens.mjs`, the test suite, and
`test/selector-twins.test.ts` are its consumers:

| exports | role |
| --- | --- |
| `attributeSelectorPattern`, `attributeSelectorScan`, `THEME_SELECTOR_RE` | the canonical quote-tolerant `[attr='v']`/`[attr="v"]` selector dialect — generator and test views share one source (phlix-tokens-024) |
| `deriveThemeNames`, `DENSITY_NAMES` | theme names DERIVED from the stylesheets (a CSS-only theme can never leave the generator stale); density mirror of the `themes.ts` tuple |
| `STRUCTURAL_TOKEN_KEYS`, `NON_TOKEN_CSS`, `FILE_FAMILY` | artifact partitioning: structural families, the `index.css` carve-out, and the categorize-by-source-file law behind the B1 fix |
| `stripComments`, `parseRules`, `classify` | CSS scanning; `parseRules` throws on `@`-rule blocks the flat scan cannot model, `classify` fails loud on near-miss `[data-theme…]` selectors that classify to nothing (phlix-tokens-021) |
| `assertVarFallbackDepth`, `resolveValue`, `resolveMap` | `var()` resolution; over-nested fallbacks throw rather than mis-resolve |
| `buildTokens`, `assertNonVacuous` | assemble the full token model; a vacuous run is a loud non-zero exit, never a quiet success |
| `renderJson`, `renderTs` | the two committed-artifact renderers |

## Naming

The grammar is `--<family>[-<role>[-<variant>]]`. The role is optional: the
bare family-head is a token in its own right — `--accent`, `--ambient`,
`--bg`, `--border`, `--error`, `--info`, `--scrim`, `--success`, `--surface`,
`--text`, `--vignette`, `--warning` (12 at last census — `--scrim` joined
with the PLATE-12u scrim pair). Families are bare nouns; the
full set of first segments is 28: `accent`, `amber` (the palette ramp),
`ambient`, `bg`, `border`, `color` (the legacy alias namespace — see
below), `control` (density geometry), `dur`, `ease`, `error`, `field`,
`font`, `fw` (font weight), `glow`, `grain`, `info`, `leading`, `radius`,
`scrim`, `shadow`, `space`, `stack`, `success`, `surface`, `text`,
`tracking`, `vignette`, `warning`. There is deliberately **no `--phlix-`
prefix**: the
bare names are the frozen contract — the server's `ThemeTokenAllowlist`
governs which of them plugin themes may override, and renaming is a
breaking cascade across server, ui, and every client. The blessed
consumption pattern is the two-argument `var(--x, literal)` fallback form
phlix-ui uses everywhere — it survives partial imports and load-order
failure. Re-count the surface area with
`grep -hoE -- '--[a-zA-Z0-9-]+:' src/css/*.css | sort -u | wc -l`
(144 at last census — rotated from 142 by the PLATE-12u scrim pair,
itself from 140 by the S-tokens-13 alias extension;
the full enumeration is `dist/tokens.json`) — and the
family set with
`grep -hoE -- '--[a-zA-Z0-9-]+:' src/css/*.css | sed 's/^--//; s/:$//' | cut -d- -f1 | sort -u`
(28 names). Every law in this section — the grammar, the 12 bare heads, the
28 first segments, the census figure, the `--phlix-` ban and the `--color-*`
pure-alias rule — is an executable pin in `test/naming-laws.test.mjs`, read
from the artifact bytes (`src/css/*.css`, `src/tokens.generated.json`,
`dist/tokens.json`), so prose and surface cannot drift apart unnoticed.

**`--text-*` is two families.** Colors: `--text`, `--text-muted`,
`--text-subtle`, `--text-faint`, `--text-on-accent` (defined in
`colors.css`); type sizes: `--text-2xs` … `--text-hero` (defined in
`typography.css`). The collision once caused a real shipped defect ("B1",
CHANGELOG [0.2.0]): the generator guessed families by key-prefix and color
values leaked into `tokens.typography`; it now categorizes by **source file**.
That is the law for new tokens too: the file you edit declares the family —
sizes go in `typography.css`, colors in `colors.css` — and a new *color role*
must not extend the `--text-<word>` pattern; name the component role instead.
Within the color family, **`--text-faint` is decorative-only**: measured
1.88–2.29:1 on its theme surfaces it sits below AA and below the 3:1 non-text
floor, so it belongs to watermark glyphs, divider ghosts and texture — never
to meaningful text. The shipped guard pins that sub-3:1 posture with
deliberately-inverted assertions: any value lift reddens the suite so this
paragraph and the live label sites rotate in the same commit (a move toward
AA is an owner-gated, parity-tested cascade, not a drive-by).

The direction pair is easy to invert: `--accent-text` is the accent color used
**as** foreground; `--text-on-accent` is the foreground painted **on** an
accent fill. The companion law is fill-vs-foreground: `--accent` itself is a
**fill** — as text it measures 1.82–2.01:1 on daylight's surfaces, so never
paint text with `--accent` directly; take accent-colored text from
`--accent-text` (darkened to AA on light schemes; see "Deriving a custom
accent") and ink-on-fill from `--text-on-accent`. **State bg tints are
authored values per theme; never re-derive them from the fg hex.**
`--error-bg` / `--success-bg` / `--warning-bg` / `--info-bg` share their
foreground's RGB on nocturne and midnight (alpha 0.14 / 0.16), but daylight
breaks that hue law: each tint carries a lighter RGB than its foreground
(`--error: #ad3530` against `--error-bg: rgba(195, 60, 54, 0.10)`), so a
consumer computing `rgba(fg, α)` paints the wrong tint on light schemes — read
the `-bg` token. The `--color-*` legacy set is pure aliases of the canonical names,
kept for un-migrated consumers — never add new tokens there. The aliases
remain until a coordinated breaking wave retires them; removal is a
minor-major event (the server's allowlist and transcription parse these names,
and ui plus the plugin themes consume them), with intent logged 2026-10-30
alongside the `--fw-*` weight aliases.

**Roadmap codes.** Some `src/css/` comments carry `R0.x`/`R1`–`R4` style labels
("Nocturne design system, R0.1", "the primitives (R0.4) …"). These are inherited
era markers from the planning roadmap of phlix-ui — the package these files were
extracted from at 0.1.0 — where `R<n>` numbered a roadmap round (R1 the theme
plumbing, R2 the grid, R4 the appearance preview, and so on). Nothing in this
repo is keyed on them and no live document defines them here; read them as
"which round of the old plan introduced this rule", never as scope for current
work. Stripping them from the shipped CSS comments is deliberately not done
here: the comment bytes are part of the vendored, pin-governed surface. The
same era-marking applies to the file banners: six of the eight `src/css/*.css`
files still carry an `@phlix/ui` header (colors, density, motion, radius,
shadow, typography; spacing and index carry only the copyright line) — the
extraction-era provenance of the 0.1.0 copy-out, not a claim that these files
live upstream.

**Review-ledger codes.** `CHANGELOG.md`, commit subjects and some
`src/*.ts` (so also the shipped `dist/*.d.ts`), `test/` and `vite.config.ts`
comments carry a second code family: `LW-###` (e.g. `LW-073`,
`LW-027..LW-032`), `w<n>L<n>` (e.g. `w12L9`), `W-min###` and `TOK-S#`. These
are not roadmap rounds: they are item and lane IDs from the estate's external
review ledger and fix-program register — `LW-###` numbers a ledger item, the
others name the review wave/lane or fix-plan step that carried it. They live
outside this repo, nothing here is keyed on them, and no document in this repo
defines them; read them as provenance pointers ("which review finding drove
this change"), never as scope for current work.

**`--font-*` and `--fw-*` are one scale written twice.** `--font-normal` /
`--font-medium` / `--font-semibold` / `--font-bold` are canonical; the
`--fw-regular` / `--fw-medium` / `--fw-semibold` / `--fw-bold` family
(the `/* Weights … */` block of `typography.css`, each alias sharing a line
with its canonical twin) is a legacy alias set declaring `var(--font-*)`
values. Prefer `--font-*` in new code. Retiring `--fw-*` is logged as intent
on 2026-10-30 and rides the first deliberate breaking CSS-surface release —
the alias bytes live in `typography.css`, which is copied verbatim into the
vendored `dist/css/` and inlined `dist/style.css` surfaces consumers pin and
measure (the same name-set-and-order law the server parity guard holds for
`colors.css`), so removal is a coordinated server re-pin + ui bump, never a
drive-by.

**Borders are ambient, not component boundaries.** No `--border*` token reaches
the WCAG 1.4.11 3:1 non-text floor against its theme's surfaces — this is the
stated posture, not an oversight: form boundaries lean on labels and
placeholders. The shipped contrast guard (Step CONTRAST in `test/tokens.test.ts`)
pins eight foreground/background pairs × three themes at the AA 4.5:1 text
threshold (`--text`, `--text-on-accent`, `--text-muted`, `--accent-text`,
`--text-subtle` over their rated backgrounds — every ratio the colors.css
comments assert), checks the daylight focus ring's ≥3:1 composite separately,
and pins `--text-faint`'s decorative-only posture with inverted assertions;
borders are deliberately outside its scope. A consumer that needs a
3:1 interactive edge must supply its own color today. Adding a
`--border-component` token is cure-spec'd (measured candidate values on record
in this repo's review fixlog) for a deliberate future release — a new name is
itself a frozen-surface change.

**TV substrates read this scale as web-first.** The type ramp targets desktop
web: `--text-base` is `0.9375rem` (15px) and `--text-2xs` is `0.6875rem` (11px),
and this package ships **no border-width tokens** — every consumer hardcodes
`1px`. On 10-foot TV surfaces (the tizen and windows embeds) 15px is roughly
1.4% of 1080p height against the classic viewing-distance minimum of ~2%
(~21.6px), and hairlines thin out under 4K upscaling. Those surfaces must scale
the root font-size rather than expect a different token set. phlix-ui already
ships a related consumer-side layer: `phlix-ui/src/tokens/tv.css` is a
consumer-scoped, non-frozen `[data-tv]` override (larger `--control-*`,
`--field-pad-y` and `--stack-gap` values plus a plain-`:focus` ring) that
re-values existing density names and adds none — it lives in ui, outside this
package's frozen surface, so it is not vendored, hashed or parity-pinned here
and ui may retune it without a tokens release. A `--border-w`
scale (plus a `data-density='tv'` step) is cure-spec'd in this repo's review
fixlog for a deliberate release — new names are frozen-surface changes, so they
never ride a docs patch. One web-engine floor is already inside the scale: the
six top type steps (`--text-xl` … `--text-hero`, the tail of the
`/* Fluid type scale … */` block in `typography.css`) are `clamp()`
expressions — the package's only modern CSS construct — and need
Chrome 79 / Safari 13.1 or newer (2020). This package declares no browser floor
of its own; the tizen contract floor (Chromium ≥ 85,
`phlix-tizen-client/docs/runtime-floor.md`) already clears it. An older engine
that cannot parse `clamp()` still stores the custom property: token values are
unparsed token streams, so the failure surfaces at computed-value time when the
`var()` reference substitutes — a literal fallback (`var(--text-xl, 1.75rem)`)
does **not** rescue it, because `var()` fallbacks fire only for never-defined
properties, never for defined-but-invalid ones.

## Regenerating tokens

The JS token objects are generated from `src/css/*.css`. After editing the CSS,
regenerate the committed `src/tokens.generated.{ts,json}`:

```sh
npm run generate
```

The generator is pure and deterministic (no network, no clock/random). CI fails
if the committed artifact is out of date, and `scripts/generate-tokens.mjs`
throws on an over-nested `var()` fallback rather than mis-resolving it.

`docs/token-reference.md` is derived from the same generated artifact: after
editing CSS, regenerate **both** (`npm run generate && npm run generate:reference`).
The committed doc is pinned against a rebuild by
`test/token-reference.test.mjs`, so a stale reference fails the suite.

## Releases

How a `vX.Y.Z` tag comes to exist, and what depends on it. The mechanics of
what a token change cascades into live in "Releasing tokens — the cascade"
below; this section is the cadence and custody policy around it.

**Who cuts tags, and when.** Release cuts are an **owner ritual**, not a
lane step. The ritual produces an annotated tag object tagged under the
house identity, peeling to a `chore(release)` commit; the
named-authorization form of that peel is recorded on v0.2.3: its peel
(`cfae43fd`, dated 2026-11-06) records "TAGGATE LW-086 (owner
pre-authorized, ruling 20)", and cites the v0.2.2 peel (`1a1ee0a`) as the
cut-recipe precedent. The newest cut diverges in that shape: v0.2.4's peel
(`9b210f98`, dated 2026-12-10) is literally `chore(release)` but names NO
authorization in its body (CHANGELOG-fold and gate-currency wording only),
so the named-authorization record is v0.2.3's, not a law the tag list
proves forward. History predates the ritual: the first tag, v0.1.0,
is a lightweight ref (no tag object at all); the v0.1.1 through v0.2.2
tags are annotated but peel to `fix:`/`release:`-shaped commits, and
v0.2.3 remains the only published peel that is both literally
`chore(release)` and names its authorization. A legacy tag is not evidence of the current
ritual — `git describe` and the gate both anchor on the newest. Cadence: a
lane never demands a tag. Fix waves accumulate commits on `master` (and
CHANGELOG entries under `[Unreleased]`, below); the owner authorizes a cut
when a batch is complete — typically when consumers need a publishable
anchor — and orchestrates the tag push. The version digit follows the
measured facts, same as the release-note wording law below: a cut whose
value-carrying bytes are held ("colors.css byte-held in range (server
parity sha unaffected)", the v0.2.3 tag message) is a patch/train
continuation, while
anything touching the frozen CSS surface is a breaking cascade by the laws
quoted there — that decision travels to the ritual with the changes and is
never smuggled in on a docs wave.

**The cut ritual** (as recorded on the two most recent release commits):

1. Rotate the version fields — `package.json` plus `package-lock.json`
   ("version fields (package.json + lock, 3 fields)", `cfae43fd`). The
   pin-skew gate's anchor oracle reads exactly this manifest — "the file
   the release ritual bumps in the same commit it tags"
   (`scripts/check-pin-skew.mjs` header) — so manifest and tag always move
   together; the gate's `divergence` line convicts any cut that breaks the
   pairing.
2. Roll up the CHANGELOG: entries bank under the standing `## [Unreleased]`
   heading while a wave runs, and the cut inserts a new dated
   `## [X.Y.Z] - YYYY-MM-DD` section below `[Unreleased]` — "CHANGELOG
   [0.2.3] section insert-only under [Unreleased]" (`cfae43fd`). History is
   verbatim: past version sections are never rewritten; corrections land as
   new entries. The file's own header declares the envelope — Keep a
   Changelog 1.1.0 + Semantic Versioning.
3. Rotate the README install snippet to the fresh tag — "README install
   snippet rotated to #v0.2.3 (LW-027 law)" (`cfae43fd`).
4. Re-run the gates at the exact tip (fresh `npm ci`; generate no-op;
   `dist` diff-clean under the build), commit `chore(release): vX.Y.Z`,
   push `master`, then create the annotated tag and push that single ref.

**Consumer-bump coordination order.** After a tag, the custody chain is the
one this README already lays out: land here → push → tag → **phlix-server**
re-pin (composer package pin + `ColorsCssParityTest`
sha/transcription/allowlist rotation, in its own lane) → **phlix-hub**
vendored-palette fixture regenerated in the same move
(`Fixtures/dump-phlix-tokens-palette.php`; hub's own drift gate convicts a
stale fixture — runbook step 7) → **phlix-ui** tag-pin bump → the other JS
clients in the gate's roster (`phlix-tizen-client`, `phlix-windows-client`,
`phlix-mobile-client`) — tizen and windows carry no direct `@phlix/tokens`
pin to bump: they pick the new bytes up transitively inside the ui bundle by
re-pinning the ui tag rather than this package. phlix-mobile-client has since
migrated to a direct pin (adoption map, above; dated re-measure below) and
bumps with the npm consumers. `scripts/check-pin-skew.mjs` walks all
four, enforcing direct-pin equality on the members that pin. This is the
S-tokens-16/S-tokens-20-era cascade shape: package anchor first,
byte-pinned PHP hosts next, the npm consumer last, other clients behind ui.

Re-measured 2026-12-11 (PLATE-12v): mobile HAS migrated — it pins `#v0.2.3`
directly and imports `resolveTheme` from src (S-tokens-18), joining the
required-importer roster; tizen and windows remain transitive. At this cut,
phlix-ui and phlix-mobile-client both lag the `v0.2.4` anchor under dated
tolerances, and phlix-server still vendors the `v0.2.3` archive — the
`src/css/colors.css` move in `v0.2.3..v0.2.4` books its re-pin duty
(composer pair + `ColorsCssParityTest` sha/transcription/allowlist) in the
server's own lane. Dated re-measure later on 2026-12-11 (S-ui-design-42):
phlix-ui has since CONSUMED the anchor — it pins `#v0.2.4` — leaving
phlix-mobile-client as the only npm consumer under a dated tolerance; the
server paragraph above is unchanged.

**Debt state and resolution (dated reading, 2026-11-27).** The latest
published tag is `v0.2.3` — `git describe --tags --abbrev=0` answers it,
peel `cfae43fd` — and this repo's manifest matches at `0.2.3`, so the
gate's two anchor oracles agree. `master` runs untagged ahead of the cut:
41 commits by `git rev-list --count $(git describe --tags --abbrev=0)..HEAD`
measured through `222436c4`, the tip this section landed on (42 counting
that landing; every further commit ticks the number up), and the
planning-era snapshot that cited a 14-commit gap is a stale reading, not
a target. The state is tolerated, not drift: `phlix-ui` sits on `#v0.2.1`
only under the pin-skew gate's dated tolerance
(`accepted=v0.2.1 expires=2027-03-31`), `phlix-server` vendors the `v0.2.3`
archive tarball, and the `[Unreleased]` bank is the standing ledger of what
a cut would carry. Resolution: the next owner-authorized cut under this
ritual absorbs the bank, and lands together with retiring the ui tolerance
and the deferred bump leg ("the bump rides S-tokens-16b at the next tag",
CHANGELOG [Unreleased]). No tag here is forward-dated: `v0.2.3` is the live
head of the tag list as of today, and the figures above are measurements,
not promises — the consumers' manifests remain the pin truth, exactly as
the Install section says.

**Debt state and resolution (dated reading, 2026-12-11, the v0.2.4 cut).**
The owner-authorized ritual landed: the bank folded into `[0.2.4]`, the
published tag head moved to `v0.2.4`, and the manifest matches it — both
anchor oracles agree at the cut. The lag roster re-armed rather than
retired: `phlix-ui` and `phlix-mobile-client` both sit on `#v0.2.3` under
dated tolerances (`accepted=v0.2.3 expires=2027-03-31`), which is the legal
shape between rituals, not drift. `phlix-server` remains on the `v0.2.3`
archive tarball; the `src/css/colors.css` move inside `v0.2.3..v0.2.4` makes
its parity-sha re-pin a booked duty of the server's own lane. Figures are
measurements at the cut; the consumers' manifests remain the pin truth.

## Releasing tokens — the cascade

`npm run generate && npm run build` ends this repo's job, but both consumers pin
bytes, so a CSS edit is only half the change. The surfaces, in custody order:

- `src/css/*.css` — the hand-edited source. Copied **verbatim** (comments
  included) into `dist/css/*.css` and inlined into `dist/style.css` by
  `scripts/build-css.mjs`. `src/css` also ships in the package `files` list as
  a consumer-test fallback surface: when the `./css/*` subpath fails to
  resolve, consumer tests fs-reach into the package dir (e.g. phlix-ui
  `Modal.test.ts` reads `dirname(@phlix/tokens/package.json)/src/css/colors.css`)
  — do not drop it from `files` until those fallbacks converge onto `./css/*`
  (deferred to a coordinated ui wave).
- `src/tokens.generated.{ts,json}` — generated from `src/css` by
  `npm run generate`; CI fails if committed copies are stale.
- `dist/` — the committed build output (`style.css`, `css/*`, `tokens.json`,
  the bundles + `.d.ts`).
- `docs/token-reference.md` — generated from the same resolved map by
  `npm run generate:reference`; pinned by its own test.

Downstream pins (as measured 2026-12-23):

- **phlix-ui** depends on `github:detain/phlix-tokens#v0.2.4` — a **tag**, so
  nothing reaches ui until this repo tags — and its build embeds
  `dist/style.css`.
- **phlix-server** vendors the package as a dev-only composer package pinned
  to the **immutable commit-sha archive**: the inline `type: package` entry in
  its `composer.json` carries dist url
  `https://github.com/detain/phlix-tokens/archive/<full-40-sha>.tar.gz`
  (`archive/9b210f98...tar.gz`, the peeled head of `v0.2.4`) together with a
  `reference` and a dist `shasum`, and `composer.lock` records the same
  commit-sha form. The mutable tag-idiom URL (`archive/refs/tags/...` with no
  reference and no shasum) that this section described until 2026-12-11 was
  retired in S-server-once-29 — a tag can silently roll, a full sha cannot.
  The peeled commit now lives in the composer pair (`reference`) **and** in
  the guard test (`ColorsCssParityTest::TOKENS_COMMIT`). The bytes,
  not the ref, carry the pin: the guard
  `tests/Unit/Theming/ColorsCssParityTest.php` (1) sha256-pins the vendored
  `src/css/colors.css` against its `COLORS_CSS_SHA256` constant, (2) parses it
  and diffs name-for-name **and value-for-value** against the `BuiltInThemes`
  transcription, (3) diffs the plugin-settable surface against
  `ThemeTokenAllowlist` — all by **name set and declaration order**.

The laws that make a "harmless" CSS reshuffle breaking:

1. **Re-sorting or interleaving declarations in `colors.css` is a breaking
   change** — the server guard diffs order, not just content. Same value,
   new line, red CI downstream.
2. The **`:root`-fold idiom**: the nocturne theme doubles as the default via
   the folded selector `:root, [data-theme='nocturne']` (`colors.css`,
   `shadow.css`; `density.css` does the same for `comfortable`), which
   populates the base group and the theme group from one block — the server
   parse depends on it (see the "RELAX THIS ASSERTION DELIBERATELY" note
   in `scripts/lib/tokens.mjs`). Moving to `:root`-only defaults requires an
   intentional assertion relaxation on both sides, never a silent edit.
3. Adding or removing a token name is the same class of cascade as a re-sort
   (frozen surface); so is any change to `src/css` **comment bytes** — they
   ride into the vendored files verbatim.

**Release-note wording law:** never say "zero bytes moved" for a tag range
without naming which artifacts. Doc-comment edits to `src/` are byte-frozen
nowhere — `.d.ts` files carry the docblocks and the `.map` files embed the full
sources — so `git diff <prev-tag> <tag> -- dist/` can legitimately move files
while every value-carrying artifact (`style.css`, `css/*`, `tokens.json`, the
bundles) is byte-identical. State exactly that split; the bare "zero bytes"
form is falsifiable by the very entries that booked the comment moves (the
v0.2.2 range is the recorded example).

Coordinated release order: land here → push → tag → server re-pin (composer
pin + `ColorsCssParityTest` sha/transcription/allowlist refresh) → ui tag-pin
bump. One dated lesson from history: through the v0.2.1 era the server guard's
docblock narrated its chain-of-custody from the older tag commit
(`colors.css @ 5500d70b, tag v0.2.0`) while its lock fetched the `v0.2.1` tag
archive — pin *provenance* drifting even when bytes don't. The v0.2.2 re-pin
wave closed that instance (the docblock now cites the `v0.2.2` tag commit); the
drift class is why the law below stands. Treat the sha constant's **name** as
the living contract, never README lore: this section quotes no live pin — the
`5500d70b` citation above is historical narrative — so it cannot rot on the
next re-pin.

## Consumer-reference gate

`node scripts/check-consumer-refs.mjs` — the executable half of phlix-tokens-003:
every `var(--x)` **without a fallback** in the web consumers' source must
resolve to a real custom property. It walks `src/` of `phlix-ui`,
`phlix-tizen-client`, `phlix-console-client` and the eleven
`phlix-plugin-*-theme` checkouts (the themes joined the roster at
S-tokens-020, finding tokens-034: their payloads reach the purely
syntactic server-side `ThemeTokenValidator`, so this gate is the estate's
only value scan over them; measured clean at the join — zero bare uses),
extracts every bare `var(--name)` use — fallback forms like
`var(--x, #fff)` never count — subtracts each consumer's own local
definitions (CSS declarations, quoted style keys, `setProperty`), and
resolves the remainder against the 144 canonical names in
`dist/tokens.json`.

- **Grandfathered roster.** 18 names measured dead across `phlix-ui`,
  `phlix-tizen-client` and `phlix-console-client` on 2026-12-11 (e.g.
  `--transition-fast`, `--primary`, `--space-7`) ride consumer-side
  follow-up rows; the gate lists them as `DEFERRED` and
  passes. The roster is pinned EXACT — names and occurrence counts — by
  `test/consumer-refs.test.mjs` against the real trees, so a consumer fix
  landing, fresh drift, or a roster that quietly rots stale all redden the
  test rather than the prose. Any *new* unresolvable name is printed as
  `NEW-VIOLATION` and fails the gate.
- **Skip-safe, never silent.** A sibling checkout whose `src/` is absent
  (e.g. a shallow CI clone) prints a loud `SKIP-SAFE` line and is counted
  in `skipped-repos=` — the run is disclosed as partial, never reported as
  a clean green.
- **Exit codes:** `0` no new violations, `1` new violation(s), `2`
  usage/config error (unreadable tokens file). Flags: `--root DIR`
  (estate root, default: parent of this repo), `--tokens FILE` (default
  `dist/tokens.json`). Output is deterministic and sorted.

## Pin-skew gate

`node scripts/check-pin-skew.mjs` — the executable half of phlix-tokens-013:
its founding scenario, measured 2026-11-12, was a split pin — `phlix-ui`
sat on `#v0.2.1` while `phlix-server` anchored the `v0.2.3` archive — and
a split means two shipped products derive accent colors from different
code with nothing in the estate enforcing pin equality. This gate walks
the JS consumers
(`phlix-ui`, `phlix-tizen-client`, `phlix-windows-client`,
`phlix-mobile-client`), reads each `@phlix/tokens` dependency pin, and
requires every **direct** pin to equal the release anchor — the tag form
`github:detain/phlix-tokens#vX.Y.Z` matching `package.json`'s own `version`.
Out of this roster **by type, not by oversight**: `phlix-console-client` is a
PHP TUI with no `package.json` at all (it mirrors the palette through its own
`src/Ui/Theme.php`); `phlix-server`/`phlix-hub` are PHP hosts whose only npm
manifest is the vendored web-ui SPA, which carries no pin for this package —
their real anchor is the non-npm one disclosed below, verified in their own
lanes; `phlix-syncplay` is a JS package on its own published train (v0.1.x)
whose manifest pins the sibling `@phlix/contracts`, not this package.

- **Anchor + git probe.** The expected ref comes from this repo's
  `package.json` version; a `git tag --list 'v*' --sort=-v:refname` probe
  keeps only semver `vX.Y.Z` tags as the latest published tag (stray
  non-semver `v*` matches are skipped and disclosed as
  `skipped-non-semver=`), and reports the untagged-master distance as an
  informational line (`master-commits-since-anchor=`); only a
  published-tag-behind-anchor divergence counts toward skew. `--no-git`
  prints `GIT skipped=1`; an unreadable repo prints `GIT-UNKNOWN`.
- **Dated tolerance, never an undated excuse.** Between owner tag rituals a
  consumer may lawfully lag: `EXPECTED_DIRECT` carries (post-v0.2.4 roster,
  re-measured 2026-12-16) one entry —
  `phlix-mobile-client accepted=v0.2.4 expires=2027-03-31` ("lagging — bump
  at next tokens tag after v0.2.4 (owner ritual)") — the dep-wave-1216
  staircase consumed the `phlix-ui` lag and re-pointed mobile's tolerance at
  its measured `#v0.2.4` pin. A tolerated pin prints `TOLERATED` and passes
  until `expires`; the day after, the same pin prints `TOLERANCE-EXPIRED` and
  fails. Any pin behind the anchor that matches neither the anchor nor its
  repo's tolerated value fails as `PIN-SKEW` (or `UNKNOWN-FORM` for ranges
  and branch refs, which hide split derivations by design). A manifest that
  declares the package in both `dependencies` and `devDependencies` with
  divergent values fails `PIN-DUAL` — npm installs `dependencies`, so the
  twin entry must never mask the effective pin (byte-equal duals pass).
- **Honest skips, no vacuous greens.** Absent sibling repos print
  `SKIP-SAFE` and count in `skipped-repos=`; if the skipped repo is a
  required importer (`phlix-ui`; `phlix-mobile-client` since its
  S-tokens-18 direct import) the run still fails with
  `missing-required=1` — a gate that verified nothing never reports clean.
  A present repo with a missing or malformed `package.json` is a `FAIL-REASON`.
- **Non-npm anchors are disclosed, not verified here:** `phlix-server` pins
  the CSS bytes through `tests/Unit/Theming/ColorsCssParityTest.php`
  (`TOKENS_COMMIT`/`COLORS_CSS_SHA256`); that rotation belongs to the
  server's own re-pin lane.
- **Exit codes:** `0` no skew, `1` skew/expiration/required-missing, `2`
  usage/config error. Flags: `--root DIR` (estate root, default: parent of
  this repo), `--pkg FILE` (anchor manifest, default: this repo's
  `package.json`), `--today YYYY-MM-DD` (date injection for boundary tests),
  `--no-git`. Output is deterministic — RESULT lines print in the CONSUMERS
  roster order declared in the script; `test/pin-skew.test.mjs`
  pins the real-tree literals and mutates scratch fixtures for teeth.

## Audit gate

`node scripts/audit-gate.mjs` — the npm-audit hard gate (estate CI sweep
L-tokens-1210, 2026-12-10, wired as the `audit` job of CI). Before it the
repo shipped no audit leg at all; the founding run measured a CRITICAL
cross-spawn trio (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh,
GHSA-w3gc-668g-rf8f on 7.0.6) plus a LOW minimatch advisory
(GHSA-3924-r96c-gp9w on 11.0.9) sitting unwatched in the dev chain. All
four were curable inside the declared parent ranges — eslint's `^7.0.6`
admits 7.1.2, the `overrides.minimatch: ^11.0.8` admits 11.0.12 — and the
same lane took them with a lock-only `npm update cross-spawn minimatch`
(package.json untouched) — dated cure figures; the lock's minimatch line
has moved since (see the 2026-12-16 reading below). The gate is ported
from the phlix-windows-client reference design and is STRICTER than a bare `npm audit
--audit-level=high` step: it passes only while every reported GHSA id is
explicitly allow-listed, at ANY severity — lows included, which a
threshold step hides — so the standing allow-list is EMPTY (maximum
strictness) and any new advisory reddens CI. A broken, unparseable, or
shape-unrecognized audit is never read as green. The pure half lives in
`scripts/lib/audit-gate-lib.mjs` (the symlink-safe structural split — no
is-main guard anywhere); `test/audit-gate.test.mjs` pins the four cured
ids as must-stay-gone, pins the exact EMPTY allow-list, exercises the
subset/case-insensitivity laws through an injected synthetic map, and
convicts neutering vectors in the workflow wiring. Dependabot PR #18
(minimatch 11.0.10, LOW-only) stays the owner's call: as measured
2026-12-16 the lock carries 11.0.13, above it.

- **Exit codes:** `0` pass (clean, or every reported id allow-listed), `1`
  unlisted advisory (or more), `2` structural — the audit verdict was
  unreadable, which is never a green verdict.

## Adding a theme — contributor runbook

A fourth theme is a vocabulary event, not just a CSS edit: three repos
hand-mirror the id list and two of the token maps, and the wire validates
against them (`phlix-server` accepts `theme` = built-in id ∪ plugin slug).
Checklist, in order, for adding e.g. `dawn`:

1. **Quoted twin blocks in the CSS.** Add a `[data-theme='dawn']` block to
   `src/css/colors.css` declaring the same token names **in the same
   declaration order** as the other theme blocks — the server's
   `ColorsCssParityTest` diffs name-for-name, value-for-value, by name set and
   order, so a reorder is breaking even at identical values (see "Releasing
   tokens"). Add the matching block to `src/css/shadow.css` (the `--shadow-*` /
   `--glow-*` ladder is per-theme). `density.css` is the density analogue
   (`[data-density='…']` twins) — relevant only when adding a density, not a
   theme. The parser's selector dialect accepts either quote style but ties the
   closing quote to the opening one; single quotes are the shipped convention.
   Nocturne keeps the `:root` fold (`:root, [data-theme='nocturne']`): making a
   new theme the unattributed default is a separate intentional-assertion
   ceremony on both parse sides, never part of an add.
2. **`src/themes.ts` — two hand-edits.** Add the id to the `THEME_NAMES`
   const tuple — the single spelling from which both the `ThemeName` union
   and the `THEMES` roster derive (canonical order; the parity/contrast
   matrices and the UI pickers iterate this roster) — and to
   `THEME_SCHEMES`; the last is a `Record<ThemeName, AccentScheme>`, so
   omitting it is a compile error, not a runtime surprise. The scheme value
   must match the new block's own `color-scheme:` declaration —
   `test/tokens.test.ts` pins that equality against the parsed colors.css.
3. **Regenerate both committed artifacts.** `npm run generate && npm run
   generate:reference` — `src/tokens.generated.{ts,json}` and
   `docs/token-reference.md` are byte-pinned against in-memory rebuilds, so
   skipping this reddens CI with a drift failure instead of a value failure.
4. **The matrices adopt automatically — make the values pass them.** Step
   PARITY (`tokens.dawn` must declare the same key set as nocturne;
   `THEME_ONLY_ALLOW` stays empty — a deliberate per-theme-only key is a
   frozen-surface event) and Step CONTRAST (`for (const t of THEMES)` at the AA
   4.5:1 text threshold) loop `THEMES`, so the new theme inherits every gate
   day one — and there are no per-theme special arms to dodge: the
   `--text-subtle` four-surface AA legs and the `--accent-ring` ≥3:1 composite
   floor (LW-074) are themselves all-theme loops (nocturne's and midnight's
   `--text-subtle` were lifted, daylight's darkened, to clear the former), and
   `--text-faint`'s inverted decorative-only assertions extend to the new
   block via the same all-theme contrast loop. `npm run test:run` plus `npm
   run lint` and `npm run typecheck` are the local green bar.
5. **The twin gates need no edits — they convict desync.**
   `test/selector-twins.test.ts` (CSS selectors ↔ TS unions, both directions)
   and `test/themes-vocabulary.test.mjs` (this package's `THEMES` ↔ server
   `BuiltInThemes::IDS` ↔ console preset ids, set equality — ids in lockstep,
   values deliberately not diffed) fail loudly if step 1/2 landed on one side
   only. The vocabulary pin is sibling-absent-safe: hosted CI clones this repo
   alone and reports the foreign legs as explicit skips, and the push CI's
   skip-census step (`scripts/cross-repo-skip-census.mjs`) warns naming the
   count on every single-repo run. The weekly scheduled `cross-repo` CI job
   clones every sibling and requires ZERO skips, so the estate-wide run is
   machine-enforced — no human "run it on a dev checkout before cascading"
   duty remains.
6. **Run the consumer-reference gate.** `node scripts/check-consumer-refs.mjs`
   — a pure theme-add introduces no new custom-property names, so it must stay
   green against the unchanged 144-name roster; if it prints `NEW-VIOLATION`,
   you added a token, which is the frozen-surface class below, not this
   runbook.
7. **Cross-repo cascade, in custody order** (extends "Releasing tokens — the
   cascade"; the JS-consumer pin-skew rule applies to every leg's tag/pin
   rotation):
   - land here → push → tag;
   - **phlix-server**: re-vendor at the new tag's peeled commit in
     commit-sha archive form — bump the inline `type: package` dist to
     `archive/<full-40-sha>.tar.gz` + `reference` + `shasum` (never the
     mutable tag-idiom URL, retired in S-server-once-29) — and rotate
     `ColorsCssParityTest` (`TOKENS_COMMIT` + `COLORS_CSS_SHA256`); add
     the id + 57-token transcription (the per-block census the parity test
     asserts) to `src/Theming/BuiltInThemes.php`, the
     id to `ThemeTokenValidator::RESERVED_IDS` (reserves it against plugin
     hijacking) and to the `ThemeTokenAllowlist` surface, and `BuiltInThemesTest`
     re-diffs the values against the delivered file;
   - **phlix-hub**: rotate its hand-maintained third copy in
     `src/Http/Controllers/ThemesController.php` — and regenerate hub's
     vendored fixture in the SAME commit: hub is guarded, but by its own
     pin, not by this suite (the vocabulary test covers server + console
     only). `ThemesControllerTest::testServedTokenMapsMatchVendoredPackageFixture`
     `assertSame`s the served maps against
     `tests/Unit/Http/Controllers/Fixtures/phlix-tokens-palette.json` — a
     snapshot of the package's committed `dist/tokens.json` taken at tag
     time (phlix-tokens-015/S-tokens-20), so drift goes RED there. Run
     `Fixtures/dump-phlix-tokens-palette.php` against the tokens checkout to
     regenerate it (its served-surface list is itself a literal constant —
     extend it with the new theme), re-run the hub test, and rotate the
     test's hardcoded `EXPECTED_THEME_COUNT`/`EXPECTED_TOKENS_PER_THEME`/
     `EXPECTED_PAIR_COUNT` denominators (3/53/159 today) as the theme count
     moves; `--check`
     byte-compares without writing and is the fixture-currency probe to run
     whenever tokens moves;
   - **phlix-ui**: bump the tag-pin and add the picker/label entries —
     `usePreferencesStore` widens `ThemeName` to `string` for plugin slugs, so
     TS won't force the edit; the theme surfaces are `ThemeToggle.vue`,
     `AppearanceSettings.vue`, `CommandPalette.vue` and the dev gallery;
   - **phlix-console-client**: add the terminal preset to `src/Ui/Theme.php`
     (ids must join; the ANSI hexes are hand-tuned for terminal surfaces and
     must never be diffed against this package); the vocabulary pin reddens
     here until both sides agree.

**Adjacent but NOT this runbook:** adding a **density** follows the same shape
across `density.css` + the `Density`/`DENSITY_NAMES` tuple (remember the lib
mirror pin and the two render-path notes in `scripts/lib/tokens.mjs`). Adding
a **token name** — for any theme — is the frozen-surface class: server
allowlist + transcription, the 144-name census rows above, and a coordinated
consumer bump; it never rides a theme-add.

## Scripts

| script           | purpose                                                     |
| ---------------- | ----------------------------------------------------------- |
| `npm run generate` | parse CSS → write `src/tokens.generated.{ts,json}`        |
| `npm run generate:reference` | render `docs/token-reference.md` from `src/tokens.generated.json` |
| `npm run typecheck`| `tsc --noEmit` (strict)                                   |
| `npm run build`    | generate → typecheck → vite lib build (ES+CJS) → d.ts → CSS |
| `npm run test`     | vitest (watch)                                            |
| `npm run test:run` | vitest run (once)                                         |
| `npm run lint`     | eslint                                                    |
| `npm run copyright`| stamp the `@copyright` header on `src/**`/`test/**` (idempotent) |

## License

MIT
