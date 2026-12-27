# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- (tokens-004 full cure, phlix-tokens::S-tokens-003) The generated TS stops
  widening away its literal types. `renderTs` now emits
  `export const tokens = {…} as const satisfies Tokens` and
  `const FLAT_THEMES = {…} as const satisfies Record<ThemeName,
  Record<string, string>>` — the widening annotations that made the trailing
  `as const` dead decoration are gone, so a typo'd token key
  (`tokens.base['--txet']`, `resolveTheme('daylight')['--controll-h']`) is a
  compile error (measured TS2551, with the right key named) instead of a
  `string`-typed `undefined`. `resolveTheme` is generic over the theme name
  and hands back that theme's own literal map. The `Tokens` interface stays
  the stable contract — `satisfies` checks the literals against it. Runtime
  bytes are unchanged (the annotations and the new `as` cast are
  type-level); only `src/tokens.generated.ts` and the published `dist/*.d.ts`
  move. CONTRACT / cascade NOTE (the held-cure reason recorded at
  TOK-S05): the literal types ship into `dist/*.d.ts` for every TS consumer —
  ui/mobile re-vendor and the server byte-pins rotate with the next tag cut,
  not mid-pin. In-repo fallout: eleven deliberate loose-Record index/read
  sites in `test/tokens.test.ts` now bind an explicit `Record` view (runtime
  behaviour unchanged, each site commented); the
  `test/lib-tokens.test.mjs` renderTs guard pin is re-aimed from the
  annotation-style PARTIAL form to the satisfies form (sanctioned rotation —
  its own comment designated this step as the flip).

### Added
- (tokens-029/tokens-033, package `files` += `CHANGELOG.md` —
  phlix-tokens::S-tokens-015) The release history now reaches tag-pinned
  consumers: `npm pack --dry-run` lists `CHANGELOG.md` alongside the
  npm auto-included `LICENSE`/`README.md`. Additive tarball content only —
  zero moved bytes on existing members (verified against the pre-change
  pack listing; re-verify at the next cut). The same step documents
  `src/css` in the README cascade as the shipped consumer-test fs-fallback
  surface (phlix-ui `Modal.test.ts` reads it when `./css/*` subpath
  resolution fails) — converging that fallback onto `./css/*` and dropping
  `src/css` from `files` stays explicitly deferred to a coordinated ui
  wave.

## [0.2.4] - 2026-12-11

### Changed
- (PLATE-12v, v0.2.4 release ritual — `package.json` + `package-lock.json`
  version fields + README install-snippet rotation, LW-027 cut law) Version
  bump 0.2.3 → 0.2.4 cuts the 48-commit bank recorded below: the
  `--scrim`/`--scrim-blur` pair (PLATE-12u, un-gates S-ui-design-42), the
  S-tokens-18 consumer contract work, the L-tokens-1210 npm-audit gate leg,
  the S-tokens-13..24 doc/README waves, and the PLATE-12v cross-repo gate
  currency commit. Honest artifact delta for the tag range v0.2.3 → v0.2.4
  per the LW-028 wording law: `src/css/colors.css` MOVES in this range
  (the scrim pair, ±31 lines) — the server `ColorsCssParityTest`
  sha/transcription lineage is re-pin duty of the server's own lane and is
  NOT rotated here; the JS/JSON artifacts move with the two new per-theme
  tokens (canonical census 142 → 144), and the version fields stamp no bytes
  into any `dist/` artifact (grep-verified zero version bytes in `dist/`).
  The pin-skew roster re-arms at the cut: `phlix-ui` and
  `phlix-mobile-client` lag `#v0.2.3` under dated tolerances
  (`expires=2027-03-31`), both anchor oracles agree at `v0.2.4`, and the
  full suite is green at the tagged tip.

### Added
- (PLATE-12u, overlay scrim tokens — `--scrim` + `--scrim-blur`, all three
  themes, `9b70a4c` + anti-vacuity tests `e8f6d9a0`) S-ui-design-42's
  dimming layer previously hand-rolled per-component scrims; the package
  now owns a theme-tuned pair: Nocturne `rgba(0, 0, 0, 0.60)` (the de-facto
  estate scrim ui hand-rolled pre-design-42), daylight `rgba(42, 32, 23,
  0.45)` (warm-tinted — a flat black would crush the cream palette),
  midnight `rgba(0, 0, 0, 0.70)` (heavier alpha to separate a floating
  sheet on true-black OLED), with `--scrim-blur: 4px` uniform across themes
  and kept a px scalar so consumers write `blur(var(--scrim-blur))`.
  `e8f6d9a0` adds direct per-theme presence tests (anti-vacuity: a theme
  losing either token convicts by name); canonical census steps 142 → 144
  with the naming-law and reference pins rotated in the same commits.

### Added
- (TOK-S18-refutation, roku contract-check branch resolved by absence —
  CHANGELOG.md record only, no artifact change) phlix-tokens-035 Low: the
  S-tokens-18 roku leg was conditional — "if a themed palette file exists,
  add the analogous contract check to that repo's suite; if not, record
  refutation note in the register." The refutation is true, and this entry
  is that note — recorded 2026-12-10 because the execution-era carriers
  landed the code without ever writing it down (audit-G091 convicted the
  gap). Probes at both the execution era and now: phlix-roku-client
  `source/**/themes*.brs` matches zero files — its source/ holds only
  lib/, main.brs, player/, roku_modules/ and rooibos/, and no .brs in the
  tree carries package palette hexes (grep '#f5a524' and '#0066cc' across
  source/: zero hits); the plan's named Roku-side candidate is
  tests/unit/Theme.test.brs alone. The plan's Files column also spells the
  path phlix-tokens/source/**/themes*.brs — the package tree contains zero
  .brs files, so the refutation covers that prefix too. With no hand-copied
  palette there is no drift surface to pin: the roku leg contributes no
  suite change anywhere, and the package-side leg was declared "none"
  (dist/tokens.json is already exported via the ./tokens.json mapping). The
  substantive deliverable stands in the mobile carriers: phlix-mobile-client
  1a99a8c2a cured the retired link '#0066cc' to the package daylight accent
  '#f5a524' (src/theme/tokens.ts:82) and added the jest contract fixture
  src/theme/tokens.contract.test.ts asserting mobile link/accent values
  against node_modules/@phlix/tokens/tokens.json — making the JS/JSON
  artifacts load-bearing per finding 035 — with ab936f79d restoring the
  lock's parent form around the surgical @phlix/tokens node; the new
  dependency edge github:detain/phlix-tokens#v0.2.3 in mobile package.json
  is disclosed as the plan required.
- (L-tokens-1210, audit gate — scripts/audit-gate.mjs +
  scripts/lib/audit-gate-lib.mjs + test/audit-gate.test.mjs + ci.yml `audit`
  job) Estate CI sweep disclosure: this repo had NO npm-audit leg while the
  dev chain carried four live advisories — cross-spawn 7.0.6 under
  GHSA-ghv9-86vm-4v8m (critical), GHSA-m6qr-m48x-3xhh (high) and
  GHSA-w3gc-668g-rf8f (high), plus minimatch 11.0.9 under
  GHSA-3924-r96c-gp9w (low). All four cured in-parent-range the same day by
  lock-only `npm update cross-spawn minimatch` (package.json untouched):
  cross-spawn 7.1.2, minimatch 11.0.12; `npm audit` now reports zero. The
  gate (ported from the phlix-windows-client reference design) enforces the
  subset law over an explicitly justified allow-list at ANY severity — the
  list starts and stands EMPTY — and fails loud on broken audit output
  (exit 2), never reading a silent failure as green. Its pure half lives in
  scripts/lib/ per the symlink-safe structural law; the test pins the four
  cured ids must-stay-gone, the exact empty set, and the fail-loud workflow
  wiring. Dependabot PR #18 (minimatch 11.0.10) stays the owner's call —
  the standing lock already carries one line above it.
- (TOK-S16, pin-skew gate — scripts/check-pin-skew.mjs +
  test/pin-skew.test.mjs) phlix-tokens-013 Med: split pins were enforced
  nowhere — phlix-ui carried `github:detain/phlix-tokens#v0.2.1` while the
  package sat at 0.2.3, meaning consumers could derive accent colors from
  different code with nothing reddening. New gate walks the four JS
  consumers' `package.json` (phlix-ui, phlix-tizen-client,
  phlix-windows-client, phlix-mobile-client) and requires every direct
  `@phlix/tokens` pin to equal the release anchor — tag form
  `github:detain/phlix-tokens#vX.Y.Z` matching the anchor manifest's
  `version` — with a git probe (`tag --list 'v*' --sort=-v:refname`) that
  reports the latest published tag and untagged-master distance as
  informational lines and counts only a published-tag-behind-anchor
  divergence into skew. Dated tolerance instead of an undated excuse:
  `phlix-ui accepted=v0.2.1 expires=2027-03-31` ("lagging — bump at next
  tokens tag (owner ritual)"); a tolerated pin passes until `expires`
  (inclusive), the day after it fails `TOLERANCE-EXPIRED`, any pin behind
  the anchor matching neither anchor nor tolerated value fails `PIN-SKEW`,
  and ranges/branch refs fail `UNKNOWN-FORM`. Vacuous-green defense: absent
  siblings print `SKIP-SAFE` and count `skipped-repos=`, but the sole
  required importer (phlix-ui) missing still exits 1 via
  `missing-required=1`; present repos with missing/malformed manifests are
  `FAIL-REASON`. Exit codes 0/1/2; flags `--root`, `--pkg`,
  `--today YYYY-MM-DD`, `--no-git`; deterministic roster-ordered output; on-load
  CLI-style per the scripts/ symlink-unsafe-main-guard rule
  (test/generate-tokens.test.mjs backstop). Measured on the real trees
  2026-11-27: ANCHOR pkg-version=0.2.3 expected-ref=v0.2.3; latest-tag
  v0.2.3 divergence=no master-commits-since-anchor=34; phlix-ui TOLERATED;
  tizen/windows/mobile NO-DIRECT-PIN (transitive via the @phlix/ui bundle);
  SUMMARY exact=0 tolerated=1 no-pin=3 skew=0 missing-required=0 — VERDICT
  PASS. Honest deferral: the plan's pin-bump leg (ui → a new tag) has no
  target — latest published tag is v0.2.3 while master runs untagged ahead,
  and tag cuts are owner rituals — so ui stays on v0.2.1 under the dated
  tolerance; the bump rides S-tokens-16b at the next tag. Companion
  phlix-ui commit [S-tokens-16] deletes the forked accent derivation
  (phlix-tokens-002 High) and consumes the package's `deriveAccentVars`.
  test/pin-skew.test.mjs (14 cases) pins the real-tree literals with the
  roster transcribed in the test (the script's own export is never imported
  as input) and proves mechanics on scratch fixtures only: EXACT pass,
  inclusive boundary, expiry-day conviction, regressed-pin `PIN-SKEW` with
  `tolerated-value=` line, three unknown forms, required `PIN-MISSING`,
  soft-skip pass with every line "NOT verified", required-absent despite the
  skip line, malformed/absent manifest FAIL-REASONs, `ANCHOR-DIVERGENCE`
  tamper, four usage exit-2 arms. Battery re-pins at 12 files / 258 tests
  (243 + 14 new + 1 row — generate-tokens.test.mjs's parameterized
  no-main-guard walk over scripts/ picks up check-pin-skew.mjs as a
  characterization case). README gains a Pin-skew gate section.
- (TOK-S14, consumer-reference gate — scripts/check-consumer-refs.mjs +
  test/consumer-refs.test.mjs) phlix-tokens-003 High: a no-fallback
  `var(--x)` in a web consumer that resolves nowhere renders dead CSS
  silently — nothing in this repo checked consumer references. New gate
  walks `src/` of phlix-ui, phlix-tizen-client and phlix-console-client,
  extracts every bare `var(--name)` use (fallback forms never count),
  subtracts each consumer's local definitions (CSS declarations, quoted
  style keys, `setProperty`) and resolves the remainder against the 142
  canonical names in `dist/tokens.json`. Measured 2026-11-27: phlix-ui
  6009 use-sites / 139 distinct names → 21 undefined; phlix-tizen-client
  21 use-sites → 0; phlix-console-client 0 use-sites (PHP TUI). The 21
  ride consumer-side follow-up rows per the plan's soft-order note and are
  grandfathered as an EXACT `EXPECTED_DEFERRED` roster (names + occurrence
  counts) — `DEFERRED` lines pass, any new unresolvable name prints
  `NEW-VIOLATION` and exits 1. Skip-safe: a sibling whose `src/` is absent
  prints a loud `SKIP-SAFE` line counted in `skipped-repos=`, never a
  silent green. test/consumer-refs.test.mjs (vitest, 10 cases) pins the
  real trees exactly (canonical census 142; per-repo
  undefined/deferred/new and skipped=0; roster 1:1 names and counts;
  VERDICT PASS; zero NEW-VIOLATION/SKIP-SAFE lines) with the roster
  transcribed in the test — the script's own export is never imported as
  input — and proves the mechanics on scratch trees only: a planted bare
  `var(--s14-planted-xyz)` convicts `NEW-VIOLATION uses=1` + exit 1 +
  `VERDICT FAIL`, the same name with a fallback passes clean, a rostered
  name in scratch counts as deferred (and `unsatisfied=20` in the roster
  header), two sites of one name count `uses=2`, absent `src/` emits the
  loud skip lines, an unreadable tokens file exits 2. The gate runs
  on-load CLI-style per the scripts/ symlink-unsafe-main-guard rule
  (test/generate-tokens.test.mjs backstop), and the suite re-pins the
  full battery at 11 files / 243 tests. `dist/tokens.json` untouched —
  the gate reads it, and the lane's byte-clean check holds. README gains a
  Consumer-reference gate section (what it checks, grandfathering,
  skip-safe semantics, exit codes).

