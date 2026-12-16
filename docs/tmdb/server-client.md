# TMDB server client

**Ticket:** TMDB-003

**Status:** Implemented internal transport boundary; no live consumer or public endpoint enabled

## Server-only boundary and operations

The TMDB transport lives under `src/lib/tmdb/server/`. Its production entry
points import Next.js's `server-only` marker, so a Client Component cannot
import the module into a browser bundle. The module is not used by the current
application UI and does not change the local catalogue.

`createTmdbServerClient()` exposes only two typed operations:

- `getMovieDetails()` requests `GET /3/movie/{id}`;
- `getMovieCredits()` requests `GET /3/movie/{id}/credits`.

Callers supply a positive safe-integer movie ID, `en-US` or `fr-FR`, and an
optional cancellation signal. They cannot supply a host, arbitrary path,
method, URL, authorization header or generic TMDB operation.

## Credential convention

The client lazily reads `TMDB_READ_ACCESS_TOKEN` on the server when an operation
is executed. It does not read a credential during module import, normal builds
or offline tests. A missing or unreadable value returns a sanitized
`misconfigured` error before any request is made.

For a future authorized local smoke test, a developer may place
`TMDB_READ_ACCESS_TOKEN=<TMDB read access token>` in a root `.env.local` file.
The value must never use a `NEXT_PUBLIC_` prefix, be committed, printed, copied
into a fixture or included in an error report. Hosted environments must use
their protected secret configuration. This ticket creates and reads no secret
file and makes no live request.

## Fixed-origin and response security

Requests are constructed with `URL` from the fixed
`https://api.themoviedb.org/3` boundary. The client uses `GET`, Bearer
authentication, `redirect: "error"` and `cache: "no-store"`. It rejects a
response that reports a redirect or an origin, path or locale query different
from the expected operation.

Caller input is validated before credential lookup or transport use. Successful
JSON is treated as untrusted and passed through the TMDB-004 runtime validators
and mappers. The mapped movie identity must match the requested ID. Details and
credits remain independently callable, and missing-data, rating-source and
language-provenance semantics come from the established contracts. The client
does not perform a language-fallback request.

## Timeouts, retries and cancellation

Each attempt has an eight-second timeout covering both the fetch and response
body consumption. A caller abort is reported as `cancelled`; an internal
deadline is reported as `timeout`. Timers and abort listeners are removed on
completion paths.

At most one retry is allowed. It applies only to native fetch-style network
failures, attempt timeouts, HTTP 408, and HTTP 500, 502, 503 or 504. The retry
delay is 250 milliseconds and is cancellable. Invalid input, missing
configuration, 400, 401/403, 404, 429, redirected responses, invalid JSON,
invalid DTOs, identity mismatches and intentional cancellation are not retried.

HTTP 429 is returned immediately as `rate_limited`. A valid numeric or HTTP-date
`Retry-After` value is converted to seconds and capped at one hour. HTTP dates
must match a recognized HTTP-date wire format before parsing; signed or
fractional delay values, arbitrary date-like strings, and other malformed values
remain `null`. A valid past date becomes zero seconds.

The overall operation budget is 17 seconds. This is intentionally slightly
larger than two eight-second attempts plus the 250-millisecond delay, allowing
the approved retry sequence to complete while still providing an independent
upper safety bound.

## In-flight deduplication

Concurrent operations without caller cancellation signals are deduplicated by
operation, movie ID and locale within one client instance and process. Completed
or failed promises are removed immediately; results are not retained as a
cache.

Requests with a caller signal conservatively bypass deduplication. This prevents
one consumer's cancellation from aborting an unrelated consumer. Different
operations, IDs and locales are never combined. A more elaborate shared-request
subscriber model is deferred until a real application consumer demonstrates a
need for it.

## Typed errors and logging

Operations return a discriminated result with these internal error codes:

- `invalid_request`
- `misconfigured`
- `upstream_authentication`
- `not_found`
- `rate_limited`
- `timeout`
- `cancelled`
- `upstream_unavailable`
- `invalid_response`

Messages are fixed and sanitized. Returned errors contain no token, complete
header, response body, raw transport message, stack or request configuration.
The transport currently emits no logs, avoiding an unnecessary sensitive-data
surface. Future logging must use an explicit structured allowlist rather than
serializing requests or exceptions.

## Offline verification

Vitest uses injected synthetic transport responses and fake timers. The test
environment aliases `server-only` to an empty test stub while a static assertion
checks the production import marker. A controlled temporary Client Component
build probe verifies Next.js rejects the real server-only import; the probe is
removed immediately after verification. The default global fetch guard remains
active, and no test requires a credential or live TMDB access.

## Deferred work

This client is an internal foundation only. It deliberately adds no public
Route Handler, persistent/shared cache, search/discover/provider operation,
distributed rate limiter, alias migration, remote saving or UI integration.
Before a browser-accessible endpoint exists, Poppi must select deployment-aware
abuse controls and verify current TMDB caching, retention, attribution and
licensing requirements. Credential provisioning and any live smoke test require
separate owner authorization.
