# Poppi — TMDB Architecture & Security Handoff

**Version:** 1.0 · **Date:** 2026-12-15\
**Status:** Approved architecture decisions; implementation planning pending\
**Repository destination:** `docs/tmdb/architecture.md`

## 1. Purpose and scope

This document consolidates the 17 owner-approved architecture decisions (AD-001–AD-017) for Phase 2.5. Read it alongside [UX/UI specifications](./ux-ui-specifications.md), the functional design reference. Figma remains the visual reference. This document does not authorize implementation, dependency installation, secret creation, migration, or deployment. The subsequent implementation plan must resolve relevant open items before work begins.

Scope: movie metadata, artwork, search, details, credits, watch availability, personal collections, localization, recommendation migration, security, request management and testing. Accounts, cross-device synchronization, a database and LLM integration are outside this phase. The existing rule-based recommendation engine must remain functional during transition.

## 2. Audited baseline

Source: Codex, *Poppi Phase 2.5 Architecture Audit*, sections 1–11 and Repository integrity, supplied by the owner on 2026-12-15. The audit reports clean `main` and `origin/main` at `25f6bf2dd88a08cac8d874726f51329876000514`, with no file changes, secret access or live API calls. This handoff has not independently inspected that checkout or Figma.

| Area | Audited finding | Consequence |
|---|---|---|
| Runtime | Next.js 16.3.6 App Router, React 19, TypeScript | Reuse integrated server capabilities |
| Data access | Async `MovieDataSource`; local adapter used by Details/Cast | Extend rather than replace indiscriminately |
| Other features | Direct `movieCatalog` imports in Home, Search, collections, onboarding and chat | Migrate incrementally |
| Identity | Legacy IDs and `tmdb:<id>` namespace | Namespace alone does not deduplicate equivalent movies |
| Mapper | Preparatory TMDB mapper, no active consumer | Add missing fields and safer absence semantics |
| Persistence | ID arrays in `poppi-movie-library-v1`; settings in `poppi-settings-v1` | Remote records need resolution after reload |
| Security | No server gateway; `.env*` ignored | Introduce protected service and bounded endpoints |
| Resilience | No remote cache, cancellation, timeout, retry or pagination | Implement before broad remote access |
| Images | `next/image`, no remote allowlist or fallback | Configure restricted host and shared artwork behavior |
| Tests | No automated project suite identified | Establish deterministic regression coverage |

Evidence paths reported by Codex: `src/lib/movies/movie-source.ts`, `local-movie-source.ts`, `movie-identity.ts`, `tmdb-mapper.ts` (same directory); `src/types/movie.ts`, `src/types/metadata.ts`; `src/components/providers/movie-library-provider.tsx`, `settings-provider.tsx`; `src/components/movies/movie-metadata.tsx`, `movie-details-page.tsx`; `src/lib/mock-poppi.ts`; `src/app/movies/[id]/page.tsx`, `src/app/movies/[id]/cast/page.tsx`; `next.config.ts`, `.gitignore`. Recheck paths and behavior against the actual checkout before implementation.

## 3. Target architecture

```mermaid
flowchart TD
  UI[Browser UI] --> API[Bounded Next.js Route Handlers]
  SSR[Server-rendered routes] --> Resolver[Server data services / composite resolver]
  API --> Resolver
  Resolver --> Local[Legacy local source]
  Resolver --> Client[Server-only TMDB client]
  Client --> Cache[Context-aware cache and request controls]
  Cache --> TMDB[TMDB API]
  UI --> Library[Local personal library and snapshots]
  UI --> Settings[Local settings: locale and viewing region]
  UI --> Chat[Existing rule-based recommendation engine]
  Chat --> Local
```

Conceptual responsibility diagram, not a prescribed module graph. Cache hits need not contact TMDB. Client components call bounded application endpoints; server components may invoke internal services directly. Browser-side data must never import server credentials or server-only modules. The composite resolver may have separate client-facing and server implementations; exact interfaces are open. Personal state remains on-device and is not included in shared metadata cache entries.

