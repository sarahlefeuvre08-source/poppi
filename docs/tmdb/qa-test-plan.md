# Poppi — TMDB QA Test Plan

**Version:** 1.0

**Phase:** 2.6 — Implementation Planning

**Date:** 2026-12-15

**Status:** Proposed; all tests are **Not Run** unless explicitly stated otherwise

## 1. QA objectives and scope

This plan defines verification for the incremental TMDB integration described in [Implementation Plan](./implementation-plan.md), [Architecture & Security Handoff](./architecture.md) and [UX/UI Specifications](./ux-ui-specifications.md).

Objectives:

1. Prevent credential exposure and unsafe proxy behavior.
2. Preserve all existing local IDs, collections, preferences, taste signals and navigation.
3. Validate external data at runtime and render incomplete data safely.
4. Keep locale and viewing region independent.
5. Prevent stale search/provider responses and uncontrolled retries.
6. Preserve Poppi's rule-based recommendation integrity during migration.
7. Verify mobile-first EN/FR UX, accessibility and artwork fallbacks.

The default automated suite must be deterministic and offline. Live TMDB tests are a separate, explicitly authorized activity and must never be required for ordinary CI.

## 2. Test environments

| Environment | Purpose | Network/secret policy | Status |
|---|---|---|---|
| Local deterministic | Unit, mapper, resolver, persistence and mocked transport tests | No live network; no real secret required | Not Run |
| Local development | Manual UI and controlled integration QA | Local `.env.local` only after authorization; never committed | Not Run |
| Local production build | Build/runtime compatibility | No live request required | Not Run |
| Preview/Staging | Server runtime, secret isolation, cache/rate limit, real devices | Separate protected configuration; owner authorization | Not Run |
| Production | Release smoke and monitoring | Production secrets and approved controls only | Not Run |

Required viewport matrix for affected UI: 320, 375, 390 and 480 CSS px. Add a desktop centered-shell check. Required locales: English and French. Real-device Safari and Chrome remain mandatory for release-relevant UI.

## 3. Test responsibilities

| Role | Responsibilities |
|---|---|
| Codex / engineering | Deterministic tests, TypeScript, ESLint, build, mocked API/security tests, implementation evidence, technical limitations |
| Product owner | Figma conformity, copy, interaction expectations, manual EN/FR, responsive and physical-device acceptance |
| Joint review | Architecture gates, bug disposition, attribution/licensing evidence, release decision |
| External verification | Current TMDB/JustWatch terms, branding, caching/retention and hosting controls |

A commit or passing automated test does not substitute for manual Product/Design acceptance.

## 4. Test levels and proposed tooling

| Level | Proposed tooling | Coverage |
|---|---|---|
| Static | TypeScript, ESLint, `git diff --check` | Types, lint, whitespace and accidental changes |
| Unit | Vitest | Identity, mapping, validation, error policy, pure migrations, recommendation rules |
| Component | Vitest + React Testing Library + jsdom | Fallback rendering, states, accessibility semantics |
| Service integration | Vitest with injected/mock `fetch` | Server client, retries, timeouts, deduplication, sanitized errors |
| Route contract | Direct Route Handler invocation or framework-compatible tests | Input validation, status/error envelopes, no arbitrary proxying |
| Browser E2E | Playwright, introduced when first UI slice needs it | Navigation, search races, persistence, EN/FR and keyboard flows |
| Manual product QA | Supported browsers/devices and Figma | Visual hierarchy, interaction, responsive and real-device behavior |
| Authorized live smoke | Opt-in server-side integration test/Postman | Current upstream behavior only; not deterministic regression evidence |

**OPEN:** CI provider and hosted browser matrix. Local deterministic commands must exist before CI selection.

## 5. Fixture strategy

Recommended organization:

```text
tests/
  fixtures/
    tmdb/
      movie-summary.complete.json
      movie-details.complete.json
      movie-details.partial.json
      credits.complete.json
      credits.missing-portraits.json
      providers.complete.json
      providers.empty.json
      malformed.json
    local/
      movie-library.json
      settings.json
      aliases.json
  unit/
  integration/
  e2e/
```

Fixture rules:

- Use minimal synthetic payloads shaped like documented TMDB responses.
- Never include credentials, authorization headers, private logs or unreviewed full live captures.
- Include complete, missing, null, malformed, long-text, multilingual and unknown-code cases.
- Keep IDs stable and clearly synthetic unless a test explicitly requires a verified real identity.
- Separate upstream DTO fixtures from expected Poppi contracts.
- Freeze time where snapshot freshness is tested.
- Use injected/mock fetch and fake timers for timeout/retry/debounce behavior.
- Live response changes must never break deterministic tests.

## 6. Detailed EP-01 test cases

Every case below starts with execution status **Not Run**.

### 6.1 Repository and test foundation

| Test ID | Test | Expected result | Gate/AC | Status |
|---|---|---|---|---|
| EP01-REPO-001 | Inspect branch/status before ticket work | Intended branch and baseline recorded; unrelated changes preserved | DoR | Pass — clean `main` at `90bdefb`, synchronized with `origin/main` |
| EP01-REPO-002 | Run test command in non-watch mode | Deterministic exit code; no network access | A15 | Pass — 60/60 tests, 7/7 files |
| EP01-REPO-003 | Scan test fixtures and tracked diff for secret-shaped data | No credential/header/private env value committed | A01 | Pass — TMDB-004 fixture/diff scan |
| EP01-REPO-004 | Run TypeScript, ESLint and production build | All pass without suppressing failures | A15 | Pass — owner V03–V05; Codex environment-blocked build retained in section 6.8 |
| EP01-REG-001 | `make-me-laugh` regression | Context adds funny mood but no unrequested runtime or companion criterion | A14 | Not Run |
| EP01-REG-002 | Explicit change of mind from comedy to horror | Previous taste direction is replaced; compatible explicit constraints behave per rule | A14 | Not Run |
| EP01-REG-003 | Refinement without direction replacement | Existing relevant constraints accumulate rather than reset | A14 | Not Run |
| EP01-REG-004 | POP-005 locale persistence helper/component | Selected locale persists and existing settings/taste data remain unchanged | A09, AC-23 | Not Run |

### 6.2 Contracts and mapper

| Test ID | Test | Expected result | Gate/AC | Status |
|---|---|---|---|---|
| EP01-MAP-001 | Map complete movie details fixture | Correct identity, localized/original title, year, runtime, genres, countries, poster, backdrop, synopsis and rating | A06 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-002 | Map summary fixture | Produces summary only; absent detail fields are not fabricated | AD-009 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-003 | Missing title/release/runtime/genres | Explicit absence; no `0` or empty display sentinel in new contract | A06, AC-07 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-004 | `vote_average=0` and `vote_count=0` | Rating is unrated/absent, not a genuine zero | A06, AC-10 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-005 | Positive TMDB rating | Source remains `tmdb`; it cannot be presented as IMDb | A06, AC-09 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-006 | Multiple directors | All director names survive mapping in stable order | A06, AC-08 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-007 | Actor without profile path | Actor remains with optional portrait and character data | A06, AC-11 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-008 | Unknown production-country code | Code is preserved safely and does not crash formatting | A06 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-009 | Poster/backdrop permutations | Both fields remain independent for artwork matrix decisions | A07, AC-01–AC-05 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-010 | Malformed upstream JSON | Runtime validation rejects it as invalid response, not empty success | A02, A12 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-011 | Locale mapping | `en` maps to `en-US`; `fr` maps to `fr-FR` | A09, AC-22 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-012 | French synopsis absent, English fallback supplied | Provenance identifies English fallback; no silent language mismatch | A09 | Pass — TMDB-004 deterministic fixtures |
| EP01-MAP-013 | Compatibility adapter over current local catalogue | Existing components compile and receive unchanged local values | A03, A14 | Pass — TMDB-004 deterministic fixtures |

### 6.3 Server client and security

| Test ID | Test | Expected result | Gate/AC | Status |
|---|---|---|---|---|
| EP01-SEC-001 | Import server client from a client boundary | Build/test guard rejects the import | A01 | Pass — static marker assertion and controlled Next.js client-import build rejection |
| EP01-SEC-002 | Missing token | Sanitized `misconfigured` result; no token name/value leakage to user response | A01 | Pass — deterministic server-client tests |
| EP01-SEC-003 | Fixed origin/path construction | Only allowlisted operation path is generated | A02 | Pass — details and credits request assertions |
| EP01-SEC-004 | Invalid/nonpositive/unsafe ID | Rejected before mocked upstream fetch is called | A02 | Pass — deterministic server-client tests |
| EP01-SEC-005 | Unsupported locale | Rejected before upstream access | A02, A09 | Pass — deterministic server-client tests |
| EP01-SEC-006 | Arbitrary URL/path injection attempt | Cannot influence upstream host or add unknown operation | A02 | Pass — operation interface and fixed URL construction review |
| EP01-SEC-007 | Authorization/error logging | Test output and returned error contain no authorization value or raw upstream stack | A01 | Pass — sensitive-looking synthetic failure test; transport emits no logs |
| EP01-NET-001 | Successful details request | Validated Poppi contract returned | A06 | Pass — EN/FR details and credits contract tests |
| EP01-NET-002 | Eight-second timeout | Request aborts and returns timeout error | A12 | Pass — fake-timer response-consumption timeout test |
| EP01-NET-003 | Intentional abort | No retry; cancellation is distinguishable from failure | A12 | Pass — caller-cancellation and listener-cleanup test |
| EP01-NET-004 | One transient 5xx then success | Exactly one bounded retry; success returned | A12 | Pass — 408/500/502/503/504 recovery tests |
| EP01-NET-005 | Repeated 5xx | At most one retry; recoverable error returned | A12 | Pass — deterministic maximum-retry test |
| EP01-NET-006 | 400/401/403/404 | No automatic retry; sanitized mapped result | A01, A12 | Pass — deterministic status-mapping tests |
| EP01-NET-007 | 429 with Retry-After | No immediate retry; retry information is bounded/sanitized | A12 | Pass — numeric, date, capped, malformed and missing header tests |
| EP01-NET-008 | Concurrent identical operation/context | One in-flight upstream request serves both callers | A13 | Pass — in-flight registry test |
| EP01-NET-009 | Different locale/ID contexts | Requests are not incorrectly deduplicated | A09, A13 | Pass — operation/ID/locale isolation test |

### 6.4 Identity, resolver and persistence safety

