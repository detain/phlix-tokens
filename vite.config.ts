import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Framework-agnostic lib build — NO Vue plugin, NO Vue/Pinia externals. Emits
// ES + CJS so the package is consumable from web bundlers and Node/CJS alike.
// Output names carry exactly the formats emitted (.js = ES, .cjs = CommonJS):
// no `lib.name` is set because no UMD/IIFE global build exists for it to name
// (the former `umd.cjs` file name asserted a script-tag artifact the build never
// produced — LW-032, review anchor tokens__writer.md#3).
export default defineConfig({
  build: {
    // Keep CSS un-inlined; the shipped CSS is produced by scripts/build-css.mjs,
    // not by Vite (this entry has no CSS imports).
    assetsInlineLimit: 0,
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      formats: ['es', 'cjs'],
      fileName: (format) => `phlix-tokens.${format === 'es' ? 'js' : 'cjs'}`,
    },
    sourcemap: true,
  },
  // No `resolve.alias` here on purpose: the former `'@' → src` alias was
  // unused (zero `'@/'` imports in src/ and test/) and only invited drift —
  // vite would have accepted `@/` imports while tsc typecheck reddened them
  // (tokens-024). Re-add it together with a matching tsconfig `paths` entry
  // if an entry point ever needs one.
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      // Generate coverage reports even when tests fail — without this, a
      // single failing test prevents the lcov.info file from being written,
      // which breaks the Codacy upload step in CI.
      reportOnFailure: true,
      // `scripts/**/*.mjs` is included, not just `src/**/*.ts`: the build scripts
      // are outside the TypeScript project but they are NOT outside the test
      // suite. scripts/lib/tokens.mjs, scripts/lib/copyright.mjs and
      // scripts/lib/token-reference.mjs are the pure modules test/lib-tokens.test.mjs,
      // test/lib-copyright.test.mjs and test/token-reference.test.mjs import
      // directly, and with them excluded the report said nothing at all about the
      // code actually under test. The four CLI entry points
      // (generate-tokens.mjs, generate-token-reference.mjs, add-copyright.mjs,
      // build-css.mjs) do show 0%: they run as scripts, and the ones tests
      // spawn (generate-tokens.mjs, build-css.mjs) run as CHILD PROCESSES, which
      // the parent process's v8 counters cannot
      // see. That 0% is honest and deliberate — do not "fix" it by
      // excluding them again, and do not add a coverage threshold on the strength
      // of it. CI now runs `npm run test:run -- --coverage` and ships the report
      // to Codacy, but no threshold gates the build, so a 0% row here is
      // reported, never fatal.
      //
      // Reporter quirk, so nobody reads it as a regression: the `text` table omits
      // the `src/` rows (it printed an entirely EMPTY table when `include` was
      // `src/**/*.ts` alone). src/accent.ts and src/themes.ts are still measured
      // (accent.ts ~95%, themes.ts 100%) — confirmed with
      // `--coverage.reporter=json-summary`, which lists all 9 files (2 in src/, 7 in
      // scripts/: 3 lib modules + 4 CLIs). Use json-summary, not the text table,
      // when auditing which files are included.
      // `lcov` is REQUIRED, not decorative: it is the only reporter here that
      // writes coverage/lcov.info, which is the file the Codacy upload step in
      // .github/workflows/ci.yml sends. Dropping it does not fail anything
      // locally — the upload just silently becomes a no-op.
      reporter: ['text-summary', 'text', 'html', 'lcov'],
      include: ['src/**/*.ts', 'scripts/**/*.mjs'],
      exclude: ['**/*.test.ts', 'src/index.ts', 'src/tokens.generated.ts'],
    },
  },
});