### Changed
- (PLATE-12v, cross-repo gate currency at the v0.2.4 release boundary —
  scripts/check-consumer-refs.mjs + scripts/check-pin-skew.mjs +
  test/consumer-refs.test.mjs + test/pin-skew.test.mjs) The five suite reds
  booked in the P12u3 register were transcription rot: the 2026-11-27
  cross-repo rosters drifted against live trees. Rotated from measured reds
  (per-test gates/P12v-<name>-{red,green}.log): the deferred-name roster
  shrinks 21→18 entries (--color-destructive/--color-error-subtle/--color-fg
  retired from consumers; --color-accent 4→3, --radius 2→1 occurrences), and
  phlix-ui's pin moved #v0.2.1→#v0.2.3 — the S-tokens-16 tolerance is
  CONSUMED (ui RESULT line EXACT). The green capture additionally exposed
  phlix-mobile-client as a direct importer on #v0.2.3 (S-tokens-18 added the
  pin; src/theme/serverTheme.ts imports resolveTheme) — REQUIRED_PIN grows to
  ['phlix-ui','phlix-mobile-client'], the scratch fixtures re-key mobile to
  carry a live pin, and the anti-vacuity arm gains mobile's own PIN-MISSING
  teeth. Suite: 303/303 green (was 298/303).