| Test ID | Test | Expected result | Gate/AC | Status |
|---|---|---|---|---|
| EP01-ID-001 | Create local identity | Legacy ID remains unchanged | A03, AC-30 | Pass — all ten catalogue IDs |
| EP01-ID-002 | Create/extract valid TMDB identity | `tmdb:<positive-safe-integer>` round-trips correctly | A03 | Pass — canonical creation/extraction tests |
| EP01-ID-003 | Invalid TMDB IDs | Zero, negative, decimal, unsafe and malformed IDs are rejected | A02 | Pass — strict numeric/syntax/terminator tests |
| EP01-ID-004 | Verified alias read | Local and TMDB aliases resolve to one canonical record | A04 | Pass — synthetic explicit aliases only |
| EP01-ID-005 | Unverified same-title records | They remain separate; no title-only merge | A04 | Pass — unaliased same-title fixture |
| EP01-ID-006 | Collection deduplication | Verified aliases appear once and share membership | A04, AC-30 | Pass — deterministic first-record policy fixture |
| EP01-ID-007 | Unknown persisted ID | Preserved as unresolved; not silently deleted | A03, A05 | Pass — resolver and migration fixtures |
| EP01-ID-008 | Conflicting watched/watchlist alias states | Normalized to watched and not watchlisted | A03, A04 | Pass — pure V1-to-V2 fixture |
| EP01-ID-009 | Favorite alias not watched | Favorite removed or normalized according to existing invariant | A03, A04 | Pass — pure V1-to-V2 fixture |
| EP01-ID-010 | Pure migration run twice | Second run produces the same result and no data loss | A03–A05 | Pass — idempotence/immutability fixture |
| EP01-ID-011 | Failed remote resolution | Membership and last approved snapshot remain intact | A05 | Pass — injected failure/snapshot fixture; live persistence Not Run |
| EP01-ID-012 | Locale change | Identity and collection membership do not change | A09, AC-23 | Pass — resolver identity fixture; UI integration Not Run |

### 6.5 Controlled live smoke test

| Test ID | Test | Expected result | Gate/AC | Status |
|---|---|---|---|---|
| EP01-LIVE-001 | Run default test suite without opt-in | No TMDB network request occurs | A01, A15 | Not Run |
| EP01-LIVE-002 | Explicitly authorized EN details smoke | Valid server-side response maps; only sanitized summary is reported | A01, A06 | Pass — owner-authorized overall live PASS and final owner confirmation of both English operations |
| EP01-LIVE-003 | Explicitly authorized FR details smoke | Requested locale is applied; identity remains unchanged | A09 | Pass — owner screenshot directly shows successful French Details and Credits operations |
| EP01-LIVE-004 | Invalid/missing live configuration | Safe failure; no credential disclosure | A01 | Not Run |
| EP01-LIVE-005 | Review working tree after smoke | No captured payload, secret or generated credential file is tracked | A01 | Pass — Codex Git/artifact review plus owner terminal-output and repository-integrity confirmation |

### 6.6 TMDB-002 execution record — 2026-12-15

This record covers only the baseline testing foundation implemented by TMDB-002. It does not change the **Not Run** status of future TMDB-003–TMDB-006 or later-Epic tests.

| Area | Evidence | Result | Related test IDs |
|---|---|---|---|
| Recommendation integrity | 5 deterministic assertions covering `make-me-laugh`, explicit direction replacement, compatible runtime preservation, refinement and watched/hard-constraint exclusion | Passed | EP01-REG-001–003 |
| Movie identity | 13 deterministic assertions covering all current local IDs, valid TMDB identity round-trip and invalid/malformed IDs | Passed | EP01-ID-001–003 |
| Current Phase 1 mapper | 4 deterministic assertions over synthetic complete/incomplete fixtures, source-aware rating, image URLs and documented temporary limitations | Passed baseline only | TMDB-002 AC10; does not close future EP01-MAP-001–013 |
| Localization | 9 deterministic assertions covering supported/regional detection, unsupported fallback, saved-locale precedence and isolated persistence | Passed | EP01-REG-004 |
| Personal library | 4 deterministic assertions covering normalization, watched/watchlist exclusion, favorite removal and unrelated-ID preservation | Passed | A03 baseline; future alias/migration cases remain Not Run |
| Default network isolation | Global `fetch` is replaced by a rejecting mock for every default test | Passed | EP01-REPO-002, A01 baseline |
| Deterministic suite | 6 test files, 35 tests | Passed | EP01-REPO-002 |
| TypeScript | `pnpm exec tsc --noEmit` | Passed | EP01-REPO-004 |
| ESLint | `pnpm lint` | Passed | EP01-REPO-004 |
| Standard production build | `pnpm build` attempted twice; Turbopack was blocked by the execution environment while binding an internal worker port (`Operation not permitted`) | Blocked / Not Run to completion | EP01-REPO-004 |
| Supplementary production compilation | `pnpm exec next build --webpack` | Passed; supplementary only, not a substitute for the blocked standard build | EP01-REPO-004 |

No live TMDB request, credential, secret file or owner browser storage was used. The mapper assertions intentionally document current Phase 1 behavior; they do not approve its known limitations as future requirements.

### 6.7 TMDB-002 owner validation and final acceptance — 2026-12-15

The results below were reported by the product owner after local validation on her Mac. They are distinct from the Codex-executed results in section 6.6.

| Validation ID | Owner-reported check | Result |
|---|---|---|
| V01 | Repository status | PASS |
| V02 | Automated test suite — 35/35 tests, 6/6 files | PASS |
| V03 | TypeScript | PASS |
| V04 | ESLint | PASS |
| V05 | Standard production build using Turbopack | PASS |
| V06 | Diff integrity | PASS |

Owner-reported observations: none.

The earlier Codex execution result remains recorded in section 6.6: the standard Turbopack build was blocked in the managed Codex environment while binding an internal worker port, and the supplementary webpack build passed. V05 provides the successful standard-build evidence from the owner's unrestricted local environment.

| Acceptance criterion | Final result | Evidence |
|---|---|---|
| AC01 — deterministic non-watch execution | Pass | V02 and Codex execution record |
| AC02 — no credentials or confidential headers in fixtures | Pass | Technical review and fixture scan |
| AC03 — POP-001 regression coverage | Pass | Recommendation integrity tests |
| AC04 — POP-002 replacement and refinement coverage | Pass | Recommendation integrity tests |
| AC05 — local and TMDB identity coverage | Pass | Movie identity tests |
| AC06 — default suite has no live network access | Pass | Rejecting global `fetch` guard and technical review |
| AC07 — TypeScript, ESLint and standard production build | Pass | V03, V04 and owner-reported V05 |
| AC08 — locale detection and persistence | Pass | Localization/provider tests |
| AC09 — personal movie-library invariants | Pass | Movie library provider tests |
| AC10 — current mapper baseline | Pass | Synthetic mapper fixture tests; future TMDB-004 behavior remains Not Run |

**Final TMDB-002 acceptance: 10/10 criteria passed.**

This closure applies only to TMDB-002. TMDB-003–TMDB-006 and all unrelated future test cases remain **Not Run**.

### 6.8 TMDB-004 execution record — 2026-12-15

TMDB-004 adds validated, source-aware movie summary, detail and credits contracts without enabling remote data consumption. All fixtures are synthetic and the default global `fetch` rejection remains active.

| Area | Evidence | Result |
|---|---|---|
| Deterministic suite | `pnpm test:run` — 7 files, 60 tests | Passed |
| Contract/mapping coverage | EP01-MAP-001–013: complete/partial/invalid DTOs, contract separation, titles, missing metadata, artwork permutations, ratings, credits, unknown countries, locale/provenance and local compatibility | Passed |
| Runtime validation | Zod schemas reject malformed types, invalid IDs and external artwork URLs without coercion | Passed |
| Default network isolation | Existing per-test rejecting global `fetch` guard | Passed |
| TypeScript | `pnpm exec tsc --noEmit` | Passed |
| ESLint | `pnpm lint` | Passed |
| Standard production build | `pnpm build` | Blocked by managed execution environment while Turbopack attempted to bind an internal worker port (`Operation not permitted`) |
| Supplementary build | `pnpm exec next build --webpack` | Passed; supplementary only, not a substitute for the blocked standard build |
| Peer dependencies | `pnpm peers check` | Passed |

The four Phase 1 mapper tests remain. Their temporary expectation that portrait-less cast was dropped was intentionally replaced: AD-010 and TMDB-004 require retaining those actors with an explicit missing portrait. The legacy `Movie` adapter still selects one director and only recognized local country codes because its existing required-field types are unchanged; the new contracts preserve all directors and valid unknown country codes.

| TMDB-004 acceptance criterion | Result | Evidence |
|---|---|---|
| AC01 — complete and partial fixtures map without fabricated values | Pass | EP01-MAP-001, 003 |
| AC02 — summary payloads remain distinct from full details | Pass | EP01-MAP-002 |
| AC03 — multiple directors and cast without portraits survive | Pass | EP01-MAP-006, 007 |
| AC04 — zero votes produce an unrated state | Pass | EP01-MAP-004 |
| AC05 — TMDB ratings cannot be mislabeled as IMDb | Pass | EP01-MAP-005 and source-aware contract |
| AC06 — poster and backdrop are independent | Pass | EP01-MAP-009 |
| AC07 — unknown country codes are preserved safely | Pass | EP01-MAP-008 |
| AC08 — local catalogue and screens remain compatible | Pass | EP01-MAP-013, TypeScript and supplementary build |
| AC09 — mapping tests are deterministic and offline | Pass | Synthetic fixtures and global fetch guard |
| AC10 — EN/FR locale mapping and language provenance | Pass | EP01-MAP-011, 012 |
| AC11 — regressions and technical checks pass | Pass | 60/60 tests, TypeScript and ESLint pass; owner-reported standard Turbopack build V05 passed |

Future server-client, identity migration, live-smoke, provider and UI tests remain **Not Run**.

### 6.9 TMDB-004 owner validation and final acceptance — 2026-12-15

The results below were reported by the product owner after local validation on her Mac. They are distinct from the Codex-executed evidence in section 6.8.

| Validation ID | Owner-reported check | Result |
|---|---|---|
| V01 | Repository status | PASS |
| V02 | Automated test suite — 60/60 tests, 7/7 files | PASS |
| V03 | TypeScript | PASS |
| V04 | ESLint | PASS |
| V05 | Standard Turbopack production build | PASS |
| V06 | Diff integrity | PASS |
| V07 | Local UI smoke test | PASS |

Owner-reported observations: none.

The original Codex result remains historical execution evidence: the standard Turbopack build was blocked in the managed Codex environment while binding an internal worker port, while the supplementary webpack build passed. Owner-reported V05 supplies successful standard-build evidence from the unrestricted local environment.

| Owner-reported UI smoke check | Result |
|---|---|
| Home Screen | PASS |
| Movie Details | PASS |
| Cast Screen | PASS |
| Search | PASS |
| Watched / To Watch | PASS |
| Poppi Chat | PASS |

The final technical review confirmed the complete tracked and untracked TMDB-004 diff: runtime validation is structured and non-coercing; missing data remains explicit in new contracts; source-aware ratings, credits, artwork, country/genre preservation and localization provenance match AD-009–AD-012; legacy placeholders remain isolated; tests are deterministic and offline; and Zod/lockfile changes are limited to the authorized dependency.

**Final TMDB-004 acceptance: 11/11 criteria passed.**

This acceptance does not close future server-client, alias/migration, persistence, provider, live-smoke or UI integration cases. Upstream schema assumptions remain scheduled for TMDB-006. Licensing, caching, attribution and retention decisions remain unresolved architecture gates.

### 6.10 TMDB-003 execution record — 2026-12-16

TMDB-003 adds an internal server-only details/credits transport. It is not imported by the application, publishes no Route Handler, reads no real credential and makes no live request. All transport responses and credentials used by tests are synthetic.

