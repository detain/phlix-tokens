/**
 * @copyright 2026 Joe Huss <detain@interserver.net>
 */

// audit-gate, pure half (estate CI sweep L-tokens-1210, 2026-12-10).
//
// WHY THIS LIVES IN scripts/lib/: test/generate-tokens.test.mjs pins that no
// script under scripts/ may gate its behavior on comparing `import.meta.url`
// with anything derived from `process.argv[1]` — the two disagree through any
// symlink, and that is the exact vacuity class that let the 9ec4298 token
// corruption stay green (the story the CI vacuity-probe step tells). The
// prescribed defense is STRUCTURAL, the same split check-pin-skew.mjs and
// check-consumer-refs.mjs follow: pure decision logic here, importable with
// zero side effects; the side-effecting half in scripts/audit-gate.mjs, which
// unconditionally runs its main() and carries NO is-main guard.
//
// The SUBSET LAW: an npm-audit run passes only while EVERY reported GHSA id
// is explicitly allow-listed — at ANY severity, including the lows a bare
// `npm audit --audit-level=high` step hides. ANTI-NEUTERING: unparseable
// JSON, an unrecognized report shape, or a nonzero npm exit that reports zero
// advisories is never read as green — it exits EXIT_STRUCTURE_ERROR (2), and
// a broken audit is never a clean audit.

// Exact GHSA ids the gate tolerates, each with the justification CI prints on
// every run. The list is EMPTY — maximum strictness. At the 2026-12-10
// founding the audit named four ids: cross-spawn 7.0.6 under
// GHSA-ghv9-86vm-4v8m (critical), GHSA-m6qr-m48x-3xhh (high) and
// GHSA-w3gc-668g-rf8f (high), plus minimatch 11.0.9 under
// GHSA-3924-r96c-gp9w (low). All four were curable INSIDE the declared parent
// ranges (eslint's `^7.0.6`/`^11.0.5`, this repo's `overrides.minimatch:
// ^11.0.8`) and the same lane took them with a lock-only `npm update`:
// cross-spawn 7.1.2, minimatch 11.0.12, package.json untouched. Nothing was
// ever admitted. The four ids sit on the must-stay-gone roster in
// test/audit-gate.test.mjs: a lock regression or an advisory re-extension
// reddens CI instead of silently re-exposing the dev chain. Dependabot PR
// #18 (minimatch 11.0.10, LOW-only) stays the owner's call — the standing
// lock already carries one line above it, so neither merging nor closing it
// can flip this gate.
//
// ADDING AN ENTRY (the reviewed-decision law, from the windows-client
// reference design): only for an advisory that is LIVE in the reported set,
// has no fix inside any declared parent range (prove it: `npm view <pkg>
// versions` cited, plus a measured whole-tree `npm update` that leaves the id
// reported), is dev-chain-justified — and every entry must carry its advisory
// URL, a removal ritual, a re-verify-by date, and a mirror fixture in
// test/audit-gate.test.mjs. The integrity tests in that file enforce the
// field law the moment a key appears.
export const ALLOWED_ADVISORIES = new Map();

export const EXIT_OK = 0;
export const EXIT_VIOLATION = 1;
export const EXIT_STRUCTURE_ERROR = 2;

export class AuditGateError extends Error {}

// GHSA ids are case-insensitive by spec. Extraction preserves the reported
// case for display; ALLOW-LIST MATCHING IS CASE-INSENSITIVE (decide() below
// lowercases both sides), so authoring a key as GHSA-… or ghsa-… both work.
function ghsaFromUrl(url) {
  const match = typeof url === 'string' ? /\/(GHSA-[0-9a-z]+(-[0-9a-z]+){2,3})$/i.exec(url) : null;
  return match ? match[1] : null;
}

function advisoryIdOf(via) {
  const fromUrl = ghsaFromUrl(via.url);
  if (fromUrl) return fromUrl;
  if (typeof via.github_advisory_id === 'string' && /^GHSA-/i.test(via.github_advisory_id)) {
    return via.github_advisory_id;
  }
  throw new AuditGateError(
    `advisory entry carries no resolvable GHSA id (url=${JSON.stringify(via.url ?? null)}); ` +
      `refusing to certify an unnamed advisory — ${JSON.stringify(via).slice(0, 200)}`,
  );
}

