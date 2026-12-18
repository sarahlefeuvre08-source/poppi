# TMDB live smoke test

**Ticket:** TMDB-006

**Status:** Offline harness implemented; live execution not yet authorized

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

Live execution remains prohibited until both current TMDB terms/security review
and a separate owner execution authorization are complete. Each authorized rerun
requires a separately approved request budget.

The harness requires both environment variables below:

- `POPPI_TMDB_LIVE_SMOKE=1` — explicit execution opt-in;
- `TMDB_READ_ACCESS_TOKEN` — server-side TMDB API read access token.

Never prefix the token with `NEXT_PUBLIC_`, put it in a command argument, print
it, commit it or copy it into a fixture. The dedicated Vitest process does not
run through Next.js environment loading and does **not** load `.env.local`
automatically.

After licensing clearance and separate owner execution authorization, the
preferred macOS/zsh procedure is an isolated subshell with masked input and an
exit trap. Copy the complete block; enter the token only at the prompt:

```zsh
(
  trap 'unset POPPI_TMDB_TOKEN_INPUT TMDB_READ_ACCESS_TOKEN POPPI_TMDB_LIVE_SMOKE' EXIT HUP INT TERM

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
The opt-in applies only to that one command. The subshell and trap remove the
temporary variables after success, failure, interruption or cancellation.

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
- Current TMDB terms, attribution, caching and retention requirements must be
  verified before live execution or later production integration.

TMDB is the intended upstream data source for this controlled test. See the
[official TMDB attribution guidance](https://developer.themoviedb.org/docs/attribution).