- (TOK-S12, README Naming laws → executable pins — naming-laws suite)
  phlix-tokens-006: the Naming section was prose-only — the grammar
  `--<family>[-<role>[-<variant>]]`, the 11 bare heads, the 27 first
  segments, the token census, the `--phlix-` ban and the `--color-*`
  pure-alias rule could each be silently falsified by a rename, addition or
  literal-backed alias with nothing reddening. New test/naming-laws.test.mjs
  (vitest, the repo's established harness) pins all six, read from the final
  artifact bytes only — src/css/*.css, src/tokens.generated.json and
  dist/tokens.json are set-equality-locked and the census is pinned EXACT at
  142; the alias law scans declarations with the generator's own
  scripts/lib parseRules (import only, no script edits). Doc-authority
  correction: the README claimed "(140 at last census)" — the name set
  rotated to 142 under the S-tokens-13 alias extension (f763b500) and the
  prose was never re-blessed; the old `>= 140` floor in
  test/token-reference.test.mjs had slid that rotation through unnoticed, so
  it becomes an exact-142 equality and the README is corrected to 142 with a
  dated rotation note plus a pointer sentence to the new pins.
  Mutation-proven nine ways on a scratch copy: a 4-segment rename convicts
  the grammar pin; a bare-head rename convicts the bare-heads pin; an
  amber→gold family swap convicts the inventory pin; a consistent
  `--color-muted` removal convicts the census pins in BOTH files while
  names.size=141 passes the old floor (the recorded weakness); a
  `--phlix-legacy` injection convicts the ban pin (name and byte legs) plus
  the drift pin; a literal-valued and a chained alias each convict the
  pure-alias pin alone; a src/css-only rename without re-blessing the maps
  convicts the tri-surface equality pin alone. Control runs green before and
  after every tamper. src/, scripts/, dist/ and docs/ byte-ident before and
  after the battery (the tests read the artifacts, never rebuild them);
  battery 226→232 tests (+6 in the new file), 9→10 files, zero failures;
  tsc and eslint clean.
- (TOK-S09, full regeneration-drift pin — sampled json round-trip replaced)
  phlix-tokens-005: the 'generated json round-trips' guard SAMPLED three keys
  of src/tokens.generated.json against the runtime import — the exact blind
  spot the 9ec4298 class exploited, a value drifting on every un-sampled key
  with nothing reddening. Replaced by six byte-exact pins in
  test/tokens.test.ts: the committed artifacts are re-derived IN MEMORY with
  the repo's own pure pipeline functions (buildTokens/renderJson/renderTs from
  scripts/lib/tokens.mjs — side-effect free by construction, importing can
  never touch the tree) and deep-compared. src/tokens.generated.json and
  dist/tokens.json vs renderJson; src/tokens.generated.ts vs renderTs; the
  JSON-vs-runtime-export equality is now the WHOLE map (the sampled keys' laws
  kept, including the theme-key ORDER pin); every dist/css/*.css vs its
  src/css twin under same-set/no-orphan equality; and dist/style.css vs the
  same @import-inlining transform build-css applies, plus its no-leftover-
  @import law. The vite-built JS bundles stay under ci.yml's
  `npm run build && git diff --exit-code`, unchanged. The artifacts were
  byte-clean at landing — probe and a full `npm run build` in a scratch clone
  both re-derived diff-clean — so NO re-blessing rode this commit; the pin is
  green at parent. Mutation-proven on a scratch copy seven ways: a generator
  indent 2→4 reddens both json pins; committed src-json and dist-copy byte
  tampers each redden exactly their own pin; a dist/css tamper and a
  hand-edited dist/style.css redden the copy/self-containment pins; an orphan
  dist/css file reddens set equality; and the finding's flagship — a src/css
  value change with no re-bless — reddens ALL five artifact pins.
  scripts/lib/tokens.d.mts gains the buildTokens/renderJson/renderTs
  (+BuiltTokens) declarations its own header prescribes before any .ts import.
  Palette values untouched: colors.css and every artifact byte-ident.
  Battery 221→226 tests (+5 in the converted describe), 9 files, zero
  failures; tsc and eslint clean.
- (TOK-S08, ACCENT_INK_LIGHT ↔ --amber-50 cross-theme pin — light-side parity)
  phlix-tokens-023: accent.ts documents the light ink as the ramp's own
  `--amber-50`, but that equality was asserted only JS-side — literal/const
  against literal/const, a circle with no CSS edge — while the dark half
  already had its cross-pin against `resolveTheme`. New test-only guard in
  test/tokens.test.ts, same shape as the B2 dark-side guard: for each of the
  three themes it chains the derivation output (a dark accent's
  `--accent-contrast`), the hand-written `ACCENT_INK_LIGHT` constant and the
  colors.css ramp bytes as flattened into every theme's `resolveTheme` map —
  three independent sources, so the claim is now enforced, not narrated.
  Mutation-proven on a scratch copy both ways: a regenerated amber-50 ramp
  drift reddens the new pin (alongside the pre-existing doc-sync guard, which
  works as designed), and a tampered `ACCENT_INK_LIGHT` constant reddens it
  next to the sibling literal-copy pin in 'picks light ink for a dark accent'.
  src/, dist/ and the generated artifacts byte-ident (no value moved); battery
  220→221 tests (+1 in the accent describe), 9 files, zero failures.
- (TOK-S19, theme-id vocabulary pin — console Adoption Map row)
  phlix-tokens-014: the three theme words (nocturne/daylight/midnight) were
  spoken independently by three repos — this package's `THEMES`, phlix-server
  `BuiltInThemes::IDS` and the console client's preset factories — with no pin
  against ANY drift between the sets. New cross-repo equality pin
  `test/themes-vocabulary.test.mjs` (vitest, the repo's established harness):
  SET equality among the three id rosters, VOCABULARY ONLY — the console is a
  deliberate terminal-palette mirror whose ANSI hexes are tuned for terminal
  surfaces, so no value is diffed (README Adoption Map gains the matching
  console-client bullet recording the distinction). Absent-sibling-safe by
  construction: the foreign legs resolve `../phlix-server` and
  `../phlix-console-client` at module load and become explicit `it.skip`s
  naming the missing path on hosted single-repo CI clones (verified on a
  scratch fixture: 1 passed/3 skipped), a present-but-unparseable sibling
  throws (parser fail-loud), and a divergent fake sibling reddens all three
  equality legs (mutation-proven); on this estate host all 4 legs run live
  green. Parsers read the server's `public const IDS = [...]` literal and the
  console's `new self('Label', 'id', …)` preset factories. An anti-vacuity
  anchor (THEMES duplicate-free + non-empty) keeps a degenerate empty roster
  from trivially set-equalling anything; the local exact roster/order stays
  pinned by test/tokens.test.ts, untouched here. Console-side:
  `ThemePaletteSoleSourceTest` class header gains a pointer paragraph — id
  vocabulary reddens the tokens pin, not that file (docblock only, behavior
  untouched, suite green 11/173). src/themes.ts, src/css, generated artifacts
  and dist/ all byte-ident (no value moved; the S-tokens-03 contrast and
  S-tokens-04 focus-ring pins pass untouched). Battery 8→9 files, 216→220
  tests (+4 in the new describe).
- (TOK-S13, alias table — near-miss aliases + DOCUMENTED_KEEP roster)
  phlix-tokens-034: the finding's 29-name dead list was adjudicated by a
  disk census, not by deletion. Two phlix-tokens-003 no-fallback phantom
  names have a true one-step target and join the alias set:
  `--color-muted: var(--text-muted)` and `--surface-1: var(--surface-2)`,
  re-declared inside EVERY theme block on the legacy-cohort per-subtree
  discipline — `--surface-1` deliberately lands on the `-2` step because
  the elevation ladder is surface/-2/-3 (no -1 tier exists to point at).
  The remaining names become an executable roster instead of a prune list:
  DOCUMENTED_KEEP (38 entries, keep-classes A-E in the new alias-table
  describe) pins each name still declared and concretely resolved in every
  theme — A dead legacy aliases held for the S-tokens-14
  consumer-reference gate (the plan sequences deletion AFTER it), B
  ramp/scale-completeness steps composed DYNAMICALLY (phlix-ui's swatch
  tool iterates `var(--amber-${n})` across 50..950), C finding
  false-positives with live consumers on disk (--amber-800 IS daylight
  `--accent-text`; `--color-bg`/`--color-text` are what index.css body
  paint reads; `--shadow-md`/`--shadow-lg` carry cross-consumer
  references), D shadow-ladder endpoints kept so the xs→2xl scale stays
  whole, E density/motion/typography names outside this step's lock set.
  Silent deletion now reddens the roster test or the artifact census.
  Palette law respected: no existing value moved, so the S-tokens-03
  contrast and S-tokens-04 focus-ring composite pins pass untouched.
  Census rotations measured from the red (the t04 re-bless line in the test
  file header carries finding 036's subject — no t04 number ever appeared in
  a commit subject): each theme map
  gains both aliases — 140→142 keys, docs/token-reference.md census 142
  distinct custom properties — artifact leaf pin 854→868 with hex
  314→328 (nocturne's `:root,` selector folds its block into base too:
  base +2, tokens.<theme> +6, themes.<theme> +6). New cohort pins:
  declaration purity (exactly one `var(--canonical)` line per theme
  block), per-theme resolve equality against the concrete canonical hex,
  an all-`--color-*` purity law, and roster non-vacuity. Battery 8 files
  206→216 tests (+10 in the new describe). src/css/spacing.css untouched
  (its space names are roster B/C evidence, not edits); dist/*,
  src/tokens.generated.{ts,json} and docs/token-reference.md regenerated
  determinism x2 byte-identical; colors.css sha256 relay row emitted for
  the estate ColorsCssParityTest re-bless chain.
- (TOK-S04, focus-ring composited-contrast pins) phlix-tokens-036: the WCAG
  2.1 SC 1.4.11 ring math ran for daylight alone — and only over bg/surface/
  surface-2 — while the dark themes' sole ring coverage was the `alpha<1`
  exact shape pin in the derivation-engine test, a stand-in that stays green
  through any palette edit that pushes a dark focus ring under the 3:1
  non-text floor. That it() is replaced by an all-theme pin: every theme's
  `--accent-ring` is alpha-composited over its OWN bg / `--surface` /
  `--surface-2` / `--surface-3` with the existing `compositeOver` helper
  (the same blender the S-tokens-03 `--accent-soft` pairs run — no second
  implementation) and asserted ≥3:1. Measured floors (bg / surface /
  surface-2 / surface-3): nocturne 3.55/3.53/3.43/3.25, daylight
  4.19/4.57/3.96/3.64, midnight 4.04/4.03/4.00/3.92 — honest-green as
  shipped, tightest margin 0.25 (nocturne on `--surface-3`), so no color
  value moved and `src/css/colors.css` stays untouched; the contrast
  describe header no longer announces the dark blocks as ratio-free, and a
  pointer comment on the derivation-engine shape pin marks it as format-only
  coverage, not legibility. Test-only step: no shipped source, artifact or
  test-count change (battery stays 8 files 206 tests).
- (TOK-S11, selector-twins quote-tolerant dialect shared) phlix-tokens-024:
  `test/selector-twins.test.ts`'s `cssSelectorValues()` carried a test-local
  single-quote-only regex (`\[attr='([^']+)'\]`) while the generator's
  `THEME_SELECTOR_RE` accepted both quote styles: a `[data-theme="x"]`
  selector parsed into every artifact yet was invisible to the test's
  both-directions round-trip — a fabricated double-quoted value could hide
  from the union pin. Sharing mode: TRUE IMPORT (not replicate-with-drift-pin)
  — a `.ts` test importing `../scripts/lib/tokens.mjs` is established house
  mechanics (`test/tokens.test.ts` does exactly that, and vitest resolves it),
  so `tokens.mjs` gained `attributeSelectorPattern()` — the canonical
  quote-tolerant pattern (backreference-paired quotes, `[\w-]+` value roster,
  group 2 = value) — with `THEME_SELECTOR_RE` now BUILT from it (compiled
  source byte-identical to the retired literal, flags unchanged, `npm run
  generate` output byte-identical: build-infra, not shipped src) and
  `attributeSelectorScan()` as the global-scan companion; the test holds no
  regex literal of its own at all. New pins: double-quoted fabricated values
  visible to the scan, mixed quote pairs and unclassed values rejected (the
  `[\w-]+` roster is shared both directions — the t07 THEME_SCHEMES note's
  silent-invisibility class is now caught at the selector-twins net across all
  of `src/css` before tokens.test.ts could under-report),
  `THEME_SELECTOR_RE.source` and the scan source pinned equal to the builder,
  flags pinned. Teeth mutation-proven on scratch copies only: reverting the
  test to the old literal reddens the dialect pin; drifting the builder to
  single-quote-only reddens 26 tests across selector-twins, lib-tokens and
  generate-tokens — a dialect change can no longer be silent on either side.
  `scripts/lib/tokens.d.mts` declares the three new TS-consumed exports
  (adjacent-by-protocol, t07 precedent). Battery 8 files 205 → 206 tests.
- (TOK-S07, parseRules at-rule guard + value-format census) phlix-tokens-027:
  `parseRules()` in `scripts/lib/tokens.mjs` now throws when a stylesheet
  contains a block at-rule (`@media`, `@supports`, `@layer`, `@document`,
  `@keyframes`, `@font-face`) instead of letting the flat `([^{}]+)\{…\}`
  scan silently re-attribute the nested content to top level or drop it from
  every artifact; the message names the construct, the file (call sites pass
  `src/css/<name>`) and the finding id. The run is post-`stripComments`, so
  the `@font-face` mention inside the typography.css header comment stays
  invisible, and bare `@import` STATEMENTS keep their pinned skip-not-throw
  contract (owned by `test/lib-tokens.test.mjs`; `test/tokens.test.ts` adds
  the carve-out control). `parseRules` gained a declaration in
  `scripts/lib/tokens.d.mts` (adjacent-by-protocol: the header itself
  instructs adding one before a `.ts` file imports the export) and the new
  guard pins live in `test/tokens.test.ts`. Census leg: a value-format census
  over the shipped `src/tokens.generated.json` classifies every one of its
  854 string leaves into exactly one shape (hex/rgba/num/dim/clamp/bezier/
  shadow/stack, counts pinned), pins all hex lowercase, restricts bare
  numbers to the 15-name unitless roster, enforces role units (space/control/
  field/gap rem, radius px, dur ms|s, type-scale rem|clamp — an explicit
  roster because `--text-muted/subtle/faint` are recategorized color roles —
  tracking em|num, leading num), requires hygiene, asserts
  `resolveTheme(t)` equals the artifact per theme, and self-proves the
  classifier with negative controls. A NOTE marks the single-quote-only
  `[data-theme` scan in the THEME_SCHEMES test as the same
  silent-invisibility class (quote-tolerant leg rides S-tokens-11). Guard
  teeth mutation-proven on scratch copies only (strip the throw → the 2
  throw pins red; plant unitless `--control-h` → 3 census legs red; plant a
  real `@media` block → the stylesheet control red). `npm run generate`
  output byte-identical; battery 8 files 193 → 205 tests (+12 new).
- (TOK-S06, CSS parser fail-loud guard) phlix-tokens-021:
  `buildTokens()` in `scripts/lib/tokens.mjs` no longer silently ignores a
  selector that contains `[data-theme` yet classifies to nothing — a
  near-miss (`[data-theme=midnight]` unquoted, `[data-theme='x' i]` with an
  attribute flag, compound `[data-theme='x'] .foo`) now aborts the build
  naming the selector and the file. A well-formed `[data-theme='x']` can
  never classify to nothing (the derive pass feeds every regex-matching name
  back into the classifier), so a null on a `[data-theme`-bearing selector is
  always a parse-miss, and its declarations were being dropped silently.
  Plain non-theme rules (`.foo`, `#bar`, element selectors) still pass
  through in silence, and the `NON_TOKEN_CSS` carve-out for `index.css` is
  retained; the quoted `[data-theme=spacing]` shadow case from TOK-S05 still
  classifies fine and is caught by name in `assertNonVacuous`, not by this
  guard. The `test/lib-tokens.test.mjs` silence pin that asserted the old
  swallow-the-hole behaviour is re-aimed (sanctioned rotation): its two
  silence tests remain for non-`[data-theme` selectors and seven new
  fail-loud tests cover the three near-miss shapes, the message, the
  well-formed-unknown-theme boundary, the `NON_TOKEN_CSS` exemption and a
  correct-form control. `npm run generate` output is byte-identical.
- (TOK-S05, generator self-consistency) Four generator legs. phlix-tokens-020:
  `src/themes.ts` now exports the canonical `DENSITY_NAMES` const tuple
  (`DENSITIES` is its widened view); the emitted `Tokens` interface references
  the `Density` union instead of re-spelling `'comfortable' | 'compact'`.
  `scripts/lib/tokens.mjs` keeps its own mirror array — a real import is
  mechanically impossible (documented at the constant): Node's native TS
  loader dies on `themes.ts`'s `./accent.js` specifier (measured
  ERR_MODULE_NOT_FOUND), flipping it leaks an unresolvable `./accent.ts`
  import into the published `dist/themes.d.ts` (measured with the repo's
  TS 6.0.3), and the scratch-tree CLI tests copy `scripts/` + `src/css/`
  only, so a static import crashes them. The drift net ships instead:
  `test/lib-tokens.test.mjs` imports the tuple from `../src/themes.ts`
  (vitest-resolvable) and pins the generator mirror to it order-sensitive.
  phlix-tokens-022: `assertNonVacuous` gained a `STRUCTURAL_TOKEN_KEYS`
  disjointness check — a `[data-theme=spacing]` (or base/shadow/motion/
  density/typography/radius) selector would be silently shadowed by the
  spread order of the emitted literal; it now fails the build by name.
  phlix-tokens-025: the `FILE_FAMILY` docblock tells the truth — the
  per-theme shadow ladder filters `--shadow-*`/`--glow-*` key prefixes
  inside theme blocks because `themeResolved` mixes source files; a
  measured census records that every such decl lives in `shadow.css`, so
  prefixing is file-exact today. phlix-tokens-004 PARTIAL: the interface
  leg ships; the full `as const satisfies Tokens` narrowing is held —
  measured `tsc --noEmit` reddens six deliberate loose-Record membership
  probes in `test/tokens.test.ts` (:146, :210-213, :344), a file outside
  this step's locks, and the narrowing would additionally ship literal
  types into `dist/*.d.ts` for every TS consumer; the renderTs pin now
  guards with `not.toContain('satisfies')` so a future step flips both
  together. Regenerated: `src/tokens.generated.ts` (import + density
  lines only), `dist/themes.d.ts` (+`DENSITY_NAMES`),
  `dist/tokens.generated.d.ts` (same two lines) and the two `.map`
  files; `tokens.generated.json`, `dist/tokens.json` and the JS/CJS
  bundle bytes are unchanged.
- (TOK-S10, test isolation) `test/build-css.test.mjs` no longer runs the CLI
  against the real tree: it spawned the real `scripts/build-css.mjs` (whose
  `__dirname`-relative writes always land in the repo's `dist/`) and patched
  the damage back with a best-effort `afterAll` backup/restore — a crash or
  interrupt between the first spawn and the restore left `dist/` mutated, and
  concurrent runs raced that window (the hazard behind TOK-S15's serial
  `test:run`). The suite now spawns a byte-identical copy of the shipped
  script inside an `os.tmpdir()` repo fixture (verbatim `scripts/` copy +
  `src/css/` + `src/tokens.generated.json`), and every output byte is
  re-derived from the real `src/`. Isolation is pinned by two whole-`dist/`
  fingerprints captured at module load before any spawn: a sha256 content
  fingerprint (convicts byte drift or added/removed files) and a per-file
  mtime fingerprint (convicts even an idempotent byte-identical rewrite,
  which `git status` reports clean). Assertions strengthened to match: the
  inline marker list is pinned, in order, to the real `index.css` `@import`
  list; every inlined body and every `src/css` file is compared verbatim
  (the old test spot-checked only `colors.css`); a fixture-output existence
  guard keeps a no-op spawn from satisfying the isolation pin vacuously.
  Mutation-verified: pointing the spawns at the real script reddens exactly
  the mtime half with `git status dist` still empty. No script, shipped
  byte, or public API change.
- README "Downstream pins" server bullet (TOK-S21): the "codeload tarball over
  an immutable commit SHA … commit-pinned" claim replaced with the measured
  tag truth — the server's inline `type: package` pin is the `v0.2.3` tag
  archive in both `composer.json` and `composer.lock`, with no commit reference
  and no dist `shasum`; the peeled commit rides only as
  `ColorsCssParityTest::TOKENS_COMMIT` for the human reader, while the
  `COLORS_CSS_SHA256` byte-pin carries the actual guarantee. Block era stamp
  re-dated to the 2026-11-27 reading. Doc-only, no artifact change.
- Manifest/CI hygiene (TOK-S15): `package.json` gains `"private": true`
  (registry-squat guard — the package is consumed via git tarballs, never
  published); `engines.node` rises to `">=20.0.0"` (rounded below vite 8's own
  `^20.19.0 || >=22.12.0` range; CI runs Node 24 — `>=18` let Node 18 installs
  pass a build they cannot run);
  `scripts.test:run` now spells `--no-file-parallelism` (the dist-mutating
  build-css tests must not race; CI's `npm run test:run -- --coverage` inherits
  the flag, so `ci.yml` needs no change); `repository.url` carries the full
  `https://github.com/detain/phlix-tokens.git` instead of the `github:`
  shorthand; `files` adds `docs/` so the README-linked
  `docs/token-reference.md` ships in the tarball consumers vendor. No
  dependency-graph or artifact change.
- Dependency refresh: eslint 10.15; CI actions bumped to checkout@v7 and
  setup-node@v7; `vite.config.ts` uses `import.meta.dirname` (silences Vite's
  native-config-loader warning). TypeScript stays on 6.0.3: latest 7.0.2 is
  outside typescript-eslint's peer range (`<6.1.0`). `npm audit`: 0.
- Dependency upgrade: eslint 10, @eslint/js 10, typescript-eslint 8.72.2,
  vitest/@vitest/coverage-v8 5.1, vite 8.3.8, @types/node 26. TypeScript stays
  on 6.0.x because typescript-eslint's peer range is `<6.1.0` (TS 7 blocked).
  `minimatch` is overridden to ^11.0.8 (fixes GHSA-g3hv-75wg-m249; `npm audit`
  now reports 0). `generate-token-reference.mjs` rethrow now attaches `cause`
  (eslint 10 `preserve-caught-error`). `dist/phlix-tokens.js` is rebuilt by the
  newer Vite with only comment-marker differences; token values unchanged.
- `resolveTheme()` docblock + README disclose the comfortable-density baseline
  and the compact spread recipe (TOK-S2); doc-only — `dist/tokens.generated.d.ts`
  and the two `.map` files move, bundles/`style.css`/`css/*`/`tokens.json`
  byte-identical.
- `scripts/add-copyright.mjs` title line uses an em dash like its sibling
  scripts (TOK-S4); comment-only, no behavior or artifact change.
- README Install paragraph: consumer-pin narration replaced by manifest pointer +
  one dated reading (TOK-S5); doc-only, no artifact change.
- README citations, terminology and codes (TOK-S6): `typography.css` line cites
  rotated to name anchors (the `/* Fluid type scale … */` and `/* Weights … */`
  blocks); the web-usage heading reads "CSS variables (custom properties)" and
  the body single-sources "custom properties"; a new "Review-ledger codes"
  paragraph explains the `LW-###` / `w<n>L<n>` family beside the roadmap-codes
  explainer. Doc-only, no artifact change.
- README consumer-model clauses (TOK-S7): the TV paragraph names
  `phlix-ui/src/tokens/tv.css` as a consumer-scoped, non-frozen `[data-tv]`
  override layer outside this package's frozen surface; the color section states
  the law "state bg tints are authored values per theme; never re-derive them
  from the fg hex" (daylight breaks the nocturne/midnight fg==bg RGB pattern);
  the review-ledger paragraph names `src/*.ts` (so the shipped `dist/*.d.ts`)
  and `vite.config.ts` as `LW-###` carriers. Doc-only, no artifact change.
- README prose restructuring (TOK-S10): opening drift-gate carve-out split into its own paragraph; release-order paragraph now says it quotes no *live* pin (the `5500d70b` citation is historical narrative). Doc-only, no artifact change.
- Copyright census refresh (TOK-S1): the hand-kept header ledger in
  `scripts/lib/copyright.mjs` now lists 3 carriers (adds
  `scripts/lib/token-reference.mjs`) and 5 non-carriers (adds
  `scripts/generate-token-reference.mjs`, whose stray `@copyright` line is
  stripped to match its CLI siblings); `.claude/rules/scripts-pure-lib.md`
  enumerations name the docs-generator pure/CLI pair and its test.
  Comment/doc-only, no behavior or artifact change.

### Fixed
- (TOK-S17, consumer fallback standardization — phlix-ui + phlix-tizen
  clients, package unchanged) phlix-tokens-016 Med: three surfaces carried
  var() fallbacks that no theme ever defined, silently rendering competitor
  palettes wherever the names were absent. phlix-ui Button.vue danger states
  forked on `var(--danger, #dc2626)`/`--danger-hover #b91c1c`/`--danger-active
  #991b1b` (Tailwind red-600/700/800) and WhoIsWatching.vue inline errors on
  `var(--danger, #e5484d)` (Radix red); --danger is defined nowhere in the
  package or any theme, so every consumer rendered the fork. Now canonical
  `var(--error)` (#ef5e57 Nocturne / #ad3530 daylight — theme-correct where
  the Tailwind literal was not); Button hover/active shade steps derive from
  --error via color-mix with a flat --error pre-Chrome-111 fallback.
  phlix-tizen RecommendationCard.vue dropped twelve fallbacks whose vars the
  vendored palette defines per theme (--surface-2/--surface-3/
  --border-subtle/--border-strong/--accent-ring/--accent/--text/--text-muted,
  fork values were Tailwind-zinc/amber) and its `--accent-dim` chip background
  (undefined name; fallback rgba(245,158,11,0.15) = amber-500@15%) onto the
  package's canonical `var(--accent-soft)` (rgba(245,165,36,0.14) Nocturne).
  No package API, token set or dist change in this repo — this entry records
  the consumers now speaking token truth (S-tokens-16 era made package
  values canonical; this step removed the hidden forks that contradicted it).
- (TOK-S16-erratum, truthful review provenance for the S-tokens-16 fix
  chain — CHANGELOG.md + test/pin-skew.test.mjs) The r2 review
  (0 critical/0 major/1 minor/2 info) found that the TOK-S16-fix1 and
  TOK-S16-fix2 entries below asserted review tallies — "round-1 review
  (0 critical/0 major/2 minor/2 info)" and a "round-1 follow-on review
  (0 critical/0 major/3 minor/4 info)" — with no verdict file behind them.
  The disk r1 verdict (reviews/exec/S-tokens-16-r1.md) records exactly
  0 critical/0 major/1 minor/0 info (sole Minor: the anchor docblock
  quoting phantom ANCHOR-DIVERGENCE literals, cured at d0a4041), and no
  r1-era follow-on review was ever filed. Substance unaffected: the
  PIN-DUAL conviction, ACTIVE-EXPIRED display, semver-only tag probe with
  skipped-non-semver disclosure, by-type roster truth, defaults-coherence
  guards and the UNCONSUMED rewording are FIXER-LANE-ORIGINATED hardening
  — each was measured in-lane and independently re-proven at d0a4041 by
  the r2 lane (scratch probe (c2): stray v2 tag skipped-and-disclosed
  PASS; scratch probe (d): divergent-dual PIN-DUAL rc=1 conviction;
  sibling-present real arms 19/19; a fabricated v2 tag reddens exactly the
  precondition arm). The numeric measurements those entries cite —
  master-commits-since-anchor=36, battery 260/263, pin-skew 16/19 — were
  honest disk reads; only the review provenance was misattributed. Per the
  verbatim-history rule the fix1/fix2/fix3 entries stand untouched and
  this forward-only entry corrects the record. The same false-provenance
  citations lived in product comments: test/pin-skew.test.mjs carried
  five "(r1 cure)"/"(r1 MINOR-2)"/"(r1's misconfig)" attributions —
  corrected at ALL five sites (file header, scratch dual-consumer note,
  defaults-coherence block, arm title now "(r2-observed misconfig class)",
  PIN-DUAL masking note), not just the sites the review echoed, because a
  test file is product, not history. Measured at this cure:
  npx vitest run --no-file-parallelism test/pin-skew.test.mjs green
  afterward: 1 test file / 19 tests passed, rc=0 (2026-11-28, atop
  d0a4041 + this docs-only edit).
- (TOK-S16-fix3, pin-skew gate docblock truth — scripts/check-pin-skew.mjs)
  The r1 review's sole Minor: the anchor docblock presented
  `ANCHOR-DIVERGENCE` as the emitted line for an oracle disagreement, but
  no output path ever prints that token (grep census: prose only). The
  docblock now quotes the real literals — the `GIT` line prints
  `divergence=yes`, the skew tally counts it, the run exits 1 — matching
  what the script and its tests already assert. Test-title usage of the
  concept name stays (verdict-adjudicated); the landing entry's narrative
  mention describes those test titles and remains true, untouched under
  the verbatim-history rule. Docs-only: behavior byte-identical; measured
  after the reword — real-tree run VERDICT PASS rc=0, full battery
  12 files / 263 tests (unchanged), `npm run build` rc=0 zero src/dist
  drift.
- (TOK-S16-fix2, pin-skew gate r1 follow-on cures — scripts/check-pin-skew.mjs +
  test/pin-skew.test.mjs + README.md) S-tokens-16 round-1 follow-on review
  (0 critical/0 major/3 minor/4 info; its line coordinates pre-dated the
  fix1 restructure — the "sorted" wording, `ACTIVE-EXPIRED`, `PIN-DUAL`,
  and the space-free `showVal` it cited were already disk-current from
  fix1; what genuinely remained is cured here). Anchor probe hardened:
  `git tag --list 'v*'` results are now filtered to `vX.Y.Z` semver before
  "latest" is chosen, so a stray `v2`, `v0.3.0-beta.1` or `vault-test`
  tag can never become a broken `latest-tag=`/false `divergence=yes`;
  skipped non-semver candidates are disclosed on the GIT line as
  `skipped-non-semver=` (omitted when none), and a checkout whose only
  `v*` tags are non-semver fails the probe as unknown rather than
  guessing. Roster-exclusion wording replaced with verified by-type
  truth (script docblock + README): phlix-console-client has no
  package.json at all (it mirrors the palette in its own PHP
  src/Ui/Theme.php); the PHP hosts' only npm manifests are the vendored
  web-ui SPA, which carries no pin (their real anchor is non-npm — the
  server's ColorsCssParityTest pins TOKENS_COMMIT cfae43fd at tag
  v0.2.3 and verifies it in its own lane); phlix-syncplay is a JS train
  that pins @phlix/contracts, not this package (an earlier shorthand
  calling its package.json name declaration a "self-pin" was a
  misattribution — grep proved the string appears only as its `name`).
  `UNCONSUMED` message now names both ways an entry goes stale (a bump
  or a rename) and tells the operator to remove or re-point it
  deliberately. Test layer gained three real-tree guards: defaults
  coherence (source-shape pins that root resolves to the script repo's
  parent and pkg to ITS package.json, plus a behavioral default-argv
  PASS run), the r1 reviewer's own misconfiguration class — passing a
  sibling manifest (phlix-syncplay/package.json) as `--pkg` now
  convicts with `divergence=yes` VERDICT FAIL because the git tag
  oracle reads this repo regardless of which manifest is anchored
  (teeth echoed: rc=1), and a precondition pin that every `v*` tag in
  this checkout is semver so the skip-disclosure path stays honest.
  Fixture-edge record: real phlix-ui also pins `@phlix/contracts#v0.5.8`
  + `@phlix/syncplay#v0.1.8` in dependencies while the `@phlix/tokens`
  pin lives in devDependencies — the reason section-aware reads matter.
  `showVal` gained an INFO comment (its space-free JSON feed only feeds
  the PIN-DUAL `pin=`/`dev-pin=` fields; npm specs are single tokens).
  Measured at this fix: real-tree run VERDICT PASS rc=0 (latest-tag=v0.2.3
  divergence=no master-commits-since-anchor=36 — an informational count
  deliberately not pinned by any test); test/pin-skew 19 passed (16 + 3
  arms); full battery 12 files / 263 tests (260 + 3); `npm run build`
  rc=0 with zero src/dist drift.
- (TOK-S16-fix1, pin-skew gate r1 cures — scripts/check-pin-skew.mjs +
  test/pin-skew.test.mjs + README.md) S-tokens-16 round-1 review
  (0 critical/0 major/2 minor/2 info): wording truth — the gate's RESULT
  lines print in CONSUMERS roster order, not sorted (README and the
  TOK-S16 entry said "deterministic and sorted"; the generator section's
  identical claim is true of dist/tokens.json key sorting and was left
  alone). New conviction: a manifest declaring `@phlix/tokens` in BOTH
  `dependencies` and `devDependencies` with divergent values fails
  `PIN-DUAL` — npm installs `dependencies`, so the merged read that let a
  tolerating dev twin mask a skewing installed pin is gone (r1 proved the
  masking false-green on scratch); byte-equal duals proceed unchanged.
  Display clarity only: a consumed tolerance whose expiry has lapsed now
  prints `state=ACTIVE-EXPIRED` in the roster line (conviction still
  rides RESULT/SUMMARY/exit). README gained the roster-exclusion sentence
  the script docblock points at (console/PHP-hosts/syncplay out by type)
  and the `PIN-DUAL` status. Two new arms (scratch fixtures only):
  dual-divergent convicts, dual-equal passes; the expiry-boundary arm now
  also asserts `ACTIVE-EXPIRED`. Measured at this fix: real-tree run
  VERDICT PASS rc=0 unchanged (ui carries only the devDeps entry);
  test/pin-skew 16 passed; full battery 12 files / 260 tests (258 + 2
  arms); `npm run build` rc=0 with zero src/dist drift.
- (TOK-S03, contrast matrix) The AA guard now measures the muted text tier on
  elevated card surfaces and the badge text through the translucent accent
  wash (phlix-tokens-009). The per-theme contrast block grows from 18 pairs to
  24: `--text-subtle` on `--surface-2`/`--surface-3` (`.eyebrow` renders it on
  elevated cards, typography.css:72–79) and `--accent-text` on `--accent-soft`
  composited over all four surfaces (a module-scope `compositeOver` helper,
  the same alpha math the `--accent-ring` guard runs inline). Measured before:
  every theme failed `--surface-3` (nocturne 4.09, daylight 4.07, midnight
  4.27) and `--surface-2` passed without margin (4.54–4.58); daylight's soft
  text composite measured 4.29 on `--surface-3`. Values moved to pass:
  `--text-subtle` lifted nocturne `#918370`→`#9a8c79` (4.09→4.61) and midnight
  `#897a68`→`#918270` (4.27→4.76), daylight darkened `#746753`→`#6c5f4b`
  (4.07→4.59 — still strictly lighter per channel than `--text-muted`, but the
  muted/subtle tiers converge to 4.71 vs 4.59 there because daylight's darkest
  beige caps muted itself at 4.71 — the structural cost of AA, recorded);
  daylight `--accent-soft` shifted hue amber-600→amber-300
  (`rgba(255, 191, 92, 0.12)`) at unchanged alpha, composite floor 4.29→4.61.
  The dark themes' soft composites passed as shipped (lowest 5.59, nocturne
  over `--surface-3`); the faint ghost tier and `--accent-ring` are unmoved.
  Mutation-verified: restoring the old daylight soft value reddens exactly the
  one composite pair at 4.285; restoring the old nocturne subtle value reddens
  exactly the pair test and the `resolveTheme` value pin. Rebuilt with the
  change: `src/tokens.generated.{json,ts}`, `dist/css/colors.css`,
  `dist/style.css`, `dist/tokens.json`, the JS/CJS bundles (+ maps) and
  `docs/token-reference.md`. Follow-up doc rows (out of step locks, closeout
  fold): the README contrast paragraph counts the guarded pairs as "eight"
  (truth: 24 per theme after this extension); server `ColorsCssParityTest`
  needs its next-tag re-bless of the `colors.css` sha256 (relay row recorded
  by the lane).