## 4. Architecture decision register

All decisions below were approved by the owner on 2026-12-15. Numerical tuning values are approved starting hypotheses, not upstream requirements or measured performance targets. Proposed names and endpoint shapes are implementation guidance.

### AD-001 — Movie Identity Strategy
**Decision:** Alias Mapping. Preserve legacy IDs and explicitly map verified equivalent local/TMDB records. Never merge by title alone. Equivalent records share personal state and must not appear twice in a collection. Preserve old links and taste signals. Exact canonical storage ID, alias table, conflict handling and migration procedure remain open. Verify every correspondence before enabling it. Risks: R-02, R-03, R-05.

### AD-002 — Movie Data Persistence Strategy
**Decision:** Minimal Snapshot + Remote Refresh. Keep watched, watchlist and favorite membership independent of remote metadata. Retain minimal display information for saved remote films and refresh when necessary. Candidate fields: ID, title, year, poster path, locale and freshness timestamp; exact schema and retention are open. Do not persist streaming availability in snapshots. A fetch failure must never delete saved membership. Offline display assumes the application itself is loaded; offline image bytes and full offline app access are not guaranteed. Risks: R-02, R-03, R-13.

### AD-003 — Server Architecture Strategy
**Decision:** Integrated Next.js Server. Use server-only TMDB services and narrow Route Handlers, with direct internal service calls for server-rendered routes where appropriate. No separate backend or database required for this phase. Hosting must support server execution and secrets. Risks: R-01, R-07.

### AD-004 — API Security Policy
**Decision:** Restricted, validated server gateway. Isolate credentials, allowlist operations, validate input, bound pagination and query length, shape responses, sanitize errors and logs, validate external URLs and limit abuse. No arbitrary upstream URL/path forwarding. Risks: R-01, R-07.

### AD-005 — Caching Strategy
**Decision:** Resource-specific TTLs and contextual cache keys. Shared server metadata cache is distinct from local snapshots. Include every response-affecting parameter, especially locale, region, page and filters. Bound cache size/cardinality and deduplicate concurrent identical requests. See section 7. Risks: R-07, R-10.

### AD-006 — Search Request Management
**Decision:** Debounce, cancellation, stale-response protection and progressive pagination. Initial debounce 350 ms; minimum two characters after trimming; no network call for empty query. Reassess short movie titles in QA. Cancel obsolete work where possible and reject stale responses even if cancellation fails. Deduplicate identical requests. Risks: R-06, R-07.

### AD-007 — Error Handling & Resilience
**Decision:** Controlled recovery and isolated failures. Initial timeout eight seconds per upstream attempt; at most one automatic retry for eligible transient read failures, no automatic retry for permanent errors or immediate retry after rate limiting. Respect applicable retry delays. Cancellation is not a user-visible error. Provider failures must not block details or personal actions. Risks: R-02, R-06, R-07, R-10.

### AD-008 — Movie Source Strategy
**Decision:** Progressive Hybrid Integration. Retain local compatibility while TMDB becomes the primary metadata source. Details/Cast first, then providers, search and collections; Home/onboarding/chat remain local initially. Never present a limited local fallback as complete remote search results. Risks: R-02, R-03, R-05.

### AD-009 — Movie Data Models
**Decision:** Distinct summary, detail, credits, availability and saved snapshot contracts. Fetch detailed data on demand rather than enriching every search result. Preserve compatibility during migration. Names and exact TypeScript signatures are provisional. Risks: R-04, R-05, R-14.

### AD-010 — Missing Data Representation
**Decision:** Explicit absence rather than ambiguous zero/empty placeholders. Distinguish missing, not loaded, failed and available data. Preserve multiple directors, actors without portraits and unrecognized production-country codes. Render rating source correctly and distinguish unrated from a genuine zero. Follow design handoff fallbacks. Risks: R-04, R-09, R-11, R-12.