| Area | Evidence | Result |
|---|---|---|
| Baseline | `pnpm test:run` before implementation — 7 files, 60 tests | Passed |
| Deterministic suite | `pnpm test:run` — 8 files, 102 tests | Passed |
| Security/input coverage | EP01-SEC-001–007: server marker, build rejection, fixed operations, input/locale validation, lazy missing credential, redirect/origin checks and sanitized errors | Passed |
| Transport coverage | EP01-NET-001–009: validated details/credits, timeout, cancellation, retry statuses/network failures, 400/401/403/404, 429, malformed responses and deduplication | Passed |
| Default network isolation | Existing rejecting global `fetch` guard remains active; client tests use injected transport | Passed |
| Client boundary probe | Temporary Client Component imported `src/lib/tmdb/server`; webpack build failed on `server-only` with the expected import trace; probe then removed | Passed |
| Client import review | No production module outside `src/lib/tmdb/server/` imports the server client or credential name | Passed |
| TypeScript | `pnpm exec tsc --noEmit` after regenerating Next build types | Passed |
| ESLint | `pnpm lint` | Passed |
| Standard production build | `pnpm build` attempted in the sandbox and with elevated execution; Turbopack was blocked while binding an internal worker port (`Operation not permitted`) | Blocked / Not Run to completion |
| Supplementary production build | `pnpm exec next build --webpack` | Passed; supplementary only, not a substitute for the blocked standard build |
| Peer dependencies | `pnpm peers check` | Passed |

The eight-second attempt timeout covers fetch and body consumption. One retry is allowed only for documented transient failures, separated by a cancellable 250-millisecond delay. The independent overall budget is 17 seconds. Signal-bearing requests conservatively bypass deduplication so one caller cannot cancel another; unsignalled identical requests share only their in-flight promise and completed results are not cached.

| TMDB-003 acceptance criterion | Result | Evidence |
|---|---|---|
| AC01 — server-only boundary prevents client imports | Pass | Static marker test and controlled Next.js build rejection |
| AC02 — arbitrary upstream destinations are impossible | Pass | Fixed operation interface, URL/path tests and implementation review |
| AC03 — missing credentials are sanitized | Pass | Missing-token test; no fetch occurs |
| AC04 — timeout, abort, retry, 429 and malformed responses are deterministic | Pass | EP01-NET-002–007 and invalid-response tests |
| AC05 — authorization values do not escape | Pass | Synthetic sensitive-looking transport failure and fixed error review |
| AC06 — no public route or visible behavior | Pass | Import/route/diff review and successful supplementary build |
| AC07 — tests, TypeScript, ESLint and standard production build | Partial | Tests, TypeScript and ESLint pass; standard Turbopack build is environment-blocked; supplementary webpack build passes |
| AC08 — identical concurrent requests are deduplicated safely | Pass | Registry cleanup, isolation and cancellation tests |
| AC09 — successful responses use TMDB-004 contracts | Pass | Validated details/credits, partial-data and identity tests |

**TMDB-003 acceptance at this execution point: 8 Pass, 1 Partial.** Owner execution of the standard Turbopack build is required to close AC07. This record does not close controlled live-smoke, identity migration, persistence, caching, provider, rate-limit deployment or UI integration tests; those remain **Not Run**.

### 6.11 TMDB-003 owner validation and final technical review — 2026-12-16

The results below were reported by the product owner after local validation on her Mac. They are distinct from the Codex-executed evidence in section 6.10.

| Validation ID | Owner-reported check | Result |
|---|---|---|
| V01 | Repository status | PASS |
| V02 | Automated test suite — 102/102 tests, 8/8 files | PASS |
| V03 | TypeScript | PASS |
| V04 | ESLint | PASS |
| V05 | Standard Turbopack production build | PASS |
| V06 | Diff integrity | PASS |
| V07 | Local UI smoke test | PASS |

Owner-reported observations: none.

The original Codex result remains historical execution evidence: the standard Turbopack build was blocked in the managed Codex environment while binding an internal worker port, while the supplementary webpack build passed. Owner-reported V05 supplies successful standard-build evidence from the unrestricted local environment.

| Owner-reported UI smoke check | Result |
|---|---|
| Home Screen | PASS |
| Movie Details | PASS |
| Poppi Chat | PASS |

The product owner explicitly approved the provisional 17-second overall operation budget and the independent cancellation strategy under which requests carrying caller cancellation signals bypass in-flight deduplication. The 17-second value remains subject to performance and UX evaluation during TMDB-006 and EP-02. These approvals close the decision gates but do not alter the deferred caching, retention, licensing, attribution, deployment or public-endpoint abuse-control requirements.

Final technical review confirmed the server-only boundary, lazy credential access, fixed operation interface, TMDB-004 validation/mapping, sanitized errors, bounded retry policy, independent per-client registries and offline deterministic test isolation. It also identified one low-severity `Retry-After` edge case: a negative value such as `-1` can be accepted by JavaScript's permissive date parser as a historical date and normalized to zero seconds rather than being classified as malformed with `null`. The current suite covers ordinary malformed, missing, capped numeric and valid HTTP-date values, but not negative or past-date cases explicitly. Source and tests were not changed during this review.

| TMDB-003 final acceptance criterion | Final result | Evidence |
|---|---|---|
| AC01 — server-only boundary prevents client imports | Pass | Static marker test and controlled Next.js build rejection |
| AC02 — arbitrary upstream destinations are impossible | Pass | Fixed operation interface, URL/path tests and implementation review |
| AC03 — missing credentials are sanitized | Pass | Missing-token test; no fetch occurs |
| AC04 — timeout, abort, retry, 429 and malformed responses are deterministic and safe | Partial | Core lifecycle tests pass; negative `Retry-After` is misclassified as a past date and lacks regression coverage |
| AC05 — authorization values do not escape | Pass | Synthetic sensitive-looking transport failure and fixed error review |
| AC06 — no public route or visible behavior | Pass | Import/route/diff review and owner V07 |
| AC07 — tests, TypeScript, ESLint and standard production build | Pass | Owner V02–V05 and Codex execution records |
| AC08 — identical concurrent requests are deduplicated safely | Pass | Registry cleanup, isolation and cancellation tests |
| AC09 — successful responses use TMDB-004 contracts | Pass | Validated details/credits, partial-data and identity tests |

**Final TMDB-003 acceptance remains conditional: 8 Pass, 1 Partial.** Correct the negative `Retry-After` classification and add focused negative/past-date coverage before recording 9/9 final acceptance. Controlled live-smoke, identity migration, persistence and UI integration tests remain **Not Run**. Licensing, attribution, caching, retention, deployment and public-endpoint abuse-control requirements remain unresolved future gates.

### 6.12 TMDB-003-B01 targeted correction — 2026-12-16

TMDB-003-B01 corrected the low-severity `Retry-After` defect identified in section 6.11. Delay-seconds now accept only non-negative decimal integers. HTTP-date values must match a recognized IMF-fixdate, RFC 850 or ANSI C `asctime` wire shape before JavaScript date parsing is used. Negative and explicitly signed numeric values, fractions, arbitrary ISO-style strings and malformed HTTP-date values return `null`; valid past dates return zero; valid large numeric or date values remain capped at 3,600 seconds. HTTP 429 still receives no automatic retry.

The focused regression work added eleven deterministic cases without weakening the prior 102-test suite:

- negative, signed-positive and fractional delay values;
- arbitrary ISO-style and malformed HTTP-date values;
- valid legacy RFC 850 and ANSI C `asctime` HTTP-date forms interpreted as GMT;
- a valid past HTTP date;
- an already-aborted signal before credential or fetch access;
- independent in-flight registries for separate client instances;
- the overall deadline aborting an active later attempt.

The `-1` regression assertion would fail against the implementation reviewed in section 6.11, where permissive `Date.parse` behavior produced zero seconds. After the correction, the complete deterministic suite passes with 113/113 tests across 8 files. TypeScript and ESLint pass. The standard Turbopack build remains blocked in the managed Codex environment while binding an internal worker port, including after an elevated retry; the supplementary webpack production build passes. The provisional 17-second budget, 250-millisecond delay, maximum of two attempts and owner-approved independent cancellation strategy are unchanged.

| TMDB-003 acceptance criterion after B01 | Technical result | Evidence |
|---|---|---|
| AC01 — server-only boundary prevents client imports | Pass | Unchanged static marker test and controlled Next.js build rejection |
| AC02 — arbitrary upstream destinations are impossible | Pass | Unchanged fixed operation interface and URL/path tests |
| AC03 — missing credentials are sanitized | Pass | Existing missing-token test; no fetch occurs |
| AC04 — timeout, abort, retry, 429 and malformed responses are deterministic and safe | Pass | Negative/past/malformed `Retry-After`, pre-abort, overall-budget and existing lifecycle tests |
| AC05 — authorization values do not escape | Pass | Existing sensitive-looking transport failure and fixed error review |
| AC06 — no public route or visible behavior | Pass | Existing import/route/diff review and owner V07 |
| AC07 — tests, TypeScript, ESLint and standard production build | Partial pending owner revalidation | 113/113 tests, TypeScript, ESLint and supplementary webpack build pass; standard Turbopack build remains environment-blocked in Codex |
| AC08 — identical concurrent requests are deduplicated safely | Pass | Existing registry tests plus separate-client isolation coverage |
| AC09 — successful responses use TMDB-004 contracts | Pass | Existing validated details/credits, partial-data and identity tests |

**TMDB-003-B01 technical status: 8 Pass, 1 Partial, ready for owner revalidation.** AC04 is closed by the correction and regression coverage. Final 9/9 acceptance is not recorded until the owner reruns the standard Turbopack build for the corrected working tree. Previous owner-reported V01–V07 results remain historical evidence for the pre-correction implementation. Controlled live-smoke, identity migration, persistence and UI integration tests remain **Not Run**; licensing, attribution, caching, retention, deployment and public-endpoint abuse-control requirements remain unresolved.

### 6.13 TMDB-003-B01 owner revalidation and final acceptance — 2026-12-16

The product owner reported the following targeted local revalidation results from the corrected working tree. These results are distinct from the original owner validation in section 6.11 and the Codex-executed correction evidence in section 6.12.

| Revalidation ID | Owner-reported check | Result |
|---|---|---|
| RV01 | Repository status | PASS |
| RV02 | Automated regression suite — 113/113 tests, 8/8 files | PASS |
| RV03 | TypeScript | PASS |
| RV04 | ESLint | PASS |
| RV05 | Standard Turbopack production build | PASS |
| RV06 | Diff integrity | PASS |

Owner-reported observations: none.

The original negative `Retry-After` defect and the Codex environment-blocked Turbopack attempts remain preserved in sections 6.11 and 6.12 as historical evidence. Owner RV05 supplies successful standard-build evidence for the corrected working tree. The owner also approved `docs/tmdb/server-client.md`, the provisional 17-second overall operation budget and the independent cancellation strategy under which signal-bearing requests bypass in-flight deduplication. The budget remains subject to performance and UX evaluation during TMDB-006 and EP-02.

**TMDB-003-B01 status: Resolved — Verified.**

