# Poppi — TMDB Implementation Plan

**Version:** 1.2

**Phase:** 2.6 — Implementation Planning

**Ticket:** TMDB-001 — Repository & Implementation Readiness

**Date:** 2026-12-15

**Strategy update date:** 2026-12-18

**Status:** Approved planning baseline; implementation work is authorized separately by ticket or explicit owner decision

> **Strategy update — 2026-12-18:** Product Strategy v1.2 restores the normal
> sequential roadmap. TMDB-006 and EP-01 — Technical Foundations are delivered;
> EP-02 — Movie Details & Cast is ready for detailed implementation planning. The former offline EP-02 dependency
> exception is retained as historical rationale but is no longer the active
> implementation approach. See
> [Product Strategy](../product/product-strategy.md) and
> [Licensing Decision Register](../product/licensing-decision-register.md).

## 1. Purpose and scope

This plan converts the approved decisions in [Architecture & Security Handoff](./architecture.md) and the requirements in [UX/UI Specifications](./ux-ui-specifications.md) into incremental implementation work. It covers Phase 2 TMDB integration only. Accounts, a database, cross-device synchronization and LLM integration remain out of scope.

The plan uses rolling-wave detail:

- EP-01 is delivered.
- EP-02 is ready for detailed implementation planning; EP-03–EP-08 remain high-level until their dependencies and design gates are resolved.
- Every slice must preserve the existing local catalogue and rule-based Poppi behavior until its replacement is separately accepted.

Status labels used below:

- **VERIFIED** — supported by the current checkout or Git history.
- **INFERRED** — a reasoned recommendation that requires implementation validation.
- **OPEN** — owner approval, external verification or a later technical decision is required.

## 2. Historical TMDB-001 repository readiness assessment

This section preserves the repository findings recorded during TMDB-001. Its
branch, HEAD, working-tree and implementation observations describe that
historical assessment and have not been reverified for this strategy update.

Previously recorded current-status evidence establishes that TMDB-001 through
TMDB-005 and TMDB-006 are delivered; EP-01 is delivered with all six tickets
complete; the deterministic suite passes 197/197 tests across 12 files; owner
revalidation passes 6/6 checks; and the limited offline EP-02 dependency
exception was approved under Product Strategy v1.1 and later retired as the
active approach by v1.2. These are previously recorded results, not checks newly
executed for this documentation update.

### 2.1 Repository baseline

| Item | Finding |
|---|---|
| Branch | **VERIFIED:** `main` |
| HEAD | **VERIFIED:** `ced642c` — `docs(tmdb): add architecture and security specifications` |
| Remote tracking | **VERIFIED:** locally known `origin/main` points to the same commit |
| Working tree | **VERIFIED:** clean before this documentation task |
| Runtime | **VERIFIED:** Next.js 16.3.6 App Router, React 19.2.8, TypeScript 5 |
| Package manager | **VERIFIED:** pnpm 11.19.0 is declared |
| Automated tests | **VERIFIED:** no test script, test framework or project test files are present |
| Application server boundary | **VERIFIED:** no application Route Handlers or server-only TMDB service exists |
| Secrets | **VERIFIED:** `.env*` is ignored; no TMDB variable is referenced by current source code. Secret files were not inspected. |

Changes since the Phase 2.5 audit baseline at `25f6bf2` are limited to the committed architecture handoff at `ced642c`. No application implementation changed after that audit.

### 2.2 Previous ticket evidence

Repository evidence distinguishes implementation, delivery and testing. A commit is delivery evidence, not proof of QA.

| Ticket | Implementation evidence | Delivered | Tested | Readiness conclusion |
|---|---|---:|---|---|
| POP-001 — unrequested recommendation criteria | **VERIFIED:** `94b83d1` removes the implicit under-two-hours constraint from `make-me-laugh` in `src/lib/mock-poppi.ts`. | **VERIFIED:** on `main` and locally known `origin/main`. | **UNVERIFIED:** no automated regression test or repository QA record. | Implemented and delivered; add deterministic coverage in TMDB-002. |
| POP-002 — intent replacement | **VERIFIED:** `94b83d1` adds explicit direction-replacement handling and clears prior taste direction while retaining compatible constraints. | **VERIFIED:** on `main` and locally known `origin/main`. | **UNVERIFIED:** no automated regression test or repository QA record. | Implemented and delivered; recommendation regression remains a release gate. |
| POP-004 — slow initial recommendation images | **VERIFIED partial:** `5bffa07` reduces the global cinematic background from about 922 KB JPEG to about 52 KB WebP. It does not change recommendation poster sources, priority or loading behavior. | **VERIFIED:** background optimization is delivered. | **UNVERIFIED:** no performance trace, device benchmark or repository test. | The broad performance symptom is not proven resolved; measure recommendation posters separately in EP-08. |
| POP-005 — onboarding localization/language selector | **VERIFIED:** `cc463a7` adds the Welcome selector, locale detection and persistence updates. Current code includes the selector. | **VERIFIED:** on `main` and locally known `origin/main`. | **UNVERIFIED:** no automated tests or repository QA artifact; prior manual QA cannot be inferred from commits. | Implemented and delivered; include locale persistence and keyboard regression coverage. |

### 2.3 Reusable modules

- `src/lib/movies/movie-source.ts` — asynchronous source contract.
- `src/lib/movies/local-movie-source.ts` — local compatibility adapter.
- `src/lib/movies/movie-identity.ts` — stable legacy IDs and namespaced TMDB IDs.
- `src/lib/movies/tmdb-mapper.ts` — preparatory mapper and genre mapping.
- `src/types/movie.ts`, `src/types/metadata.ts` — current shared contracts and canonical metadata identifiers.
- `src/components/providers/movie-library-provider.tsx` — existing personal-state invariants and persistence.
- `src/components/providers/settings-provider.tsx` — locale/preferences persistence and future viewing-region extension point.
- `src/i18n/*` — EN/FR dictionaries, formatting and canonical-to-display mapping.
- `src/app/movies/[id]/page.tsx` and `cast/page.tsx` — first routes already using asynchronous source access.

### 2.4 Documentation/code discrepancies