- (TOK-S02, contrast matrix) The AA guard now measures the state-role
  foregrounds on elevated surfaces and the ink on the interaction accent
  fills (phlix-tokens-007/-008). `test/tokens.test.ts` extends the per-theme
  contrast block from 8 pairs to 18: `--error`/`--success`/`--warning`/
  `--info` on `--surface-2`/`--surface-3`, and `--text-on-accent` on
  `--accent-hover`/`--accent-active` (the resting `--accent` fill was already
  pinned). Values moved where the new pairs failed on disk: daylight's state
  ramp re-darkened one notch (`#b53832`→`#ad3530`, `#26743b`→`#226b37`,
  `#9b5309`→`#8e4d09`, `#2d6a91`→`#2a6388`; measured on `--surface-3`
  4.25–4.33 before, 4.65–4.82 after — clearing the darkest light surface
  clears bg/surface/surface-2 by monotonicity) and `--amber-700` lifted
  `#b4610a`→`#c4760e` so the shared ink clears the pressed fill
  (3.78 → 4.83, luminance 0.247 vs the `#d98209` hover's 0.307 — the press
  stays darker than the hover). Nocturne/midnight state colors passed the
  new pairs as shipped (floors 4.62/5.42 on `--surface-3`) and are unmoved;
  the review-era dark-theme `--error` failure figures predate the 2026-11
  surface-ramp drift and were re-measured here, not copied. Daylight's
  `*-bg` tints keep their lighter-than-fg RGBs (README hue-law paragraph).
  Mutation-verified: restoring the old `--error` reddens the pair at 4.33,
  restoring the old `--amber-700` reddens the ink pin at 3.78. Rebuilt with
  the change: `src/tokens.generated.{json,ts}`, `dist/css/colors.css`,
  `dist/style.css`, `dist/tokens.json`, the JS/CJS bundles (+ maps) and
  `docs/token-reference.md`. Follow-up doc row (out of step locks, closeout
  fold): README "State bg tints" quotes the old daylight `--error` hex in
  its fg-vs-tint example; server `ColorsCssParityTest` needs its next-tag
  re-bless of the `colors.css` sha256 (relay row recorded by the lane).
