# TMDB live smoke test

**Ticket:** TMDB-006

**Status:** Delivered — owner-authorized live smoke and final validation passed

## Purpose and fixed scope

This developer-only command verifies Poppi's existing server-only TMDB client,
runtime contracts, mapping and TMDB-only resolver path against one future
owner-authorized upstream case. It does not change the application UI, catalogue,
storage or production behavior.

The scope is fixed in source and accepts no command-line movie, locale, endpoint
or URL input:

1. Details — movie `157336` (Interstellar) — `en-US`;
2. Credits — movie `157336` — `en-US`;
3. Details — movie `157336` — `fr-FR`;
4. Credits — movie `157336` — `fr-FR`.

Operations run sequentially. The existing TMDB client may make at most two
attempts per operation under its established retry policy. A separate counting
transport prevents more than eight actual HTTP attempts for the whole command.
The harness adds no retry layer and never reruns itself.

## Security and prerequisites

The pre-live documentation gates are closed, and the first owner-authorized run
is recorded below. Any rerun remains prohibited until the owner separately
authorizes it under the recorded licensing assessment and approves a new request
budget.

The harness requires both environment variables below:

- `POPPI_TMDB_LIVE_SMOKE=1` — explicit execution opt-in;
- `TMDB_READ_ACCESS_TOKEN` — server-side TMDB API read access token.

Never prefix the token with `NEXT_PUBLIC_`, put it in a command argument, print
it, commit it or copy it into a fixture. The dedicated Vitest process does not
run through Next.js environment loading and does **not** load `.env.local`
automatically.

After pre-live closure and separate owner execution authorization, the preferred
macOS/zsh procedure is an isolated subshell with masked input and cleanup/signal
traps. Copy the complete block; enter the token only at the prompt:

```zsh
(
  cleanup_tmdb_smoke_environment() {
    unset POPPI_TMDB_TOKEN_INPUT TMDB_READ_ACCESS_TOKEN POPPI_TMDB_LIVE_SMOKE
  }
  trap cleanup_tmdb_smoke_environment EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM

  if ! IFS= read -rs "POPPI_TMDB_TOKEN_INPUT?TMDB read access token: "; then
    printf '\nToken entry cancelled.\n' >&2
    exit 1
  fi
  printf '\n'

  if [[ -z "$POPPI_TMDB_TOKEN_INPUT" ]]; then
    printf 'No token entered; live smoke test not started.\n' >&2
    exit 1
  fi

  export TMDB_READ_ACCESS_TOKEN="$POPPI_TMDB_TOKEN_INPUT"
  unset POPPI_TMDB_TOKEN_INPUT
  POPPI_TMDB_LIVE_SMOKE=1 pnpm test:tmdb:live
)
```

The token is not echoed, stored in shell history or placed in process arguments.
The opt-in applies only to that one command. Signal traps terminate the isolated
shell with conventional statuses; the separate EXIT trap removes the temporary
variables after success, failure, interruption or cancellation.

### Synthetic shell-procedure validation — 2026-12-18

The documented wrapper was exercised in isolated managed zsh/PTY sessions with
a synthetic token and a harmless local command substitute. No TMDB command,
credential file or live network request was used.

| Scenario | Result |
|---|---|
| Masked input and successful command | Pass — command status preserved; temporary variables absent from the observing parent shell |
| Empty input | Pass — rejected before command execution; temporary variables absent |
| Cancelled/failed input (EOF) | Pass — sanitized cancellation message and non-zero status; temporary variables absent |
| Non-zero substituted command | Pass — command status preserved; EXIT cleanup ran |
| SIGINT during credential entry | Pass after correction — isolated shell exits with status 130 and EXIT cleanup runs |
| SIGINT during substituted command | Pass — isolated shell exits with status 130 and EXIT cleanup runs |
| SIGTERM during substituted command | Pass — isolated shell exits with status 143 and EXIT cleanup runs |

The original combined `EXIT HUP INT TERM` cleanup trap did not terminate the
shell after `SIGINT` during input; it could continue reading. The corrected
procedure uses terminating signal traps plus a separate EXIT cleanup trap. The
synthetic token did not appear in captured output. Static inspection confirms
that the token is not passed as an argument and the wrapper contains no history
or file-writing operation. The owner's shell history, credential files and real
environment values were not inspected.

An ignored root `.env.local` remains a supported but non-preferred alternative.
It must be loaded explicitly with `set -a; source .env.local; set +a` before the
command because the live Vitest configuration does not load it. `.env.local`
must never be committed and should be removed after use if created solely for
the smoke test.

Do not run that command until the owner separately authorizes live execution.
Running `pnpm test:tmdb:live` without the opt-in prints a sanitized `SKIPPED`
report, reads no credential and performs zero requests. An explicitly enabled
run with missing configuration or any incomplete/failed operation exits
non-successfully through the live Vitest assertion.

If variables were configured manually outside the isolated procedure, clean
them up with:

```bash
unset POPPI_TMDB_LIVE_SMOKE TMDB_READ_ACCESS_TOKEN
```

## Isolation from normal tests

