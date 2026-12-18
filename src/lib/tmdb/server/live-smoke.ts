import "server-only";

import type { Locale } from "@/i18n/types";
import { productionMovieAliases } from "@/lib/movies/movie-aliases";
import { createMovieResolver } from "@/lib/movies/movie-resolver";
import type { MovieDataSource } from "@/lib/movies/movie-source";
import { createServerMovieDetailsSource } from "@/lib/movies/server-movie-resolver";
import {
  createTmdbServerClient,
  type TmdbClientError,
  type TmdbClientResult,
  type TmdbServerClient,
} from "@/lib/tmdb/server";
import type {
  MovieCredits,
  MovieDetails,
  TmdbLocale,
} from "@/types/movie-contracts";

export const TMDB_LIVE_SMOKE_MOVIE_ID = 157336;
export const TMDB_LIVE_SMOKE_CANONICAL_ID = "tmdb:157336";
export const TMDB_LIVE_SMOKE_MAX_ATTEMPTS = 8;
export const TMDB_LIVE_SMOKE_DEADLINE_MS = 75_000;
export const TMDB_LIVE_SMOKE_OPT_IN = "POPPI_TMDB_LIVE_SMOKE";
export const TMDB_LIVE_SMOKE_CREDENTIAL = "TMDB_READ_ACCESS_TOKEN";
export const TMDB_LIVE_SMOKE_OPERATIONS = [
  { resource: "details", locale: "en-US" },
  { resource: "credits", locale: "en-US" },
  { resource: "details", locale: "fr-FR" },
  { resource: "credits", locale: "fr-FR" },
] as const;

type SmokeResource = (typeof TMDB_LIVE_SMOKE_OPERATIONS)[number]["resource"];
type Presence = "present" | "absent";
type CheckStatus = "PASS" | "FAIL" | "NOT_RUN";
type FetchTransport = typeof globalThis.fetch;

export type TmdbLiveSmokeOperationReport = {
  movieId: typeof TMDB_LIVE_SMOKE_MOVIE_ID;
  locale: TmdbLocale;
  resource: SmokeResource;
  schemaValidation: CheckStatus;
  mappingValidation: CheckStatus;
  identityConsistency: CheckStatus;
  metadataPresence: Record<string, Presence>;
  errorCategory?:
    | TmdbClientError["code"]
    | "request_budget_exhausted"
    | "harness_deadline_exceeded";
  result: "PASS" | "FAIL";
};

export type TmdbLiveSmokeReport = {
  executionStatus: "disabled" | "configuration-error" | "completed";
  movieId: typeof TMDB_LIVE_SMOKE_MOVIE_ID;
  operations: TmdbLiveSmokeOperationReport[];
  actualHttpAttemptCount: number;
  overall: "PASS" | "FAIL" | "SKIPPED";
  diagnostic?:
    | "live-execution-disabled"
    | "missing-server-credential"
    | "request_budget_exhausted"
    | "harness-deadline-exceeded"
    | "cancelled"
    | "smoke-operation-failed"
    | "unexpected-harness-failure";
};

type AttemptCounter = {
  count: number;
  exhausted: boolean;
};

type TmdbLiveSmokeOptions = {
  enabled?: boolean;
  fetch?: FetchTransport;
  readAccessToken?: () => string | undefined;
  signal?: AbortSignal;
  deadlineMs?: number;
  setDeadlineTimer?: (
    callback: () => void,
    delay: number,
  ) => ReturnType<typeof setTimeout>;
  clearDeadlineTimer?: (handle: ReturnType<typeof setTimeout>) => void;
};

class RequestBudgetExceededError extends Error {
  constructor() {
    super("The approved TMDB smoke-test request budget is exhausted.");
    this.name = "RequestBudgetExceededError";
  }
}

export function createAttemptBudgetedFetch(
  transport: FetchTransport,
  counter: AttemptCounter,
): FetchTransport {
  return async (input, init) => {
    if (counter.count >= TMDB_LIVE_SMOKE_MAX_ATTEMPTS) {
      counter.exhausted = true;
      throw new RequestBudgetExceededError();
    }
    counter.count += 1;
    return transport(input, init);
  };
}

