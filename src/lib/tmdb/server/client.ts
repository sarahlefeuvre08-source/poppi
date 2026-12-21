import "server-only";

import {
  parseTmdbMovieCredits,
  parseTmdbMovieDetails,
  type TmdbMappingResult,
} from "@/lib/movies/tmdb-mapper";
import {
  tmdbErrors,
  type TmdbClientError,
  type TmdbClientResult,
} from "@/lib/tmdb/server/errors";
import type { MovieCredits, MovieDetails, TmdbLocale } from "@/types/movie-contracts";
import {
  admitControlledLiveAttempt,
  validateControlledLiveScope,
} from "@/lib/tmdb/server/controlled-live-validation";

export const TMDB_ATTEMPT_TIMEOUT_MS = 8_000;
export const TMDB_RETRY_DELAY_MS = 250;
export const TMDB_OPERATION_BUDGET_MS = 17_000;

const tmdbOrigin = "https://api.themoviedb.org";
const tmdbBasePath = "/3";
const supportedLocales: ReadonlySet<string> = new Set(["en-US", "fr-FR"]);
const retryableStatuses: ReadonlySet<number> = new Set([408, 500, 502, 503, 504]);
const maximumRetryAfterSeconds = 3_600;
const shortWeekday = "(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)";
const longWeekday = "(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)";
const month = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)";
const time = "(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d";
const httpDatePatterns = [
  new RegExp(`^${shortWeekday}, \\d{2} ${month} \\d{4} ${time} GMT$`),
  new RegExp(`^${longWeekday}, \\d{2}-${month}-\\d{2} ${time} GMT$`),
  new RegExp(`^${shortWeekday} ${month} (?: [1-9]|[12]\\d|3[01]) ${time} \\d{4}$`),
];

type TmdbOperation = "credits" | "details";
type FetchTransport = (input: string | URL, init?: RequestInit) => Promise<Response>;
type TimerHandle = ReturnType<typeof setTimeout>;

type TmdbRequest = {
  movieId: number;
  locale: TmdbLocale;
  signal?: AbortSignal;
};

type TmdbClientOptions = {
  fetch?: FetchTransport;
  readAccessToken?: () => string | undefined;
  now?: () => number;
  setTimer?: (callback: () => void, delay: number) => TimerHandle;
  clearTimer?: (handle: TimerHandle) => void;
};

type AttemptResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: TmdbClientError; retryable: boolean };

export type TmdbServerClient = {
  getMovieDetails(request: TmdbRequest): Promise<TmdbClientResult<MovieDetails>>;
  getMovieCredits(request: TmdbRequest): Promise<TmdbClientResult<MovieCredits>>;
};

function defaultReadAccessToken() {
  return process.env.TMDB_READ_ACCESS_TOKEN;
}

function validRequest(request: TmdbRequest) {
  return (
    Number.isSafeInteger(request.movieId) &&
    request.movieId > 0 &&
    supportedLocales.has(request.locale)
  );
}

function operationPath(operation: TmdbOperation, movieId: number) {
  const suffix = operation === "credits" ? "/credits" : "";
  return `${tmdbBasePath}/movie/${movieId}${suffix}`;
}

function operationUrl(operation: TmdbOperation, movieId: number, locale: TmdbLocale) {
  const url = new URL(operationPath(operation, movieId), tmdbOrigin);
  url.searchParams.set("language", locale);
  return url;
}

function responseStayedOnExpectedEndpoint(response: Response, expectedUrl: URL) {
  if (response.redirected) return false;
  if (!response.url) return true;

  try {
    const actual = new URL(response.url);
    return (
      actual.origin === tmdbOrigin &&
      actual.pathname === expectedUrl.pathname &&
      actual.search === expectedUrl.search
    );
  } catch {
    return false;
  }
}

function retryAfterSeconds(value: string | null, now: number) {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isSafeInteger(seconds)
      ? Math.min(seconds, maximumRetryAfterSeconds)
      : null;
  }

  const httpDatePatternIndex = httpDatePatterns.findIndex((pattern) =>
    pattern.test(trimmed));
  if (httpDatePatternIndex === -1) return null;

  const date = Date.parse(
    httpDatePatternIndex === 2 ? `${trimmed} GMT` : trimmed,
  );
  if (!Number.isFinite(date)) return null;
  const seconds = Math.max(0, Math.ceil((date - now) / 1_000));
  return Math.min(seconds, maximumRetryAfterSeconds);
}