| TMDB-003 final acceptance criterion | Final result | Evidence |
|---|---|---|
| AC01 — server-only boundary prevents client imports | Pass | Static marker test and controlled Next.js build rejection |
| AC02 — arbitrary upstream destinations are impossible | Pass | Fixed operation interface, URL/path tests and implementation review |
| AC03 — missing credentials are sanitized | Pass | Missing-token test; no fetch occurs |
| AC04 — timeout, abort, retry, 429 and malformed responses are deterministic and safe | Pass | Corrected parser plus negative/past/malformed `Retry-After`, pre-abort, overall-budget and lifecycle tests |
| AC05 — authorization values do not escape | Pass | Synthetic sensitive-looking transport failure and fixed error review |
| AC06 — no public route or visible behavior | Pass | Import/route/diff review and owner V07 |
| AC07 — tests, TypeScript, ESLint and standard production build | Pass | Owner RV02–RV05 and Codex execution records |
| AC08 — identical concurrent requests are deduplicated safely | Pass | Registry cleanup, isolation, separate-client and cancellation tests |
| AC09 — successful responses use TMDB-004 contracts | Pass | Validated details/credits, partial-data and identity tests |

**Final TMDB-003 acceptance: 9/9 criteria passed. Status: Ready for Commit.**

This closure applies only to TMDB-003 and TMDB-003-B01. Controlled live-smoke, identity migration, persistence and UI integration tests remain **Not Run**. Licensing, attribution, caching, retention, deployment and public-endpoint abuse-control requirements remain unresolved future gates.

### 6.14 TMDB-005 implementation execution — 2026-12-16

TMDB-005 implements strict identity parsing, a validated explicit alias
registry, policy-neutral equivalence helpers, an injected composite resolver, a
server-only TMDB adapter, minimal snapshot/V2 schemas and pure migration
fixtures. Production aliases remain empty. No storage hydration, localStorage
write, UI provider or recommendation flow imports the new migration helpers.

| Check | Codex-executed result |
|---|---|
| Baseline before implementation | PASS — 113/113 tests, 8/8 files |
| Automated suite after implementation | PASS — 158/158 tests, 11/11 files |
| TypeScript | PASS — `pnpm exec tsc --noEmit` |
| ESLint | PASS — `pnpm lint` |
| Standard Turbopack production build | Blocked in Codex environment — internal CSS worker could not bind a port (`Operation not permitted`) |
| Supplementary webpack production build | PASS — `pnpm exec next build --webpack` |
| Diff whitespace | PASS — `git diff --check` plus explicit untracked-file check |
| Network isolation | PASS — default rejecting fetch guard retained; no live request |

| TMDB-005 acceptance criterion | Technical result | Evidence |
|---|---|---|
| AC01 — local IDs remain unchanged and resolvable | Pass | Exact ten-ID tests and local resolver path |
| AC02 — valid TMDB IDs use remote branch; malformed IDs are rejected | Pass | Strict parser and injected remote tests |
| AC03 — explicit aliases deduplicate and share membership | Pass | Synthetic registry, membership and first-record fixtures |
| AC04 — unknown IDs remain explicit and preserved | Pass | Unresolved resolver and migration fixtures |
| AC05 — collection conflicts retain existing invariants | Pass | Watched/watchlist/favorite normalization fixtures |
| AC06 — migration is pure, idempotent and non-destructive | Pass | Immutable input, repeated migration and explicit snapshot-conflict tests |
| AC07 — no production storage migration/write | Pass | Import/diff review; schemas and pure functions only |

**TMDB-005 implementation criteria: 7/7 passed. Delivery validation remains partial until the owner runs the standard Turbopack build locally; the supplementary webpack build passed.**

DATA-001 remains an intentionally unfixed finding outside this ticket:

- **Title:** Malformed library storage may be overwritten during hydration.
- **Severity:** Major — provisional.
- **Priority:** P1 — provisional.
- **Evidence:** Existing V1 hydration catches malformed structures, restores
  catalogue defaults and then persists the restored state.
- **TMDB-005 treatment:** Runtime-validated V2 schemas return explicit failures;
  migration remains pure and is not connected to production hydration.

Real alias evidence/population, browser persistence activation, rollback,
snapshot retention/pruning, quota behavior, live TMDB integration and UI
integration remain **Not Run** and require separate authorization.

### 6.15 TMDB-005 owner validation and final technical review — 2026-12-16

The product owner reported the following local validation results for the
TMDB-005 working tree. These results close the environment-blocked standard
Turbopack build recorded in section 6.14, but remain distinct from the
Codex-executed review evidence below.

| Validation ID | Owner-reported check | Result |
|---|---|---|
| V01 | Repository status | PASS |
| V02 | Automated regression suite — 158/158 tests, 11/11 files | PASS |
| V03 | TypeScript | PASS |
| V04 | ESLint | PASS |
| V05 | Standard Turbopack production build | PASS |
| V06 | Diff integrity | PASS |
| V07 | Local UI smoke test — 6/6 checks | PASS |

Owner-reported observations: none.

The owner approved D04: snapshot conflicts are handled conservatively. A
conflict stops migration without selecting or discarding a snapshot. The final
resolution policy remains deferred to EP-05.

Codex reran the automated suite (158/158), TypeScript, ESLint, `git diff
--check` and explicit whitespace checks for all intended untracked text files;
all passed. Direct implementation review identified two defects not exercised
by the current suite:

| Finding | Severity | Review evidence | Required correction |
|---|---|---|---|
| TMDB-005-B01 — already-aborted resolver calls can still access and resolve the local source | Medium | `createMovieResolver` does not inspect `input.signal.aborted` before candidate iteration. With `local-first` or a local requested source, an already-aborted call invokes `localSource.getMovieById` and may return `resolved` instead of `cancelled`. | Short-circuit an already-aborted request before source access and add source-spy tests for every ordering mode. Preserve the existing rule that a remote `cancelled` result stops fallback. |
| TMDB-005-B02 — unrelated supplied snapshot can be returned for another canonical movie | High | The standalone snapshot schema validates structural identity fields but cannot validate alias equivalence. Migration performs the required registry-aware check, while the resolver accepts a typed snapshot and returns it unchanged on failure without checking it against the requested canonical identity. | Add a shared registry-aware snapshot/canonical equivalence validator and require it at the resolver boundary. Return an explicit invalid-snapshot result or omit the snapshot; never associate unrelated metadata. Add direct resolver regression tests. |

TMDB-005-B02 is not a schema defect by itself: registry-free structural
validation correctly cannot establish cross-source equivalence. The defect is
the resolver path that consumes the snapshot without the required semantic
validation. No production UI currently imports this resolver, so no current
user data has been affected; both findings must be corrected before the
foundation is committed for future integration.

Additional focused coverage gaps:

- `requested-source-first` ordering has no direct automated test;
- local-missing to remote-success fallback is not tested through an alias;
- temporary remote failure to local fallback is not tested directly;
- the cancellation test asserts the result but does not spy on the local source
  to prove that fallback work stopped;
- resolver snapshot equivalence is not tested, although migration equivalence
  is covered.

The narrow numbered acceptance criteria remain supported as follows, but final
ticket acceptance is blocked by the cross-cutting resolver requirements above:

| TMDB-005 acceptance criterion | Final review status |
|---|---|
| AC01 — local IDs remain unchanged and resolvable | Pass |
| AC02 — valid TMDB IDs use the remote branch; malformed IDs are rejected | Pass; cancellation correction required separately by the resolver contract |
| AC03 — explicit aliases deduplicate and share membership | Pass |
| AC04 — unknown IDs remain explicit and preserved | Pass; unrelated-snapshot correction required separately |
| AC05 — collection conflicts retain existing invariants | Pass |
| AC06 — migration is pure, idempotent and non-destructive | Pass, including approved D04 conflict stop |
| AC07 — no production storage migration/write | Pass |

EP01-ID-001 through EP01-ID-012 retain their fixture-level Pass evidence from
section 6.4. ID-011 is not sufficient evidence for unrelated-snapshot rejection,
and the cancellation gap is outside the present ID table. Live TMDB, actual
persistence, real migration/rollback and future UI integration remain **Not
Run**.

**Final TMDB-005 review status: Changes Required.** Owner-local validation is
successful, but TMDB-005-B01 and TMDB-005-B02 block Ready for Commit.

### 6.16 TMDB-005 targeted corrections — 2026-12-16

TMDB-005-B01 and TMDB-005-B02 were corrected without production integration,
storage activation or policy expansion.

For B01, valid already-aborted requests now return `cancelled` before source
access. Cancellation is checked before each candidate and after each awaited
local or remote operation. Obsolete results are discarded and remote
cancellation stops fallback. Malformed request syntax retains precedence over
cancellation and still accesses neither source.

For B02, structural snapshot validation is followed by a shared client-safe,
registry-aware semantic validator. It verifies internal equivalence between the
snapshot canonical and metadata identities, then equivalence with the requested
canonical movie. Invalid snapshots are omitted and produce one safe typed
diagnostic without changing the independent resolution result:

- `invalid-snapshot-structure`;
- `snapshot-identity-mismatch`;
- `snapshot-request-mismatch`.

Migration reuses the same semantic validator. D04 conflict behavior and all
membership invariants remain unchanged.

Red/green evidence was observed directly. After adding focused tests and
correcting a test helper that had unintentionally supplied its default local
fixture, the uncorrected implementation produced 12 expected failures covering
pre-abort/during-await cancellation and invalid snapshot handling. The corrected
focused suite then passed. This is actual execution evidence, not retrospective
reasoning.

Added deterministic coverage includes:

- pre-aborted `local-first`, `remote-first` and both requested-source-first ID
  categories, with source spies;
- cancellation during local and remote awaits and between candidates;
- remote cancellation preventing local fallback;
- malformed-request precedence;
- exact and verified-alias snapshot preservation;
- structural, internal-identity, requested-movie and same-title-unverified
  snapshot rejection;
- invalid-snapshot diagnostics on successful and unresolved outcomes;
- input snapshot immutability and cancellation safety;
- both requested-source-first categories and registry ordering;
- local-missing to remote success and temporary-remote-failure to local fallback.

| Corrected-tree validation | Codex-executed result |
|---|---|
| Automated suite | PASS — 177/177 tests, 11/11 files |
| TypeScript | PASS — `pnpm exec tsc --noEmit` |
| ESLint | PASS — `pnpm lint` |
| Standard Turbopack build | Blocked by the previously documented Codex internal-worker port restriction (`Operation not permitted`) |
| Supplementary webpack build | PASS — `pnpm exec next build --webpack` |
| Diff and whitespace | PASS — `git diff --check` and explicit untracked-text checks |

The focused corrections preserve all seven TMDB-005 acceptance criteria. AC02
now includes cancellation precedence and obsolete-result rejection at the
resolver boundary. AC04/ID-011 now include registry-aware snapshot equivalence,
invalid snapshot omission and typed diagnostics. The other acceptance criteria
and EP01-ID fixture evidence remain unchanged.

The previous owner V01–V07 results remain historical evidence for the
pre-correction tree. TMDB-005-B01 and TMDB-005-B02 are **Resolved — Pending Owner
Revalidation**. DATA-001 remains open and deferred to EP-05. Live TMDB, actual
persistence, migration/rollback activation and future UI integration remain
**Not Run**.

### 6.17 TMDB-005 corrected-tree owner revalidation and final acceptance — 2026-12-16

The product owner reported the following targeted local revalidation results
from the corrected TMDB-005 working tree. These results are distinct from the
pre-correction owner validation in section 6.15 and the Codex-executed
red/green correction evidence in section 6.16.