/** Parse npm audit JSON (report v3 `vulnerabilities`, legacy v2 `advisories`) into a Set of GHSA ids. */
export function collectAdvisoryIds(stdout) {
  let report;
  try {
    report = JSON.parse(stdout);
  } catch {
    throw new AuditGateError(
      `npm audit --json produced unparseable output: ${JSON.stringify(String(stdout).slice(0, 300))}`,
    );
  }
  if (report === null || typeof report !== 'object') {
    throw new AuditGateError(`npm audit --json produced a non-object report: ${JSON.stringify(report).slice(0, 200)}`);
  }

  const ids = new Set();
  if (report.vulnerabilities && typeof report.vulnerabilities === 'object') {
    for (const node of Object.values(report.vulnerabilities)) {
      for (const via of node?.via ?? []) {
        // v3: `via` strings name affected dependents; objects ARE the advisories.
        if (typeof via === 'object' && via !== null) ids.add(advisoryIdOf(via));
      }
    }
    return ids;
  }
  if (report.advisories && typeof report.advisories === 'object') {
    for (const advisory of Object.values(report.advisories)) {
      if (advisory && typeof advisory === 'object') ids.add(advisoryIdOf(advisory));
    }
    return ids;
  }
  throw new AuditGateError(
    'unrecognized npm audit JSON shape (no `vulnerabilities`/`advisories` key) — ' +
      `refusing to guess at an audit we cannot read: keys=[${Object.keys(report).join(',')}]`,
  );
}

/**
 * Pure decision: audit-run facts in, gate verdict out.
 * `allowList` defaults to the module-level reviewed set; tests inject synthetic
 * maps to exercise the subset/case-insensitivity laws without shipping a live
 * allow-list entry (the production entry point, main(), never overrides it).
 * Returns { code, clean, allowed[], unknown[], problems[] }.
 */
export function decide({ exitCode, stdout, spawnError = null, allowList = ALLOWED_ADVISORIES }) {
  if (spawnError) {
    return {
      code: EXIT_STRUCTURE_ERROR,
      clean: false,
      allowed: [],
      unknown: [],
      problems: [`npm audit could not be executed: ${spawnError.message}`],
    };
  }

  let ids;
  try {
    ids = collectAdvisoryIds(stdout);
  } catch (error) {
    return {
      code: EXIT_STRUCTURE_ERROR,
      clean: false,
      allowed: [],
      unknown: [],
      problems: [error instanceof AuditGateError ? error.message : `audit parse failed: ${error.message}`],
    };
  }

  const canonicalKeyByLowerId = new Map([...allowList.keys()].map((key) => [key.toLowerCase(), key]));
  const allowed = [...ids]
    .filter((id) => canonicalKeyByLowerId.has(id.toLowerCase()))
    .map((id) => canonicalKeyByLowerId.get(id.toLowerCase()))
    .sort();
  const unknown = [...ids].filter((id) => !canonicalKeyByLowerId.has(id.toLowerCase())).sort();
  const problems = [];
  if (unknown.length > 0) {
    problems.push(
      `${unknown.length} advisory id(s) are NOT on the allow-list: ${unknown.join(', ')} — ` +
        'fix the dependency (preferred) or justify a deliberate, reviewed ALLOWED_ADVISORIES entry.',
    );
  }
  // Anti-neutering: nonzero exit with nothing allow-listable means the audit
  // command itself failed — an unread verdict is never a green verdict.
  if (exitCode !== 0 && ids.size === 0) {
    problems.push(
      `npm audit exited ${exitCode} while reporting ZERO advisories — the audit command failed; ` +
        'refusing to treat a broken audit as a clean one.',
    );
  }
  if (problems.length > 0) {
    return { code: unknown.length > 0 ? EXIT_VIOLATION : EXIT_STRUCTURE_ERROR, clean: false, allowed, unknown, problems };
  }
  return { code: EXIT_OK, clean: exitCode === 0 && ids.size === 0, allowed, unknown, problems };
}
