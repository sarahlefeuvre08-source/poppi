import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import creditsFixture from "../fixtures/tmdb/movie-credits.complete.json";
import detailsFixture from "../fixtures/tmdb/movie-details.complete.json";
import incompleteFixture from "../fixtures/tmdb/movie-details.incomplete.json";

import {
  createTmdbServerClient,
  TMDB_ATTEMPT_TIMEOUT_MS,
  TMDB_OPERATION_BUDGET_MS,
  TMDB_RETRY_DELAY_MS,
} from "@/lib/tmdb/server/client";
import type { TmdbLocale } from "@/types/movie-contracts";

const syntheticToken = "synthetic-test-read-token-not-secret";

function jsonResponse(
  payload: unknown,
  init: ResponseInit = {},
  responseMetadata: { redirected?: boolean; url?: string } = {},
) {
  const response = new Response(JSON.stringify(payload), {
    status: 200,
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  if (responseMetadata.redirected !== undefined) {
    Object.defineProperty(response, "redirected", {
      value: responseMetadata.redirected,
    });
  }
  if (responseMetadata.url !== undefined) {
    Object.defineProperty(response, "url", { value: responseMetadata.url });
  }
  return response;
}

function testClient(fetch: ReturnType<typeof vi.fn>, now?: () => number) {
  return createTmdbServerClient({
    fetch: fetch as typeof globalThis.fetch,
    readAccessToken: () => syntheticToken,
    now,
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, reject, resolve };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("TMDB server boundary and request security", () => {
  it("keeps the production client behind Next.js's server-only marker", () => {
    const source = readFileSync(
      new URL("../../src/lib/tmdb/server/client.ts", import.meta.url),
      "utf8",
    );
    const entrypoint = readFileSync(
      new URL("../../src/lib/tmdb/server/index.ts", import.meta.url),
      "utf8",
    );
    expect(source).toMatch(/^import "server-only";/);
    expect(entrypoint).toMatch(/^import "server-only";/);
  });

  it("uses only the fixed details endpoint, GET, redirect blocking and Bearer auth", async () => {
    const fetch = vi.fn(async () => jsonResponse(detailsFixture));
    const result = await testClient(fetch).getMovieDetails({
      movieId: 4242,
      locale: "en-US",
    });

    expect(result.ok).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.origin).toBe("https://api.themoviedb.org");
    expect(url.pathname).toBe("/3/movie/4242");
    expect(url.searchParams.get("language")).toBe("en-US");
    expect(init).toMatchObject({ method: "GET", redirect: "error", cache: "no-store" });
    expect(new Headers(init.headers).get("Authorization")).toBe(`Bearer ${syntheticToken}`);
  });

  it("uses only the fixed credits endpoint", async () => {
    const fetch = vi.fn(async () => jsonResponse(creditsFixture));
    const result = await testClient(fetch).getMovieCredits({
      movieId: 4242,
      locale: "fr-FR",
    });

    expect(result.ok).toBe(true);
    const [url] = fetch.mock.calls[0] as unknown as [URL];
    expect(url.href).toBe(
      "https://api.themoviedb.org/3/movie/4242/credits?language=fr-FR",
    );
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid movie ID %s before credential or fetch access",
    async (movieId) => {
      const fetch = vi.fn();
      const readAccessToken = vi.fn(() => syntheticToken);
      const client = createTmdbServerClient({ fetch, readAccessToken });
      const result = await client.getMovieDetails({ movieId, locale: "en-US" });
      expect(result).toEqual({
        ok: false,
        error: { code: "invalid_request", message: "The movie request is invalid." },
      });
      expect(readAccessToken).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("rejects an unsupported runtime locale before credential or fetch access", async () => {
    const fetch = vi.fn();
    const readAccessToken = vi.fn(() => syntheticToken);
    const client = createTmdbServerClient({ fetch, readAccessToken });
    const result = await client.getMovieDetails({
      movieId: 4242,
      locale: "es-ES" as TmdbLocale,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("invalid_request");
    expect(readAccessToken).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns a sanitized missing-configuration error without fetching", async () => {
    const fetch = vi.fn();
    const client = createTmdbServerClient({ fetch, readAccessToken: () => undefined });
    const result = await client.getMovieDetails({ movieId: 4242, locale: "en-US" });
    expect(result).toEqual({
      ok: false,
      error: {
        code: "misconfigured",
        message: "The movie service is not configured.",
      },
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not read credentials or fetch for an already-aborted request", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetch = vi.fn();
    const readAccessToken = vi.fn(() => syntheticToken);
    const client = createTmdbServerClient({ fetch, readAccessToken });
    const result = await client.getMovieDetails({
      movieId: 4242,
      locale: "en-US",
      signal: controller.signal,
    });
    expect(result).toMatchObject({ ok: false, error: { code: "cancelled" } });
    expect(readAccessToken).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects redirected responses", async () => {
    const fetch = vi.fn(async () => jsonResponse(detailsFixture, {}, { redirected: true }));
    const result = await testClient(fetch).getMovieDetails({
      movieId: 4242,
      locale: "en-US",
    });
    expect(result).toMatchObject({ ok: false, error: { code: "invalid_response" } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("rejects a response reporting a different upstream origin", async () => {
    const fetch = vi.fn(async () => jsonResponse(
      detailsFixture,
      {},
      { url: "https://redirect.invalid/3/movie/4242" },
    ));
    const result = await testClient(fetch).getMovieDetails({
      movieId: 4242,
      locale: "en-US",
    });
    expect(result).toMatchObject({ ok: false, error: { code: "invalid_response" } });
  });

  it("never returns a token or raw transport error text", async () => {
    const fetch = vi.fn(async () => {
      throw new Error(`failure containing ${syntheticToken} and Authorization`);
    });
    const result = await testClient(fetch).getMovieDetails({
      movieId: 4242,
      locale: "en-US",
    });
    expect(JSON.stringify(result)).not.toContain(syntheticToken);
    expect(JSON.stringify(result)).not.toContain("Authorization");
    expect(result).toMatchObject({ ok: false, error: { code: "upstream_unavailable" } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("successful TMDB operations", () => {
  it("returns validated English details", async () => {
    const result = await testClient(
      vi.fn(async () => jsonResponse(detailsFixture)),
    ).getMovieDetails({ movieId: 4242, locale: "en-US" });
    expect(result).toMatchObject({
      ok: true,
      data: {
        kind: "details",
        id: "tmdb:4242",
        title: "Fixture Movie",
        language: { requestedLocale: "en", requestedTmdbLocale: "en-US" },
      },
    });
  });

  it("returns validated French-requested details without assuming content language", async () => {
    const result = await testClient(
      vi.fn(async () => jsonResponse(detailsFixture)),
    ).getMovieDetails({ movieId: 4242, locale: "fr-FR" });
    expect(result).toMatchObject({
      ok: true,
      data: {
        language: { requestedLocale: "fr", requestedTmdbLocale: "fr-FR" },
        synopsis: { source: "requested", language: null },
      },
    });
  });

  it("preserves partial metadata", async () => {
    const result = await testClient(
      vi.fn(async () => jsonResponse(incompleteFixture)),
    ).getMovieDetails({ movieId: 4343, locale: "en-US" });
    expect(result).toMatchObject({
      ok: true,
      data: {
        id: "tmdb:4343",
        year: null,
        runtimeMinutes: null,
        synopsis: null,
        artwork: { poster: null, backdrop: null },
      },
    });
  });

  it("returns validated credits including portrait-less cast", async () => {
    const result = await testClient(
      vi.fn(async () => jsonResponse(creditsFixture)),
    ).getMovieCredits({ movieId: 4242, locale: "en-US" });
    expect(result).toMatchObject({
      ok: true,
      data: {
        movie: { id: "tmdb:4242" },
        directors: [{ name: "First Director" }, { name: "Second Director" }],
        cast: [
          { name: "Actor With Portrait" },
          { name: "Actor Without Portrait", portrait: null },
        ],
      },
    });
  });

  it.each([
    ["details", { ...detailsFixture, id: 9999 }],
    ["credits", { ...creditsFixture, id: 9999 }],
  ] as const)("rejects a mismatched %s response identity", async (operation, payload) => {
    const client = testClient(vi.fn(async () => jsonResponse(payload)));
    const result = operation === "details"
      ? await client.getMovieDetails({ movieId: 4242, locale: "en-US" })
      : await client.getMovieCredits({ movieId: 4242, locale: "en-US" });
    expect(result).toMatchObject({ ok: false, error: { code: "invalid_response" } });
  });
});

describe("TMDB failure mapping and retries", () => {
  it.each([401, 403] as const)("maps HTTP %s without retry", async (status) => {
    const fetch = vi.fn(async () => new Response(null, { status }));
    const result = await testClient(fetch).getMovieDetails({ movieId: 4242, locale: "en-US" });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "upstream_authentication", status },
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("maps HTTP 404 without retry", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 404 }));
    const result = await testClient(fetch).getMovieDetails({ movieId: 4242, locale: "en-US" });
    expect(result).toMatchObject({ ok: false, error: { code: "not_found" } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("maps HTTP 400 without retry", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 400 }));
    const result = await testClient(fetch).getMovieDetails({
      movieId: 4242,
      locale: "en-US",
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "upstream_unavailable", status: 400 },
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["120", 120],
    ["999999", 3_600],
    ["not-a-delay", null],
    ["-1", null],
    ["+1", null],
    ["1.5", null],
    ["2026-01-01T12:00:00Z", null],
    ["Wed, 01 Not 2026 12:00:00 GMT", null],
    [null, null],
  ])("maps Retry-After %s without retry", async (header, expected) => {
    const headers = header === null ? undefined : { "Retry-After": header };
    const fetch = vi.fn(async () => new Response(null, { status: 429, headers }));
    const result = await testClient(fetch).getMovieDetails({ movieId: 4242, locale: "en-US" });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "rate_limited", retryAfterSeconds: expected },
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("parses an HTTP-date Retry-After value", async () => {
    const now = Date.UTC(2026, 0, 1, 12, 0, 0);
    const fetch = vi.fn(async () => new Response(null, {
      status: 429,
      headers: { "Retry-After": new Date(now + 5_000).toUTCString() },
    }));
    const result = await testClient(fetch, () => now).getMovieDetails({
      movieId: 4242,
      locale: "en-US",
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "rate_limited", retryAfterSeconds: 5 },
    });
  });

  it.each([
    "Sunday, 06-Nov-94 08:49:37 GMT",
    "Sun Nov  6 08:49:37 1994",
  ])("parses supported legacy HTTP-date value %s as GMT", async (header) => {
    const now = Date.UTC(1994, 10, 6, 8, 49, 32);
    const fetch = vi.fn(async () => new Response(null, {
      status: 429,
      headers: { "Retry-After": header },
    }));
    const result = await testClient(fetch, () => now).getMovieDetails({
      movieId: 4242,
      locale: "en-US",
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "rate_limited", retryAfterSeconds: 5 },
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("maps a valid past HTTP-date Retry-After value to zero seconds", async () => {
    const now = Date.UTC(2026, 0, 1, 12, 0, 0);
    const fetch = vi.fn(async () => new Response(null, {
      status: 429,
      headers: { "Retry-After": new Date(now - 5_000).toUTCString() },
    }));
    const result = await testClient(fetch, () => now).getMovieDetails({
      movieId: 4242,
      locale: "en-US",
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "rate_limited", retryAfterSeconds: 0 },
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([408, 500, 502, 503, 504])(
    "retries transient HTTP %s once and can recover",
    async (status) => {
      vi.useFakeTimers();
      const fetch = vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status }))
        .mockResolvedValueOnce(jsonResponse(detailsFixture));
      const promise = testClient(fetch).getMovieDetails({ movieId: 4242, locale: "en-US" });
      await vi.advanceTimersByTimeAsync(TMDB_RETRY_DELAY_MS);
      const result = await promise;
      expect(result.ok).toBe(true);
      expect(fetch).toHaveBeenCalledTimes(2);
    },
  );

  it("never exceeds one retry", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(async () => new Response(null, { status: 503 }));
    const promise = testClient(fetch).getMovieDetails({ movieId: 4242, locale: "en-US" });
    await vi.advanceTimersByTimeAsync(TMDB_RETRY_DELAY_MS);
    const result = await promise;
    expect(result).toMatchObject({
      ok: false,
      error: { code: "upstream_unavailable", status: 503 },
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("retries a native fetch-style network failure once", async () => {
    vi.useFakeTimers();
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("synthetic network failure"))
      .mockResolvedValueOnce(jsonResponse(detailsFixture));
    const promise = testClient(fetch).getMovieDetails({ movieId: 4242, locale: "en-US" });
    await vi.advanceTimersByTimeAsync(TMDB_RETRY_DELAY_MS);
    expect((await promise).ok).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("rejects invalid JSON without retry", async () => {
    const fetch = vi.fn(async () => new Response("not-json", { status: 200 }));
    const result = await testClient(fetch).getMovieDetails({ movieId: 4242, locale: "en-US" });
    expect(result).toMatchObject({ ok: false, error: { code: "invalid_response" } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("rejects an invalid DTO without retry", async () => {
    const fetch = vi.fn(async () => jsonResponse({ id: "4242" }));
    const result = await testClient(fetch).getMovieDetails({ movieId: 4242, locale: "en-US" });
    expect(result).toMatchObject({ ok: false, error: { code: "invalid_response" } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("bounds fetch and response-body consumption and retries only once", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(async (_url: URL, init?: RequestInit) => ({
      ok: true,
      redirected: false,
      status: 200,
      url: "",
      headers: new Headers(),
      text: () => new Promise<string>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        }, { once: true });
      }),
    } as Response));

    const promise = testClient(fetch).getMovieDetails({ movieId: 4242, locale: "en-US" });
    await vi.advanceTimersByTimeAsync(TMDB_ATTEMPT_TIMEOUT_MS);
    await vi.advanceTimersByTimeAsync(TMDB_RETRY_DELAY_MS);
    await vi.advanceTimersByTimeAsync(TMDB_ATTEMPT_TIMEOUT_MS);
    const result = await promise;
    expect(result).toMatchObject({ ok: false, error: { code: "timeout" } });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(TMDB_OPERATION_BUDGET_MS).toBeGreaterThanOrEqual(
      TMDB_ATTEMPT_TIMEOUT_MS * 2 + TMDB_RETRY_DELAY_MS,
    );
  });

  it("uses the overall deadline to abort an active later attempt", async () => {
    vi.useFakeTimers();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockImplementationOnce(async (_url: URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("aborted", "AbortError"));
          }, { once: true });
        }));
    const client = createTmdbServerClient({
      fetch: fetch as typeof globalThis.fetch,
      readAccessToken: () => syntheticToken,
      setTimer: (callback, delay) => setTimeout(
        callback,
        delay === TMDB_ATTEMPT_TIMEOUT_MS ? 30_000 : delay,
      ),
    });

    const promise = client.getMovieDetails({ movieId: 4242, locale: "en-US" });
    await vi.advanceTimersByTimeAsync(TMDB_RETRY_DELAY_MS);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(
      TMDB_OPERATION_BUDGET_MS - TMDB_RETRY_DELAY_MS,
    );

    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "timeout" },
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("distinguishes caller cancellation and does not retry", async () => {
    const controller = new AbortController();
    const removeListener = vi.spyOn(controller.signal, "removeEventListener");
    const fetch = vi.fn(async (_url: URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        }, { once: true });
      }));
    const promise = testClient(fetch).getMovieDetails({
      movieId: 4242,
      locale: "en-US",
      signal: controller.signal,
    });
    controller.abort();
    const result = await promise;
    expect(result).toMatchObject({ ok: false, error: { code: "cancelled" } });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(removeListener).toHaveBeenCalled();
  });
});

describe("in-flight request deduplication", () => {
  it("shares one identical request and removes it after completion", async () => {
    const pending = deferred<Response>();
    const fetch = vi
      .fn()
      .mockImplementationOnce(() => pending.promise)
      .mockImplementation(async () => jsonResponse(detailsFixture));
    const client = testClient(fetch);
    const first = client.getMovieDetails({ movieId: 4242, locale: "en-US" });
    const second = client.getMovieDetails({ movieId: 4242, locale: "en-US" });
    expect(first).toBe(second);
    expect(fetch).toHaveBeenCalledTimes(1);
    pending.resolve(jsonResponse(detailsFixture));
    await expect(first).resolves.toMatchObject({ ok: true });

    await client.getMovieDetails({ movieId: 4242, locale: "en-US" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("does not combine different operation, movie or locale contexts", async () => {
    const fetch = vi.fn(async (url: URL) =>
      url.pathname.endsWith("/credits")
        ? jsonResponse(creditsFixture)
        : jsonResponse({ ...detailsFixture, id: Number(url.pathname.split("/").at(-1)) }),
    );
    const client = testClient(fetch);
    await Promise.all([
      client.getMovieDetails({ movieId: 4242, locale: "en-US" }),
      client.getMovieDetails({ movieId: 4242, locale: "fr-FR" }),
      client.getMovieDetails({ movieId: 4343, locale: "en-US" }),
      client.getMovieCredits({ movieId: 4242, locale: "en-US" }),
    ]);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it("keeps in-flight registries independent between client instances", async () => {
    const firstPending = deferred<Response>();
    const secondPending = deferred<Response>();
    const fetch = vi
      .fn()
      .mockImplementationOnce(() => firstPending.promise)
      .mockImplementationOnce(() => secondPending.promise);
    const firstClient = testClient(fetch);
    const secondClient = testClient(fetch);

    const first = firstClient.getMovieDetails({ movieId: 4242, locale: "en-US" });
    const second = secondClient.getMovieDetails({ movieId: 4242, locale: "en-US" });
    expect(fetch).toHaveBeenCalledTimes(2);

    firstPending.resolve(jsonResponse(detailsFixture));
    secondPending.resolve(jsonResponse(detailsFixture));
    await expect(first).resolves.toMatchObject({ ok: true });
    await expect(second).resolves.toMatchObject({ ok: true });
  });

  it("removes a failed request from the registry", async () => {
    const fetch = vi.fn(async () => new Response("invalid", { status: 200 }));
    const client = testClient(fetch);
    await client.getMovieDetails({ movieId: 4242, locale: "en-US" });
    await client.getMovieDetails({ movieId: 4242, locale: "en-US" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("does not let one signalled consumer cancel another consumer", async () => {
    const shared = deferred<Response>();
    const fetch = vi
      .fn()
      .mockImplementationOnce(() => shared.promise)
      .mockImplementationOnce(async (_url: URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("aborted", "AbortError"));
          }, { once: true });
        }));
    const client = testClient(fetch);
    const first = client.getMovieDetails({ movieId: 4242, locale: "en-US" });
    const controller = new AbortController();
    const second = client.getMovieDetails({
      movieId: 4242,
      locale: "en-US",
      signal: controller.signal,
    });
    controller.abort();
    await expect(second).resolves.toMatchObject({
      ok: false,
      error: { code: "cancelled" },
    });
    shared.resolve(jsonResponse(detailsFixture));
    await expect(first).resolves.toMatchObject({ ok: true });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