const emptyLocalSource: MovieDataSource = {
  async listMovies() {
    return [];
  },
  async getMovieById() {
    return undefined;
  },
  async searchMovies() {
    return [];
  },
};

function presence(value: unknown): Presence {
  if (Array.isArray(value)) return value.length > 0 ? "present" : "absent";
  return value === null || value === undefined || value === ""
    ? "absent"
    : "present";
}

function failedOperation(
  resource: SmokeResource,
  locale: TmdbLocale,
  errorCategory: TmdbLiveSmokeOperationReport["errorCategory"],
): TmdbLiveSmokeOperationReport {
  const validationStatus = errorCategory === "invalid_response" ? "FAIL" : "NOT_RUN";
  return {
    movieId: TMDB_LIVE_SMOKE_MOVIE_ID,
    locale,
    resource,
    schemaValidation: validationStatus,
    mappingValidation: validationStatus,
    identityConsistency: validationStatus,
    metadataPresence: {},
    errorCategory,
    result: "FAIL",
  };
}

function validArtwork(details: MovieDetails) {
  return [details.artwork.poster, details.artwork.backdrop].every(
    (asset) =>
      asset === null ||
      (asset.source === "tmdb" &&
        asset.path.startsWith("/") &&
        asset.url.startsWith("https://image.tmdb.org/t/p/")),
  );
}

function validRating(details: MovieDetails) {
  if (details.rating.status === "missing") return true;
  if (details.rating.status === "unrated") {
    return details.rating.source === "tmdb" && details.rating.voteCount === 0;
  }
  return (
    details.rating.source === "tmdb" &&
    details.rating.average >= 0 &&
    details.rating.average <= 10 &&
    details.rating.voteCount !== null &&
    details.rating.voteCount > 0
  );
}

function validDetailsMapping(locale: TmdbLocale, details: MovieDetails) {
  const expectedUiLocale: Locale = locale === "fr-FR" ? "fr" : "en";
  const validTitleFallback =
    details.language.titleSource === "unavailable"
      ? details.title === null
      : details.title !== null;
  return (
    details.language.requestedLocale === expectedUiLocale &&
    details.language.requestedTmdbLocale === locale &&
    validTitleFallback &&
    (details.runtimeMinutes === null ||
      (Number.isInteger(details.runtimeMinutes) && details.runtimeMinutes > 0)) &&
    (details.year === null || (Number.isInteger(details.year) && details.year > 0)) &&
    validArtwork(details) &&
    validRating(details)
  );
}

function validCreditsMapping(credits: MovieCredits) {
  const validDirectors = credits.directors.every(
    (director) =>
      director.source === "tmdb" &&
      director.id === `tmdb-person:${director.sourceId}` &&
      director.name.length > 0,
  );
  const validCast = credits.cast.every(
    (member, index) =>
      member.source === "tmdb" &&
      member.id === `tmdb-person:${member.sourceId}` &&
      member.name.length > 0 &&
      Number.isInteger(member.order) &&
      member.order >= 0 &&
      (index === 0 || member.order >= credits.cast[index - 1].order) &&
      (member.portrait === null ||
        (member.portrait.source === "tmdb" &&
          member.portrait.url.startsWith("https://image.tmdb.org/t/p/"))),
  );
  return validDirectors && validCast;
}

