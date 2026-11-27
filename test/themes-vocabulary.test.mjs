/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// S-tokens-19 — theme-ID VOCABULARY pin across the estate (phlix-tokens-014).
//
// Three repos speak the same three theme words: this package's `THEMES`
// (src/themes.ts — the web SSOT), phlix-server's `BuiltInThemes::IDS` (the
// wire-validation list behind PUT /api/v1/users/me/settings), and the console
// client's preset factories (src/Ui/Theme.php — the deliberate terminal-
// palette mirror). Nothing pins those lists against EACH OTHER, so a rename or
// a fourth id landing on one side only would silently 400 wire clients or
// orphan a picker. This file closes that gap with SET EQUALITY.
//
// VOCABULARY ONLY — never values. The console mirrors the palette by intent,
// not by copy: its ANSI hexes are tuned for terminal surfaces (and the estate
// laws ThemePaletteSoleSourceTest guard them), so NO value assertion belongs
// here; the README Adoption Map records the same distinction. The local
// roster (exact ids, order, length) stays pinned by test/tokens.test.ts —
// this file adds only a non-vacuity anchor so a degenerate empty list can
// never make a cross-repo equality leg trivially true.
//
// ABSENT-SIBLING-SAFE: hosted CI clones this repo alone, so the two foreign
// legs resolve ../phlix-server and ../phlix-console-client at module load and
// SKIP EXPLICITLY (named in the reporter) when a sibling checkout is absent —
// never a silent pass. On estate dev hosts both siblings exist and both legs
// run live; a sibling file that exists but whose shape drifted (list
// unparseable) FAILS loudly instead of skipping.

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES } from '../src/themes.ts';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const ESTATE = join(REPO, '..');

const SERVER_FILE = join(ESTATE, 'phlix-server', 'src', 'Theming', 'BuiltInThemes.php');
const CONSOLE_FILE = join(ESTATE, 'phlix-console-client', 'src', 'Ui', 'Theme.php');

const serverPresent = existsSync(SERVER_FILE);
const consolePresent = existsSync(CONSOLE_FILE);

/**
 * Declare a leg: it RUNS when its sibling checkout is present and is an
 * explicit `it.skip` otherwise, with the honest reason suffixed into the
 * title so the CI report SHOWS why the leg did not run (this repo carries no
 * dedicated visibility recorder, so the reason rides the test name). An
 * absent sibling can never silently pass, and can never crash a hosted
 * single-repo clone either.
 */
function leg(name, present, absentPath, fn) {
  (present ? it : it.skip)(
    present ? name : `${name} — SKIPPED: sibling checkout absent (${absentPath}); hosted CI clones phlix-tokens alone`,
    fn,
  );
}

/** All single-quoted string literals inside a regex capture, in order. */
function quotedLiterals(body) {
  return [...body.matchAll(/'([^']*)'/g)].map((m) => m[1]);
}

/** phlix-server: the literal `public const IDS = [...]` roster. */
function serverIds() {
  const text = readFileSync(SERVER_FILE, 'utf8');
  const m = text.match(/public const IDS = \[([^\]]*)\];/);
  if (!m) {
    throw new Error(`BuiltInThemes::IDS literal not found in ${SERVER_FILE} — the server side changed shape; re-anchor this parser, do not let it pass vacuously`);
  }
  return quotedLiterals(m[1]);
}

/**
 * phlix-console-client: the preset ids — the second argument of every
 * `new self('<Label>', '<id>', ...)` factory call in src/Ui/Theme.php
 * (nocturne(), daylight(), midnight() — the list all() composes).
 */
function consoleIds() {
  const text = readFileSync(CONSOLE_FILE, 'utf8');
  const ids = [...text.matchAll(/new self\('[^']*', '([^']*)'/g)].map((m) => m[1]);
  if (ids.length === 0) {
    throw new Error(`no \`new self('Label', 'id', ...)\` preset factories found in ${CONSOLE_FILE} — the console theme shape changed; re-anchor this parser, do not let it pass vacuously`);
  }
  return ids;
}

const sorted = (list) => [...list].sort();

describe('theme-id vocabulary across the estate (S-tokens-19)', () => {
  it('THEMES is duplicate-free and non-empty (anti-vacuity anchor)', () => {
    expect(new Set(THEMES).size).toBe(THEMES.length);
    expect(THEMES.length).toBeGreaterThan(0);
  });

  leg('phlix-server BuiltInThemes::IDS is set-equal to THEMES', serverPresent, SERVER_FILE, () => {
    const ids = serverIds();
    expect(new Set(ids).size).toBe(ids.length);
    expect(sorted(ids)).toEqual(sorted(THEMES));
  });

  leg('phlix-console-client Theme.php preset ids are set-equal to THEMES', consolePresent, CONSOLE_FILE, () => {
    const ids = consoleIds();
    expect(new Set(ids).size).toBe(ids.length);
    expect(sorted(ids)).toEqual(sorted(THEMES));
  });

  leg('server IDS and console preset ids are set-equal to each other', serverPresent && consolePresent, serverPresent ? CONSOLE_FILE : SERVER_FILE, () => {
    expect(sorted(serverIds())).toEqual(sorted(consoleIds()));
  });
});
