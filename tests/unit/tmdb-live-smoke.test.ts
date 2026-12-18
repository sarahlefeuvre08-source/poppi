import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import creditsFixture from "../fixtures/tmdb/movie-credits.complete.json";
import detailsFixture from "../fixtures/tmdb/movie-details.complete.json";
import incompleteFixture from "../fixtures/tmdb/movie-details.incomplete.json";

import {
  createAttemptBudgetedFetch,
  formatTmdbLiveSmokeReport,
  runTmdbLiveSmoke,
  TMDB_LIVE_SMOKE_DEADLINE_MS,
  TMDB_LIVE_SMOKE_MAX_ATTEMPTS,
  TMDB_LIVE_SMOKE_MOVIE_ID,
  TMDB_LIVE_SMOKE_OPERATIONS,
} from "@/lib/tmdb/server/live-smoke";
import { TMDB_OPERATION_BUDGET_MS } from "@/lib/tmdb/server/client";

const syntheticToken = "synthetic-live-smoke-token-not-secret";

function jsonResponse(payload: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
}

function approvedPayload(url: URL, incomplete = false) {
  if (url.pathname.endsWith("/credits")) {
    return { ...creditsFixture, id: TMDB_LIVE_SMOKE_MOVIE_ID };
  }
  return {
    ...(incomplete ? incompleteFixture : detailsFixture),
    id: TMDB_LIVE_SMOKE_MOVIE_ID,
  };
}