function detailsReport(
  locale: TmdbLocale,
  details: MovieDetails,
): TmdbLiveSmokeOperationReport {
  const identityMatches =
    details.id === TMDB_LIVE_SMOKE_CANONICAL_ID &&
    details.source === "tmdb" &&
    details.sourceId === String(TMDB_LIVE_SMOKE_MOVIE_ID) &&
    details.language.requestedTmdbLocale === locale;
  const mappingValid = validDetailsMapping(locale, details);
  return {
    movieId: TMDB_LIVE_SMOKE_MOVIE_ID,
    locale,
    resource: "details",
    schemaValidation: "PASS",
    mappingValidation: mappingValid ? "PASS" : "FAIL",
    identityConsistency: identityMatches ? "PASS" : "FAIL",
    metadataPresence: {
      title: presence(details.title),
      originalTitle: presence(details.originalTitle),
      releaseYear: presence(details.year),
      runtime: presence(details.runtimeMinutes),
      poster: presence(details.artwork.poster),
      backdrop: presence(details.artwork.backdrop),
      rating: details.rating.status === "missing" ? "absent" : "present",
      synopsis: presence(details.synopsis),
    },
    result: identityMatches && mappingValid ? "PASS" : "FAIL",
  };
}

function creditsReport(
  locale: TmdbLocale,
  credits: MovieCredits,
): TmdbLiveSmokeOperationReport {
  const identityMatches =
    credits.movie.id === TMDB_LIVE_SMOKE_CANONICAL_ID &&
    credits.movie.source === "tmdb" &&
    credits.movie.sourceId === String(TMDB_LIVE_SMOKE_MOVIE_ID);
  const mappingValid = validCreditsMapping(credits);
  return {
    movieId: TMDB_LIVE_SMOKE_MOVIE_ID,
    locale,
    resource: "credits",
    schemaValidation: "PASS",
    mappingValidation: mappingValid ? "PASS" : "FAIL",
    identityConsistency: identityMatches ? "PASS" : "FAIL",
    metadataPresence: {
      directors: presence(credits.directors),
      cast: presence(credits.cast),
      castWithoutPortrait: credits.cast.some((member) => member.portrait === null)
        ? "present"
        : "absent",
    },
    result: identityMatches && mappingValid ? "PASS" : "FAIL",
  };
}

function localeForResolver(locale: TmdbLocale): Locale {
  return locale === "fr-FR" ? "fr" : "en";
}

function errorCategory(
  result: TmdbClientResult<MovieDetails> | null,
  cancelled: boolean,
) {
  if (result && !result.ok) return result.error.code;
  return cancelled ? "cancelled" : "invalid_response";
}

