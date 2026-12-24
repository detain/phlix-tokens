#!/usr/bin/env node
/**
 * build-css.mjs — produce the shipped CSS artifacts in dist/:
 *   · dist/css/*.css          ← every src/css file copied verbatim (so the
 *                               `@phlix/tokens/css/*` export resolves)
 *   · dist/style.css          ← a SELF-CONTAINED stylesheet: index.css with its
 *                               relative @import lines inlined, in index order,
 *                               so `import '@phlix/tokens/style.css'` works
 *                               standalone with no further resolution.
 *   · dist/tokens.json        ← the generated resolved-token map copied from
 *                               src/, so the `@phlix/tokens/tokens.json` export
 *                               ships in the npm tarball (src/ is not in files).
 *
 * The SELF-CONTAINED claim is ASSERTED, not just documented (fail-loud family
 * of generate-tokens' phlix-tokens-021/027/030 asserts; both guards run before
 * a single byte is written, so a rejected build never leaves a half-written
 * dist/ behind):
 *   · inventory pin (phlix-tokens-013): every src/css/*.css file outside
 *     NON_TOKEN_CSS must appear in index.css's @import set — otherwise it
 *     ships in dist/css/ and the token maps while being silently absent from
 *     dist/style.css, which is the sheet every web client imports.
 *   · self-containment (phlix-tokens-030): no /@import/ may survive the inline
 *     pass. A surviving line — an `@import url(...)` or `'./sub/x.css'` the
 *     inliner cannot match, or an @import inside a component file — would
 *     dangle unresolvably for standalone style.css consumers, and CI's dist
 *     gate rebuilds with the same blind spot and would bless it. The
 *     surviving lines are listed in the abort message.
 *
 * Deterministic, no network. Run as part of `npm run build`.
 */

import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { NON_TOKEN_CSS } from './lib/tokens.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC = join(__dirname, '..', 'src');
const SRC_CSS = join(SRC, 'css');
const DIST = join(__dirname, '..', 'dist');
const DIST_CSS = join(DIST, 'css');

// The one @import dialect this build inlines: a quoted relative './name.css'.
// ONE regex source for both the inventory pin and the inline replacement, so
// the pin can never count a file "imported" through a form the inliner would
// then leave dangling.
const importRe = /@import\s+['"]\.\/([\w.-]+\.css)['"];?\s*/g;

// 1. Read the inventory and the index before writing anything.
const files = readdirSync(SRC_CSS).filter((f) => f.endsWith('.css'));
const indexSrc = readFileSync(join(SRC_CSS, 'index.css'), 'utf8');
const imported = [...indexSrc.matchAll(importRe)].map((m) => m[1]);

// 2. Inventory pin (phlix-tokens-013): an src/css file missing from index.css's
//    @import set would land in the token maps and in dist/css/ while being
//    absent from the self-contained dist/style.css — a shipped stylesheet no
//    consumer of the bundle ever sees. Refuse the run, naming the file(s).
//    NON_TOKEN_CSS (index.css itself) is exempt by construction.
const unimported = files.filter((f) => !NON_TOKEN_CSS.has(f) && !imported.includes(f));
if (unimported.length > 0) {
  throw new Error(
    'build-css: src/css files missing from index.css\'s @import set: ' +
      unimported.map((f) => `src/css/${f}`).join(', ') +
      '. They would ship in dist/css/ and the generated token maps while being ' +
      'silently absent from the self-contained dist/style.css every web client ' +
      'imports. Add ' +
      unimported.map((f) => `@import './${f}';`).join(' ') +
      ' to src/css/index.css, or remove the file(s).',
  );
}

// 3. Build a self-contained dist/style.css by inlining index.css's @imports.
const out = indexSrc.replace(importRe, (_m, rel) => {
  const body = readFileSync(join(SRC_CSS, rel), 'utf8');
  return `/* ---- inlined: ${rel} ---- */\n${body}\n`;
});

// 4. Self-containment guard (phlix-tokens-030): the docblock claims a
//    SELF-CONTAINED stylesheet, so prove it — any /@import/ surviving the
//    inline pass above fails the build loud, listing the surviving lines.
const survivors = out
  .split('\n')
  .map((line, i) => ({ n: i + 1, line }))
  .filter(({ line }) => /@import/.test(line));
if (survivors.length > 0) {
  throw new Error(
    `build-css: emitted style.css is NOT self-contained — ${survivors.length} ` +
      '@import line(s) survived the inline pass:\n' +
      survivors.map(({ n, line }) => `  style.css:${n}: ${line.trim()}`).join('\n') +
      "\nOnly the quoted relative form @import './<name>.css' in index.css is " +
      'inlined; rewrite the construct or keep @imports out of the component stylesheets.',
  );
}

// 5. Both guards passed — write the artifacts. Copy every css file verbatim
//    into dist/css/...
mkdirSync(DIST_CSS, { recursive: true });
for (const f of files) {
  copyFileSync(join(SRC_CSS, f), join(DIST_CSS, f));
}
writeFileSync(join(DIST, 'style.css'), out);

// 6. Copy the generated resolved-token map into dist so the
//    `@phlix/tokens/tokens.json` export ships (src/ is not in `files`).
copyFileSync(join(SRC, 'tokens.generated.json'), join(DIST, 'tokens.json'));

console.log(
  `built dist/style.css + dist/tokens.json + copied ${files.length} css files to dist/css/`,
);