- (TOK-S01, accent ink) `deriveAccentVars()` no longer chooses `--accent-contrast`
  from a `luminance > 0.45` cutoff: that threshold sits far above the true
  equal-contrast crossover of the two curated inks (accent luminance ≈0.197),
  so every mid-tone accent shipped a failing ink — exactly the warning/
  success/info/error-level hues the picker exposes (measured on their own
  fills under the old rule: #e8a33d 2.04, #61c073 2.14, #5aa9d6 2.46, #ef5e57
  3.10). The rule now compares both curated inks' actual WCAG ratios against
  the fill and keeps the higher; when neither clears AA (both-fail band
  L≈0.171–0.227 — e.g. the README's #3366ff at 4.43 light / 3.64 dark) it
  falls back to the `#fff`/`#000` extremes, and at least one of those always
  clears 4.5:1 because the bands where black, respectively white, fail
  (L < 0.175, L > 0.183) are disjoint. The default amber and the pure
  black/white accents keep their previous inks byte-identical, so the
  `--accent-contrast` single-source pin against `src/css/colors.css` is
  unmoved. Tests: state-level hue pins plus a 3,960-point
  hue/saturation/lightness sweep asserting the returned ink clears AA on its
  own fill, with the extreme-ink fallback arm proven exercised (and proven a
  minority of the sweep). Mutation-verified: restoring the 0.45 cutoff, or
  dropping the fallback arm, each reddens exactly the two new tests.
  `dist/phlix-tokens.js`/`.cjs` (+ maps) rebuilt.

## [0.2.3] - 2026-11-06

### Changed
- Version bump 0.2.2 → 0.2.3 (`package.json` + lockfile, 3 version fields) and
  the README install-snippet rotation (LW-027 cut law). The release build is
  byte-current against the committed `dist/` — clean CI-faithful legs at this
  tip (`npm ci`; `npm run generate` no-op plus the vacuity probe restoring
  byte-for-byte; lint; typecheck; build with `git diff --exit-code -- dist`
  clean; `npm run generate:reference` no-op; full suite 8 files / 171 tests) —
  and the bump stamps no bytes into any artifact. Honest artifact delta for the
  tag range v0.2.2 → v0.2.3 per the LW-028 wording law: the value-carrying
  `dist/tokens.json` is byte-identical and `src/css/colors.css` never moved in
  the range (no token value changed; the server `ColorsCssParityTest` sha pin
  is unaffected), while `dist/style.css` and `dist/css/index.css` move in both
  comment bytes and selector shape (the LW-075 kill-switch re-scope to the
  `[data-reduced-motion='true'] *` family), `dist/css/typography.css` moves in
  the LW-076 `@font-face` pointer comment, the JS bundles move with the LW-073
  roster and scheme-branch derivation (and LW-032's rename
  `dist/phlix-tokens.umd.cjs` → `dist/phlix-tokens.cjs`), and the `.d.ts` +
  `.map` bytes ride with the docblocks and embedded sources they carry. This
  release books the review-round cohorts LW-027..LW-032 and LW-073..LW-076
  recorded below, plus the w12L9 ring-figure forward-fix (comment + unreleased
  prose only, pin-free).

### Fixed
- Forward correction (LW-028): the 0.2.2 header bullet's claim "zero artifact
  bytes moved" was imprecise at the byte level. Across
  `git diff v0.2.1 v0.2.2 -- dist/` exactly four files moved:
  `dist/accent.d.ts` + `dist/index.d.ts` (doc-comment text) and their `.map`
  files (embedded sources), 15 insertions / 11 deletions total. The precise
  truth is the split the entry's own detail bullets already state: every
  value-carrying artifact (`style.css`, `css/*`, `tokens.json`, the JS/CJS
  bundles) is byte-identical against v0.2.1, while declaration and sourcemap
  comment bytes moved with the comment-only source touches. History above is
  verbatim and stays; the wording law that prevents recurrence now lives in
  the README's "Releasing tokens — the cascade" section.
- (LW-073) `--accent-text` was declared by colors.css in every theme block but
  missing from the JS accent roster: `ACCENT_KEYS`/`deriveAccentVars` covered
  only hover/active/soft/ring/contrast, so an accent override painted the fill
  roles and left the text role on the theme ramp — broken accent/text pairing
  on the two-tone theme (daylight ships its text role one ramp step below the
  fill), and the clearing roster consumers rely on to tear an override down
  was missing the role the override now must paint. The roster now carries
  `--accent-text` and
  `deriveAccentVars` derives it per scheme (dark = the hue itself, byte-equal
  to both dark blocks' `var(--amber-500)` default; light = bounded darken-to-
  AA walk, the continuous form of daylight's `var(--amber-800)` law — amber
  lands at #825813, AA on all four light surfaces; hues that already clear are
  returned unchanged). `test/tokens.test.ts` now pins `ACCENT_KEYS` against the
  accent names parsed from colors.css itself, so a new CSS accent role cannot
  hide from the JS side again.
- (LW-075) The reduced-motion kill-switch was narrowed to `html`: it alone
  among the attribute-scoped rules carried an element-type prefix, while
  `applyTokenAttributes` accepts ANY element and colors.css/density.css scope
  their blocks by attribute only. A consumer that set `data-reduced-motion` on
  a subtree root got the attribute and no motion kill. The selector is now
  `[data-reduced-motion='true'] *` (+ ::before/::after twins), scoped to the
  carrying subtree like its siblings; the selector-twin guard forbids the
  `html[` form (a re-narrowing reddens the suite — the pin was written red
  first at this change's parent).
- (LW-076) The typography header comment's `@font-face` pointer named
  `src/assets/fonts/fonts.css` — a path that has never existed in this repo
  (`git log --all -- src/assets` is empty). The real declarations live in the
  app shell at `phlix-ui/src/assets/fonts/fonts.css`, which is what the
  README's Fonts section had always stated correctly. The phantom was not
  inert: `scripts/build-css.mjs` copies `src/css` verbatim, so the wrong path
  rode into `dist/css/typography.css`, into the inlined `dist/style.css`, and
  from there into every vendored consumer copy. The comment now names the
  app-shell coordinate. No value bytes moved: the generated artifacts,
  `docs/token-reference.md`, and `colors.css` are all byte-held, so the
  server `ColorsCssParityTest` pin is unaffected — and because consumers
  resolve this package by tag, the corrected wording reaches vendored copies
  only when the next tag/pin wave rotates them.

### Changed
- `package.json`: `"sideEffects"` declares only the CSS entries
  (`./dist/style.css`, `./dist/css/*`) — the purity contract for
  sideEffects-consulting bundlers (the stated RN consumers' Metro is that
  class): every JS export is side-effect-free. Measured payload effect of the
  declaration is zero in the two bundlers tested: a single-helper `parseHex`
  import bundles to 419 B raw / 305 B gz under vite 8 (rolldown) and 394 B /
  299 B under esbuild 0.28.1, byte-identical with and without the flag — both
  already tree-shake the provably-pure initializer. (LW-030)
- Relative specifiers in `src/` now carry explicit `.js` extensions
  (`index.ts` re-exports, `themes.ts`, the `tokens.generated.ts` header) plus
  the one generator line in `scripts/lib/tokens.mjs` that writes that header,
  and the `.` export condition list is reordered types-first. This repairs
  `moduleResolution: "node16"` consumers: the extensionless re-exports inside
  `dist/index.d.ts` previously failed strict tsc with TS2307 (`./tokens.generated`)
  plus two TS2834 (extensionless relative imports), while `bundler` resolution
  always passed. Verified on a clean scratch harness: node16-before exit 2
  with exactly those errors inside `dist/index.d.ts`; node16-after exit 0;
  bundler exit 0 on both sides (the reorder is hygiene, not behavior).
  (LW-031)
- The CommonJS bundle renamed `dist/phlix-tokens.umd.cjs` → `dist/phlix-tokens.cjs`
  (`main`, `exports.require`, vite `fileName`), and the vestigial
  `build.lib.name` global was dropped from `vite.config.ts` — the umd format's
  emitted CJS never used it, and the `umd.cjs` filename asserted a script-tag
  artifact that never existed. Emitted CJS bytes differ only in the
  `sourceMappingURL` comment name; the ES bundle is byte-identical.
  `test/build-css.test.mjs` header comment re-anchored to the new filename.
  (LW-032)
- (LW-073, additive API) `deriveAccentVars(hex, scheme?)` gains the optional
  second parameter — `type AccentScheme = 'dark' | 'light'`, default 'dark',
  so every existing 1-argument call site (phlix-ui's picker is the only
  in-estate caller, via its own ported copy) is source- and byte-compatible.
  New exports: `THEME_SCHEMES` (theme → scheme, pinned against colors.css's
  own `color-scheme:` declarations), `LIGHT_TEXT_REFERENCE`, and the
  `AccentScheme` type, all re-exported from the package root. The package's
  `deriveAccentVars` has NO live estate importer today — measured: no sibling
  repo imports the JS maps at all (phlix-ui's accent picker runs its own
  ported copy in `src/composables/color.ts`) — so the added parameter is
  break-free by construction. No renames, no
  removals, and colors.css bytes are untouched — the server
  `ColorsCssParityTest` digests are unaffected and `dist/tokens.json` is
  byte-identical in the rebuild (only the JS bundles, three `.d.ts` files and
  the comment+selector bytes of `dist/css/index.css`/`dist/style.css` moved).
  `applyTokenAttributes` now derives overrides through `THEME_SCHEMES[theme]`.
  The reconciliation of phlix-ui's ported copies (`src/composables/color.ts`,
  `useTheme.ts`) rides the consumer re-pin wave (LW-083) and the v0.2.3
  TAGGATE (LW-086) — this entry changes no consumer bytes by itself: every
  estate consumer pins the frozen v0.2.2 tag tarball.
- (LW-074, guard extension) Step CONTRAST in `test/tokens.test.ts` now
  enforces every ratio the colors.css comments assert instead of leaving it
  prose: four more AA pairs × three themes (`--accent-text` on --bg/--surface,
  `--text-subtle` on --bg/--surface; measured floor 4.80 — full 4.5 threshold
  pinned, no relaxation), a daylight `--accent-ring` ≥3:1 alpha-composite check
  (measured 4.19 / 4.57 / 3.96 over bg/surface/surface-2 — the dark blocks
  assert no ring ratio), and a deliberately-inverted tripwire pinning
  `--text-faint` below 3:1 (its values are owner-gated: a lift toward
  readability reddens the suite and rotates the README with it). These
  assertions are green at the parent BY DESIGN — the shipped values always
  satisfied the comments; the gap was enforcement, and it is now closed.
  `test/selector-twins.test.ts` gained the LW-075 `html[` ban.

### Docs
- README (LW-027): install snippet `#v0.2.1` → `#v0.2.2`; the ui bullet no
  longer claims phlix-ui imports the JS/JSON maps (measured: `style.css`
  side-effect import plus `./css/*` text reads in tests, zero JS-map
  imports); the vendored-archive parenthetical updated to the server's
  `v0.2.2` archive with both pins dated to the 2026-11-06 tree; the generated
  files expansion corrected to `{ts,json}` (no `.js` form is generated); the
  server-docblock provenance-drift anecdote re-tensed as dated history
  (cured at the v0.2.2 re-pin wave — the guard docblock now cites the v0.2.2
  tag commit). The ui `#v0.2.1` pin claims stay under their "as measured at
  the v0.2.1 era" hedge (ui still pins `#v0.2.1` at this writing).
- README (LW-029): the TV-substrates section gained the web-engine floor note
  — the six top type steps are `clamp()` (`typography.css:38-43`, the only
  modern construct in the package; Chrome 79 / Safari 13.1), the package
  declares no floor, the tizen contract floor (Chromium ≥ 85) clears it, and
  on an older engine the unsupported function is stored as a token stream and
  fails at computed-value time — a `var()` literal fallback does not rescue a
  defined-but-invalid custom property. The roadmap-codes section records the
  extraction-era banner identity (six of eight `src/css` files carry the
  `@phlix/ui` header; spacing and index carry copyright only).
- README (LW-073/LW-074/LW-075, this wave): "Deriving a custom accent"
  rewritten for the seven-role set and the scheme branch (default 'dark' keeps
  every 1-argument caller); the Naming section gained the fill-vs-foreground
  law for `--accent` (as text it measures 1.82–2.01:1 on daylight — use
  `--accent-text`) and the decorative-only declaration of `--text-faint`
  (measured 1.88–2.29:1, below even the non-text floor; the live low-contrast
  label sites today are the Login/Signup divider labels and the SyncPlay
  modal placeholder in phlix-ui); the borders-ambient paragraph's guard count
  rotated to the extended roster; the `style.css` scope description now names
  the element-scoped `[data-reduced-motion=…]` kill-switch.

## [0.2.2] - 2026-11-03

### Changed
- Version bump 0.2.1 → 0.2.2 (`package.json` + lockfile). The committed
  `dist/` was verified current by a clean CI-faithful release build (`npm ci`,
  `npm run generate` no-op plus the vacuity probe, lint, typecheck, build,
  `git diff --exit-code -- dist`) — zero artifact bytes moved; this release
  books the W-min174–180 batches and doc/truth passes recorded below.

### Added
- `test/selector-twins.test.ts` — the themes.ts ↔ src/css DOM-attribute
  lockstep claim is now executable, not prose (M-TOKENS-16): comment-stripped
  CSS must contain a `[data-*='value']` selector for every theme/density union
  member and the `data-reduced-motion='true'` activation, and must declare no
  selector value the TS unions don't know (both directions; house comment-strip
  idiom with a docs-only non-vacuity phrase; teeth re-proven by two live
  selector mutations, each red, tree restored byte-clean). Suite
  7 files / 160 tests → 8 / 163 (all three rows new; no existing golden moved;
  no dist bytes touched — the two mutated CSS files were restored via git and
  the committed CSS is byte-identical).
