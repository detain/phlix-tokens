/**
 * Pure color helpers + accent-variable derivation, ported verbatim from
 * phlix-ui's `src/composables/color.ts`. No Vue, no DOM, no deps — safe to import
 * from React Native / Roku tooling.
 *
 * `deriveAccentVars(hex, scheme?)` derives the full accent role set from a
 * single accent hex (used when a user overrides the default amber via the
 * accent picker; the scheme selects the colors.css accent-text/ring/soft
 * laws).
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

export interface RGB {
  r: number;
  g: number;
  b: number;
}

/** Parse #rgb / #rrggbb (with or without leading #). Returns null if unparseable. */
export function parseHex(hex: string): RGB | null {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

const clamp = (n: number): number => Math.max(0, Math.min(255, Math.round(n)));

/**
 * tokens-023: `clamp(NaN)` is NaN, so the old emitters painted
 * `'#NaNNaNNaN'` / `'rgba(NaN, NaN, NaN, …)'` straight into live custom
 * properties when a public `lighten`/`darken` was fed a non-finite channel.
 * Both string emitters now refuse non-finite channels up front — same
 * fail-loudly discipline as `mustParse` below. Valid input is untouched:
 * the clamping/rounding contract on finite channels is byte-identical.
 */
const assertFiniteChannels = ({ r, g, b }: RGB): void => {
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    throw new Error(`non-finite RGB channel ${r}, ${g}, ${b} — refusing to emit NaN color bytes`);
  }
};

export const toHex = ({ r, g, b }: RGB): string => {
  assertFiniteChannels({ r, g, b });
  return '#' + [r, g, b].map((c) => clamp(c).toString(16).padStart(2, '0')).join('');
};

/** Mix `amount` (0–1) of white into the color. */
export function lighten(rgb: RGB, amount: number): RGB {
  return { r: rgb.r + (255 - rgb.r) * amount, g: rgb.g + (255 - rgb.g) * amount, b: rgb.b + (255 - rgb.b) * amount };
}
/** Mix `amount` (0–1) of black into the color. */
export function darken(rgb: RGB, amount: number): RGB {
  return { r: rgb.r * (1 - amount), g: rgb.g * (1 - amount), b: rgb.b * (1 - amount) };
}
export const rgba = ({ r, g, b }: RGB, a: number): string => {
  assertFiniteChannels({ r, g, b });
  return `rgba(${clamp(r)}, ${clamp(g)}, ${clamp(b)}, ${a})`;
};

