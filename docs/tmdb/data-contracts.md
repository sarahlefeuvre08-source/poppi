# TMDB movie data contracts

**Ticket:** TMDB-004

**Status:** Implemented contract and mapping boundary; no remote consumer enabled

## Boundaries

TMDB JSON is untrusted. `src/lib/movies/tmdb-schemas.ts` validates summary,
details and credits payloads independently with Zod before mapping. Unknown
upstream fields are discarded. Validation does not coerce strings into numbers
and returns a structured `invalid_tmdb_payload` result containing safe issue
paths, codes and messages.

Validated DTOs remain separate from Poppi contracts in
`src/types/movie-contracts.ts`:

- `MovieSummary` contains identity and list-safe metadata only.
- `MovieDetails` adds runtime, synopsis provenance, directors and production
  countries. Directors are supplied by composing validated credits.
- `MovieCredits` retains ordered cast and every director.
- `Artwork` represents poster and backdrop independently.
- `SourceAwareRating` distinguishes missing, unrated and rated values and keeps
  the rating source explicit.
- `LanguageProvenance` records the requested Poppi/TMDB locale separately from
  original or confirmed content language.

`WatchAvailability` remains deferred. TMDB-005 defines the non-persisting
`SavedMovieSnapshot` and proposed V2 storage boundary in
`src/lib/movies/movie-library-contracts.ts`.

## Saved movie snapshot boundary

The approved snapshot is a minimal, localized last-known representation. It
contains:

- a canonical identity used as the proposed snapshot record key;
- the source-aware identity of the selected metadata record;
- nullable title, release year and artwork reference;
- `LanguageProvenance`, keeping requested locale separate from original or
  otherwise confirmed language information;
- an ISO refresh timestamp.

It does not contain upstream payloads, credits, provider availability,
credentials, image bytes or recommendation tags. Runtime validation rejects
inconsistent identity fields, invalid locale pairs, malformed timestamps and a
snapshot key that does not match `canonicalId`.

The proposed `poppi-movie-library-v2` shape is represented by a schema only; no
storage key, browser write, retention policy or migration activation is
implemented by TMDB-005. Snapshot conflicts between equivalent identities are
reported explicitly instead of selecting and discarding one representation.

Structural validation confirms that each identity is internally consistent and
that a V2 record key matches `canonicalId`. It cannot prove that two different
source identities describe the same movie. The shared registry-aware validator
therefore additionally checks that snapshot `canonicalId`, metadata `identity`
and the requested movie canonicalize to the same explicit alias group. Migration
and the composite resolver both use this semantic boundary. Resolver failures
preserve a valid matching snapshot; invalid or unrelated snapshots are omitted
with a typed, sanitized diagnostic.

## Missing-data semantics

New contracts use `null` or empty collections for unavailable optional
metadata. They do not use `0`, an empty string, a fallback image or fabricated
copy to make missing remote data appear present. A summary never gains detail
fields merely because they were absent upstream.

For directors specifically, `null` means credits have not yet been loaded;
after validated credits are composed, an empty array means credits were loaded
and no director was supplied.

Rating states are explicit:

- missing vote data → `status: "missing"`;
- zero votes → `status: "unrated"`;
- a value with votes → `status: "rated"`, source `tmdb` and its vote count.

Local IMDb values remain source `imdb`; the TMDB mapper never fills an IMDb
field with a TMDB value in the new contracts.

## Identity, metadata and artwork

Local IDs remain unchanged. Remote IDs reuse the existing `tmdb:<id>` identity
helper. No aliasing, title matching or storage migration occurs here.

Genres keep the TMDB numeric identifier and a nullable Poppi canonical genre
identifier. Unknown TMDB genres therefore remain identifiable without becoming
an invented local category. Production country codes are normalized to upper
case and valid unrecognized two-letter codes are retained.

Only validated TMDB image paths are accepted. URLs are constructed at the
fixed `https://image.tmdb.org/t/p` boundary with an allowlisted size; arbitrary
external artwork URLs are rejected. Poster and backdrop may be present or
missing independently.

## Credits and localization

Credits keep stable TMDB person identity, name, optional character, cast order
and an optional portrait. Cast members without portraits remain in the result.
All crew entries with job `Director` are retained in upstream order. Details
and credits must have the same movie identity before they are composed.

Poppi locale `en` maps to `en-US`; `fr` maps to `fr-FR`. A localized title falls
back to the original title when absent. Requested locale is not treated as proof
of synopsis language. A caller may explicitly supply a confirmed synopsis
language. An explicitly obtained English synopsis can be supplied as a French
fallback and is then labeled `english-fallback`; this ticket performs no
fallback request.

## Legacy compatibility

The existing required-field `Movie` type and all current UI consumers remain
unchanged. `local-movie-adapter.ts` exposes the local catalogue through the new
contracts without changing its identity or display data. `mapTmdbMovie` remains
a narrow legacy adapter for existing Phase 1 callers; only that adapter converts
explicit absence to the old required placeholders. New remote code must consume
the validated summary/details/credits contracts instead.

## Assumptions to verify in TMDB-006

- Exact nullable/omitted behavior of summary, details and credits fields.
- Whether all accepted image-path characters cover current upstream responses.
- Credits ordering and the continued presence of person IDs and cast `order`.
- Whether requested localized text needs an additional language signal beyond
  the current upstream fields.
- Current TMDB attribution, caching and metadata-retention requirements.