- README: "Releasing tokens — the cascade" section — the surface list, the
  ui tag-pin, the server codeload-tarball pin and its `ColorsCssParityTest`
  sha/transcription/allowlist trio, the name-set-and-**order** law, the
  `:root`-fold idiom, and the coordinated release order, so the hazard stops
  living only in downstream repos' docblocks. Quotes constant *names*, never
  values, so it cannot rot on re-pin (M-TOKENS-15).
- `docs/token-reference.md` — a generated enumeration of every custom property
  with its resolved value (per-theme and per-density views included), closing
  the "no human-facing token reference" gap. Produced by
  `npm run generate:reference` (`scripts/generate-token-reference.mjs` + pure
  renderer `scripts/lib/token-reference.mjs`) from `src/tokens.generated.json`
  — the same resolved map that ships as `dist/tokens.json` — and pinned
  freshness- and coverage-wise by `test/token-reference.test.mjs` (suite
  6 files / 156 tests → 7 / 160: the two new tests, plus two rows the existing
  per-script guard scan over `scripts/*.mjs` auto-derives for the two new
  files — no existing golden moved). Reference data only: no token, CSS or
  committed dist byte moved.

### Changed
- README (M-TOKENS-21, M-TOKENS-34): a TV-substrate note states the web-first
  scale honestly (15px base ≈ 1.4% of 1080p, no border-width tokens shipped —
  measured from `dist/tokens.json`; TV surfaces must scale root font-size;
  the `--border-w` scale / `data-density='tv'` additions are cure-spec'd in the
  fixlog, frozen-surface-governed) and the `--color-*` legacy-alias paragraph
  gained its sunset law (aliases stay until a coordinated minor-major breaking
  wave retires them; intent logged 2026-10-30 alongside `--fw-*`). Prose only.
- Documentation pass booked for W-min174/176/177 (prose + comment-only; no
  token, CSS or committed dist byte moved): README Usage-web now discloses the
  `style.css` global-reset/utility surface (M-TOKENS-12/-32), the inherited
  roadmap-era comment codes are explained (M-TOKENS-26), the non-CSS section
  names where the `@font-face` files really live and the RN/Roku
  self-registration duty (M-TOKENS-27), the weight-alias retirement intent is
  stated (M-TOKENS-20) and the low-contrast border posture is documented
  (M-TOKENS-17); the dead codecov badge is gone (M-TOKENS-30); README/CI prose
  nits (M-TOKENS-39). Internal comment-only touch: `src/accent.ts` keys
  docblock moved above its const (M-TOKENS-07/-28) — its only dist exposure is
  `accent.d.ts` doc comments and the `.map` files' embedded sources.
- `src/index.ts` header + `package.json` description: the non-CSS adoption
  overclaim is corrected to the intended-consumers truth (M-TOKENS-04) —
  mobile/Roku are the consumers the JS/JSON maps are prepared for, not
  current ones. The only dist exposure is comment bytes in
  `dist/index.d.ts`; every value-carrying artifact (`style.css`, `css/*`,
  `tokens.json`, bundles) re-verified byte-identical against the parent
  commit.
- README: the new Naming section's three enumeration claims corrected to
  computed truth (M-TOKENS-09 review): the re-count command lost its `^\s*`
  anchor — line-start anchoring is blind to the 12 mid-line declarations
  (second-on-line `fw-*` sizes and the two-per-line `*-bg` pairs), so it
  read 128 while `dist/tokens.json` — the sentence's own "full
  enumeration" — says 140; the family list is completed from 15 to the
  actual 27 first segments (it omitted amber, ambient, color, error, field,
  glow, grain, info, stack, success, vignette, warning); and the grammar is
  restated `--<family>[-<role>[-<variant>]]` because the corpus carries 11
  family-only head tokens (`--accent`, `--bg`, `--text`, …). All three
  figures re-derived by scripted enumeration at this commit. Prose only;
  no token, CSS or committed dist byte moved.
- README: the provenance paragraph now states the extraction history correctly
  (the CSS was copied from phlix-ui's `src/tokens/` at 0.1.0; phlix-ui #137
  inverted the flow and its `src/tokens/` no longer holds those files) and the
  consumer list is restated by mechanism — direct: phlix-ui + phlix-server;
  indirect via the phlix-ui bundle: windows + tizen; not yet migrated:
  mobile (React Native) + Roku.
- README: new "Naming" section stating the token grammar
  (`--<family>-<role>[-<variant>]`), the deliberate no-prefix policy, the
  `--text-*` colors-vs-sizes split (the B1 collision under [0.2.0]), and the
  `--accent-text` / `--text-on-accent` direction law.
- Commits landed after the v0.2.1 tag, previously unbooked here: vitest
  ^5.0.0 + @vitest/coverage-v8 ^5.0.0 (`fa2b3e6`), js-yaml dev-lock
  4.3.1 → 4.3.2 (`334902d`), the ubuntu-26.04 CI runner pin (`7f493b5`), and
  the dependency security update (`3fa085b` — adds the `source-map-js`
  ^1.2.2 override + lockfile refresh). All dev-tooling/CI-only; no token, CSS
  or committed dist byte moved.

### Fixed
- Rebuilt the committed `dist/phlix-tokens.{js.map,umd.cjs.map}` to what the
  lockfile-pinned toolchain emits: the `Verify committed dist is up to date`
  gate was red on master since `3fa085b` (bumped vite to 8.3.4; the committed
  maps carried an older rollup's empty `names` array). Reproduced on an
  unmodified HEAD worktree (attribution proof), double-build idempotent, and
  value-carrying artifacts (`style.css`, `tokens.json`, bundles) byte-identical
  — no token or CSS byte moved. (`127474e`)

- British/American spelling mix in pure-repo comments normalized to US
  (M-TOKENS-37): `behaviour` → `behavior` and `recognised` → `recognized` in
  `scripts/lib/copyright.mjs` and the two `test/add-copyright`/
  `test/generate-tokens` header comments — comment lines only, no string
  literal or stamped-template text touched; historical CHANGELOG prose stays
  verbatim per the estate law.
- A11y citations carry the standard version (M-TOKENS-38): the contrast guard
  header and its case name in `test/tokens.test.ts` and the luminance docblock
  in `src/accent.ts` now cite **WCAG 2.1** (formula identical across 2.0–2.2,
  noted inline). Comment exposure to dist measured: `dist/accent.d.ts` + the
  two `.map` files move (embedded sources); every value-carrying artifact
  re-verified byte-identical. Version cites inside `src/css/colors.css` are
  comment bytes on the vendored surface — deferred to the coordinated CSS
  comment bump (fixlog roster), not edited here.

### Documentation correction
- The [0.2.0] entry's prevention paragraph (kept verbatim, per the
  history-verbatim law) describes the stylelint guard in
  `src/css/typography.css` as a `stylelint-disable-next-line value-keyword-case`
  comment "on each of the three declarations". The shipped shape is different:
  a single `/* stylelint-disable value-keyword-case */` … `/* stylelint-enable
  value-keyword-case */` block pair wrapping the three `--font-*` declarations
  (`typography.css:25`/`:29` at this writing). Same rule, same three
  declarations, same protection — only the fence form was misdescribed, and the
  newer rules doc (`.claude/rules/css-token-sources.md`) already states the
  block-pair form correctly. Corrected description lives here, not by editing
  history.