1. **VERIFIED:** The approved architecture requires distinct summary, detail, credits, availability and snapshot contracts. The code still exposes one compatibility `Movie` type.
2. **VERIFIED:** The architecture requires explicit absence. The current mapper uses `0` and empty strings plus `missingMetadata`; current UI ignores `missingMetadata`.
3. **VERIFIED:** The architecture requires multiple directors and actors without portraits. The mapper keeps one director and drops cast without profile images.
4. **VERIFIED:** The architecture requires poster and backdrop fields. The current model/mapper has poster only.
5. **VERIFIED:** The architecture requires source-aware rating plus vote count. Current compatibility UI still assumes IMDb.
6. **VERIFIED:** Route Handlers are not yet present. Next.js 16 Route Handlers are uncached by default, so caching must be intentional rather than assumed.
7. **VERIFIED:** The UX document includes Figma links at lines 20–28 but retains a stale open item saying exact links must be added. Correct this only in a separately approved documentation change.
8. **OPEN:** Link accessibility and exact Figma visual verification have not been independently confirmed.

### 2.5 Unresolved prerequisites for the first implementation slice

- **OPEN external gate:** current TMDB terms for API response caching, metadata snapshots, image use and attribution.
- **OPEN owner/engineering gate:** verified alias table and canonical identity policy. The illustrative Midsommar pair is not an approved alias.
- **OPEN owner/engineering gate:** saved snapshot schema, retention, locale policy, storage bounds and migration version. Remote saving remains disabled until resolved.
- **OPEN deployment gate:** hosting/runtime, distributed rate limiting and production cache infrastructure.
- **VERIFIED historical gate:** the first bounded live smoke was separately authorized, passed and closed under TMDB-006. Any future live request requires new authorization; no credential belongs in Git or this plan.

These gates do not block deterministic tests, Poppi contract design or a server-only client tested with fixtures.

## 3. Epic roadmap

| Epic | Outcome | Detail level | Primary exit gate |
|---|---|---|---|
| EP-01 — Technical Foundations | Tested contracts, secure server client, identity resolver and controlled smoke path | Detailed below | A01–A05, A12–A14 foundations demonstrable; local UX unchanged |
| EP-02 — Movie Details & Cast | TMDB details/credits with resilient artwork and metadata | Detailed below; ready for ticket authorization | AC-02–AC-11, AC-22, AC-25–AC-27 |
| EP-03 — Where to Watch | Region-aware availability with independent states | High-level | AC-12–AC-24 plus A10–A12 |
| EP-04 — Movie Search | Remote summaries, pagination and race-safe request lifecycle | High-level | A08 plus search empty/error/loading acceptance |
| EP-05 — Personal Movie Library | Alias-aware snapshots and remote saved-item refresh | High-level | A03–A05 and AC-30 |
| EP-06 — Home & Onboarding | Progressive remote discovery without losing taste signals | High-level | AC-01, AC-03–AC-08 and preserved onboarding data |
| EP-07 — Poppi Recommendations | Discovery separated from ranking with grounded constraints | High-level | A14 and recommendation regression suite |
| EP-08 — Integration & Release | Security, performance, attribution, deployment and full QA | High-level | A01–A16 and applicable AC-01–AC-30 |

## 4. Dependency map

```mermaid
flowchart LR
  T001[TMDB-001\nPlanning] --> T002[TMDB-002\nTest foundation]
  T002 --> T004[TMDB-004\nContracts & mapping]
  T004 --> T003[TMDB-003\nServer client]
  T002 --> T005[TMDB-005\nIdentity & resolver]
  T004 --> T005
  T003 --> T006[TMDB-006\nControlled smoke]
  T005 --> T006
  T006 --> EP02[EP-02 Details & Cast]
  EP02 --> EP03[EP-03 Providers]
  EP02 --> EP04[EP-04 Search]
  T005 --> EP05[EP-05 Library]
  EP04 --> EP05
  EP05 --> EP06[EP-06 Home & Onboarding]
  EP04 --> EP07[EP-07 Recommendations]
  EP05 --> EP07
  EP03 --> EP08[EP-08 Release]
  EP06 --> EP08
  EP07 --> EP08
```

The dependency above is again the active implementation sequence. Product
Strategy v1.1 temporarily permitted offline EP-02 UI/component work before live
closure; v1.2 retires that exception while preserving its historical rationale
and approved planning evidence. No EP-02 implementation commit was created
under the exception.

### Proposed decomposition adjustment

Keep the approved EP-01 ticket IDs, but execute TMDB-004 before TMDB-003. Runtime validation and Poppi response contracts should exist before the server client consumes untrusted upstream JSON. TMDB-005 may begin identity-only work in parallel after TMDB-002, but its composite resolver depends on the contracts from TMDB-004.

Do not add a separate snapshot implementation ticket to EP-01. TMDB-005 should define the boundary and fixtures, while EP-05 implements persistence after retention and migration policy are approved. This prevents premature remote save behavior.

## 5. Detailed EP-01 tickets

### TMDB-001 — Repository & Implementation Readiness

- **Epic:** EP-01 — Technical Foundations
- **Objective:** Produce approved implementation and QA plans grounded in the current repository.
- **Rationale:** Prevent architecture drift and separate documented decisions from implementation claims.
- **Priority:** P0
- **Dependencies:** Approved `architecture.md` and `ux-ui-specifications.md`.
- **In scope:** Repository status, prior-ticket evidence, detailed EP-01 backlog, later roadmap, QA plan, blockers.
- **Out of scope:** Source changes, dependencies, secrets, live API calls, tests, commits.
- **Existing/proposed files:** Create only `docs/tmdb/implementation-plan.md` and `docs/tmdb/qa-test-plan.md`.
- **Decisions/risks:** AD-016, AD-017; R-14 and planning traceability for all risks.
- **Acceptance criteria:**
  1. Both documents contain all requested sections.
  2. Findings use VERIFIED, INFERRED and OPEN accurately.
  3. All unexecuted tests are Not Run.
  4. No application/configuration/credential file changes.
  5. Markdown has no trailing whitespace.
- **Validation:** `git diff --check`, explicit whitespace scan of untracked files, link/path review, final Git status.
- **Deliverable:** Two reviewable Markdown plans.
- **Commit boundary:** Documentation-only commit after owner approval.
- **Complexity:** M
- **Blocking decisions:** None for drafting; owner approval blocks implementation.

### TMDB-002 — Automated Testing Foundation

