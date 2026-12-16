# TMDB movie identity and composite resolver

**Ticket:** TMDB-005

**Status:** Implemented technical boundary; production aliases and persistence
activation remain disabled

## Identity rules

The ten existing local catalogue IDs remain unchanged. Remote movie IDs use the
canonical `tmdb:<positive-safe-integer>` form. Prefix classification is separate
from strict parsing so malformed namespaced input cannot fall through as a local
movie. Strict parsing rejects signs, whitespace, leading zeroes, fractions,
exponential/hexadecimal syntax, unsafe integers and trailing line terminators.

Unknown non-namespaced strings remain syntactically representable for recovery.
Whether a local ID exists is established by the resolver, not syntax parsing.

## Alias registry

Alias groups are explicit and flat. Each group has one canonical identity, the
canonical identity belongs to its own group, and an identity cannot appear in
multiple groups. Structural validation rejects invalid, duplicate, overlapping
or contradictory configuration and freezes the validated public data.

The production registry is empty. Test fixtures are synthetic. Registry
validation cannot prove that two IDs describe the same real-world work; every
production correspondence requires evidence and owner approval. Titles, years
and artwork are never alias evidence.

Canonicalization is policy-neutral. The approved future hybrid direction may
prefer an existing local ID, while remote-only records retain their `tmdb:` ID.
Canonical identity is distinct from the source identity of metadata selected by
the resolver.

## Composite resolution order

The client-safe resolver validates the request, looks up explicit equivalents,
then evaluates source candidates in the requested order:

1. `local-first` (default) supports existing local behavior and avoids remote
   work when local metadata resolves. All local aliases are tried in registry
   order, followed by all TMDB aliases in registry order.
2. `remote-first` selects remote metadata when available and may fall back to a
   verified local equivalent. TMDB aliases are tried in registry order before
   local aliases.
3. `requested-source-first` tries the source named by the requested identity
   before an equivalent source. Registry order remains authoritative within
   each source category; the exact requested ID is not promoted within it.

Direct TMDB identities without a local alias use the injected remote source. A
missing local candidate proceeds to the next candidate. Remote `not-found`, a
temporary failure or an identity-mismatched response may proceed to a verified
fallback candidate; the final unresolved reason retains the last remote failure.
Remote cancellation stops immediately and never falls back.

Malformed IDs access neither source and take precedence over cancellation. Once
request identity is valid, an already-aborted signal returns `cancelled` before
source access. The signal is checked before every candidate and after every
awaited source operation, so obsolete results are discarded and no subsequent
fallback starts. Local sources do not need to implement cancellation internally.

Unknown local IDs and unresolved remote IDs return explicit results. Supplied
snapshots first pass structural validation and then registry-aware semantic
validation. Exact and explicitly aliased identities are accepted. An invalid,
internally inconsistent or unrelated snapshot is omitted and reported through a
safe `snapshotDiagnostic`, without changing the independent movie resolution
outcome. A valid matching snapshot is preserved for unresolved results.

The resolver introduces no retry behavior. The server adapter imports
`server-only` and delegates once to the existing TMDB-003 client, preserving its
timeout, retry, cancellation, deduplication and sanitized-error behavior. The
client-safe resolver imports neither the TMDB client nor credentials.

## Proposed V2 migration boundary

Migration is a pure runtime-validated transformation. It performs no browser
storage access. Memberships are canonicalized and deduplicated with the existing
invariants:

- watched if any equivalent identity was watched;
- favorite only when the canonical result is watched;
- watchlist only when the canonical result is not watched.

Unknown IDs and unrelated memberships remain present. Inputs are not mutated and
the transformation is idempotent. Supplied snapshots are preserved. Different
snapshots collapsing to one canonical identity stop migration with an explicit
`snapshot-conflict`; no winner policy has been approved.

Onboarding favorite movie IDs are taste signals, not library favorites. A pure
alias-aware helper exists for fixture validation, but Settings storage is not
changed or migrated.

Collection deduplication retains the first metadata record in input order while
reporting the separate canonical identity. This is a deterministic technical
foundation policy, not the definitive future UI metadata-selection policy.

## Deferred decisions and risks

- No real alias mappings are populated.
- No V1 or V2 localStorage key is read, written or deleted by the new modules.
- Snapshot retention, pruning, refresh, quota failure and rollback execution are
  deferred.
- The existing V1 hydration path can replace structurally malformed data with
  catalogue defaults and then persist those defaults. This is tracked as
  DATA-001 and is not changed by TMDB-005.