### AD-011 — Movie Artwork Architecture
**Decision:** Separate poster/backdrop fields and shared rendering/fallback logic. Cinematic, Hybrid, Standard and Ambient treatments follow the design handoff. Treat image load failure as unavailable artwork and preserve stable layout. Risks: R-04, R-08.

### AD-012 — Localization Strategy
**Decision:** Map `en` to `en-US` and `fr` to `fr-FR`. Request localized metadata, use original title when translated title is absent, use English synopsis fallback when French synopsis is unavailable and identify the fallback language. If no synopsis exists, show a localized missing state. Locale changes must not change identity, membership or preferences. Risks: R-04, R-10.

### AD-013 — Viewing Region Strategy
**Decision:** Independent persisted viewing country. Prefer saved supported region, otherwise usable browser region, otherwise manual selection. Browser locale is a hint, not physical location. No geolocation permission required. Country selection applies across movie pages and is independent of UI locale and production-country filters. Unsupported or absent region requires a clear selection/recovery state. Risks: R-10, R-11.

### AD-014 — Recommendation Architecture
**Decision:** Separate candidate discovery from personalized ranking. Preserve the existing rule-based engine until a dedicated migration is ready. TMDB can supply objective metadata; Poppi owns personal preferences, watched exclusions, ranking and grounded explanations. Emotional intensity and mood require separate evidence/enrichment; never invent these attributes. LLM integration remains Phase 3. Risk: R-05.

### AD-015 — Deployment Strategy
**Decision:** Development, Preview/Staging and Production environments with server execution, secure configuration and release validation. Vercel is a candidate, not an approved host. Verify cache, rate limiting, cost, runtime and secret handling. Local storage does not transfer across origins automatically. Risks: R-01, R-07, R-13.

### AD-016 — Testing Strategy
**Decision:** Deterministic fixtures and automated regression tests, technical QA by Codex, product/design QA by owner, joint acceptance review. Postman live upstream checks complement but do not replace application tests. Tool selection is open. Risks: all, especially R-14.

### AD-017 — Incremental Integration Strategy
**Decision:** Testable vertical slices with explicit dependency gates. Technical foundations → Details/Cast → Where to Watch → Search → Personal Library → Home/Onboarding → Recommendations → Release QA. Remote saving must remain gated until persistence and alias resolution work; library prerequisites may therefore precede their nominal slice. No global catalogue replacement. Risks: all.

## 5. Identity, persistence and source resolution

The existing namespace prevents string collisions but not duplicate film identities. For example, the audit uses `midsommar` and `tmdb:530385` as an illustrative pair; it is not an approved mapping table. Verify actual film identity against source records before adding aliases.

Required invariants:

- Favorites remain a subset of watched; marking watched removes watchlist membership; unwatching clears favorite.
- Equivalent aliases resolve consistently for reads, writes, membership checks, navigation and recommendation exclusions.
- Existing local IDs and onboarding taste IDs remain resolvable; unknown IDs are not silently discarded.
- A failed refresh preserves the last usable snapshot and personal membership. A permanently unavailable record has an explicit recovery/removal affordance, not automatic deletion.
- Changing language or viewing country does not alter personal membership.
- Search and conversation context remain non-persistent unless separately approved.

Implementation guidance: design an idempotent, non-destructive migration with fixtures for duplicate aliases and conflicting watched/watchlist states. Preserve existing storage keys until a versioned migration is reviewed. Handle malformed storage and write/quota failures without falsely reporting successful persistence. Decide snapshot locale handling, refresh triggers, pruning, storage bounds and retention before enabling remote saving. Do not persist full upstream payloads or image binaries by default. Verify TMDB terms before enabling metadata retention.

## 6. Server gateway and security

Illustrative endpoint contract (not final):