export async function runTmdbLiveSmoke(
  options: TmdbLiveSmokeOptions = {},
): Promise<TmdbLiveSmokeReport> {
  const enabled = options.enabled ?? process.env[TMDB_LIVE_SMOKE_OPT_IN] === "1";
  if (!enabled) {
    return {
      executionStatus: "disabled",
      movieId: TMDB_LIVE_SMOKE_MOVIE_ID,
      operations: [],
      actualHttpAttemptCount: 0,
      overall: "SKIPPED",
      diagnostic: "live-execution-disabled",
    };
  }

  const readAccessToken =
    options.readAccessToken ?? (() => process.env[TMDB_LIVE_SMOKE_CREDENTIAL]);
  let token: string;
  try {
    token = readAccessToken()?.trim() ?? "";
  } catch {
    token = "";
  }
  if (!token) {
    return {
      executionStatus: "configuration-error",
      movieId: TMDB_LIVE_SMOKE_MOVIE_ID,
      operations: [],
      actualHttpAttemptCount: 0,
      overall: "FAIL",
      diagnostic: "missing-server-credential",
    };
  }

  const counter: AttemptCounter = { count: 0, exhausted: false };
  const transport = createAttemptBudgetedFetch(
    options.fetch ?? globalThis.fetch,
    counter,
  );
  const client = createTmdbServerClient({
    fetch: transport,
    readAccessToken: () => token,
  });
  const observed: { details: TmdbClientResult<MovieDetails> | null } = {
    details: null,
  };
  const observingClient: TmdbServerClient = {
    async getMovieDetails(request) {
      observed.details = await client.getMovieDetails(request);
      return observed.details;
    },
    getMovieCredits(request) {
      return client.getMovieCredits(request);
    },
  };
  const readObservedDetails = (): TmdbClientResult<MovieDetails> | null =>
    observed.details;
  const resolveMovie = createMovieResolver({
    aliases: productionMovieAliases,
    localSource: emptyLocalSource,
    remoteSource: createServerMovieDetailsSource(observingClient),
  });
  const reports: TmdbLiveSmokeOperationReport[] = [];
  const harnessController = new AbortController();
  let deadlineExpired = false;
  const cancelFromCaller = () => harnessController.abort();
  if (options.signal?.aborted) {
    harnessController.abort();
  } else {
    options.signal?.addEventListener("abort", cancelFromCaller, { once: true });
  }
  const clearDeadlineTimer = options.clearDeadlineTimer ?? clearTimeout;
  const deadlineTimer = (options.setDeadlineTimer ?? setTimeout)(() => {
    deadlineExpired = true;
    harnessController.abort();
  }, options.deadlineMs ?? TMDB_LIVE_SMOKE_DEADLINE_MS);

  const failureDiagnostic = () => {
    if (deadlineExpired) return "harness-deadline-exceeded" as const;
    if (counter.exhausted) return "request_budget_exhausted" as const;
    if (harnessController.signal.aborted) return "cancelled" as const;
    return "smoke-operation-failed" as const;
  };

  try {
    try {
      for (const operation of TMDB_LIVE_SMOKE_OPERATIONS) {
        if (counter.exhausted || harnessController.signal.aborted) break;

        if (operation.resource === "details") {
          observed.details = null;
          const resolution = await resolveMovie({
            movieId: TMDB_LIVE_SMOKE_CANONICAL_ID,
            locale: localeForResolver(operation.locale),
            preference: "remote-first",
            signal: harnessController.signal,
          });
          const detailsResult = readObservedDetails();
          if (
            resolution.status !== "resolved" ||
            resolution.resolvedBy !== "tmdb" ||
            !detailsResult?.ok
          ) {
            reports.push(
              failedOperation(
                "details",
                operation.locale,
                deadlineExpired
                  ? "harness_deadline_exceeded"
                  : counter.exhausted
                    ? "request_budget_exhausted"
                    : errorCategory(
                        detailsResult,
                        resolution.status === "unresolved" &&
                          resolution.reason === "cancelled",
                      ),
              ),
            );
            break;
          }
          const report = detailsReport(operation.locale, detailsResult.data);
          reports.push(report);
          if (report.result === "FAIL") break;
          continue;
        }

        const credits = await client.getMovieCredits({
          movieId: TMDB_LIVE_SMOKE_MOVIE_ID,
          locale: operation.locale,
          signal: harnessController.signal,
        });
        if (!credits.ok) {
          reports.push(
            failedOperation(
              "credits",
              operation.locale,
              deadlineExpired
                ? "harness_deadline_exceeded"
                : counter.exhausted
                  ? "request_budget_exhausted"
                  : credits.error.code,
            ),
          );
          break;
        }
        const report = creditsReport(operation.locale, credits.data);
        reports.push(report);
        if (report.result === "FAIL") break;
      }
    } catch {
      return {
        executionStatus: "completed",
        movieId: TMDB_LIVE_SMOKE_MOVIE_ID,
        operations: reports,
        actualHttpAttemptCount: counter.count,
        overall: "FAIL",
        diagnostic: deadlineExpired
          ? "harness-deadline-exceeded"
          : counter.exhausted
            ? "request_budget_exhausted"
            : "unexpected-harness-failure",
      };
    }

    const passed =
      reports.length === TMDB_LIVE_SMOKE_OPERATIONS.length &&
      reports.every((report) => report.result === "PASS");
    return {
      executionStatus: "completed",
      movieId: TMDB_LIVE_SMOKE_MOVIE_ID,
      operations: reports,
      actualHttpAttemptCount: counter.count,
      overall: passed ? "PASS" : "FAIL",
      ...(!passed && { diagnostic: failureDiagnostic() }),
    };
  } finally {
    clearDeadlineTimer(deadlineTimer);
    options.signal?.removeEventListener("abort", cancelFromCaller);
  }
}

export function formatTmdbLiveSmokeReport(report: TmdbLiveSmokeReport) {
  return JSON.stringify(report, null, 2);
}
