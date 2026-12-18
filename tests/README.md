# Poppi automated tests

Run the deterministic suite once:

```bash
pnpm test:run
```

Run in local watch mode:

```bash
pnpm test
```

## Organization

- `unit/` covers pure recommendation, identity, localization and mapping logic.
- `integration/` covers providers with isolated jsdom storage.
- `fixtures/tmdb/` contains minimal synthetic TMDB-shaped JSON. It must not contain copied live responses, credentials or authorization headers.

The default test setup replaces `fetch` with a function that rejects. Tests that eventually exercise transport code must provide an explicit mock. Live TMDB requests must remain opt-in and separate from `pnpm test:run`.

The separately configured `pnpm test:tmdb:live` command is documented in
`docs/tmdb/live-smoke-test.md`. Without its explicit opt-in it performs zero
requests and reports `SKIPPED`. Do not authorize or run it merely to validate the
default suite.

Provider tests use jsdom's test-local `localStorage`; they never read or write the owner's browser storage.