/** Relative luminance (WCAG 2.1) for picking readable ink on a fill. */
export function luminance({ r, g, b }: RGB): number {
  // Per-channel helper, not an indexed array: under noUncheckedIndexedAccess
  // (S-tokens-010) the `ch[0]`-style reads below typed as `number | undefined`.
  // Same math, same order — runtime bytes are unchanged.
  const lin = (v: number): number => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * Single source of truth for the accent "ink" (the readable text/icon color laid
 * on top of an accent fill). `deriveAccentVars` (the runtime accent-picker path)
 * and the static CSS `--accent-contrast` in `src/css/colors.css` MUST agree on
 * these values — they previously drifted (`#1a1205` here vs `#2a1804` in CSS).
 *
 * `ACCENT_INK_DARK` (`#2a1804`) is the canonical dark ink and matches the
 * `--accent-contrast` declaration in `src/css/colors.css` verbatim (cited by
 * name, not line number — the file's declarations shift), so the CSS default is
 * unchanged. `ACCENT_INK_LIGHT` (`#fff8ec`) equals `--amber-50`.
 */
export const ACCENT_INK_DARK = '#2a1804';
export const ACCENT_INK_LIGHT = '#fff8ec';

/**
 * Which branch of the colors.css accent-text law a derivation follows. The
 * dark themes render accent text with the accent hue itself (`--accent-text:
 * var(--amber-500)` — AA on their dark bg/surface); light themes must darken
 * it until it clears AA on their surfaces (daylight ships `var(--amber-800)`
 * under its amber fill). `THEME_SCHEMES` in themes.ts maps each theme to its
 * branch and is pinned against colors.css's own `color-scheme:` declarations.
 */
export type AccentScheme = 'dark' | 'light';

/**
 * The CSS custom-property keys produced by `deriveAccentVars`. Mirrors the
 * accent role contract in colors.css — test/tokens.test.ts pins this set, by
 * name, against the accent names parsed from colors.css itself (LW-073: the
 * set omitted `--accent-text`, so overrides painted the fill roles and left
 * the text role on the theme ramp). Consumers use this to clear an override
 * and fall back to the theme amber.
 */
export const ACCENT_KEYS = [
  '--accent',
  '--accent-hover',
  '--accent-active',
  '--accent-soft',
  '--accent-ring',
  '--accent-text',
  '--accent-contrast',
] as const;

/**
 * The accent roles `deriveAccentVars` produces — one per `ACCENT_KEYS` entry.
 * The derivation returns `Record<AccentRole, string>`, so set (write every key
 * of the map) and clear (remove every `ACCENT_KEYS` entry, themes.ts) are
 * symmetric by construction: a planted eighth role missing from `ACCENT_KEYS`
 * fails the compile on the returned literal, and a dropped one fails the
 * `Record` return type (S-tokens-004; the roster itself stays pinned to
 * colors.css by name in test/tokens.test.ts).
 */
export type AccentRole = (typeof ACCENT_KEYS)[number];

/**
 * Reference surface for the light-scheme accent-text law: daylight
 * `--surface-3`, the darkest background any light theme ships. A dark
 * foreground's WCAG ratio rises monotonically as the background lightens, so
 * a hue that clears AA here clears --bg, --surface, --surface-2 and white.
 * Pinned by the light-scheme derivation tests against every light surface.
 */
export const LIGHT_TEXT_REFERENCE = '#e8dcc6';

/** WCAG 2.1 AA for normal-size text — the same threshold the contrast guard pins. */
const WCAG_AA_TEXT = 4.5;

/** Safety bound for the accent-text walk. Measured worst case: 10 passes from
 *  pure white (the highest-luminance input), so no real color reaches it. */
const LIGHT_TEXT_PASSES = 25;

/** WCAG 2.1 SC 1.4.11 non-text minimum — the ≥3:1 focus-ring floor the
 *  colors.css daylight block comments and LW-074 measures for the static
 *  themes; phlix-tokens-002 brings the derived light ring under the same law. */
const WCAG_NONTEXT = 3.0;

/** The colors.css daylight wash alphas the derived light path adopts: the
 *  ring ships amber-800 at .85, the soft wash amber-300 at .12 (the
 *  S-tokens-03 AA-composite lift). The dark blocks keep .55/.14 unchanged. */
const LIGHT_RING_ALPHA = 0.85;
const LIGHT_SOFT_ALPHA = 0.12;

/** Safety bound for the light soft-wash lift. Measured worst case: 12 steps
 *  (mid-grey hues); lift 1.0 is provably sufficient for any text that cleared
 *  AA on LIGHT_TEXT_REFERENCE, so no real color reaches this. */
const LIGHT_SOFT_LIFTS = 20;

/** WCAG ratio between two resolved RGB triples (skips the hex round-trip). */
function contrastBetween(a: RGB, b: RGB): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Readable-ink extremes used when both curated inks fail AA on the ramp. For
 * any ONE fill at least one of them always clears 4.5:1 — black fails only
 * below luminance 0.175 and white only above 0.183, disjoint bands — but a
 * derived RAMP can straddle both bounds at once (its darkest step under
 * black's floor, its lightest step over white's ceiling), and then NO ink of
 * any luminance is AA on all three fills: the whole-ramp law is unmeetable
 * arithmetic, not an unfinished pick. In that band `pickAccentInk` keeps the
 * resting fill's AA (which the disjoint bands always make available from at
 * least one extreme) and takes the higher worst case among the extremes that
 * do; the split is asserted in test/tokens.test.ts, not just documented here.
 */
const INK_FALLBACK_LIGHT = '#ffffff';
const INK_FALLBACK_DARK = '#000000';

/** Parse a hex this module emitted itself; unparseable output is a source bug. */
function mustParse(hex: string): RGB {
  const rgb = parseHex(hex);
  if (!rgb) {
    throw new Error(`${hex} must be a parseable hex — this is a source bug`);
  }
  return rgb;
}

/**
 * Pick the readable ink (text/icon color) for a derived accent RAMP — every
 * fill the ink is actually laid on: the resting `--accent` (passed as `base`)
 * plus the `--accent-hover` / `--accent-active` steps `deriveAccentVars` emits
 * beside it. Each candidate ink is scored by its WORST ratio across those fills
 * and the candidate whose worst case is highest wins: a curated ink
 * (`ACCENT_INK_DARK` / `ACCENT_INK_LIGHT`, the single source of truth shared
 * with colors.css `--accent-contrast`) whenever one of them clears AA on every
 * fill, otherwise the `#fff`/`#000` extremes.
 *
 * phlix-tokens-001 (two shapes of the same defect): the ink was first chosen by
 * a `luminance > 0.45` cutoff far above the inks' true equal-contrast crossover
 * (≈0.197), then — after that was cured — by the higher ratio against the
 * RESTING fill alone, while hover (lighten 12%) and active (darken 12%) shipped
 * unmeasured. The static CSS law had already widened to the whole ramp
 * (`--text-on-accent` is pinned on `--accent-hover` AND `--accent-active` for
 * every theme in test/tokens.test.ts); the derived path was the exception, so
 * mid-tone accents — exactly the warning/success/info/error hues the picker
 * advertises — cleared AA at rest and fell below it the moment a pointer moved:
 * #8c8c8c measured 5.07:1 on its fill and 4.03:1 on its own `--accent-active`,
 * #9f6060 4.61:1 at rest and 3.66:1 on `--accent-hover`. The first now takes
 * black (4.96:1 worst-case, AA on all three fills); the second sits in the
 * straddle band, where 3.87:1 is the best any ink of any luminance can do.
 */
function pickAccentInk(base: RGB, ramp: RGB[]): string {
  const darkInk = mustParse(ACCENT_INK_DARK);
  const lightInk = mustParse(ACCENT_INK_LIGHT);
  /** The lowest ratio an ink measures against any fill in the ramp. */
  const worstOn = (ink: RGB): number => Math.min(...ramp.map((fill) => contrastBetween(fill, ink)));
  const darkRatio = worstOn(darkInk);
  const lightRatio = worstOn(lightInk);
  if (darkRatio >= WCAG_AA_TEXT || lightRatio >= WCAG_AA_TEXT) {
    return darkRatio >= lightRatio ? ACCENT_INK_DARK : ACCENT_INK_LIGHT;
  }
  // Both curated inks fail the ramp. The extremes are next, but a whole-ramp AA
  // is provably out of reach for a straddling ramp, so the tie-break keeps the
  // law that IS still satisfiable — the resting fill's own AA — and only then
  // compares worst cases. Black and white cannot both fail a single fill (their
  // failure bands are disjoint), so at least one branch below is live.
  const whiteRatio = worstOn({ r: 255, g: 255, b: 255 });
  const blackRatio = worstOn({ r: 0, g: 0, b: 0 });
  const whiteOnBase = contrastBetween(base, { r: 255, g: 255, b: 255 });
  const blackOnBase = contrastBetween(base, { r: 0, g: 0, b: 0 });
  if (whiteOnBase >= WCAG_AA_TEXT && blackOnBase >= WCAG_AA_TEXT) {
    return whiteRatio >= blackRatio ? INK_FALLBACK_LIGHT : INK_FALLBACK_DARK;
  }
  return whiteOnBase >= WCAG_AA_TEXT ? INK_FALLBACK_LIGHT : INK_FALLBACK_DARK;
}

/**
 * The continuous form of the colors.css light-block law (`--accent-text:
 * var(--amber-800)` under an amber-500 fill): darken the hue toward black in
 * the same proportional steps `darken` uses until it clears AA against
 * LIGHT_TEXT_REFERENCE. Hues that already clear are returned unchanged, so
 * already-dark accents survive byte-identical. Same approximation
 * relationship to the discrete ramp that hover/active already have.
 */
function darkenToLightTextAA(rgb: RGB): RGB {
  const reference = parseHex(LIGHT_TEXT_REFERENCE);
  if (!reference) {
    throw new Error('LIGHT_TEXT_REFERENCE must be a parseable hex — this is a source bug');
  }
  let step = { ...rgb };
  let passes = 0;
  while (contrastBetween(step, reference) < WCAG_AA_TEXT) {
    if (passes >= LIGHT_TEXT_PASSES) {
      // Unreachable for real input (worst measured case is 10 passes); fail
      // loudly rather than ship a silently-under-AA text role.
      throw new Error(`accent-text could not clear AA within ${LIGHT_TEXT_PASSES} passes`);
    }
    step = darken(step, 0.1);
    passes++;
  }
  return step;
}

/** The solid hex an `rgba(hue, alpha)` wash actually paints over `base` —
 *  the same clamped/rounded bytes a browser composites from the value this
 *  module ships (test/tokens.test.ts `compositeOver` runs this math for the
 *  static themes; one discipline, not a second blender). The hue channels are
 *  clamped first because that is what `rgba()` emits. */
function compositeOverBase(hue: RGB, alpha: number, base: RGB): RGB {
  const shipped = { r: clamp(hue.r), g: clamp(hue.g), b: clamp(hue.b) };
  return mustParse(
    toHex({
      r: alpha * shipped.r + (1 - alpha) * base.r,
      g: alpha * shipped.g + (1 - alpha) * base.g,
      b: alpha * shipped.b + (1 - alpha) * base.b,
    }),
  );
}

/**
 * The light-scheme ring law (phlix-tokens-002): darken the hue toward black in
 * the same 10% steps `darkenToLightTextAA` uses until the ring it ships —
 * `rgba(hue, LIGHT_RING_ALPHA)` — composites to at least the WCAG 2.1 non-text
 * 3:1 floor over LIGHT_TEXT_REFERENCE. colors.css states the same law
 * discretely: daylight's `--accent-ring: rgba(146, 77, 16, 0.85)` is amber-800
 * @ .85, "≥3:1 focus ring on light bg/surface/surface-2". The raw-hue @ .55
 * default is the dark-block law; on light surfaces amber-as-ring measures
 * 1.27–1.48, which is what the picker shipped before this step. Hues that
 * already clear are returned unchanged, and a dark ring's ratio only rises as
 * the background lightens, so clearing the darkest light surface clears every
 * light surface — asserted on all four plus white in test/tokens.test.ts.
 */
function darkenToLightRingFloor(rgb: RGB): RGB {
  const reference = mustParse(LIGHT_TEXT_REFERENCE);
  let step = { ...rgb };
  let passes = 0;
  while (contrastBetween(compositeOverBase(step, LIGHT_RING_ALPHA, reference), reference) < WCAG_NONTEXT) {
    if (passes >= LIGHT_TEXT_PASSES) {
      // Unreachable for real input (worst measured case is 9 passes from pure
      // white); fail loudly rather than ship a sub-3:1 ring.
      throw new Error(`accent-ring could not clear ${WCAG_NONTEXT}:1 within ${LIGHT_TEXT_PASSES} passes`);
    }
    step = darken(step, 0.1);
    passes++;
  }
  return step;
}

/**
 * The light-scheme soft-wash law (phlix-tokens-002): lift the hue toward white
 * in 5% steps until the scheme's derived text color still clears AA painted
 * THROUGH `rgba(hue, LIGHT_SOFT_ALPHA)` over LIGHT_TEXT_REFERENCE. colors.css
 * states it discretely: daylight ships amber-300 @ .12 because the raw-amber
 * wash pulled amber-800 text under AA on surface-3 (phlix-tokens-009). The
 * ratio is measured on the shipped text bytes and the clamped wash channels,
 * and a lighter wash only raises a dark foreground's ratio on the lighter
 * surfaces, so surface-3 binds. Hues whose raw wash already carries the text
 * clear at zero lift and ship byte-identical.
 */
function lightenToLightSoftAA(rgb: RGB, text: RGB): RGB {
  const reference = mustParse(LIGHT_TEXT_REFERENCE);
  let lift = 0;
  let step = { ...rgb };
  let passes = 0;
  while (contrastBetween(text, compositeOverBase(step, LIGHT_SOFT_ALPHA, reference)) < WCAG_AA_TEXT) {
    if (passes >= LIGHT_SOFT_LIFTS) {
      // Unreachable for real input (worst measured case is 12 steps); a lift
      // of 1.0 composites to a surface lighter than LIGHT_TEXT_REFERENCE
      // itself, which any AA-clearing text beats.
      throw new Error(`accent-soft could not clear AA within ${LIGHT_SOFT_LIFTS} lifts`);
    }
    lift += 0.05;
    step = lighten(rgb, lift);
    passes++;
  }
  return step;
}

/**
 * Derive the full accent role set from a single accent hex — used when the
 * user overrides the default amber via the accent picker. Returns CSS
 * custom-property values matching the token contract (hover/active/soft/
 * ring/text/contrast). The optional `scheme` selects the colors.css laws for
 * the text, ring and soft roles; the default keeps every 1-argument caller on
 * the dark-theme behavior (text role = accent hue itself, washes on the raw
 * hue at the dark-block alphas), which is exactly what the dark blocks
 * declare. Pass 'light' for a light-scheme target (see THEME_SCHEMES).
 */
export function deriveAccentVars(
  hex: string,
  scheme: AccentScheme = 'dark',
): Record<AccentRole, string> | null {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  // tokens-001: the ramp is emitted first and the ink is then measured against
  // THESE hexes — the bytes a consumer actually paints — rather than against the
  // resting fill alone. toHex() clamps and rounds, so an unrounded mix is not
  // the fill the ink sits on.
  const accent = toHex(rgb);
  const hover = toHex(lighten(rgb, 0.12));
  const active = toHex(darken(rgb, 0.12));
  const contrast = pickAccentInk(rgb, [mustParse(accent), mustParse(hover), mustParse(active)]);
  // LW-073: the text role follows the scheme law, not the fill — on light
  // surfaces the raw hue measures 1.82–2.01:1 and must be darkened to AA.
  const text = toHex(scheme === 'light' ? darkenToLightTextAA(rgb) : rgb);
  return {
    '--accent': accent,
    '--accent-hover': hover,
    '--accent-active': active,
    // tokens-002: the two wash roles join the text role under the scheme law.
    // The fill roles above stay scheme-independent (a picker's hue is its
    // fill); soft and ring are translucent washes whose legibility is only
    // defined against the surfaces underneath, and light surfaces demand the
    // colors.css daylight treatment — a darkened ring hue at .85 clearing the
    // ≥3:1 non-text floor, a lifted soft hue at .12 still carrying the
    // derived text at AA. Dark schemes ship the dark-block bytes unchanged
    // (.14/.55 on the raw hue), so the 1-argument contract is untouched.
    '--accent-soft':
      scheme === 'light' ? rgba(lightenToLightSoftAA(rgb, mustParse(text)), LIGHT_SOFT_ALPHA) : rgba(rgb, 0.14),
    '--accent-ring': scheme === 'light' ? rgba(darkenToLightRingFloor(rgb), LIGHT_RING_ALPHA) : rgba(rgb, 0.55),
    '--accent-text': text,
    '--accent-contrast': contrast,
  };
}