| Revalidation ID | Owner-reported check | Result |
|---|---|---|
| RV01 | Repository status — 14 intended files | PASS |
| RV02 | Automated regression suite — 177/177 tests, 11/11 files | PASS |
| RV03 | TypeScript | PASS |
| RV04 | ESLint | PASS |
| RV05 | Standard Turbopack production build | PASS |
| RV06 | Diff integrity | PASS |

Owner-reported observations: none. Owner RV05 supplies successful standard
Turbopack evidence for the corrected tree. The original Codex environment-blocked
Turbopack execution remains preserved in sections 6.14 and 6.16 as historical
evidence. The previous 6/6 owner UI smoke result also remains preserved in
section 6.15 and was intentionally not repeated because B01 and B02 affect
foundation modules that have no production UI consumer.

Targeted final inspection confirmed both corrections:

- **TMDB-005-B01: Resolved — Verified.** Already-aborted valid requests access
  neither source; cancellation during awaited work discards obsolete results;
  cancellation between candidates or from the remote source prevents subsequent
  fallback. Malformed request validation retains its documented precedence.
- **TMDB-005-B02: Resolved — Verified.** Structurally invalid, internally
  inconsistent or requested-movie-mismatched snapshots are omitted with a safe
  typed diagnostic. The independent movie resolution path remains available.
  Exact and explicitly alias-equivalent snapshots remain valid.

The shared registry-aware snapshot validator is used by both the resolver and
the pure migration boundary. The four approved decisions remain respected:

- **D01 — Local ID Preferred:** retained as the future hybrid storage direction;
  current helpers remain policy-neutral and no production aliases or migration
  are activated.
- **D02 — Minimal Saved Snapshot:** the single localized snapshot remains limited
  to approved identity, nullable display metadata, locale/provenance and freshness
  fields.
- **D03 — Versioned Storage Migration:** only runtime contracts and pure
  transformations for the future V2 envelope exist; V1 preservation and actual
  migration/rollback remain deferred.
- **D04 — Conservative Snapshot Conflict Handling:** this decision concerns
  conflicting equivalent snapshots, not watched/watchlist normalization. A
  conflict returns an explicit `snapshot-conflict` failure, preserves the
  original inputs, exposes no partially migrated successful result and selects
  no winner. Definitive conflict resolution remains deferred to EP-05.

The 12 red-phase failures recorded in section 6.16 were observed against the
uncorrected implementation after the focused regression tests were added. The
same corresponding tests passed after correction and are included in the final
177/177 owner-validated baseline.

| TMDB-005 acceptance criterion | Final result |
|---|---|
| AC01 — local IDs remain unchanged and resolvable | PASS |
| AC02 — valid TMDB IDs use the remote branch; malformed IDs and cancellation are handled safely | PASS |
| AC03 — explicit aliases deduplicate and share membership | PASS |
| AC04 — unknown IDs remain explicit; unrelated snapshots are never associated | PASS |
| AC05 — collection conflicts retain existing invariants | PASS |
| AC06 — migration is pure, idempotent and non-destructive, including D04 conflict stop | PASS |
| AC07 — no production storage migration or write is activated | PASS |

**Final TMDB-005 acceptance: 7/7 criteria passed.** EP01-ID-001 through
EP01-ID-012 retain fixture-level **PASS** evidence. D01–D04 are approved and
respected. **TMDB-005 status: Ready for Commit.**

This closure does not claim production persistence, real-data migration,
rollback execution, live TMDB integration or future UI integration; those remain
**Not Run**. Production alias evidence/population, snapshot retention/pruning,
quota behavior and related activation policies remain deferred. DATA-001 remains
open and deferred to EP-05.

### 6.18 TMDB-006 offline live-smoke harness implementation — 2026-12-16

TMDB-006 adds an explicitly opt-in, server-only integration harness for the
owner-approved future Interstellar (`157336`) Details/Credits requests in
`en-US` and `fr-FR`. No live request was made during implementation. Real
execution remains gated on current terms/security verification and separate
owner authorization.

The command `pnpm test:tmdb:live` uses a dedicated Vitest configuration and is
excluded from `pnpm test:run`. Execution additionally requires
`POPPI_TMDB_LIVE_SMOKE=1` and a non-empty server-side
`TMDB_READ_ACCESS_TOKEN`. The disabled path reads no credential and performs
zero requests. The enabled missing-configuration path performs zero requests
and returns a sanitized failure.

The four fixed operations execute sequentially. Details reuse the existing
TMDB-003 client through the TMDB-005 server resolver adapter; Credits use the
same client. One counting transport records actual attempts across internal
retries and prevents a ninth attempt. The harness adds no retry behavior and
stops on authentication failure, rate limiting, cancellation, invalid response,
identity mismatch or budget exhaustion. Reports contain only allowlisted status,
identity and metadata-presence information; real payloads are transient and are
never printed or saved.

Deterministic offline tests cover disabled and missing-credential paths, the
fixed four-operation order, locale/movie/endpoint restrictions, four nominal
attempts, eight retry attempts, ninth-attempt prevention, lack of a second retry
layer, authentication/rate-limit early stop, cancellation, valid missing
metadata, schema/identity failures, resolver request count and output
sanitization. Synthetic credentials and fixtures contain no confidential data.

| TMDB-006 acceptance criterion | Offline implementation status | Evidence |
|---|---|---|
| AC01 — explicit opt-in and server-side credential are both required | PASS | Disabled/missing-configuration source-spy tests |
| AC02 — default deterministic suite never calls TMDB | PASS | Live-directory exclusion plus rejecting default fetch guard |
| AC03 — approved EN/FR Details and Credits map to Poppi contracts | Pending live execution | Synthetic four-operation tests pass, but real upstream compatibility is Not Run |
| AC04 — invalid credentials/configuration fail safely | PASS — offline only | Synthetic 401 and missing-credential tests with sanitized categories |
| AC05 — no payload, credential or header is persisted/reported | Pending final post-smoke review | Offline allowlist tests pass; live exposure/artifact review is Not Run |
| AC06 — no UI, storage or public endpoint change | PASS | Import/route/diff review |
| AC07 — technical checks pass | Corrected-tree offline validation PASS; final post-smoke validation pending | Codex deterministic checks plus owner-reported RV02–RV06, including the standard local Turbopack build |

| Live test ID | Status after offline harness implementation |
|---|---|
| EP01-LIVE-001 — default suite without opt-in | PASS — deterministic exclusion/network guard |
| EP01-LIVE-002 — authorized EN Details/Credits smoke | Not Run — awaiting authorization |
| EP01-LIVE-003 — authorized FR Details/Credits smoke | Not Run — awaiting authorization |
| EP01-LIVE-004 — invalid/missing configuration | PASS — synthetic offline coverage; no invalid live credential sent |
| EP01-LIVE-005 — post-smoke working-tree review | Not Run — no live smoke executed; implementation diff review pending |

Codex-executed implementation validation:

| Check | Result |
|---|---|
| Baseline before implementation | PASS — 177/177 tests, 11/11 files |
| Deterministic suite after implementation | PASS — 190/190 tests, 12/12 files |
| TypeScript | PASS — `pnpm exec tsc --noEmit` |
| ESLint | PASS — `pnpm lint` |
| Disabled live-command path | PASS — sanitized `SKIPPED`, zero attempts |
| Enabled missing-credential path | PASS — sanitized `FAIL`, zero attempts and non-success exit |
| Standard Turbopack build | Blocked by the previously documented Codex internal-worker port restriction (`Operation not permitted`) |
| Supplementary webpack build | PASS — `pnpm exec next build --webpack` |
| Diff and whitespace | PASS — `git diff --check`, explicit untracked-text checks and sensitive-artifact review |

The owner subsequently reported V01–V06 PASS, including a successful standard
Turbopack build, for the pre-correction offline harness. This owner evidence is
distinct from the historical Codex environment-blocked Turbopack result above.
At that stage, corrected-tree owner revalidation and final post-smoke validation
remained outstanding; corrected-tree closure evidence is recorded in section
6.20, while final post-smoke validation remains outstanding.

The implementation does not complete EP-01. DATA-001 remains open and deferred
to EP-05. Live upstream compatibility, current licensing/attribution terms,
caching/retention, production abuse controls, persistence and UI integration
remain unresolved or **Not Run**.

### 6.19 TMDB-006 targeted pre-live security corrections — 2026-12-17

The pre-live security review identified two defects before any credential setup
or live execution:

- **TMDB-006-B01 (Medium/P1):** the live test inherited Vitest's five-second
  timeout, which was incompatible with four sequential operations using the
  approved 17-second per-operation budget.
- **TMDB-006-B02 (Low/P1):** AC03 and AC05 were recorded as passed before their
  required live and post-smoke evidence, while AC07 did not yet reflect the
  owner's successful offline standard build.

B01 is corrected with a 75-second harness AbortController deadline, a 90-second
outer Vitest timeout and explicit `retry: 0`. The existing eight-second attempt
timeout, 17-second operation budget, retry policy and eight-attempt network cap
are unchanged. Harness cancellation reaches Details, Credits, active transport
and retry delays, prevents subsequent operations, returns only sanitized status
and always removes its timer and caller-abort listener.

Deterministic regression coverage verifies deadline compatibility, active
operation cancellation, retry-delay cancellation, attempt-count preservation,
zero Vitest retry configuration and cleanup after success, failure and
cancellation. A further SEC-05 test passes a synthetic exception containing
credential, Authorization, response-body and stack markers through the client
and final report formatter; none appear in output. Full subprocess-level Vitest
reporter capture remains a future defense-in-depth test, not evidence of a known
leak.

B02 is corrected in the acceptance table above. At the time of this correction,
TMDB-006-B01 and TMDB-006-B02 were **Corrected — Pending Owner Revalidation**,
not Resolved — Verified.
EP01-LIVE-002, EP01-LIVE-003 and EP01-LIVE-005 remain **Not Run**. No live
request, credential access, persistent configuration or EP-02 work occurred.

| Corrected-tree validation | Result |
|---|---|
| Deterministic suite | PASS — 197/197 tests, 12/12 files (Codex-executed) |
| TypeScript | PASS — `pnpm exec tsc --noEmit` (Codex-executed) |
| ESLint | PASS — `pnpm lint` (Codex-executed) |
| Standard Turbopack build | Environment-blocked in Codex by the documented internal-worker port restriction (`Operation not permitted`); corrected-tree owner revalidation pending |
| Supplementary webpack build | PASS — `pnpm exec next build --webpack` (Codex-executed; not equivalent to the standard build) |
| Diff and untracked whitespace | PASS — `git diff --check` and explicit untracked-text checks (Codex-executed) |

### 6.20 TMDB-006 corrected-tree owner revalidation and security confirmation — 2026-12-17

The owner subsequently completed targeted local revalidation of the corrected
working tree. These results are owner-provided evidence and are distinct from
Codex-executed checks:

| Owner revalidation | Result |
|---|---|
| RV01 — working-tree integrity | PASS — exactly nine intended TMDB-006 files |
| RV02 — deterministic regression suite | PASS — 197/197 tests across 12 files |
| RV03 — TypeScript | PASS |
| RV04 — ESLint | PASS |
| RV05 — standard local Turbopack production build | PASS |
| RV06 — diff integrity | PASS |