- **Epic:** EP-01 — Technical Foundations
- **Objective:** Establish deterministic unit/component test infrastructure and protect existing recommendation, identity and localization behavior.
- **Rationale:** No automated suite exists; every later slice otherwise risks silent regressions.
- **Priority:** P0
- **Dependencies:** TMDB-001 approval.
- **In scope:**
  - Add Vitest, jsdom and React Testing Library using the Next.js 16-supported approach.
  - Add non-watch CI test command and optional coverage command.
  - Add `tests/unit`, `tests/integration` and `tests/fixtures/tmdb` conventions.
  - Add baseline tests for movie identity, current TMDB mapper, POP-001, POP-002, locale detection/persistence helpers where they can be isolated, and personal-library normalization.
  - Document deterministic fixture rules and secret-free testing.
- **Out of scope:** Browser E2E suite, visual snapshots, live TMDB, full UI regression, CI provider configuration unless separately authorized.
- **Relevant existing files/proposed changes:**
  - Modify `package.json` and lockfile only for approved test dependencies/scripts.
  - Add `vitest.config.ts`, `tests/setup.ts`, fixture/test files.
  - Prefer extracting pure functions only when necessary and without behavior changes.
- **Technical choice:** Vitest + Testing Library. It matches the TypeScript/Vite ecosystem, is documented by the installed Next.js version, and supports pure mapper/service tests without a large E2E dependency. Add Playwright later in EP-02/EP-08 for browser flows.
- **Decisions/risks:** AD-016; R-05, R-14.
- **Acceptance criteria:**
  1. `pnpm test:run` exits deterministically without watch mode.
  2. Fixtures contain no credentials or copied confidential headers.
  3. POP-001 proves `make-me-laugh` adds no runtime constraint.
  4. POP-002 distinguishes explicit direction replacement from refinement.
  5. Existing local IDs and valid/invalid namespaced TMDB IDs are covered.
  6. Tests run without network access.
  7. TypeScript, ESLint and production build remain green.
- **Validation:** Unit test run, TypeScript, ESLint, production build; review bundle/source for no test-only production imports.
- **Deliverable:** Reusable deterministic test harness and baseline regression suite.
- **Commit boundary:** One test-foundation commit; avoid mixing product changes.
- **Complexity:** M
- **Blocking decisions:** Owner approval to install dependencies. CI platform remains OPEN but does not block local foundation.

### TMDB-003 — Secure TMDB Server Client

- **Epic:** EP-01 — Technical Foundations
- **Objective:** Create a server-only TMDB transport with bounded operations, sanitized errors and deterministic request controls.
- **Rationale:** Credentials and arbitrary upstream access must never reach client bundles.
- **Priority:** P0
- **Dependencies:** TMDB-002, TMDB-004 runtime DTO validation.
- **In scope:**
  - Server-only client with fixed `https://api.themoviedb.org/3` origin.
  - Initially bounded details and credits operations needed by the first slice.
  - `TMDB_READ_ACCESS_TOKEN` lookup on the server only.
  - Positive integer ID validation; `en-US`/`fr-FR` locale allowlist.
  - Eight-second per-attempt timeout using `AbortController`.
  - At most one retry for eligible transient read failures; no retry for invalid input, 401/403, 404, intentional abort or immediate 429.
  - Sanitized typed error contract and redacted logging boundary.
  - In-flight deduplication for identical operation/context within a process.
  - Injectable fetch for deterministic tests.
- **Out of scope:** Public browser Route Handler, search/discover, providers, production distributed rate limiter, UI changes, secret creation, full production cache.
- **Relevant existing/proposed files:**
  - Add server modules under `src/lib/tmdb/server/`.
  - Consume DTO validators/contracts from `src/lib/tmdb/contracts/` or equivalent.
  - Do not import server modules from client components.
- **Environment procedure:** Document only that developers create root `.env.local` with `TMDB_READ_ACCESS_TOKEN`; never commit it, prefix it `NEXT_PUBLIC_`, print it or include it in fixtures. Hosted environments use platform secret storage.
- **Input/error contract recommendation:** Runtime schemas validate both caller input and upstream payloads. Return discriminated internal errors such as `invalid_request`, `not_found`, `rate_limited`, `timeout`, `upstream_unavailable`, `invalid_response`, and `misconfigured`, without upstream stacks or credentials.
- **Cache/rate-limit recommendation:** Do not publish a Route Handler in this ticket. This avoids exposing an unprotected proxy before deployment-compatible abuse controls are selected. Apply resource TTL caching when the first server operation is wired to an application route, after retention terms are verified. Rate limiting is mandatory before public endpoint exposure.
- **Decisions/risks:** AD-003–AD-005, AD-007, AD-015; R-01, R-07.
- **Acceptance criteria:**
  1. Server-only boundary fails build if imported by client code.
  2. Arbitrary host/path input is impossible through the public function signature.
  3. Missing credential produces a sanitized configuration error.
  4. Timeout, abort, retry eligibility, 429 and malformed response behavior are deterministic under mocked fetch.
  5. Authorization values never appear in returned errors or test output.
  6. No public Route Handler or UI behavior is introduced.
  7. TypeScript, tests, ESLint and production build pass.
- **Validation:** Mocked transport tests; client-bundle/import review; tracked-file secret scan using names/patterns only, never reading secret files.
- **Deliverable:** Tested server-only TMDB operation layer ready for one authorized smoke test.
- **Commit boundary:** One server-client commit after contracts are available.
- **Complexity:** L
- **Blocking decisions:** Owner approval for dependencies; external retention/caching terms before persistent/shared caching; hosting/rate-limiter choice before public routes.

### TMDB-004 — Movie Data Contracts & Mapping

- **Epic:** EP-01 — Technical Foundations
- **Objective:** Replace ambiguous placeholder semantics with validated, source-aware summary/detail/credits contracts while keeping current local UI compatible.
- **Rationale:** The current mapper cannot satisfy missing-data, artwork, rating or credits requirements safely.
- **Priority:** P0
- **Dependencies:** TMDB-002.
- **In scope:**
  - Distinct upstream DTO schemas and Poppi `MovieSummary`, `MovieDetails`, `MovieCredits`, artwork, rating and language-provenance contracts.
  - Optional/null absence instead of `0`/empty sentinels in new contracts.
  - Poster and backdrop paths/URLs.
  - TMDB rating with vote count and source.
  - Multiple directors.
  - Cast retained without profile images.
  - Unknown production-country codes preserved safely.
  - `en`→`en-US`, `fr`→`fr-FR` mapping.
  - Compatibility adapter for existing local `Movie` consumers; no broad UI migration in this ticket.