| Poppi operation | TMDB operation | Parameters |
|---|---|---|
| `GET /api/movies/search` | `/3/search/movie` | query, locale, page |
| `GET /api/movies/[id]` | `/3/movie/{movie_id}` | validated ID, locale |
| `GET /api/movies/[id]/credits` | `/3/movie/{movie_id}/credits` | validated ID, locale |
| `GET /api/movies/[id]/providers` | `/3/movie/{movie_id}/watch/providers` | validated ID, viewing region (select country from response) |
| `GET /api/movies/discover` | `/3/discover/movie` | allowlisted filters, locale, page |

Use a fixed HTTPS upstream origin and operation-specific path construction. Validate positive numeric TMDB IDs, supported locale/region, bounded pages, query length and filter types. Encode parameters safely. Reject arbitrary URLs, unknown operations and invalid inputs before upstream access. Define maximum payload and concurrency budgets. Use response validation and explicit DTO mapping; TypeScript alone does not validate network JSON. Do not return upstream authorization headers, raw exception stacks or confidential configuration.

Proposed local variable: `TMDB_READ_ACCESS_TOKEN` in `.env.local` (placeholder only; do not create or populate during documentation). Use server-only module guards and hosting secret configuration. Never use `NEXT_PUBLIC_` for credentials, commit secrets, log authorization headers or expose secrets in error responses. Confirm ignored files and inspect staged diffs before commits. No actual token belongs in documentation, test fixtures or prompts.

Public endpoints require abuse controls even when the upstream token is hidden. Select a deployment-compatible rate limiter and bounded cache before public exposure; in-memory counters alone may not be shared across server instances. Define quota budgets, safe metrics and redacted logs. Validate external availability links against approved HTTPS destinations; never treat an upstream URL as permission to proxy arbitrary hosts. Exact limits, error envelope and monitoring implementation remain open.

## 7. Request management and resilience

### Initial cache policy

| Resource | Proposed TTL |
|---|---:|
| Configuration | 7 days |
| Genres | 7 days |
| Movie details | 24 hours |
| Credits | 24 hours |
| Watch providers | 6 hours |
| Discover | 1 hour |
| Search | 5 minutes |

These are provisional, subject to current licensing/retention terms, hosting behavior and measured freshness needs. Cache only suitable validated responses. Do not cache authentication failures or transient errors as successful empty data. Define negative caching, invalidation, stale-on-error and concurrency semantics before implementation. Example keys: `movie:157336:fr-FR`, `movie:157336:en-US`, `providers:157336:ES`. If caching the entire upstream provider response rather than a country-shaped response, the key may omit region only when country selection is performed correctly afterward. Include locale wherever output is localized. Search/discover keys include normalized query/filter values and page. Do not cache personal data in shared responses.

### Search lifecycle

Trim query → validate minimum length → debounce 350 ms → cancel obsolete request → fetch page → accept only current query/locale/request generation → render results or explicit empty/error state. Reset pagination on query/locale change; prevent duplicates across pages; preserve already loaded results when a later page fails. Define loading announcements and accessible pagination in the implementation plan. `useDeferredValue` is not network debouncing.

### Error policy

| Condition | Application behavior |
|---|---|
| 200 with data | Render validated data |
| 200 with empty results | Render relevant empty state |
| Invalid request / 400 | Reject or correct input; no automatic retry |
| Upstream 401/403 | Internal configuration/service failure; no credential disclosure or user login prompt |
| 404 movie | Localized unavailable state; preserve saved membership |
| 429 | Respect Retry-After if supplied; controlled recovery, no immediate retry |
| 5xx / transient network failure | Eligible for at most one bounded retry; recoverable error if unsuccessful |
| Timeout | Abort upstream attempt; recoverable error |
| Intentional cancellation | No user-visible error |
| Malformed upstream response | Treat as service failure, not empty data |