Targeted technical confirmation found no blocking issue. **TMDB-006-B01 is
Resolved — Verified**: the 75-second harness deadline, 90-second outer Vitest
timeout, zero Vitest retries, unchanged eight-attempt request cap, propagated
cancellation and cleanup paths are protected by deterministic regression tests.
**TMDB-006-B02 is Resolved — Verified**: offline evidence and pending live gates
are now distinguished accurately.

The consolidated security status is:

| Security review item | Status |
|---|---|
| SEC-01 — execution isolation | PASS — offline deterministic evidence |
| SEC-02 — credential security | PASS — offline implementation and review evidence |
| SEC-03 — transport restrictions | PASS — fixed-scope offline implementation and tests |
| SEC-04 — request budget | PASS — eight-attempt cap, no runner retry and cancellation regression coverage |
| SEC-05 — output and artifact safety | PASS — synthetic sensitive-exception coverage, with full subprocess-level Vitest reporter capture retained as a residual defense-in-depth limitation |
| SEC-06 — local configuration and Git protection | PASS — ignored configuration review and documented ephemeral masked zsh procedure |

Current acceptance remains deliberately split: AC01, AC02, AC04, AC06 and the
corrected-tree offline portion of AC07 are **PASS**; AC03 remains **Pending live
execution**; AC05 remains **Pending final post-smoke exposure and artifact
review**; and AC07 still requires final post-smoke validation. EP01-LIVE-002,
EP01-LIVE-003 and EP01-LIVE-005 remain **Not Run**. This confirmation does not
mark TMDB-006 or EP-01 delivered. At that confirmation point, licensing
clearance and explicit owner authorization remained mandatory before credential
setup or live execution; the subsequent owner reassessment is recorded below.

### 6.21 PSU-002 licensing reassessment and roadmap resumption — 2026-12-18

Based on additional owner-supplied TMDB staff guidance, the owner removed the
internal blanket licensing hold for Poppi's current non-commercial portfolio
scope and restored the sequential integration roadmap. The referenced
discussions were not independently accessed or verified during PSU-002; they are
supporting guidance for the owner's interpretation, not a formal terms amendment
or project-specific approval.

TMDB-006 is now **Technically Ready — Pre-live Closure Pending**. The previously
recorded 197/197 deterministic tests, 6/6 owner revalidation, resolved B01/B02
and SEC-01–SEC-06 results remain unchanged. DOC-03 and DOC-04 must close before
execution, and separate owner authorization remains mandatory. AC03 remains
pending live execution, AC05 remains pending post-smoke exposure/artifact review
and final post-smoke validation remains outstanding. EP01-LIVE-002,
EP01-LIVE-003 and EP01-LIVE-005 remain **Not Run**. Neither TMDB-006 nor EP-01
is delivered.

Product Strategy v1.2 retires the temporary offline EP-02 dependency exception
as the active approach while preserving its historical rationale and approved
planning evidence. EP-02 implementation resumes only after TMDB-006 and EP-01
close.

### 6.22 TMDB-006 final pre-live documentation closure — 2026-12-18

DOC-03 was validated with synthetic credentials and a harmless local command
substitute in isolated managed zsh/PTY sessions. Successful input, empty input,
EOF cancellation, non-zero command exit, SIGINT during input, SIGINT during the
substituted command and SIGTERM during execution were exercised. The original
combined cleanup/signal trap did not terminate after SIGINT during input; the
documented procedure was corrected to use terminating signal traps and a
separate EXIT cleanup trap. The corrected scenarios preserved command/signal
status, removed temporary variables and did not expose the synthetic token.

DOC-04 is closed as a documentation gate. Existing deterministic coverage proves
that synthetic sensitive exception markers do not escape the client/reporting
allowlist, while full subprocess-level Vitest reporter capture remains explicitly
unexercised as a residual defense-in-depth limitation. A complete terminal,
artifact, generated-file and Git exposure review remains mandatory after the
authorized smoke execution.

TMDB-006 is **Technically Ready — Awaiting Explicit Owner Live Authorization**.
Previously recorded evidence remains 197/197 deterministic tests across 12 files,
6/6 owner revalidation and a successful owner-local standard Turbopack build;
these checks were not rerun for this documentation-only closure. AC03 remains
**Pending live execution**. AC05 remains **Pending final post-smoke exposure and
artifact review**. AC07 has passed offline corrected-tree validation but requires
final post-smoke validation. EP01-LIVE-002, EP01-LIVE-003 and EP01-LIVE-005 remain
**Not Run**. Neither TMDB-006 nor EP-01 is delivered. DATA-001 remains open and
deferred to EP-05; licensing, attribution, retention and release obligations
continue.

### 6.23 TMDB-006 authorized live smoke and post-smoke validation — 2026-12-18

The owner explicitly authorized and executed the fixed-scope TMDB-006 smoke
locally on macOS. Owner-provided evidence records an overall PASS, exit code 0,
1/1 Vitest file and test passing, and 4 actual HTTP attempts within the approved
maximum of 8. The scope remained Interstellar (`157336`), Details and Credits,
for `en-US` and `fr-FR`, with no real payload retention. The owner-reported
634 ms test duration and 967 ms total duration are execution evidence, not a
performance benchmark.

The owner screenshot directly shows successful French Details and Credits
schema validation, mapping and identity consistency, including sanitized
metadata-presence indicators for details, directors, cast and cast members
without portraits. English operation success is supported by the overall PASS;
its individual entries were outside the visible screenshot. No additional live
evidence is inferred.

Codex performed a post-smoke filename/metadata and Git review without reading
credentials, raw payloads, private shell history or the owner's complete terminal
session. The repository was clean at `266347b`, synchronized with locally known
`origin/main`, and contained no untracked response dump, live fixture, snapshot,
smoke artifact, credential-related file or leftover DOC-03 wrapper. Environment
filenames remain ignored. The ordinary ignored Next.js development log was not
inspected and is not treated as smoke evidence. The owner separately reported
successful parent-shell credential cleanup and an empty post-run
`git status --short`.

New Codex-executed offline validation passed 197/197 deterministic tests across
12 files, TypeScript and ESLint. The standard Turbopack build was blocked in the
managed environment while an internal worker attempted to bind a port
(`Operation not permitted`), consistent with historical environment evidence.
A supplemental webpack production build passed and is not presented as
equivalent to the standard build. The previously recorded owner-local standard
Turbopack build remains historical pre-smoke evidence.

| Criterion / case | Post-smoke status | Evidence / remaining gate |
|---|---|---|
| AC01 — explicit opt-in and server-side credential are both required | PASS | Deterministic isolation/configuration coverage plus bounded owner-authorized invocation |
| AC02 — default deterministic suite never calls TMDB | PASS | Live-directory exclusion and rejecting default fetch guard; 197/197 deterministic tests pass |
| AC03 — approved EN/FR Details and Credits map to Poppi contracts | PASS | Owner-authorized overall live PASS; direct screenshot evidence for French operations and overall-result evidence for English |
| AC04 — invalid credentials/configuration fail safely | PASS | Synthetic offline missing-configuration and authentication-failure coverage |
| AC05 — no payload, credential or header is persisted/reported | PASS | Repository/artifact and synthetic sanitization evidence pass; owner confirmed complete terminal output contained no credential, authorization header, raw payload or sensitive information; reporter-capture limitation remains non-blocking |
| AC06 — no UI, storage or public endpoint change | PASS | Repository, route and diff review |
| AC07 — technical checks pass | PASS | Codex tests, TypeScript, ESLint and supplemental webpack build pass; owner-local standard Turbopack build and repository-integrity checks pass; historical managed-environment block retained |
| EP01-LIVE-002 — authorized EN Details/Credits smoke | PASS | Owner-provided overall live PASS and final confirmation that both English operations passed |
| EP01-LIVE-003 — authorized FR Details/Credits smoke | PASS | Owner screenshot directly shows successful French Details and Credits operations |
| EP01-LIVE-005 — post-smoke working-tree review | PASS | Owner and Codex Git/artifact evidence pass; owner confirmed complete terminal-output review |

Final owner validation V01–V03 passed with no observations: complete terminal
output review, standard local Turbopack production build and repository
integrity. These are owner-executed checks and remain distinct from the
Codex-executed offline checks above. All seven TMDB-006 acceptance criteria are
PASS. **TMDB-006 is Delivered. EP-01 — Technical Foundations is Delivered with
six of six tickets complete. EP-02 — Movie Details & Cast is ready for detailed
implementation planning.** DATA-001 remains open and deferred to EP-05.
Attribution, licensing, caching/retention, release, the narrow compatibility
scope and the documented SEC-05 residual limitation remain applicable. EP-01
delivery does not establish production release readiness.

## 7. High-level subsequent Epic coverage

### EP-02 — Movie Details & Cast

- Local and remote IDs resolve through the same route without duplicate state.
- Hybrid, Poster Only and neutral Movie Details artwork cases cover AC-02–AC-06;
  Home Cinematic artwork remains outside EP-02.
- Optional metadata, long title/directors, rating attribution, missing synopsis/cast and neutral portraits cover AC-07–AC-11.
- Details, credits and image failures are isolated and recoverable.
- Home/Poppi/Search/Watched/To Watch navigation origins remain intact.
- EN/FR, keyboard, touch, reduced motion and responsive matrix pass.

#### EP-02 targeted ticket validation plan — 2026-12-18

This plan reuses EP-01 contracts, resolver and server-only transport. Default
tests use synthetic fixtures and injected sources. No EP-02 test authorizes a
live request, real alias, captured payload or remote personal-library write.

| Ticket | Required deterministic evidence | Required owner/manual evidence | Exit criteria |
|---|---|---|---|
| TMDB-007 — Dynamic Movie Details Integration | PASS (Codex, B01-corrected offline tree): encoded/canonical route-boundary decoding; local/direct-TMDB/invalid identity matrix; allowlisted EN/FR locale parser/cookie serialization; details success/not-found/configuration/temporary/cancelled mapping; credits-independent success/empty/failure; empty Cast with directors preserved; callable Credits boundary; fail-closed controlled opt-in/scope; retry accounting; concurrent process-wide eight-attempt exhaustion across independent clients; no-network default; remote personal-action write gate. 228/228 tests across 16 files. | PASS (owner): initial UI/regression QA 22/22; corrected-tree RV01–RV06 6/6, including the standard Turbopack build and 28-path integrity; second controlled session English 9/9, French 10/10, image rendering PASS and four observed API attempts; CL01–CL05 post-live closure PASS. The first controlled session remains historical failure evidence: English displayed Not Found, the expected attempt log was absent, the actual HTTP-attempt count was not independently established, and French/images were Not Run in that session. | **Delivered.** Ticket-level acceptance criteria PASS. TMDB-007-B01 and F01 are Resolved — Verified. Local behavior and source-aware navigation remain preserved; remote resolution uses the server-only boundary without public proxy, title merge, raw error leak or unsupported save. The eight-attempt safeguard is single-process/local-only, not production abuse protection. Historical managed-environment Turbopack blockage and supplemental webpack evidence remain distinct from the successful corrected owner-local standard build. |
| TMDB-008 — Movie Details Redesign | PASS: owner FV01 243/243 across 18 files; FV02 TypeScript; FV03 ESLint; FV04 standard owner-local Turbopack build; FV05 repository integrity with 19 intended paths. Codex deterministic and supplemental evidence remains separately recorded below. | Owner Design Fidelity PASS for all four artwork states; DR01–DR13 13/13 PASS; RA01–RA10, RA13 and RA14 PASS; RA11 FAIL; RA12 Blocked; FV06/FV08 keyboard navigation FAIL; FV07/FV09 focus visibility Blocked. RA07–RA09 passed on Samsung Galaxy S21+. | **Delivered with Documented Accessibility Exception (owner accepted 2026-12-22).** AC-02–AC-10 and applicable AC-11/AC-22/AC-25/AC-27 pass. AC-26 remains unresolved, ENV-001 remains Open — Deferred, and accessibility revalidation remains mandatory before public portfolio release. |
| TMDB-009 — Dynamic & Resilient Cast | Complete/empty/failed credits; ordered cast; multiple directors; missing portrait/character; local-cast compatibility; Details/Cast identity-locale-origin round trip | Validate approved DD-007 skeleton, section error, targeted retry and empty-cast behavior; verify preview and full Cast in both locales and narrow widths | AC-08 and AC-11 pass; credits failure never discards valid details; navigation context remains intact |
| TMDB-010 — Integration QA | Full local/TMDB and independent-resource regression matrix; origin-navigation flows; locale race; personal-state invariants; remote save gate; secret/bundle assertions | Product/Design and real-device QA; bottom-nav clearance, accessibility and final regression review | Applicable AC and architecture gates pass; no Critical/High defect; technical checks pass; unresolved release obligations remain recorded |