- **Out of scope:** UI artwork redesign, providers, search UI, changing local fixtures, remote calls, recommendation migration.
- **Relevant existing/proposed files:**
  - Modify or supersede `src/lib/movies/tmdb-mapper.ts` incrementally.
  - Extend `src/types/movie.ts` without breaking current required local fields.
  - Add DTO/contract modules and deterministic fixtures.
  - Reuse `src/types/metadata.ts` where canonical coverage is sufficient; define unknown-code handling rather than discarding it.
- **Runtime validation recommendation:** Add Zod as the single schema dependency because network JSON requires runtime validation and nested TMDB payloads make ad hoc guards error-prone. If the owner declines the dependency, implement small explicit validators with equivalent tests; TypeScript casts are not acceptable validation.
- **Decisions/risks:** AD-009–AD-012; R-04, R-08, R-09, R-11, R-12, R-14.
- **Acceptance criteria:**
  1. Complete and partial fixtures map without fabricated values.
  2. Summary payloads are not treated as full details.
  3. Multiple directors and cast without portraits survive mapping.
  4. Zero votes map to unrated, not numeric zero.
  5. TMDB ratings cannot be labeled IMDb by the contract.
  6. Poster and backdrop are independently represented.
  7. Unknown country codes are preserved with a safe display fallback path.
  8. Existing local catalogue and current screens compile unchanged.
  9. All mapping tests are deterministic and offline.
- **Validation:** Fixture tests, TypeScript, ESLint, production build, compatibility review against `MovieMetadata` and artwork consumers.
- **Deliverable:** Validated Poppi contracts plus compatibility mapping ready for server consumption.
- **Commit boundary:** One contracts/mapping commit; do not include network or UI integration.
- **Complexity:** L
- **Blocking decisions:** Exact contract names are engineering-level. Owner approval is required for any user-visible fallback copy; current terms must be verified before storing upstream metadata.

### TMDB-005 — Movie Identity & Composite Resolver

- **Epic:** EP-01 — Technical Foundations
- **Objective:** Resolve legacy local IDs and TMDB IDs consistently without duplicating personal state or deleting unknown saved IDs.
- **Rationale:** Namespacing prevents collisions but does not establish equivalence or make remote saved records available after reload.
- **Priority:** P0
- **Dependencies:** TMDB-002 and TMDB-004; server-backed resolution can use TMDB-003 when available.
- **In scope:**
  - Alias contract with explicit, reviewed mappings only.
  - Canonicalization and equivalence helpers used for reads, membership checks and deduplication.
  - Composite resolver ordering for local compatibility and TMDB records.
  - Unknown-ID preservation and explicit unresolved result.
  - Idempotent migration design and fixtures for conflicts.
  - Minimal `SavedMovieSnapshot` schema definition and storage-version proposal, without enabling writes from remote UI.
- **Out of scope:** Title-based merging, real alias population without verification, automatic localStorage migration, remote save UI, snapshot retention implementation.
- **Relevant existing/proposed files:**
  - Extend `src/lib/movies/movie-identity.ts`.
  - Add alias/resolver modules under `src/lib/movies/`.
  - Reuse `localMovieSource` and current storage invariants.
  - Add fixture-only alias examples clearly marked non-production until verified.
- **Decisions/risks:** AD-001, AD-002, AD-008, AD-017; R-02, R-03, R-05, R-13.
- **Acceptance criteria:**
  1. Existing local IDs remain byte-for-byte unchanged and resolvable.
  2. Valid `tmdb:` IDs resolve through the remote branch; invalid IDs are rejected.
  3. Verified aliases deduplicate a collection and share personal membership.
  4. Unknown stored IDs remain represented as unresolved; they are never silently removed.
  5. Conflict fixtures preserve favorites⊂watched and watched∩watchlist=∅.
  6. Migration logic is pure, idempotent and non-destructive in tests.
  7. No localStorage write/migration runs in production as part of this ticket.
- **Validation:** Identity/resolver/migration fixture tests, existing library invariant tests, TypeScript, ESLint, production build.
- **Deliverable:** Alias-aware read resolver and approved persistence design boundary.
- **Commit boundary:** One identity/resolver commit, with persistence activation deferred.
- **Complexity:** L
- **Blocking decisions:** Owner must approve actual aliases, canonical storage ID and snapshot/migration policy before remote saving.

### TMDB-006 — First TMDB Integration Smoke Test

- **Epic:** EP-01 — Technical Foundations
- **Objective:** Prove that the server-only client can fetch and validate one authorized TMDB details/credits response without exposing credentials or changing UX.
- **Rationale:** A controlled smoke test validates real upstream assumptions after deterministic tests pass.
- **Priority:** P1
- **Dependencies:** TMDB-002, TMDB-003, TMDB-004, core TMDB-ID path from TMDB-005; explicit owner authorization and local credential setup.
- **In scope:**
  - Opt-in, non-default integration test or developer command that calls one bounded server operation.
  - Verify identity, localized title, poster/backdrop, runtime, directors, rating/vote count and cast mapping.
  - Sanitized output containing no credential or full raw payload.
  - English and French request variants if allowed by the authorized test budget.
- **Out of scope:** Browser UI, public Route Handler, collection saves, providers, search, performance claims, production deployment, committing response payloads without licensing approval.
- **Relevant existing/proposed files:** Add an explicitly opt-in integration test/command under the test infrastructure; reuse server client, contracts and resolver. Do not put credentials in scripts or arguments.
- **Decisions/risks:** AD-003–AD-005, AD-007, AD-012, AD-016; R-01, R-04, R-07, R-09.
- **Acceptance criteria:**
  1. Test is skipped unless explicitly enabled and credential is available server-side.
  2. Default automated suite never calls TMDB.
  3. A valid response maps to the Poppi contract for both approved locales, subject to owner-authorized request count.
  4. Invalid credentials/configuration produce sanitized failure.
  5. No response payload, credential or authorization header is committed.
  6. No UI, storage or public endpoint changes.
  7. Technical checks pass after the smoke test.
- **Validation:** Authorized local smoke execution, secret-exposure review, TypeScript, deterministic tests, ESLint, production build.
- **Deliverable:** Recorded execution result in the ticket/QA report, not a committed live-data fixture.
- **Commit boundary:** Commit only the opt-in harness if it adds lasting value; never commit secrets or captured private configuration.
- **Complexity:** M
- **Blocking decisions:** Owner authorization, credential availability, upstream terms, request budget and test movie/locale selection.
- **Current status (2026-12-18):** **Delivered.** The owner-authorized fixed-scope smoke passed all four operations in 4 HTTP attempts. Codex post-smoke repository/artifact and offline validation passed; owner terminal-output review, standard Turbopack build and repository-integrity checks passed. All seven acceptance criteria are complete. The narrow scope and residual reporter-capture limitation remain recorded.