Initial eight-second upstream attempt timeout; define total request budget including retry/backoff, propagate abort where practical, and avoid retry multiplication across layers. Exact client-facing HTTP status mapping is open. Separate details, credits and providers failure states; an optional enrichment failure must not invalidate successfully loaded core metadata. Retry only the failed section where possible.

## 8. Data contracts and presentation resilience

Conceptual contracts, not copy-paste TypeScript definitions:

| Contract | Intended fields / responsibilities |
|---|---|
| MovieSummary | Identity/source, title, year, genres, poster/backdrop, source-aware rating; optional fields as available |
| MovieDetails | Summary plus runtime, directors, synopsis and language provenance, production countries |
| MovieCredits | Actor identity/name/character, optional portrait, crew and directors |
| WatchAvailability | Movie identity, region, provider IDs/names/logos, categories, validated availability link |
| SavedMovieSnapshot | Minimal display metadata for saved films; locale/freshness handling to be finalized |

Keep upstream DTOs distinct from Poppi contracts. Preserve source-specific rating and vote count; do not relabel IMDb data as TMDB. Use null/optional fields deliberately, not zero or empty-string sentinels. Missing data is distinct from unloaded data and network failure. Keep unknown country codes rather than silently dropping them; define display fallback and genre compatibility. Retain actors without profile images and all directors. Do not fabricate metadata, emotional tags or rating values.

### Artwork matrix

| Context | Poster + backdrop | Backdrop only | Poster only | Neither |
|---|---|---|---|---|
| Home / large recommendation | Cinematic 16:9 | Cinematic 16:9 | Ambient poster | Neutral placeholder |
| Details | Hybrid: 16:9 + miniature 2:3 poster | Cinematic, metadata expands | Ambient, no duplicate miniature | Neutral placeholder |
| Search / collections | Standard 2:3 poster | Neutral poster placeholder | Standard 2:3 poster | Neutral poster placeholder |

Use shared components, stable aspect ratios, load-error fallback and restricted `next/image` remote patterns for TMDB image host. Resolve image sizes using configuration and actual rendered dimensions. Avoid requesting original-size assets indiscriminately. Exact image configuration, fallback implementation and visual spacing must be verified against Figma and the design handoff.

### Metadata rules

Hide missing runtime/year/genres/directors and associated separators. Show a localized unrated state when no valid rating exists; use vote count to distinguish absence. Preserve original title fallback and identify English synopsis fallback in French UI. Missing cast portraits use neutral avatars; absent cast section and failed credits request are different states. Use existing accessibility patterns, localized announcements, keyboard controls, responsive layouts and reduced-motion preferences.

## 9. Localization and viewing availability

Map UI locale `en` → `en-US`, `fr` → `fr-FR`. Keep identity and canonical business values language-independent. Reject stale localized responses after a language change. Do not assume upstream fallback text is in the requested language; establish provenance where possible and define behavior when it cannot be established.

Viewing region is separate from UI locale and production-country filters. Resolve saved supported region first, then usable region subtag from browser language preferences, then manual selection. Do not infer physical location or require geolocation. Persist explicit user choice and apply across movie pages. Define supported region list, detection ordering, settings schema and country picker behavior before implementation. Changing region invalidates the displayed provider result and obsolete requests.

Where to Watch has independent success/loading/empty/error states. No country data means no availability information, not proof the movie is unavailable. Group subscription (`flatrate`), rent/buy (deduplicate by provider ID within combined group), free and ad-supported offers as specified in the design handoff. Hide empty groups. Keep country selector usable in error/loading states; retry providers only. Use localized country names and grammatically correct dynamic messages. The availability link is a viewing-information destination, not a guaranteed playback link. Confirm current TMDB and JustWatch attribution, branding and retention terms before use/release. Do not persist provider availability in personal snapshots.

## 10. Recommendations and incremental delivery