Focused EP-02 cases:

| ID | Scenario | Expected | Related criteria | Initial status |
|---|---|---|---|---|
| EP02-DATA-001 | Existing local ID opens | Local adapter result and current personal/navigation behavior remain intact | A03, A06, AC-23, AC-30 | Fixture PASS; owner local UI regression PASS |
| EP02-DATA-002 | Direct valid `tmdb:{id}` opens | Server-only resolver returns validated localized details; no public endpoint or browser credential path | A01, A02, A06, AC-22 | PASS: B01 regression proves the exact encoded owner URL and canonical form reach `tmdb:157336`; owner-controlled English and French Details/Credits passed live |
| EP02-DATA-003 | Malformed, not-found and temporarily unavailable identity | Distinct sanitized state; navigation remains usable; retry only where recoverable | A02, A06, AC-29 | PASS at fixture/route level: malformed encoding is invalid, unknown local is Not Found, and remote configuration/temporary failures are not Not Found; live validation covered successful remote resolution, not every failure variant |
| EP02-DATA-004 | Details succeeds and credits fails | Details and personal navigation remain usable; localized Cast error retries credits only | A06, AC-11, DD-007 | Corrected fixture PASS: failure remains distinct; retry empty-Cast/director preservation passes; owner pre-correction localized/error-state UI PASS; live retry Not Run |
| EP02-DATA-005 | Locale changes during resolution | Only the latest allowlisted locale renders; identity/personal state is unchanged | A09, AC-22, AC-23 | Allowlist/persistence fixture PASS; owner localization QA and sequential live EN/FR PASS; live in-flight race remains Not Run and F03 deferred |
| EP02-DATA-006 | Details route loading | Hierarchy-matched stable skeleton, accessible localized announcement and no nonessential reduced-motion animation | AC-25–AC-27, DD-005 | Implementation review PASS; owner visual/a11y PASS |
| EP02-ART-001 | Backdrop and poster available | Hybrid hero and secondary poster render independently without distortion | A06, A07, AC-02 | Automated/desktop harness PASS; owner design fidelity PASS |
| EP02-ART-002 | Poster missing | Hero remains; metadata expands; no empty miniature | A06, A07, AC-03 | Automated/desktop harness PASS; owner design fidelity PASS |
| EP02-ART-003 | Backdrop missing, poster available | Poster Only uses one centered foreground poster without decorative treatment | A06, A07, AC-04, DD-012 | Automated/desktop harness PASS; owner design fidelity PASS |
| EP02-ART-004 | No usable artwork or image request fails | Neutral stable fallback; no broken UI or retry loop | A06, A07, AC-05, AC-06 | Automated transition and offline harness PASS; owner design fidelity/resilience PASS |
| EP02-META-001 | Optional and long metadata | Missing values/separators omit cleanly; long values wrap at supported widths | A06, AC-07, AC-08 | Automated omission and Codex overflow matrix PASS; owner DR01–DR13 aggregate PASS |
| EP02-META-002 | TMDB rated, zero-vote and local IMDb records | One locale-aware decimal, correct visible source, localized unrated state and no IMDb/TMDB confusion | A06, AC-09, AC-10, DD-008A | Automated source/locale/unrated PASS; owner DR01–DR13 aggregate PASS |
| EP02-META-003 | French synopsis fallback | Requested text wins; English fallback has explicit disclosure; neither available uses localized missing copy | A09, AC-11, AC-22, DD-008B | Automated request/no-request/failure/disclosure PASS; owner DR01–DR13 aggregate PASS |
| EP02-CAST-001 | Complete credits with multiple directors | All directors and ordered preview/full cast render | A06, AC-08, AC-11 | Not Run |
| EP02-CAST-002 | Missing portrait or character | Actor remains with neutral avatar; absent character leaves no blank row | A06, AC-11 | Not Run |
| EP02-CAST-003 | Empty or failed credits | Successful empty cast hides preview; failure shows localized section error and remains distinct | A06, AC-11, DD-007 | Not Run |
| EP02-NAV-001 | Source → Details → Cast → Details → source | Explicit Home/Search/Poppi/Watched/To Watch origin survives; prior source state remains intact | A03, AC-23, AC-25, AC-26 | Owner navigation QA PASS for current local flows; remote Cast round trip remains Not Run until TMDB-009 |
| EP02-STATE-001 | Local watched/bookmark action | Existing V1 state and invariants persist unchanged | A03–A05, AC-30 | Automated regression PASS; owner personal-library QA PASS |
| EP02-STATE-002 | Remote watched/bookmark action | Controls are hidden and direct action invocation cannot create unsupported V1 ID/snapshot state | A03–A05, AC-30, DD-009 | PASS for TMDB-007 scope: fixture write gate PASS and owner live screenshots confirm controls absent; remote persistence remains deferred to EP-05 |

TMDB-008 Visual QA Refinement records DQ-01 and DQ-03 as **Resolved — Verified**.
DQ-02 is **Superseded by DD-012 (Approved — Verified)** after the first
owner revalidation approved its border removal but found the decorative layer
too subtle. Refinement 02 increased the perceptible poster-derived color halo,
scale and blur. Refinement 03 retains that approved intensity and replaces the
default radial geometry—which remained partially opaque at the parent clipping
boundary—with an explicitly sized, progressively fading ellipse that reaches
transparency before every edge. The foreground poster and backdrop-failed
transition remain unchanged. The previously approved composition, typography,
artwork proportions, metadata hierarchy and responsive layout remain unchanged.
After three refinements, DD-012 removes the decorative Ambient treatment in
favor of the unchanged sharp poster centered directly over the global
background. The visual harness now calls this state Poster Only. The internal
`ambient` configuration identifier is retained only for compatibility with the
existing deterministic state transition. Deterministic image-failure coverage
continues to exercise the same Poster Only, backdrop-only and opaque
missing-artwork end states.

ENV-002 is **Resolved — Verified for the tested physical-device environment**.
During TMDB-008 device QA, Next.js reported that a request for the development
HMR resource was blocked from `192.168.1.38`. The installed Next.js guidance
identifies `allowedDevOrigins` as the narrowly scoped control for additional
development hosts, so `next.config.ts` now allowlists only that exact LAN
hostname. No wildcard, scheme, port or production request allowance was added;
the existing TMDB image-origin restrictions remain unchanged. Owner physical-
device QA passed after the correction. This verifies the tested LAN setup only;
it does not prove that the origin block explained every historical mobile-access
symptom. The literal private IP is machine/network-specific and should be
revalidated or moved to ignored local configuration if the shared repository
must support different developer LAN addresses.

TD-01 records the owner's approved Option A: retain this narrowly scoped,
machine-specific allowance temporarily. Moving it to ignored local development
configuration remains deferred technical debt.

#### TMDB-008 final owner QA and accessibility investigation — 2026-12-22

- **Design Fidelity:** Hybrid, Backdrop Only, Poster Only and Missing Artwork
  approved. DQ-01 and DQ-03 approved. DD-012 approved; DQ-02 superseded.
- **Design Resilience:** DR01–DR13, 13/13 PASS; no observations.
- **Responsive & Accessibility (owner):** RA01–RA06 PASS; RA07–RA09 PASS on a
  physical Samsung Galaxy S21+; RA10 PASS; RA11 FAIL; RA12 Blocked; RA13 PASS;
  RA14 PASS. Focus indicators were visible only on some buttons after pointer
  interaction. These owner results remain authoritative and are not converted
  by later automated or Codex runtime evidence.
- **Codex offline Chromium investigation:** from a fresh page, Tab reached the
  language selector and primary CTA with a visible 2 px white outline. In the
  Movie Details harness, Tab and Shift+Tab followed the logical order through
  the real watched, bookmark and bottom-navigation controls; Space/Enter toggled
  both personal actions, Enter activated navigation, and no trap was observed.
  The real Credits retry button received the same visible keyboard focus; it was
  not activated because the harness uses the production server action and this
  review prohibited live requests. Harness-only fixture selection was excluded
  from application-control conclusions. The loading skeleton retains
  `motion-reduce:animate-none`; owner reduced-motion evidence remains separate.
- **Conclusion:** no TMDB-008 application focus defect was reproduced in the
  available Chromium runtime. No environmental root cause is inferred. ENV-001
  remains **Open — Deferred**; RA11 remains FAIL and RA12 remains Blocked. AC-26
  is unresolved and is an explicit delivery exception subject to owner
  acceptance before commit and mandatory revalidation before public release.
- **Production harness check:** the supplemental webpack production build lists
  `/dev/movie-details` as a dynamic route, but requesting it rendered only the
  Not Found payload and exposed no synthetic fixture labels or movie content.
  The streamed response used HTTP 200 rather than a transport-level 404; this is
  temporarily accepted under owner-approved TD-02 Option A. Effective production
  exclusion or removal of the QA harness is an EP-08 release obligation and has
  not been implemented.
- **Codex final technical validation:** deterministic tests PASS, 243/243 across
  18 files; TypeScript PASS; ESLint PASS; `git diff --check` and explicit
  untracked-text whitespace checks PASS. The standard Turbopack build remains
  blocked in the managed environment because its CSS worker cannot bind a local
  port (`EPERM`); this is environment evidence, not an application failure. A
  supplemental webpack production build PASS is recorded separately and is not
  represented as equivalent to an owner-local standard Turbopack build.

#### TMDB-008 final owner validation and delivery exception — 2026-12-22

- FV01 — Automated Tests: **PASS**, 243/243 across 18 files.
- FV02 — TypeScript: **PASS**.
- FV03 — ESLint: **PASS**.
- FV04 — Standard owner-local Turbopack Build: **PASS**.
- FV05 — Repository Integrity: **PASS**, 19 intended paths.
- FV06 — Chrome Keyboard Navigation: **FAIL**.
- FV07 — Chrome Focus Visibility: **Blocked**.
- FV08 — Safari Keyboard Navigation: **FAIL**.
- FV09 — Safari Focus Visibility: **Blocked**.
- Owner observations: none.