## 6. Later Epic backlog

### EP-02 — Movie Details & Cast

EP-02 keeps the existing `/movies/[id]` and `/movies/[id]/cast` routes and
explicit `from` navigation context. Server Components call the validated
server-only client through an injected page-data loader; no browser-facing TMDB
client or public Route Handler is added. Local catalogue IDs continue through
the local adapter. Direct `tmdb:{id}` routes may resolve remotely. Production
aliases remain empty until individually verified and approved.

Details and credits are separate resources with separate outcomes. A details
failure produces a localized page-level not-found, unavailable or recoverable
error state. A credits failure must not discard valid details. The server client
remains the only retry/timeout layer. The UI locale must be available to the
server through a small allowlisted, non-sensitive locale bridge; the recommended
implementation mirrors the saved `en`/`fr` locale to a cookie and refreshes the
route after a genuine locale change. Identity and personal state stay
language-independent.

Normal EP-02 delivery uses deterministic fixtures and mocked/injected sources.
Opening a remote route with real credentials is a live request and requires
separate explicit owner authorization. Responses remain `no-store`; no payload,
snapshot or completed-result cache is introduced in EP-02. Current attribution,
image-use, retention and release obligations remain open release gates.

#### TMDB-007 — Dynamic Movie Details Integration

**Status:** **Delivered** (2026-12-21).

- **Objective:** Resolve local and remote movie routes into the validated
  `MovieDetails` contract and produce the first owner-visible remote Movie
  Details vertical slice without changing the approved visual design.
- **Scope:** Server-only page-data loader; production alias registry; local-first
  compatibility; direct TMDB identity resolution; allowlisted EN/FR locale
  bridge; independent Details/Credits orchestration; typed resolved, not-found,
  unavailable and cancelled outcomes; current-layout contract rendering;
  localized hierarchy-matched loading skeleton; distinct not-found and temporary
  failure states; safe return/retry actions; source-aware Back context.
- **Exclusions:** Real aliases, public Route Handlers, persistent/shared caching,
  captured payloads, remote saving, Cast redesign, Where to Watch and search.
- **Dependencies:** Delivered TMDB-003–TMDB-006, `MovieDetails`/`MovieCredits`
  contracts, composite resolver, existing i18n and navigation providers.
- **Main files:** `src/app/movies/[id]/page.tsx`, new server-only page loader
  under `src/lib/movies/`, `src/lib/movies/server-movie-resolver.ts`,
  `src/components/movies/movie-details-page.tsx`, locale settings/provider glue,
  route loading/error components and focused tests.
- **Acceptance:** Existing local IDs render unchanged; valid `tmdb:{id}` resolves
  server-side in the requested allowlisted locale; malformed IDs and typed
  upstream failures never expose credentials/raw bodies; local and remote IDs
  are not title-merged; credits failure preserves details; stale locale results
  are not displayed; remote-only watched/bookmark controls are hidden and action
  handlers reject unsupported remote persistence;
  source-aware Back behavior remains intact; no real network in default tests.
- **Validation:** Deterministic loader/route fixtures, cancellation and error
  tests, local regression smoke, EN/FR owner visual QA of DD-005/DD-006 states,
  reduced-motion behavior and accessible loading announcements. Any live route
  review requires separate authorization.
- **Effort:** L.
- **Implementation evidence:** The existing route now resolves local IDs through
  the unchanged catalogue experience and direct `tmdb:{id}` identities through
  a server-only page loader. Details and Credits have independent serializable
  outcomes; a Credits-only Server Action provides targeted retry without a
  second transport retry layer. An allowlisted `poppi-locale` cookie mirrors the
  existing saved `en`/`fr` preference and reloads an active movie route only
  when the server locale is stale. Remote-only personal actions are absent from
  the remote view and rejected by the shared V1 library action boundary.
- **Initial validation evidence:** 223/223 deterministic tests across 15 files,
  TypeScript and ESLint passed. The standard Turbopack build reached compilation
  but was blocked by the documented managed-environment process/port
  restriction; a supplemental webpack production build passed and is not
  presented as equivalent. That execution made no live request, accessed no
  credential and introduced no public proxy, payload persistence, alias
  population or storage migration.
- **Targeted correction evidence:** F01 now classifies successful Credits as an
  empty Cast whenever `cast` is empty while preserving directors independently;
  the initial loader and Credits-only retry share this rule. F02 adds an
  explicitly enabled, server-only, process-wide validation counter fixed to
  Interstellar (`157336`), Details/Credits and `en-US`/`fr-FR`. It admits at
  most eight actual fetch attempts synchronously before dispatch, survives
  route reloads and locale changes in one `next start` process, and is shared by
  separate server-client instances. Invalid opt-in values and out-of-scope
  requests fail before credential or network access. Sanitized attempt-number,
  operation, fixed ID and locale lines provide count evidence without headers,
  token or payload data. This safeguard is not a distributed/public rate
  limiter and must not be used as one.
- **TMDB-007-B01 correction:** Next.js 16 production route params retain the
  encoded segment (`tmdb%3A157336`) for both encoded and literal-colon request
  URLs. Passing that value directly to the strict identity parser classified it
  as an unknown local ID and returned Not Found before remote resolution. A
  narrow route-boundary decoder now performs one safe `decodeURIComponent`
  step, rejects malformed percent encoding as an invalid identity and passes
  canonical `tmdb:157336` to the unchanged resolver. Credential-free production
  reproduction confirms both URL forms now reach the sanitized configuration
  failure when no token exists, while an unknown local ID remains Not Found.
  Focused deterministic route-boundary coverage raises the corrected baseline
  to 228/228 tests across 16 files. The first authorized live session remains
  preserved as historical failure evidence: English displayed Not Found, the
  expected controlled-attempt log was absent, the actual HTTP-attempt count was
  not independently established, and French/image validation was Not Run.