function isRetryableNetworkError(error: unknown) {
  return (
    error instanceof TypeError ||
    (error instanceof DOMException && error.name === "NetworkError")
  );
}

function delay(
  duration: number,
  signal: AbortSignal,
  setTimer: TmdbClientOptions["setTimer"],
  clearTimer: TmdbClientOptions["clearTimer"],
) {
  return new Promise<boolean>((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }

    const finish = (completed: boolean) => {
      signal.removeEventListener("abort", onAbort);
      clearTimer?.(timer);
      resolve(completed);
    };
    const onAbort = () => finish(false);
    const timer = (setTimer ?? setTimeout)(() => finish(true), duration);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export function createTmdbServerClient(
  options: TmdbClientOptions = {},
): TmdbServerClient {
  const fetchTransport = options.fetch ?? globalThis.fetch;
  const readAccessToken = options.readAccessToken ?? defaultReadAccessToken;
  const now = options.now ?? Date.now;
  const setTimer = options.setTimer ?? setTimeout;
  const clearTimer = options.clearTimer ?? clearTimeout;
  const detailsInFlight = new Map<string, Promise<TmdbClientResult<MovieDetails>>>();
  const creditsInFlight = new Map<string, Promise<TmdbClientResult<MovieCredits>>>();

  async function attempt<T extends MovieDetails | MovieCredits>(
    operation: TmdbOperation,
    request: TmdbRequest,
    token: string,
    operationSignal: AbortSignal,
    mapPayload: (payload: unknown) => TmdbMappingResult<T>,
    identityMatches: (data: T, movieId: number) => boolean,
  ): Promise<AttemptResult<T>> {
    const url = operationUrl(operation, request.movieId, request.locale);
    const admission = admitControlledLiveAttempt({
      operation,
      movieId: request.movieId,
      locale: request.locale,
    });
    if (!admission.allowed) {
      return {
        ok: false,
        error:
          admission.reason === "budget-exhausted"
            ? tmdbErrors.validationBudgetExhausted()
            : tmdbErrors.invalidRequest(),
        retryable: false,
      };
    }
    const attemptController = new AbortController();
    let attemptTimedOut = false;
    const abortAttempt = () => attemptController.abort();
    operationSignal.addEventListener("abort", abortAttempt, { once: true });
    const timeout = setTimer(() => {
      attemptTimedOut = true;
      attemptController.abort();
    }, TMDB_ATTEMPT_TIMEOUT_MS);

    try {
      const response = await fetchTransport(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
        redirect: "error",
        signal: attemptController.signal,
      });

      if (!responseStayedOnExpectedEndpoint(response, url)) {
        return { ok: false, error: tmdbErrors.invalidResponse(), retryable: false };
      }
      if (response.status === 401 || response.status === 403) {
        return {
          ok: false,
          error: tmdbErrors.authentication(response.status),
          retryable: false,
        };
      }
      if (response.status === 404) {
        return { ok: false, error: tmdbErrors.notFound(), retryable: false };
      }
      if (response.status === 429) {
        return {
          ok: false,
          error: tmdbErrors.rateLimited(
            retryAfterSeconds(response.headers.get("Retry-After"), now()),
          ),
          retryable: false,
        };
      }
      if (!response.ok) {
        return {
          ok: false,
          error: tmdbErrors.unavailable(response.status),
          retryable: retryableStatuses.has(response.status),
        };
      }

      const text = await response.text();
      let payload: unknown;
      try {
        payload = JSON.parse(text);
      } catch {
        return { ok: false, error: tmdbErrors.invalidResponse(), retryable: false };
      }

      const mapped = mapPayload(payload);
      if (!mapped.success || !identityMatches(mapped.data, request.movieId)) {
        return { ok: false, error: tmdbErrors.invalidResponse(), retryable: false };
      }

      return { ok: true, data: mapped.data };
    } catch (error) {
      if (operationSignal.aborted) {
        return {
          ok: false,
          error: request.signal?.aborted
            ? tmdbErrors.cancelled()
            : tmdbErrors.timeout(),
          retryable: false,
        };
      }
      if (attemptTimedOut) {
        return { ok: false, error: tmdbErrors.timeout(), retryable: true };
      }
      return {
        ok: false,
        error: tmdbErrors.unavailable(),
        retryable: isRetryableNetworkError(error),
      };
    } finally {
      clearTimer(timeout);
      operationSignal.removeEventListener("abort", abortAttempt);
    }
  }

  async function execute<T extends MovieDetails | MovieCredits>(
    operation: TmdbOperation,
    request: TmdbRequest,
    mapPayload: (payload: unknown) => TmdbMappingResult<T>,
    identityMatches: (data: T, movieId: number) => boolean,
  ): Promise<TmdbClientResult<T>> {
    if (!validRequest(request)) {
      return { ok: false, error: tmdbErrors.invalidRequest() };
    }
    if (request.signal?.aborted) {
      return { ok: false, error: tmdbErrors.cancelled() };
    }
    const controlledScope = validateControlledLiveScope({
      operation,
      movieId: request.movieId,
      locale: request.locale,
    });
    if (!controlledScope.allowed) {
      return { ok: false, error: tmdbErrors.invalidRequest() };
    }

    let token: string;
    try {
      token = readAccessToken()?.trim() ?? "";
    } catch {
      return { ok: false, error: tmdbErrors.misconfigured() };
    }
    if (!token) {
      return { ok: false, error: tmdbErrors.misconfigured() };
    }

    const operationController = new AbortController();
    let operationTimedOut = false;
    const cancelOperation = () => operationController.abort();
    request.signal?.addEventListener("abort", cancelOperation, { once: true });
    const overallTimeout = setTimer(() => {
      operationTimedOut = true;
      operationController.abort();
    }, TMDB_OPERATION_BUDGET_MS);

    try {
      for (let attemptNumber = 0; attemptNumber < 2; attemptNumber += 1) {
        const result = await attempt<T>(
          operation,
          request,
          token,
          operationController.signal,
          mapPayload,
          identityMatches,
        );
        if (result.ok) return result;
        if (!result.retryable || attemptNumber === 1) {
          return { ok: false, error: result.error };
        }
        const waited = await delay(
          TMDB_RETRY_DELAY_MS,
          operationController.signal,
          setTimer,
          clearTimer,
        );
        if (!waited) {
          return {
            ok: false,
            error: request.signal?.aborted
              ? tmdbErrors.cancelled()
              : tmdbErrors.timeout(),
          };
        }
      }
      return { ok: false, error: tmdbErrors.unavailable() };
    } finally {
      clearTimer(overallTimeout);
      request.signal?.removeEventListener("abort", cancelOperation);
      if (operationTimedOut) operationController.abort();
    }
  }

  function run<T extends MovieDetails | MovieCredits>(
    operation: TmdbOperation,
    request: TmdbRequest,
    registry: Map<string, Promise<TmdbClientResult<T>>>,
    mapPayload: (payload: unknown) => TmdbMappingResult<T>,
    identityMatches: (data: T, movieId: number) => boolean,
  ): Promise<TmdbClientResult<T>> {
    if (request.signal) {
      return execute<T>(operation, request, mapPayload, identityMatches);
    }

    const key = `${operation}:${request.movieId}:${request.locale}`;
    const existing = registry.get(key);
    if (existing) return existing;

    const promise = execute<T>(
      operation,
      request,
      mapPayload,
      identityMatches,
    ).finally(() => {
      if (registry.get(key) === promise) registry.delete(key);
    });
    registry.set(key, promise);
    return promise;
  }

  return {
    getMovieDetails(request) {
      return run(
        "details",
        request,
        detailsInFlight,
        (payload) => parseTmdbMovieDetails(payload, {
          locale: request.locale === "fr-FR" ? "fr" : "en",
        }),
        (details, movieId) => details.sourceId === String(movieId),
      );
    },
    getMovieCredits(request) {
      return run(
        "credits",
        request,
        creditsInFlight,
        parseTmdbMovieCredits,
        (credits, movieId) => credits.movie.sourceId === String(movieId),
      );
    },
  };
}