The owner evidence above is preserved separately from the successful Codex
offline Chromium investigation. It does not convert RA11, FV06 or FV08 to PASS,
and it does not unblock RA12, FV07 or FV09. ENV-001 remains Open — Deferred and
AC-26 remains unresolved. On 2026-12-22, the owner explicitly accepted delivery:

> J'accepte explicitement la livraison de TMDB-008 avec l'exception
> d'accessibilité AC-26 documentée, le maintien d'ENV-001 ouvert et l'obligation
> de revalidation avant publication publique.

TMDB-008 is therefore **Delivered with Documented Accessibility Exception**.
ENV-001 remains Open — Deferred and accessibility revalidation remains mandatory
before public portfolio release. This status does not complete EP-02 or establish
production-release readiness.

TMDB-007 is **Delivered** and is the first owner-visible EP-02 result. All
ticket-level acceptance criteria are PASS: existing local IDs remain compatible;
valid remote IDs resolve server-side in the allowlisted locale; malformed and
typed failures remain sanitized and distinct; local/remote identities are not
title-merged; Credits failure preserves Details; stale results are not rendered;
remote personal actions are absent and rejected at the action boundary;
source-aware Back behavior remains intact; and default tests remain offline.

TMDB-007-B01 is **Resolved — Verified**. The first live session's Not Found
failure and absent controlled-attempt log remain historical evidence without an
inferred HTTP-attempt count. Offline Next.js production reproduction established
the encoded-route cause and correction. Corrected owner revalidation passed 6/6;
the second authorized session passed English 9/9, French 10/10 and image
rendering with four observed API attempts, followed by CL01–CL05 PASS. Owner
evidence and Codex offline evidence remain explicitly distinct.

F01 is resolved and verified. F02 validates only the supported single-process
local budget and is not production abuse protection. F03, F04 and F05 remain
deferred as documented; DATA-001 remains open for EP-05. Live evidence is narrow
to Interstellar Details/Credits in EN/FR. Attribution, licensing, retention,
production security and cache/release obligations remain open, and successful
owner cache cleanup cannot prove deletion of every transient browser or
infrastructure copy.

The approved sequential order remains TMDB-007 → TMDB-008 → TMDB-009 →
TMDB-010. TMDB-008 is Delivered with Documented Accessibility Exception;
TMDB-009 and TMDB-010 remain pending, EP-02 remains In Progress, and TMDB-010 remains
the EP-02 closure gate. TMDB-007 delivery therefore does not deliver EP-02 or
establish production-release readiness. Any future live review still requires
separate explicit authorization and a bounded request plan.

### EP-03 — Where to Watch

- Grouping/deduplication covers AC-12–AC-16.
- Region change race tests cover AC-17 and A10.
- Loading/empty/error/retry cover AC-18–AC-21 and A11.
- Provider failure never blocks details or personal actions.
- External links are HTTPS/approved and attribution is visible.

### EP-04 — Movie Search

- No request for empty or one-character query; 350 ms debounce.
- Latest query/locale wins despite out-of-order responses.
- Abort, pagination, deduplication and later-page failure behavior.
- Initial, loading, empty and error states are distinct and announced appropriately.
- Search state navigation behavior remains unchanged.

### EP-05 — Personal Movie Library

- Existing storage migrates non-destructively.
- Remote movie remains visible after reload and failed refresh.
- Alias-equivalent movies appear once.
- Watched/favorite/watchlist invariants remain intact.
- Quota/malformed/write failures do not falsely report successful persistence.
- Remote saving remains unavailable until all release-blocking persistence cases pass.

### EP-06 — Home & Onboarding

- Today's Movie artwork/reason is grounded and resilient.
- Existing onboarding taste IDs survive migration.
- Remote onboarding search, if approved, preserves selection order and locale behavior.
- First-load image performance is measured on physical devices; POP-004 is not considered resolved by the background-only optimization.

### EP-07 — Poppi Recommendations

- Watched/session exclusions and all explicit hard constraints remain enforced.
- Explicit change of mind replaces direction; refinement preserves compatible context.
- No unrequested criteria are inserted.
- Objective constraints are recommended only with sufficient metadata evidence.
- Subjective explanations use curated evidence, not fabricated TMDB properties.
- No-match behavior never falls back to violating candidates.

### EP-08 — Integration & Release

- Full AC-01–AC-30 and A01–A16 traceability.
- Security review, rate-limit/load behavior, cache isolation, bundle secret scan.
- EN/FR Product/Design QA at supported widths and real devices.
- Accessibility: keyboard, screen-reader semantics, focus, contrast, zoom, touch targets, reduced motion.
- Performance: image bytes, LCP/layout stability, cold versus warm requests, mobile network profiles.
- Attribution/licensing/retention and deployment evidence complete.

## 8. Architecture-gate and functional traceability

| Gate | Primary automated evidence | Manual/external evidence | Related AC |
|---|---|---|---|
| A01 | EP01-SEC-001/002/007, EP01-LIVE-001/004/005 | Hosted bundle/config review | AC-28 |
| A02 | EP01-SEC-003–006 | Pen-test review of deployed routes | AC-29 |
| A03 | EP01-ID-001/007–010 | Existing-user migration QA | AC-23, AC-30 |
| A04 | EP01-ID-004–006/008/009 | Collection visual QA | AC-30 |
| A05 | EP01-ID-007/011 | Offline/failure manual QA | AC-30 |
| A06 | EP01-MAP-001–008/010 | Details/Cast visual QA | AC-07–AC-11 |
| A07 | EP01-MAP-009 plus EP-02 component tests | Figma/artwork and load-failure QA | AC-01–AC-06 |
| A08 | EP-04 race/pagination tests | Search interaction QA | AC-29 where applicable |
| A09 | EP01-MAP-011/012, EP01-ID-012 | EN/FR Product QA | AC-22, AC-23 |
| A10 | EP-03 region race tests | Country-selector QA | AC-17, AC-23 |
| A11 | EP-03 isolated failure tests | Provider states QA | AC-18–AC-21 |
| A12 | EP01-NET-002–007 | Real failure/recovery smoke | AC-20, AC-21 |
| A13 | EP01-NET-008/009 plus cache tests | Hosted cache review | AC-22, AC-23 |
| A14 | EP01-REG-001–003 plus EP-07 suite | Conversational Product QA | Recommendation requirements |
| A15 | Static/test/build commands | Responsive/device/accessibility QA | AC-24–AC-27 |
| A16 | N/A — cannot be proven by unit tests | Hosting, terms, attribution and licensing evidence | AC-28 |

## 9. Regression coverage for existing Poppi features

At each vertical-slice exit, verify:

- Home content and current local recommendations.
- Search reset/preservation and explicit `from=search` navigation.
- Movie Details/Cast explicit source navigation from Home, Search, Poppi, Watched and To Watch.
- Watched, favorites⊂watched and watchlist exclusion behavior.
- Filters, genre shortcut and empty states.
- Poppi conversation persistence, scroll restoration, refinements and watched exclusion.
- Onboarding completion, favorite-movie selection order and taste profile.
- Settings/profile/preferences and EN/FR persistence.
- Bottom navigation clearance and mobile keyboard behavior.
- Reduced motion and keyboard focus.

No remote feature may reset localStorage as a test shortcut.

## 10. Security and credential exposure checks

Release-blocking checks:

1. No credential uses a `NEXT_PUBLIC_` name.
2. No token in tracked files, fixtures, snapshots, client bundles, response bodies or logs.
3. Fixed HTTPS TMDB origin; no arbitrary proxy destination.
4. IDs, locale, region, page, query length and filters validated before upstream access.
5. Errors contain no raw stack, authorization header or confidential configuration.
6. Timeout/retry policy is bounded and cannot multiply across layers.
7. Public operations have deployment-compatible rate limiting and cache cardinality limits.
8. Shared cache keys include every response-affecting parameter and contain no personal state.
9. External provider links are validated and clearly external.
10. Secrets are configured separately in Development, Preview/Staging and Production.

Secret scanning must not print or inspect secret values unnecessarily. Review tracked/staged content and built client output by key names and patterns.

## 11. Manual Product & Design QA

Owner review is required for:

- exact Figma hierarchy, artwork treatment, spacing and fallback components;
- Home cinematic and Details hybrid layouts;
- missing-image and metadata states;
- provider Success/Loading/Empty/Error states and country picker;
- EN/FR dynamic copy and country grammar;
- long titles, directors, provider names and narrow screens;
- keyboard, touch, screen reader, 200% zoom, reduced motion and contrast;
- physical smartphone image loading and layout stability;
- source-aware ratings and attribution;
- existing navigation and personal-action behavior.

The stale Figma-link open item must be corrected separately. Link presence is verified; link accessibility and final visual node approval remain OPEN.

## 12. Bug severity and release-blocking criteria

| Severity | Definition | Release policy |
|---|---|---|
| Critical | Credential/data exposure, destructive migration, arbitrary proxy/SSRF path, unusable core app | Always blocks |
| High | Lost/invisible saved movies, duplicate identity state, wrong-country providers, violated hard recommendation constraints, inaccessible primary action | Blocks affected Epic and release |
| Medium | Recoverable UI defect, incomplete fallback, localized/responsive issue with workaround | Owner disposition required |
| Low | Cosmetic issue without functional/accessibility impact | May defer with owner approval |

Any failure of A01–A05, A08–A16, AC-22, AC-23, AC-25–AC-30, or existing personal-state invariants is release-blocking unless the owner explicitly narrows the release scope. Attribution/licensing failure is always release-blocking.

## 13. Entry and exit criteria

### EP-01 entry

- Planning documents approved.
- Dependency installation authorized for TMDB-002.
- Baseline branch/status recorded.
- No unrelated working-tree changes included.

### EP-01 exit

- Deterministic offline suite passes.
- Contracts, server client and resolver acceptance criteria pass.
- Existing local behavior remains intact.
- TypeScript, ESLint and production build pass.
- No secret exposure or public unprotected proxy.
- An explicitly authorized live smoke passes, followed by the required post-smoke exposure, artifact and technical validation.
- Owner reviews remaining alias, snapshot, terms and deployment gates.

### Epic/release entry and exit

Each later Epic requires its dependencies, fixtures, approved UX references and slice-specific decisions. Release requires all applicable A01–A16 and AC-01–AC-30 evidence, manual Product/Design acceptance, external terms/attribution verification and no unresolved Critical/High defects.

## 14. Known limitations and deferred tests

- Deterministic automated coverage is installed and the latest recorded baseline is 197/197 passing tests across 12 files; individual historical execution records above identify who executed each check.
- Live TMDB compatibility, post-smoke exposure review, full browser E2E and other cases explicitly marked **Not Run** remain unexecuted.
- Figma nodes were not independently inspected during planning.
- Current TMDB/JustWatch terms, retention, caching and attribution requirements are not independently verified.
- No live TMDB call has been made.
- Hosting, distributed cache/rate limiter, monitoring and cost controls are OPEN.
- LocalStorage remains per origin/device; account sync is out of scope.
- Full browser E2E and CI matrix are deferred until their first UI slice.
- POP-004 recommendation-poster performance requires physical-device measurement; the committed background WebP change is not sufficient proof.
- Recommendation natural-language understanding remains rule-based and English-oriented; LLM integration is out of scope.