- **Final owner acceptance evidence:** Corrected-tree owner revalidation passed
  6/6, including 228/228 tests, TypeScript, ESLint, the standard Turbopack
  production build, 28-path repository integrity and environment safety. A
  second, separately authorized single-process loopback session resolved
  Interstellar Details and Credits in `en-US` and `fr-FR`: English Movie Details
  passed 9/9, French passed 10/10, image rendering passed, and the expected
  sanitized logs recorded four actual API attempts out of eight authorized.
  Owner-provided screenshots support localized details, synopsis, source-aware
  rating, director, cast, artwork and the absence of unsupported remote personal
  actions. Post-live CL01–CL05 all passed: server shutdown, credential cleanup,
  terminal-output review, image-cache cleanup and repository integrity. These
  are owner-provided results, not independently executed live checks by Codex.
- **Defect closure:** TMDB-007-B01 is **Resolved — Verified**. Offline evidence
  establishes the route-encoding cause and correction; owner-observed live
  evidence establishes successful corrected EN/FR execution. F01 is also
  resolved and verified. F02 verifies the bounded local single-process control,
  not a production rate limiter.
- **Deferred findings and release obligations:** F03 remains deferred: initial
  stale-cookie synchronization may issue an obsolete locale request and does
  not guarantee transport cancellation. F04 remains deferred to TMDB-008:
  English synopsis fallback is represented by the mapper contract but the live
  server flow does not make a fallback request. F05 remains open: API `no-store`
  and Next generated-image caching are distinct, and owner-confirmed cache
  cleanup cannot establish deletion of every transient browser or infrastructure
  copy. DATA-001 remains open for EP-05. Production abuse controls plus
  attribution, licensing, retention and security obligations remain mandatory
  before public exposure. Live compatibility evidence is intentionally narrow:
  Interstellar, Details/Credits and EN/FR. Delivery of TMDB-007 is not production
  release readiness and does not deliver EP-02.

#### TMDB-008 — Movie Details Redesign

**Status:** Delivered with Documented Accessibility Exception (owner accepted 2026-12-22).

- **Objective:** Apply the approved Hybrid artwork and resilient metadata design
  to the contract-driven page.
- **Scope:** 16:9 backdrop hero plus optional 2:3 poster; centered Poster Only
  fallback; neutral no-artwork fallback; image-load failure state; stable image
  space; narrow `next/image` TMDB origin/size configuration; duration/year,
  localized genres, multiple directors, source-aware rating/vote state,
  synopsis provenance and missing-field separator handling; existing local IMDb
  presentation preserved.
- **Exclusions:** Home artwork migration, Standard collection-card migration,
  provider availability, remote personal-library persistence and new visual
  direction outside the approved Figma/specification.
- **Dependencies:** TMDB-007 page data and approved DD-005, DD-006, DD-008A,
  DD-008B and DD-009.
- **Main files:** `src/components/movies/movie-details-page.tsx`,
  `movie-metadata.tsx`, shared/new artwork components, `movie-poster.tsx`,
  `next.config.ts`, i18n dictionaries and component tests.
- **Acceptance:** AC-02–AC-10 and AC-22, AC-25–AC-27 pass; poster/backdrop remain
  independent; no distortion, fallback loop or layout shift; TMDB ratings are
  never labeled IMDb; one locale-aware decimal is used; zero votes render the
  localized unrated state; French uses disclosed English synopsis fallback when
  available and localized missing copy otherwise; optional and long metadata
  wrap/omit cleanly at 320/375/390/480 px and centered desktop.
- **Validation:** Deterministic artwork/metadata permutations, failed-image
  simulation, EN/FR keyboard/touch/reduced-motion checks and owner comparison
  with the approved Hybrid and Poster Only decisions.
- **Effort:** L.
- **Implementation evidence:** A shared contract-driven presentation now serves
  local and remote Movie Details. It renders independent 16:9 backdrop and 2:3
  poster assets as Hybrid, backdrop-only, Poster Only or one neutral missing-artwork
  placeholder. Image errors transition without retry loops; a movie/artwork-key
  change resets the local failure state. DD-010 and DD-011 are implemented with
  a 360 CSS px adaptive threshold, preserving full-width metadata below it.
  Optional fields and separators omit cleanly, multiple directors wrap, ratings
  keep explicit IMDb/TMDB source and locale-aware decimals, and zero votes use
  localized unrated copy. Local personal actions remain; remote actions remain
  absent and protected at the existing boundary.
- **Synopsis fallback:** A missing French remote synopsis triggers at most one
  English Details lookup through the same injected server-only source. Credits
  are not duplicated, primary Details survive fallback failure, and successful
  fallback is explicitly disclosed. Maximum amplification is one logical
  Details request or two HTTP attempts under the current transport retry policy;
  a French page can therefore consume at most six attempts across primary
  Details, fallback Details and Credits before the independent controlled budget
  fails closed.
- **Offline QA evidence:** The development-only `/dev/movie-details` harness is
  production-inaccessible and covers all four artwork configurations, simulated
  end-state image failures, long/minimal metadata, unrated state, requested and
  fallback/missing synopsis, Credits error, local actions and hidden remote
  actions using synthetic data and local assets. Codex inspected the layout at
  320, 375, 390, 480 and 1024 CSS px; the tested matrix had no horizontal
  overflow. Automated validation is 243/243 tests across 18 files, with
  TypeScript passing. Owner visual, resilience, physical-device and final
  technical review is complete. RA11, FV06 and FV08 remain FAIL; RA12, FV07 and
  FV09 remain Blocked. AC-26 is an explicit delivery exception accepted by the
  owner on 2026-12-22; accessibility revalidation remains mandatory before
  public portfolio release. TMDB-008 is Delivered with Documented
  Accessibility Exception.
- **Visual refinements:** DQ-01 removes artwork-only decorative borders; DQ-02
  replaces the Ambient framed surface with a diffuse masked fade into the
  global background and, after first owner revalidation, strengthens its
  poster-derived color halo without changing the foreground poster. Refinement
  03 replaces the default mask geometry with an explicitly sized progressive
  ellipse that reaches transparency before the clipped container edges, while
  retaining the approved halo intensity. DQ-03 makes the single missing-artwork
  placeholder opaque `#262626` and adds the approved small-cross cue to its
  inline icon. DQ-01 and DQ-03 are Resolved — Verified; DQ-02 is superseded by
  approved and verified DD-012. DD-012 removes the decorative
  derivative, mask, filter, halo, card surface and shadow, leaving the same
  centered responsive poster directly over the global background. The internal
  `ambient` state identifier is retained only to avoid an unnecessary artwork
  state refactor; the visual harness and product terminology use Poster Only.