- The ⚠ "disjoint history" banner under [0.2.0] (kept verbatim, per the
  history-verbatim law) no longer reflects the repository as measured at
  today's master. `git merge-base v0.1.1 HEAD` =
  `7b4c48c7e861f754b7c24e24027ccf92f2a532d2` — v0.1.1's own commit — so
  `git merge-base --is-ancestor v0.1.1 HEAD` exits 0: **v0.1.1 is an ancestor
  of master**. The history has a single root (`f8230f5`); the banner's second
  root `53a6273` is not an object in this repository
  (`git cat-file -t 53a6273` → fatal), and `git rev-list --count v0.1.1..HEAD`
  = 33 is a legitimate release delta. A GitHub `v0.1.1...v0.2.0` compare view
  is therefore **valid**; disregard the banner's "do not diff against the
  v0.1.1 tag" instruction.
- The [0.2.0] entry's symlink-safety paragraph (kept verbatim, per the
  history-verbatim law) reports "Measured against `a80514c`: **11 failed |
  17 passed (28)**; against this fix all 29 pass" without noting the two runs
  counted different suites: the committed fix (`d8d805f`, the commit the entry
  belongs to) carries 29 cases — one more than the 28 measured against the
  baseline — so the delta is a tooth case added while the fix was in
  development, not silent suite drift after the entry was cut. (Which case
  cannot be attributed from the repo record; the arithmetic is reconcilable.)
  Stated here rather than by editing history.

## [0.2.1] - 2026-09-14

### Changed
- Version bump 0.2.0 → 0.2.1 (`package.json` + lockfile) and a dev-lock
  js-yaml patch upgrade (4.3.0 → 4.3.1). The release commit's subject said
  "rebuild committed dist", but `git diff --stat v0.2.0 v0.2.1` moves **zero**
  `src/` or `dist/` bytes — no token, CSS or artifact value changed, so the
  server's `ColorsCssParityTest` byte-pin (sha256 `src/css/colors.css` =
  `495d7b481a6774313e73fd0a143c1a02b12f70a7a66c2295cf3ea37d82beb8a0`,
  identical v0.2.0 → v0.2.1 → HEAD) needed no rotation and 0.2.0 → 0.2.1 is a
  rendered-value no-op for every consumer.

## [0.2.0] - 2026-08-07