function successfulFetch(incomplete = false) {
  return vi.fn(async (input: string | URL) => {
    const url = new URL(input);
    return jsonResponse(approvedPayload(url, incomplete));
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe("TMDB live smoke harness safety", () => {
  it("keeps the harness server-only and outside the default suite", () => {
    const harnessSource = readFileSync(
      new URL("../../src/lib/tmdb/server/live-smoke.ts", import.meta.url),
      "utf8",
    );
    const defaultConfig = readFileSync(
      new URL("../../vitest.config.mts", import.meta.url),
      "utf8",
    );
    const packageManifest = readFileSync(
      new URL("../../package.json", import.meta.url),
      "utf8",
    );
    expect(harnessSource).toMatch(/^import "server-only";/);
    expect(defaultConfig).toContain('exclude: ["tests/live/**"]');
    expect(packageManifest).toContain('"test:tmdb:live"');
  });

  it("keeps the harness and outer runner deadlines compatible with no test retry", () => {
    const liveConfig = readFileSync(
      new URL("../../vitest.live.config.mts", import.meta.url),
      "utf8",
    );
    expect(TMDB_LIVE_SMOKE_DEADLINE_MS).toBeGreaterThan(
      TMDB_OPERATION_BUDGET_MS * TMDB_LIVE_SMOKE_OPERATIONS.length,
    );
    expect(liveConfig).toContain("retry: 0");
    expect(liveConfig).toContain("testTimeout: 90_000");
    expect(90_000).toBeGreaterThan(TMDB_LIVE_SMOKE_DEADLINE_MS);
  });

  it("performs no credential lookup or request without explicit opt-in", async () => {
    const fetch = vi.fn();
    const readAccessToken = vi.fn(() => syntheticToken);
    await expect(
      runTmdbLiveSmoke({ enabled: false, fetch, readAccessToken }),
    ).resolves.toMatchObject({
      executionStatus: "disabled",
      overall: "SKIPPED",
      actualHttpAttemptCount: 0,
      diagnostic: "live-execution-disabled",
    });
    expect(readAccessToken).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("fails safely without a credential and performs no request", async () => {
    const fetch = vi.fn();
    await expect(
      runTmdbLiveSmoke({
        enabled: true,
        fetch,
        readAccessToken: () => undefined,
      }),
    ).resolves.toMatchObject({
      executionStatus: "configuration-error",
      overall: "FAIL",
      actualHttpAttemptCount: 0,
      diagnostic: "missing-server-credential",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("executes exactly the four fixed operations in approved sequential order", async () => {
    const fetch = successfulFetch();
    const report = await runTmdbLiveSmoke({
      enabled: true,
      fetch: fetch as typeof globalThis.fetch,
      readAccessToken: () => syntheticToken,
    });

    expect(report).toMatchObject({
      overall: "PASS",
      actualHttpAttemptCount: 4,
    });
    expect(report.operations.map(({ resource, locale }) => ({ resource, locale })))
      .toEqual(TMDB_LIVE_SMOKE_OPERATIONS);
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(fetch.mock.calls.map(([input]) => new URL(input as URL).href)).toEqual([
      "https://api.themoviedb.org/3/movie/157336?language=en-US",
      "https://api.themoviedb.org/3/movie/157336/credits?language=en-US",
      "https://api.themoviedb.org/3/movie/157336?language=fr-FR",
      "https://api.themoviedb.org/3/movie/157336/credits?language=fr-FR",
    ]);
  });

  it("counts eligible retries without adding a harness retry layer", async () => {
    vi.useFakeTimers();
    let calls = 0;
    const fetch = vi.fn(async (input: string | URL) => {
      calls += 1;
      return calls % 2 === 1
        ? new Response(null, { status: 503 })
        : jsonResponse(approvedPayload(new URL(input)));
    });
    const pending = runTmdbLiveSmoke({
      enabled: true,
      fetch: fetch as typeof globalThis.fetch,
      readAccessToken: () => syntheticToken,
    });
    for (let retry = 0; retry < 4; retry += 1) {
      await vi.advanceTimersByTimeAsync(250);
    }
    const report = await pending;
    expect(report).toMatchObject({
      overall: "PASS",
      actualHttpAttemptCount: 8,
    });
    expect(fetch).toHaveBeenCalledTimes(8);
  });

  it("hard-stops the counting transport before a ninth attempt", async () => {
    const transport = vi.fn(async () => new Response(null, { status: 200 }));
    const counter = { count: 0, exhausted: false };
    const budgeted = createAttemptBudgetedFetch(
      transport as typeof globalThis.fetch,
      counter,
    );
    for (let attempt = 0; attempt < TMDB_LIVE_SMOKE_MAX_ATTEMPTS; attempt += 1) {
      await budgeted("https://api.themoviedb.org/3/movie/157336");
    }
    await expect(
      budgeted("https://api.themoviedb.org/3/movie/157336"),
    ).rejects.toThrow("request budget is exhausted");
    expect(counter).toEqual({ count: 8, exhausted: true });
    expect(transport).toHaveBeenCalledTimes(8);
  });

  it.each([
    [401, "upstream_authentication"],
    [429, "rate_limited"],
  ] as const)("stops safely after HTTP %s", async (status, errorCategory) => {
    const fetch = vi.fn(async () => new Response(null, { status }));
    const report = await runTmdbLiveSmoke({
      enabled: true,
      fetch: fetch as typeof globalThis.fetch,
      readAccessToken: () => syntheticToken,
    });
    expect(report).toMatchObject({
      overall: "FAIL",
      actualHttpAttemptCount: 1,
      operations: [{ errorCategory, result: "FAIL" }],
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("stops without a request when already cancelled", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetch = successfulFetch();
    const report = await runTmdbLiveSmoke({
      enabled: true,
      fetch: fetch as typeof globalThis.fetch,
      readAccessToken: () => syntheticToken,
      signal: controller.signal,
    });
    expect(report).toMatchObject({
      overall: "FAIL",
      actualHttpAttemptCount: 0,
      diagnostic: "cancelled",
      operations: [],
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("aborts an active operation at the harness deadline", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn((_input: string | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(new DOMException("Aborted", "AbortError")),
          { once: true },
        );
      }),
    );
    const pending = runTmdbLiveSmoke({
      enabled: true,
      fetch: fetch as typeof globalThis.fetch,
      readAccessToken: () => syntheticToken,
      deadlineMs: 100,
    });
    await vi.advanceTimersByTimeAsync(100);
    await expect(pending).resolves.toMatchObject({
      overall: "FAIL",
      diagnostic: "harness-deadline-exceeded",
      actualHttpAttemptCount: 1,
      operations: [
        {
          errorCategory: "harness_deadline_exceeded",
          result: "FAIL",
        },
      ],
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("cancels the client retry delay before another attempt starts", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(async () => new Response(null, { status: 503 }));
    const pending = runTmdbLiveSmoke({
      enabled: true,
      fetch: fetch as typeof globalThis.fetch,
      readAccessToken: () => syntheticToken,
      deadlineMs: 100,
    });
    await vi.advanceTimersByTimeAsync(100);
    await expect(pending).resolves.toMatchObject({
      overall: "FAIL",
      diagnostic: "harness-deadline-exceeded",
      actualHttpAttemptCount: 1,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each(["success", "failure", "cancellation"] as const)(
    "cleans up deadline resources after %s",
    async (outcome) => {
      const controller = new AbortController();
      if (outcome === "cancellation") controller.abort();
      const setDeadlineTimer = vi.fn((callback: () => void, delay: number) =>
        setTimeout(callback, delay),
      );
      const clearDeadlineTimer = vi.fn((handle: ReturnType<typeof setTimeout>) =>
        clearTimeout(handle),
      );
      const fetch =
        outcome === "failure"
          ? vi.fn(async () => new Response(null, { status: 401 }))
          : successfulFetch();

      await runTmdbLiveSmoke({
        enabled: true,
        fetch: fetch as typeof globalThis.fetch,
        readAccessToken: () => syntheticToken,
        signal: controller.signal,
        setDeadlineTimer,
        clearDeadlineTimer,
      });

      expect(setDeadlineTimer).toHaveBeenCalledOnce();
      expect(setDeadlineTimer).toHaveBeenCalledWith(
        expect.any(Function),
        TMDB_LIVE_SMOKE_DEADLINE_MS,
      );
      expect(clearDeadlineTimer).toHaveBeenCalledOnce();
      expect(clearDeadlineTimer).toHaveBeenCalledWith(
        setDeadlineTimer.mock.results[0].value,
      );
    },
  );

  it("accepts contract-valid missing metadata", async () => {
    const report = await runTmdbLiveSmoke({
      enabled: true,
      fetch: successfulFetch(true) as typeof globalThis.fetch,
      readAccessToken: () => syntheticToken,
    });
    expect(report.overall).toBe("PASS");
    expect(report.operations[0]).toMatchObject({
      resource: "details",
      schemaValidation: "PASS",
      mappingValidation: "PASS",
      metadataPresence: {
        runtime: "absent",
        poster: "absent",
        backdrop: "absent",
      },
    });
  });

  it.each([
    ["schema failure", { id: "157336" }],
    ["identity mismatch", { ...detailsFixture, id: 999999 }],
  ])("fails safely for %s", async (_label, payload) => {
    const fetch = vi.fn(async () => jsonResponse(payload));
    const report = await runTmdbLiveSmoke({
      enabled: true,
      fetch: fetch as typeof globalThis.fetch,
      readAccessToken: () => syntheticToken,
    });
    expect(report).toMatchObject({
      overall: "FAIL",
      actualHttpAttemptCount: 1,
      operations: [{ errorCategory: "invalid_response", result: "FAIL" }],
    });
  });

  it("emits only the sanitized allowlisted report", async () => {
    const privateMarker = "private-payload-marker";
    const credentialMarker = "credential-marker";
    const fetch = vi.fn(async (input: string | URL) => {
      const payload = approvedPayload(new URL(input));
      return jsonResponse({
        ...payload,
        overview: privateMarker,
        cast: [{ id: 1, name: privateMarker, order: 0 }],
      });
    });
    const report = await runTmdbLiveSmoke({
      enabled: true,
      fetch: fetch as typeof globalThis.fetch,
      readAccessToken: () => credentialMarker,
    });
    const output = formatTmdbLiveSmokeReport(report);
    expect(output).not.toContain(privateMarker);
    expect(output).not.toContain(credentialMarker);
    expect(output).not.toContain("Authorization");
    expect(output).not.toContain("overview");
    expect(report.actualHttpAttemptCount).toBe(4);
  });

  it("sanitizes an unexpected transport exception at the final report boundary", async () => {
    const credentialMarker = "synthetic-sensitive-credential";
    const exceptionMarker = `Authorization: Bearer ${credentialMarker}; raw-response-body`;
    const fetch = vi.fn(async () => {
      const error = new Error(exceptionMarker);
      error.stack = `Synthetic stack containing ${exceptionMarker}`;
      throw error;
    });
    const report = await runTmdbLiveSmoke({
      enabled: true,
      fetch: fetch as typeof globalThis.fetch,
      readAccessToken: () => credentialMarker,
    });
    const output = formatTmdbLiveSmokeReport(report);

    expect(report).toMatchObject({
      overall: "FAIL",
      actualHttpAttemptCount: 1,
      operations: [
        { errorCategory: "upstream_unavailable", result: "FAIL" },
      ],
    });
    expect(output).not.toContain(credentialMarker);
    expect(output).not.toContain(exceptionMarker);
    expect(output).not.toContain("Authorization");
    expect(output).not.toContain("raw-response-body");
    expect(output).not.toContain("Synthetic stack");
  });
});