- **Owner QA consolidation (2026-12-22):** all four artwork configurations,
  DQ-01, DQ-03 and DD-012 are approved; DQ-02 is superseded. Design resilience
  DR01–DR13 passed 13/13 with no observations. Responsive/accessibility results
  are preserved exactly as reported: RA01–RA10 PASS (RA07–RA09 on a physical
  Samsung Galaxy S21+), RA11 FAIL, RA12 Blocked, RA13 PASS and RA14 PASS. The
  remaining keyboard-focus evidence is tracked under ENV-001 and AC-26.
- **Final owner validation:** FV01 PASS, 243/243 across 18 files; FV02
  TypeScript PASS; FV03 ESLint PASS; FV04 standard owner-local Turbopack build
  PASS; FV05 repository integrity PASS with 19 intended paths; FV06 Chrome
  keyboard navigation FAIL; FV07 Chrome focus visibility Blocked; FV08 Safari
  keyboard navigation FAIL; FV09 Safari focus visibility Blocked. Owner
  observations: none. Successful Codex offline Chromium evidence remains
  separate and does not override the failed or blocked owner results.
- **TD-01 — approved Option A:** retain the exact development-origin allowance
  temporarily despite its machine-specific nature. Externalization into ignored
  local development configuration is deferred technical debt.
- **TD-02 — approved Option A:** temporarily accept the production QA route's
  Not Found content with HTTP 200. Effective production exclusion or removal of
  the QA harness is an EP-08 release obligation and is not implemented here.
- **Delivery exception:** ENV-001 remains Open — Deferred and AC-26 remains
  unresolved. Accessibility revalidation is mandatory before public portfolio
  release. F03, DATA-001, remote full Cast (TMDB-009), remote persistence
  (EP-05), and attribution, licensing, retention, caching and production-
  security obligations remain open. The owner's explicit acceptance dated
  2026-12-22 authorizes delivery with this documented exception; it does not
  close AC-26 or ENV-001. EP-02 remains In Progress.

#### TMDB-009 — Dynamic & Resilient Cast

- **Objective:** Drive the three-person preview and full Cast route from
  `MovieCredits` while preserving the approved Cast design and navigation.
- **Scope:** Independent server-only credits source; ordered full cast; all
  directors retained for details; neutral portrait fallback; missing character
  omission; Cast skeleton while loading; localized recoverable section error
  with credits-only retry; successful empty-cast omission; same movie identity,
  locale and `from` context across Details → Cast → Details.
- **Exclusions:** Actor-detail pages, biography/person endpoints, title-based
  identity matching and redesign of the approved Cast rows.
- **Dependencies:** TMDB-007 loader boundary; TMDB-008 shared artwork/fallback
  primitives where applicable.
- **Main files:** `src/app/movies/[id]/cast/page.tsx`,
  `src/components/movies/cast-page.tsx`, Details cast preview, server page loader,
  i18n dictionaries and focused credits/navigation tests.
- **Acceptance:** Valid details remain usable when credits fail; cast members
  without portraits remain visible with neutral avatars; missing character text
  leaves no blank row; empty cast is handled intentionally; ordering is stable;
  multiple directors render on Details; credits retry does not reload successful
  details; local cast remains unchanged; source and locale survive the round
  trip.
- **Validation:** Complete/empty/partial/error credits fixtures, long-name and
  missing-portrait layouts, EN/FR and 320–480 px owner review.
- **Effort:** M.

#### TMDB-010 — Movie Details & Cast Integration QA

- **Objective:** Close EP-02 with cross-resource, navigation, accessibility and
  regression evidence rather than adding product scope.
- **Scope:** AC-02–AC-11, AC-22, AC-25–AC-27 and applicable architecture gates;
  local/TMDB route matrix; independent failures; locale races; Back/Cast origin
  flows from Home, Search, Poppi, Watched and To Watch; bottom-navigation
  clearance; source-aware ratings; no-secret/client-bundle review; personal-state
  regression and remote-action gate verification.
- **Exclusions:** Where to Watch, dynamic search, remote library persistence,
  Home/onboarding/recommendation migration, LLM and deployment.
- **Dependencies:** TMDB-007–TMDB-009 complete; owner-approved state visuals and
  any separately authorized live evidence.
- **Main files:** EP-02 component/integration tests and this QA plan; production
  source changes only if an independently authorized defect correction is needed.
- **Acceptance:** No Critical/High regression; existing local Movie Details,
  Cast, navigation and personal actions remain intact; remote save cannot create
  unsupported V1 state; EN/FR, responsive, keyboard, touch, zoom and reduced
  motion matrices pass; TypeScript, ESLint, deterministic tests and production
  build pass; attribution/release obligations remain explicitly tracked.
- **Validation:** Automated fixtures plus owner Product/Design QA and targeted
  real-device checks. Live requests are not implied by this ticket.
- **Effort:** M.

**Approved implementation order:** TMDB-007 → TMDB-008 → TMDB-009 → TMDB-010.
The shortest safe owner-visible result is TMDB-007:
resolve a direct TMDB identity through the server boundary and render it in the
existing Movie Details hierarchy with remote personal actions gated.

**Approved design inputs:** DD-005 through DD-009 define the loading, error,
credits, rating, synopsis and remote-action behavior. The approved bilingual
copy is recorded in the UX/UI specification and remains subject to owner visual
QA. Figma remains the visual source of truth; this plan does not claim
independent Figma inspection.

### EP-03 — Where to Watch

- Add independent viewing-region preference and detection rules.
- Add provider DTO, mapping, grouping and link validation.
- Implement country selector and Success/Loading/Empty/Error states.
- Protect against stale region responses and duplicate retries.
- Add required JustWatch attribution and verified external links.

### EP-04 — Movie Search

- Add bounded search operation and summary contract.
- Implement 350 ms debounce, two-character minimum, cancellation and generation guard.
- Add progressive pagination and cross-page deduplication.
- Distinguish initial, loading, empty, error and later-page failure states.
- Do not silently use the local catalogue as complete remote search.
- Gate save actions until EP-05.

### EP-05 — Personal Movie Library

- Approve and implement snapshot schema and storage migration.
- Resolve and refresh saved remote records without deleting membership on failure.
- Apply verified aliases to reads/writes and deduplicate collections.
- Handle quota/write failures honestly.
- Preserve existing collection invariants and local IDs.
- Enable remote save actions only after reload/failure/migration tests pass.

### EP-06 — Home & Onboarding