> ### ⚠ Do not diff this release against the `v0.1.1` tag
>
> **The `v0.1.1` tag sits on a DISJOINT history.** This repository has two root
> commits (`53a6273` and `f8230f5`) and `git merge-base v0.1.1 HEAD` returns
> **nothing** — the tag and `master` share no common ancestor. Consequences:
>
> - A GitHub `v0.1.1...v0.2.0` compare view is **fabricated**. So is
>   `git log v0.1.1..HEAD` (it reports ~28 commits, but that is "every commit
>   reachable from HEAD", not a release delta).
> - The only meaningful comparison is the **tree** diff, which ignores history:
>   `git diff v0.1.1 HEAD -- src` (add `-- dist` for the shipped artifacts).
>
> Consumers upgrading from `0.1.1` should read this entry and the tree diff, not
> the commit range. The `v0.2.0` tag will be cut on `master`, so `v0.2.0` and
> everything after it will compare normally.

### Added

- Public accent-ink constants. `ACCENT_INK_DARK` (`#2a1804`) and
  `ACCENT_INK_LIGHT` (`#fff8ec`) are now **exported from the package root**
  (`src/accent.ts` → `src/index.ts`), so a consumer can reference the same ink
  values `deriveAccentVars` and `colors.css` use instead of re-hardcoding a hex.
  See the B2 entry under *Fixed* for why they exist.
- `scripts/lib/` — side-effect-free extracted modules. The pure logic of both
  build scripts now lives in `scripts/lib/tokens.mjs` (489 lines: CSS parsing,
  `var()` resolution, family partitioning, both renderers) and
  `scripts/lib/copyright.mjs` (277 lines), with types in
  `scripts/lib/tokens.d.mts` (which replaces `scripts/generate-tokens.d.mts`).
  `scripts/generate-tokens.mjs`, `scripts/build-css.mjs` and the new
  `scripts/add-copyright.mjs` are thin CLI shells over them. Importing a lib
  module reads no files, writes no files and lists no directories, so a unit
  test can never touch the tree — which is what let the main-guard be **deleted**
  rather than repaired (see *Fixed*). Build output is unaffected; this is an
  internal reorganisation of the generator only.
- Substantially expanded test suite. `test/` grows from **1 file / 262 lines**
  at `v0.1.1` to **6 files / 2,382 lines**, running **156 tests**:
  `tokens.test.ts` (588), `lib-tokens.test.mjs` (562), `add-copyright.test.mjs`
  (535), `generate-tokens.test.mjs` (507), `lib-copyright.test.mjs` (93) and
  `build-css.test.mjs` (97). The three `*-tokens`/`build-css`/`add-copyright`
  CLI suites spawn the real scripts as **child processes** against throwaway
  trees rather than importing them, so they exercise the shipped entry points.
  Measured coverage at this release: **276/360 statements (76.66%)**, **152/185
  branches (82.16%)**, **230/306 lines (75.16%)**. Every non-CLI file is at
  **100% lines** (`scripts/lib/tokens.mjs` 132/132, `scripts/lib/copyright.mjs`
  60/60, `src/accent.ts` 21/21, `src/themes.ts` 17/17); the whole shortfall is
  the three CLI entry points at 0% (`add-copyright.mjs` 0/38,
  `generate-tokens.mjs` 0/21, `build-css.mjs` 0/17), which v8 cannot attribute
  because they only ever run in a subprocess. No coverage threshold is
  configured, so none of this gates.
- CI now produces a coverage report and uploads it to Codacy, and
  `vite.config.ts` emits the report **even when tests fail** (previously a red
  suite produced no report at all, so the one run you most wanted to inspect was
  the one with no data).
- Theme parity CI guard (PARITY). A new `theme parity` test suite asserts that
  all three theme maps (`tokens.nocturne` / `tokens.daylight` / `tokens.midnight`)
  declare the **same key set** (currently 64 keys each, no per-theme-only keys
  — re-counted from `src/tokens.generated.json` at release: nocturne 64,
  daylight 64, midnight 64, and the three sorted key lists are identical).
  Enforced by the existing `test:run` CI step — no workflow change. Hardens
  against future B1-class drift where a token is added to one theme but not the
  others. An explicit (currently empty) allow-list is provided for any future
  intentional per-theme-only key, so the assertion is never silently weakened.
- WCAG contrast-pair CI guard (CONTRAST). A new `contrast` test suite computes
  WCAG ratios `(Lmax + 0.05)/(Lmin + 0.05)` via the exported `parseHex` +
  `luminance` and asserts AA (≥ 4.5:1) for each theme on the key pairs:
  `--text` on `--bg` and on `--surface`, `--text-on-accent` on `--accent` (the
  B2-unified ink, provably readable on amber), and `--text-muted` on `--surface`.
  All current values clear full AA with margin, so no large-text 3:1 relaxation
  is used. Full table, **recomputed from `resolveTheme()` at release
  (2026-08-07)** rather than carried over:

  | theme    | text/bg | text/surface | on-accent/accent | muted/surface |
  | -------- | ------- | ------------ | ---------------- | ------------- |
  | nocturne | 16.87   | 15.78        | 8.36             | 8.21          |
  | daylight | 14.18   | 15.68        | 8.36             | **6.28**      |
  | midnight | 16.93   | 16.11        | 8.36             | 7.51          |

  Lowest of all twelve pairs = daylight `--text-muted` on `--surface` at
  **6.28:1** — confirmed. A deliberately low-contrast pair would trip the
  guard. Test-only; no generator/CSS/dist change.

### Changed

- **Minor breaking:** `tokens.shadow` is now theme-aware (CQ3). It changes shape
  from a single `Record<string, string>` (always the Nocturne ladder) to a
  per-theme `Record<ThemeName, Record<string, string>>`, mirroring
  `tokens.density`. `shadow.css` declares distinct ladders per theme (daylight is
  brown-tinted + softer, midnight is heavier), so a non-CSS consumer (React
  Native / Roku) now gets the correct ladder for the active theme instead of
  always the dark Nocturne ladder. **Consumers reading `tokens.shadow['--shadow-2']`
  must move to `tokens.shadow.nocturne['--shadow-2']`** (or the active theme).
  **Impact re-measured at release (2026-08-07)**, not carried over from the
  2026-06-28 authoring-time grep: literal `tokens.shadow` was searched across
  **all 14 non-token repos** under `/home/sites/phlix/` — `phlix-ui`,
  `phlix-hub`, `phlix-server`, `phlix-shared`, `phlix-contracts`, `phlix-docs`,
  `phlix-syncplay`, `phlix-plugins`, `phlix-website`, and the five clients
  (`mobile`, `roku`, `windows`, `tizen`, `console`) — excluding
  `node_modules/`, `vendor/`, `dist/`, `coverage/` and `.git/`. **Zero hits**
  in thirteen of them. The four hits in `phlix-website` are
  `design_tokens.shadow`, a brand-kit JSON path with no relation to this
  package. A second sweep for member access (`shadow[…]` / `.shadow`,
  discounting `box-shadow` / `--shadow-*` / `text-shadow` / `drop-shadow`)
  across all five client `src/` trees also returned zero. Finally, `phlix-ui`
  is the **only** repo in the estate that depends on this package at all
  (`"@phlix/tokens": "github:detain/phlix-tokens#v0.1.1"`), and it does not use
  `tokens.shadow`. So the break is real in the type signature but has no current
  consumer; a phlix-ui repin to `#v0.2.0` needs no code change on that account.
  The `resolveTheme(name)` path is unaffected (it already returns per-theme
  resolved `--shadow-*` values).

### Fixed

- **Restore `Georgia` in `--font-display`, which a lint auto-fix had silently
  lower-cased and shipped.** Between `0.1.1` and this release the token value
  drifted from `'Fraunces', 'Fraunces Fallback', Georgia, 'Times New Roman',
  serif` to `… georgia, …`. Reconstructed:
  - `7a8cb32` (*"fix: codacy issues and findings"*) made the edit. It was the
    **only** `src/` change in that commit — the other seven files were
    `.caliber/` and `.claude/` metadata — so it was never reviewed as a token
    change. Cause: a `value-keyword-case` style rule (Codacy runs stylelint
    server-side; **this repo has no stylelint of its own**, `npm run lint` is
    `eslint .` and cannot see CSS) reports an unquoted family name as a value
    keyword that "should be lowercase". stylelint's font-family exemption does
    not apply inside a *custom* property, because the rule has no way to know
    `--font-display` holds a font stack. It hit only `Georgia` and left `Menlo`
    and `SFMono-Regular` alone, so it was applied by hand from the report rather
    than by a wholesale `--fix`.
  - `2f2b703`, whose subject is `提升测试覆盖率` (*"improve test coverage"*),
    is what propagated it into `src/tokens.generated.{ts,json}`,
    `dist/tokens.json`, `dist/phlix-tokens.js`, `dist/phlix-tokens.umd.cjs`,
    `dist/style.css` and `dist/css/typography.css` — a published token-value
    change carried by a commit that announces itself as test-only.
  - **Severity: cosmetic in CSS, wrong in the JSON.** Family-name matching is
    ASCII case-insensitive, measured in Chrome rather than assumed: an installed
    multi-word family rendered at an identical 1382.671875px as
    `'DejaVu Serif'`, `'dejavu serif'`, `'DEJAVU SERIF'` and unquoted
    `dejavu serif`, while a bogus family rendered at 1138.390625px — so the
    check could distinguish a failed lookup and did not. (Georgia itself is not
    installed on the test host, hence the substitute family.) But
    `src/tokens.generated.json` exists precisely for the non-CSS clients
    (React Native / Roku), which match a font name **exactly**, and an
    unreviewed change to a published token value is the defect whether or not
    this particular one rendered.
  - **Prevention.** There is no local stylelint config to tighten, so the guard
    is a test: a new `font family tokens` suite in `test/tokens.test.ts` pins
    all three `--font-*` stacks verbatim in `src/css/typography.css`, in the
    exported `tokens`/`resolveTheme()` values, and in the committed
    `src/tokens.generated.json`, and additionally rejects a lower-cased spelling
    of any of the nine cased family names appearing **anywhere** in the JSON
    artifact. It runs under the existing `npm run test:run` CI step. Proven
    non-vacuous by re-applying the exact mutation: lower-casing `Georgia` in
    `typography.css` alone reds 1 of the 3 cases, and regenerating so the
    artifacts follow reds all 3. The CSS-source assertion strips comments before
    matching (the explanatory comment now above the declarations names every
    family, so an unstripped scan would match its own documentation) and asserts
    the strip actually ran. `src/css/typography.css` also carries a
    `stylelint-disable-next-line value-keyword-case` on each of the three
    declarations so the hosted analyser stops re-raising it.
- **`npm run generate` was a silent no-op through any symlink, which made the CI
  drift gate unable to fail.** `scripts/generate-tokens.mjs` gated `main()` on
  `import.meta.url === pathToFileURL(process.argv[1]).href`. `pathToFileURL()`
  does **not** resolve symlinks but `import.meta.url` **does** (it is always the
  realpath), so reaching the script through a symlinked file, a symlinked
  directory component or a package `bin` shim made the two hrefs differ, the
  guard false, and the whole run exit **0 having written zero bytes** — measured:
  no stdout, no files created. Because `.github/workflows/ci.yml` runs
  `npm run generate` and then `git diff --exit-code` on the committed artifacts, a
  generator that writes nothing makes that gate compare the committed artifact
  **against itself**, so it passed unconditionally. That is a CI gate that could
  not fail, and it is how the `9ec4298` token corruption stayed green. Three
  changes, none of which alter a single output byte (`src/tokens.generated.{ts,json}`
  and `dist/` are unchanged — the committed artifacts remain the correct side):
  - **The guard is gone rather than repaired.** The pure token model (CSS
    parsing, `var()` resolution, family partitioning, both renderers) moved to a
    new side-effect-free `scripts/lib/tokens.mjs`, so importing it from a test can
    never write a file and the CLI needs no main-guard at all — the same split
    PR #11 applied to `add-copyright.mjs` → `scripts/lib/copyright.mjs`. A
    symlink-safe `realpathSync` comparison would also have worked, but leaving no
    guard leaves nothing to get wrong. `scripts/generate-tokens.d.mts` is replaced
    by `scripts/lib/tokens.d.mts`.
  - **`generate` now proves it did work.** `assertNonVacuous()` rejects a model
    with zero `:root` tokens, zero tokens in any of the three themes, zero tokens
    in either density variant, or zero tokens in any token family declared by
    `FILE_FAMILY` (`spacing` / `radius` / `motion` / `typography`, plus `shadow`
    per theme — a deleted `typography.css` used to emit `tokens.typography = {}`
    and exit 0); an empty `src/css` is rejected up front; each artifact is then
    read back and **byte-compared** after writing. Previously all of these wrote
    structurally valid but all-empty artifacts and exited 0. The family checks are
    derived from the `FILE_FAMILY` table rather than hardcoded, so adding a token
    family remains a single-entry change and gets its vacuity check for free.
  - **CI proves the drift gate can fail.** A new `Prove the up-to-date gate is not
    vacuous` step perturbs both artifacts and requires `generate` to restore them
    byte-for-byte. Measured against the pre-fix generator: the old gate returns 0
    (no teeth) where the new probe returns 1.
  Regression coverage is `test/generate-tokens.test.mjs`, which spawns the script
  as a real child process against throwaway trees, including through both a
  symlinked file and a symlinked directory. Measured against `a80514c`:
  **11 failed | 17 passed (28)**; against this fix all 29 pass. Every case carries a
  `REGRESSION` / `CHARACTERIZATION` label derived from that A/B, reproducible via
  the two documented env overrides. Its last tables also assert that **no** script
  under `scripts/` branches on `import.meta.url` compared against anything derived
  from `process.argv[1]`, and that the scan itself flags every measured spelling of
  that idiom (including an `argv[1]` held behind a variable and a non-`===`
  spelling, which the two literal patterns missed), so the idiom cannot come back
  in a sibling script and the enforcement cannot drift narrower than the rule.
  Sweep result: `generate-tokens.mjs` was the only file in the repo still carrying
  it.
- `vitest` coverage now measures the build scripts. `vite.config.ts`'s
  `coverage.include` was `['src/**/*.ts']`, so `scripts/lib/tokens.mjs` and
  `scripts/lib/copyright.mjs` — the pure modules the suite imports directly —
  reported **no coverage at all**; the report covered only `src/accent.ts` and
  `src/themes.ts` and read `100% (49/49)`. `include` is now
  `['src/**/*.ts', 'scripts/**/*.mjs']` (measured at the time of that change:
  `134/361` statements, with the three CLI entry points at 0% because they are
  only ever exercised as child processes; the later test work in this release
  took it to `276/360` — see *Added*). Report-only — no coverage threshold is
  configured and CI runs plain `npm run test:run` with no `--coverage`, so no
  gate changes.
- `injectTsDocblock` is now genuinely idempotent, and `parseRules` no longer
  drops declaration-less rules. `injectTsDocblock` tested a docblock for the
  maintainer's own `MARKER` string, so a file already carrying a *differently
  worded* `@copyright` line got a **second** one appended on the next run; it now
  tests for any `@copyright`. `parseRules` guarded its output with
  `if (decls.length)`, silently discarding any rule that declares no custom
  properties — which lost comma-separated selector groups and empty blocks from
  the parsed model; the rule is now always emitted. Both live in `scripts/lib/`
  and are covered by `test/lib-copyright.test.mjs` / `test/lib-tokens.test.mjs`.
  No token value or `dist/` byte changes.
- Repair the five CSS files broken by the copyright-header pass (`9ec4298`).
  That commit inserted a **naked** `* @copyright …` line — with no `/* */`
  delimiters — into the *middle* of `radius.css` (L8), `motion.css` (L17),
  `colors.css` (L159), `density.css` (L28) and `typography.css` (L61), because
  each file already had a top-of-file block comment and the injector wrote to a
  wrong line offset. The copyright notice is now **relocated into each file's
  existing header block** (notice preserved in every file; the CSS is valid
  again). Consequences that this fixes:
  - Four real, source-defined tokens were dropped by the generator, because an
    invalid declaration line makes the parser discard the declaration that
    **follows** it: `--dur-slower: 480ms`, `--radius-2xl: 28px`, the *midnight*
    `--accent-text`, and the *compact* `--stack-gap: 0.625rem`. All four are
    restored, so `src/tokens.generated.{ts,json}` regenerate byte-identically to
    the committed artifact and the CI drift gate is green again (red since
    2026-07-08).
  - The `.eyebrow` utility rule in `typography.css` was silently **discarded by
    browsers**: the stray line sat at brace depth 0, so the rule's selector
    parsed as a dangling combinator and the whole block was thrown away.
    Verified with `lightningcss`; the rule is now emitted again.
  - `dist/` is rebuilt. The committed `dist/` predated `9ec4298`, so the shipped
    CSS/`.d.ts` artifacts never carried the headers at all; they now match a
    fresh build. `dist/tokens.json`, `dist/phlix-tokens.js` and
    `dist/phlix-tokens.umd.cjs` are **unchanged** — no token value or public API
    moved, the delta is comments only.
- Harden the generator's `var()` fallback resolution against deeply-nested
  parentheses (B4). `resolveValue`'s `varRe` captures at most **one** level of
  nested parens inside a `var()` fallback; a two-level nest (e.g.
  `var(--x, clamp(1rem, calc(2px + 1vw), 3rem))`) could be mis-captured. The
  generator now runs `assertVarFallbackDepth` on every value first and **throws a
  clear error** if a fallback nests deeper than the resolver supports, so an
  over-nested value can never silently mis-resolve. No current token hits this, so
  generation stays a byte-for-byte no-op on the real CSS (the drift gate is
  unchanged) — the guard is purely defensive. `resolveValue` /
  `assertVarFallbackDepth` are importable for unit coverage — originally from the
  generator itself behind a CLI-entry main-guard, and since the symlink fix above
  from the side-effect-free `scripts/lib/tokens.mjs`.
- Unify the two accent-contrast ("ink on accent") systems to a single source of
  truth (B2). The runtime accent picker (`deriveAccentVars`) and the static CSS
  `--accent-contrast` in `colors.css` had drifted: JS returned `#1a1205` for a
  light accent while CSS declared `#2a1804`. `src/accent.ts` now exports
  `ACCENT_INK_DARK = '#2a1804'` and `ACCENT_INK_LIGHT = '#fff8ec'` constants and
  `deriveAccentVars` references them, with a cross-reference comment in both
  `accent.ts` and `colors.css`. `#2a1804` is the canonical dark ink, so the CSS
  default and all generated/dist artifacts are **unchanged**; the only behavioral
  change is that `deriveAccentVars` now returns `#2a1804` (was `#1a1205`) as the
  dark contrast for light accents, matching the CSS default.
- Stop color tokens leaking into `tokens.typography` (B1). The generator now
  categorizes base custom properties by their **source file** instead of by
  key-prefix guessing, so the colors declared in `colors.css` — `--text-muted`,
  `--text-subtle`, `--text-faint`, `--text-on-accent` — no longer appear as hex
  values inside the `tokens.typography` convenience object. The CSS keys are
  **unchanged** (no rename), and the color names remain reachable via
  `tokens.base` / the per-theme maps / `resolveTheme()`, so consumers
  (phlix-ui and downstream) are unaffected. This also closes CQ2: adding a new
  token family is now a single `FILE_FAMILY` lookup entry, and an unrecognized
  source file fails closed (ignored) instead of being mis-categorized.

## [0.1.1] - 2026-06-26

### Fixed

- Ship the `@phlix/tokens/tokens.json` export. `build-css.mjs` now copies
  `src/tokens.generated.json` to `dist/tokens.json`, and the export points at
  `./dist/tokens.json` (which is committed + in `files`) instead of
  `./src/tokens.generated.json` (which was never in the npm tarball, so
  `import '@phlix/tokens/tokens.json'` broke on a packed/published install).
- Enable the CI gate. The `push` (master) and `pull_request` triggers were
  commented out, leaving only `workflow_dispatch`, so the README's "CI fails on
  stale artifacts" claim never held. CI now also guards committed `dist/` drift
  via `git diff --exit-code -- dist`.

## [0.1.0] - 2026-06-26

### Added

- Initial release: framework-agnostic design tokens for Phlix, extracted from
  phlix-ui so web and non-CSS clients share one source of truth.
- Shipped CSS custom properties in `src/css/` (colors, spacing, radius, shadow,
  motion, density, typography, index), copied byte-for-byte from phlix-ui's
  `src/tokens/`. Self-contained `@phlix/tokens/style.css` plus per-file
  `@phlix/tokens/css/*` exports.
- `tokens` object and `resolveTheme(name)` — resolved JS token maps (var()
  references resolved to concrete values per theme; `clamp()`/`rgba()` strings
  preserved) for React Native / Roku and other non-CSS consumers. Also emitted
  as `@phlix/tokens/tokens.json`.
- `ThemeName` / `Density` type unions, `THEMES`, `DENSITIES`, `DEFAULT_THEME`,
  `DEFAULT_DENSITY`, the `data-theme` / `data-density` / `data-reduced-motion`
  attribute constants, and a pure `applyTokenAttributes()` DOM helper.
- `deriveAccentVars(hex)` and the supporting pure color helpers (`parseHex`,
  `toHex`, `lighten`, `darken`, `rgba`, `luminance`, `ACCENT_KEYS`), ported
  verbatim from phlix-ui with no Vue dependency.
- Deterministic `scripts/generate-tokens.mjs` token generator and
  `scripts/build-css.mjs` CSS bundler.
- Vitest suite, strict TypeScript config, Vite lib build (ES + CJS + d.ts),
  flat ESLint config, and a CI workflow.