Discovery supplies candidate movies; Poppi ranks them against verified constraints and personal state. Runtime and other objective constraints may require details enrichment when absent from summaries. Do not claim a constraint was satisfied without evidence. Preserve local curated emotional tags and rule-based behavior during migration; define a reliable enrichment strategy before expanding subjective recommendations. Do not introduce LLM calls in Phase 2.

| Slice | Scope | Exit gate |
|---|---|---|
| 1. Technical foundations | Server boundary, data contracts, aliases, fixtures, secret setup procedure | Deterministic tests pass; no secret exposure; existing local behavior intact |
| 2. Details & Cast | First controlled remote lookup, artwork, metadata, credits | Local and remote IDs resolve; missing-data and image failures recover; remote save gated if necessary |
| 3. Where to Watch | Region preference, provider groups, independent states | Region changes cannot show stale country data; details unaffected by provider failure |
| 4. Search | Remote summaries, debounce, pagination, cancellation | Latest query wins; empty/error/loading distinct; saving gated until library ready |
| 5. Personal Library | Snapshot persistence, alias-aware collections, refresh | Reload, failure and duplicate-alias tests pass; existing memberships preserved |
| 6. Home & Onboarding | Progressive migration of sources and preferences | Existing taste signals preserved; explanations grounded |
| 7. Recommendations | Candidate discovery, ranking, enrichment | Constraints and exclusions verified; no recommendation regression |
| 8. Release QA | Security, performance, accessibility, localization, attribution, deployment | All release blockers resolved or explicitly accepted by owner |

Library prerequisites may be pulled into slices 1–2. Do not expose remote save actions as functional until persistence is ready. Each slice must be reviewed and independently testable. Exact tasks, estimates, dependencies and commit boundaries belong in `implementation-plan.md`.

## 11. Deployment and verification

Development: local Next.js server, local secret configuration, fixture tests and controlled live smoke tests. Preview/Staging: server-capable hosted environment with separate configuration and access/abuse controls; test actual devices. Production: approved hosting, secure secrets, monitoring, quota controls, attribution and release approval. Vercel remains a candidate only. No automatic transfer of browser storage between localhost, preview and production origins. Account sync is out of scope.

Technical QA: Codex runs TypeScript, lint, production build and deterministic mapper, resolver, persistence, API contract, request race, security and regression tests. Owner performs Figma conformity, visual hierarchy, interactions, loading/empty/error states, EN/FR, responsive and real-device QA. Joint review covers acceptance criteria, bugs and delivery. Live Postman tests verify upstream behavior separately; do not make deterministic tests depend on live TMDB.

Minimum acceptance gates (derived implementation guidance, not a replacement for the functional acceptance criteria):

- A01: No token in browser bundles, responses, logs, tracked files or fixtures.
- A02: Invalid input and arbitrary upstream destinations are rejected without upstream access.
- A03: Existing local IDs, saved memberships and taste signals remain valid after migration.
- A04: Verified equivalent IDs share membership and appear once per collection.
- A05: Saved remote movies remain identifiable after reload and failed refresh, subject to approved retention policy.
- A06: Missing metadata, zero-vote rating, multiple directors and missing portraits render correctly.
- A07: Artwork matrix and image load failures match design specifications.
- A08: Search cancellation, stale responses, pagination and empty/error distinction work.
- A09: Locale changes preserve identity and personal state; fallback language is identifiable.
- A10: Region persists independently; stale provider responses cannot overwrite current region.
- A11: Provider failure and retry do not block core details or personal actions.
- A12: Timeout, rate limit and transient error handling respect bounded retry policy.
- A13: Cache keys isolate response contexts; shared cache excludes personal data.
- A14: Local recommendations remain functional until approved migration; constraints and explanations remain grounded.
- A15: Automated checks, production build, accessibility, responsive and device QA pass within documented scope.
- A16: Hosting security, attribution, licensing and retention requirements are verified before release.

## 12. Risk register