- Migrate Today's Movie and large artwork progressively.
- Keep Poppi-generated explanations grounded in actual recommendation evidence.
- Decide onboarding remote search scope and preserve existing taste IDs.
- Measure and improve first-load recommendation images on physical devices.

### EP-07 — Poppi Recommendations

- Separate remote candidate discovery from local personalized ranking.
- Define details enrichment for objective constraints absent from summaries.
- Preserve watched/session exclusions, refinements and explicit intent replacement.
- Keep subjective mood tags curated unless a separately approved evidence source exists.
- Add comprehensive POP-001/POP-002 and constraint-integrity tests.

### EP-08 — Integration & Release

- Run security, cache-key, rate-limit, performance and secret-exposure review.
- Complete EN/FR, responsive, keyboard, reduced-motion and real-device QA.
- Confirm TMDB/JustWatch terms, retention, attribution wording and approved assets.
- Validate preview/production runtime, secrets, monitoring, quota and cost controls.
- Resolve the stale Figma-link open item in a separate documentation change.
- Execute joint product/design acceptance and release sign-off.

## 7. Open decisions and blockers

### Can be recommended technically

- Vitest + Testing Library for deterministic unit/component tests; Playwright later for browser flows.
- Zod for runtime validation of untrusted nested TMDB payloads and endpoint inputs.
- Fixed-origin, operation-specific server client with injectable `fetch`.
- Server-only `TMDB_READ_ACCESS_TOKEN`; never `NEXT_PUBLIC_`.
- Eight-second attempt timeout and at most one eligible transient retry.
- Discriminated sanitized internal errors.
- No public API route in the first client ticket; introduce routes only with bounded validation and abuse controls.
- Explicit local/TMDB composite resolution with no title-only merging.

### Require owner approval or external verification

- Dependency installation.
- Actual alias mappings and canonical persisted identity.
- Snapshot schema, retention and migration behavior.
- TMDB/JustWatch caching, retention, attribution and licensing terms.
- Live smoke-test authorization and credential setup.
- Hosting provider, cache backend, rate limiter, monitoring and quotas.
- Supported viewing regions and no-region UX.
- Fallback copy still marked proposed in the UX handoff.
- Figma accessibility and exact visual confirmation.

## 8. Implementation sequence and release gates

1. Approve both planning documents.
2. Execute TMDB-002 and establish a green deterministic baseline.
3. Execute TMDB-004 to define validated contracts before network code.
4. Execute TMDB-003 with mocked fetch only.
5. Execute identity/resolver portions of TMDB-005; keep migration and saves inactive.
6. Preserve the completed DOC-03/DOC-04 pre-live evidence.
7. After explicit owner authorization, run the controlled TMDB-006 smoke test.
8. Complete post-smoke validation and jointly close TMDB-006 and EP-01 against A01–A06, A09, A12–A16 as applicable.
9. Authorize EP-02 one vertical slice at a time, reusing the approved offline planning evidence.
10. Do not expose public routes until validation, caching and abuse controls for that operation are ready.
11. Do not enable remote save actions until alias and snapshot persistence gates pass.
12. Do not release until attribution/licensing and deployment gates pass.

## 9. Definition of Ready

A ticket is Ready when:

- applicable AD and AC references are identified;
- dependencies are merged and verified;
- unresolved owner decisions affecting the ticket are approved or explicitly deferred;
- deterministic fixtures exist or are part of the ticket;
- secret/live-network requirements are separated from default tests;
- user-data migration and rollback impact are understood;
- EN/FR, accessibility and responsive expectations are stated;
- no undocumented public endpoint or persistence behavior is implied;
- acceptance criteria are observable and testable;
- commit boundary and expected files are understood.

## 10. Definition of Done

A ticket is Done when:

- acceptance criteria pass with recorded evidence;
- deterministic tests pass without network access;
- TypeScript, ESLint and production build pass;
- no secrets, raw authorization values or accidental generated files are present;
- missing/error/cancellation behavior is tested where applicable;
- existing local IDs, user state and recommendation behavior have not regressed;
- EN/FR and accessibility checks appropriate to the ticket pass;
- documentation and traceability are updated;
- owner-required Product/Design QA is complete;
- remaining limitations are explicitly recorded;
- the diff contains only the intended ticket scope.

## 11. Risk mitigation traceability

| Risk | Primary tickets/epics | Gate/evidence |
|---|---|---|
| R-01 Credential leak | TMDB-003, TMDB-006, EP-08 | A01; server-only/import and exposure checks |
| R-02 Invisible collections | TMDB-005, EP-05 | A03, A05; unresolved-ID and reload fixtures |
| R-03 Duplicate identities | TMDB-005, EP-05 | A04; verified alias/deduplication fixtures |
| R-04 Incomplete metadata UI | TMDB-004, EP-02 | A06; AC-07–AC-11 |
| R-05 Recommendation regression | TMDB-002, EP-07 | A14; POP-001/002 regression suite |
| R-06 Stale search | EP-04 | A08; race/cancellation tests |
| R-07 Proxy abuse | TMDB-003, EP-03/04, EP-08 | A02, A12, A13; validation/rate-limit review |
| R-08 Remote image failure | TMDB-004, EP-02 | A07; AC-01–AC-06 |
| R-09 Rating attribution | TMDB-004, EP-02 | A06; AC-09–AC-10 |
| R-10 Wrong-country providers | EP-03 | A10–A11; AC-17–AC-21 |
| R-11 Unknown countries lost | TMDB-004, EP-03 | A06; unknown-code fixture |
| R-12 Missing actor portraits | TMDB-004, EP-02 | A06; AC-11 |
| R-13 Per-origin state | EP-05, EP-08 | Documented MVP limitation; environment QA |
| R-14 No tests | TMDB-002 | AD-016; default deterministic suite |
| R-15 Attribution/licensing | EP-03, EP-08 | A16; external verification record |

## 12. Recommended immediate next action

1. Preserve the completed EP-01, DOC-03/DOC-04, live-smoke and post-smoke evidence.
2. Begin EP-02 — Movie Details & Cast detailed implementation planning.
3. Reuse the approved Movie Details & Cast planning findings, Figma references,
   artwork fallbacks, UX writing and before-implementation evidence for EP-02.

DOC-03, DOC-04, TMDB-006 and EP-01 are closed. Do not configure credentials or
execute another live request without new owner authorization. EP-01 delivery
does not authorize a public Route Handler, remote persistence or production
release.