`pnpm test:run` explicitly excludes `tests/live/**` and retains the global
rejecting `fetch` guard. The separate `vitest.live.config.mts` includes only the
live harness file and has no default-suite setup hook. Credentials are read only
after the explicit opt-in check. Normal tests, builds and module imports require
no credential and perform no TMDB request.

## Validation and stopping behavior

Successful Details and Credits responses pass through the existing TMDB-003
client and TMDB-004 runtime validators/mappers. Details additionally traverse
the TMDB-005 composite resolver through the existing server adapter without a
duplicate request. The harness checks:

- `tmdb:157336` identity and source consistency across locales/resources;
- requested locale provenance without assuming every field is translated;
- nullable title, year, runtime, synopsis, rating and independent artwork;
- fixed-origin artwork mapping;
- director/cast identities and ordering;
- support for cast members without portraits;
- valid absence without fabricated placeholders.

Authentication failure, rate limiting, cancellation, invalid responses,
identity mismatch or exhausted request budget stop subsequent operations. The
existing client retains its eight-second per-attempt timeout, one eligible retry,
250 ms retry delay and provisional 17-second per-operation budget. A separate
75-second harness deadline propagates cancellation through active requests and
retry delays. Vitest has an explicit 90-second outer timeout and zero automatic
test retries. The harness deadline timer and caller-abort listener are removed on
every exit path.

## Sanitized report

Output is restricted to execution status, approved movie ID, locale, resource,
validation status, identity consistency, metadata presence/absence, sanitized
error category, actual HTTP attempt count and overall `PASS`, `FAIL` or
`SKIPPED`. Real response objects, bodies, metadata values, synopses, cast lists,
headers, credentials, environment values, raw exceptions and stack traces are
never included or saved.

No live payload fixture, response dump or cache is created.

Deterministic offline coverage has passed a synthetic exception containing
credential, Authorization-header, response-body and stack markers through the
client and final report formatter; none appeared in the allowlisted report.
This verifies the application reporting boundary, not every possible Vitest
subprocess/reporter failure path. Full subprocess-level reporter capture has not
been exercised and remains a residual defense-in-depth limitation, not evidence
of a known credential leak.

After every authorized live execution, a mandatory post-smoke review must inspect
the complete terminal output, test artifacts, generated files and Git status for
credentials, authorization values, raw payloads or unexpected diagnostics before
TMDB-006 can close. The live run must not be described as exhaustively safe until
that review passes.

DOC-04 is closed for pre-live documentation purposes with this residual
limitation explicitly retained. It does not close AC05, which requires the
mandatory post-smoke exposure and artifact review.

## Authorized execution record — 2026-12-18

The owner explicitly authorized and executed the fixed-scope smoke test locally
on macOS. This record is owner-provided evidence; Codex did not execute another
live request or inspect the owner's complete terminal session.

- Overall result: PASS; command exit code: 0.
- Vitest: 1/1 test file and 1/1 test passed.
- Actual HTTP attempts: 4 of the approved maximum 8.
- Scope: Interstellar (`157336`), `en-US` and `fr-FR`, Details and Credits.
- The owner-reported screenshot directly shows successful French schema,
  mapping and identity checks plus the expected sanitized metadata-presence
  indicators. English success is supported by the overall PASS result; its
  individual report entries were outside the visible screenshot.
- Owner-reported duration: 634 ms test duration and 967 ms total Vitest
  duration. These values are execution evidence, not a performance benchmark.
- Parent-shell credential cleanup: PASS; owner-reported post-run
  `git status --short`: empty.

A Codex post-smoke repository review found no tracked or untracked change,
response dump, live fixture, snapshot, smoke artifact, credential-related file
or leftover DOC-03 wrapper. Environment filenames remain ignored. The only
matching ignored generated file was the ordinary Next.js development log under
`.next`; its contents were not inspected and it is not smoke evidence.

The owner subsequently confirmed visual inspection of the complete terminal
output: both English operations passed, and no credentials, authentication
headers, raw TMDB payloads or sensitive information appeared. The owner-local
standard Turbopack production build and final repository-integrity check also
passed. These are owner-executed checks; Codex did not inspect the complete
terminal session or rerun the live smoke.

AC05 and AC07 are therefore closed. The residual lack of full subprocess-level
Vitest reporter capture remains documented as a non-blocking defense-in-depth
limitation and must not be described as exhaustive reporter confidentiality
verification.

## Known limitations and attribution

- This is a narrow compatibility smoke test, not a performance, availability or
  completeness guarantee.
- Mutable values such as ratings, vote totals and cast size are intentionally not
  asserted.
- A French request does not prove that every returned field is French; the
  existing provenance contract remains authoritative.
- Production caching, persistence, aliases, UI integration and abuse controls
  remain disabled or deferred.
- DATA-001 remains open and deferred to EP-05.
- Attribution, caching, retention and release requirements remain continuing
  obligations for later integration and any production release.

TMDB is the intended upstream data source for this controlled test. See the
[official TMDB attribution guidance](https://developer.themoviedb.org/docs/attribution).