Severity and IDs retained from Codex audit section 9. These are anticipated risks, not confirmed production incidents. All remain open until mitigations are implemented and tested.

| ID | Severity | Risk | Mitigation / decision |
|---|---|---|---|
| R-01 | Critical | Credential leak | Server-only gateway; AD-003/004 |
| R-02 | Critical | Collections invisible | Resolver, snapshots, save gate; AD-001/002/008 |
| R-03 | High | Duplicate identities | Verified aliases; AD-001 |
| R-04 | High | Broken incomplete metadata UI | Explicit absence and fallbacks; AD-009/010/011 |
| R-05 | Critical | Recommendation regression | Preserve local engine; AD-014/017 |
| R-06 | High | Stale search results | Cancellation and generation guards; AD-006 |
| R-07 | High | Public proxy abuse | Validation, rate limiting, bounded cache; AD-004/005/007 |
| R-08 | High | Remote images fail | Restricted image configuration and fallbacks; AD-011 |
| R-09 | High | Incorrect rating attribution | Source-aware ratings and vote count; AD-010 |
| R-10 | High | Wrong-country availability | Independent region and stale-response guards; AD-013 |
| R-11 | Medium | Unsupported countries disappear | Preserve source codes; AD-010 |
| R-12 | Medium | Actors without portraits disappear | Neutral avatar; AD-010 |
| R-13 | Medium | No cross-device synchronization | Accept per-origin MVP limitation; AD-002/015 |
| R-14 | High | No regression suite | Deterministic fixtures and automated tests; AD-016 |
| R-15 | High | Attribution/licensing incomplete | Verify terms and implement required credits before release |

## 13. Open decisions and implementation gates

| Open item | Resolve before |
|---|---|
| Exact verified alias table, canonical identity, conflict resolution and migration version | Identity implementation / remote saving |
| Snapshot schema, locale handling, refresh, retention, storage bounds and failure behavior | Remote saving |
| Current TMDB/JustWatch terms, metadata caching and snapshot permissions | Relevant retention/use; attribution before release |
| Server endpoint shapes, input bounds, response schema, timeout budget, retry and error mapping | Gateway implementation |
| Cache backend, TTL confirmation, invalidation, negative caching, concurrency and quota/rate limits | Remote traffic / public exposure |
| Details versus separate credits requests or `append_to_response` | Details implementation |
| Exact model interfaces, unknown genre/country policy, image sizes and remote patterns | Data contract / artwork implementation |
| Supported viewing regions, detection ordering, picker and no-region state | Provider implementation |
| Global Details loading/error/unavailable states and credits failure design | Details UI implementation |
| Search pagination interaction and short-title behavior | Search implementation |
| Recommendation candidate strategy, objective verification and subjective enrichment | Recommendation migration |
| Hosting provider, runtime, costs, secret setup, monitoring and rate-limit infrastructure | Hosted preview / production |
| Automated test framework and CI approach | Technical foundations |
| Figma access and exact visual verification | Relevant UI implementation |
| Attribution assets, approved wording and placement | Release |

Documentation discrepancy: Codex reports nine Figma links present in the UX/UI specification (lines 20–28), but an open-decisions entry still requests exact links (line 333). Owner previously confirmed adding the links. Correct the stale entry in a separately reviewed documentation change; link accessibility and visual inspection remain unverified. Do not silently modify the existing design handoff.

## 14. Handoff and next steps

1. Review and commit this document only.
2. Produce `implementation-plan.md` from this handoff and the functional specification, using a fresh repository inspection where necessary.
3. Resolve slice-specific blockers before authorizing changes; produce `qa-test-plan.md` with traceable acceptance criteria and fixtures.
4. Implement and validate one slice at a time; report files changed, checks, limitations and remaining risks. Do not commit or push without owner authorization.

Architecture approval is not evidence that the architecture is implemented, secure in production or licensed for release. No application code, repository configuration or credentials were changed by preparing this document.
