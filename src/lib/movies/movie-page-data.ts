import type { Locale } from "@/i18n/types";
import { getTmdbId } from "@/lib/movies/movie-identity";
import type { MovieResolution } from "@/lib/movies/movie-resolver";
import type { RemoteMovieDetailsSource } from "@/lib/movies/movie-resolver";
import { adaptLocalMovieToCredits } from "@/lib/movies/local-movie-adapter";
import type { MovieDataSource } from "@/lib/movies/movie-source";
import type { MovieCredits, MovieDetails } from "@/types/movie-contracts";

export type PageFailureReason =
  | "invalid-identity"
  | "not-found"
  | "temporarily-unavailable"
  | "configuration-error"
  | "cancelled";

export type CreditsOutcome =
  | { status: "success"; credits: MovieCredits }
  | { status: "empty"; credits: MovieCredits }
  | { status: "failure"; reason: Exclude<PageFailureReason, "invalid-identity" | "not-found"> };

export type MoviePageData =
  | { status: "failure"; requestedId: string; reason: PageFailureReason }
  | {
      status: "success";
      requestedId: string;
      details: MovieDetails;
      resolvedBy: "local" | "tmdb";
      credits: CreditsOutcome;
    };

export type RemoteCreditsResult =
  | { ok: true; data: MovieCredits }
  | {
      ok: false;
      reason: "temporarily-unavailable" | "configuration-error" | "cancelled";
    };

export type RemoteMovieCreditsSource = {
  getMovieCredits(input: {
    tmdbId: number;
    locale: Locale;
    signal?: AbortSignal;
  }): Promise<RemoteCreditsResult>;
};

type PageDataDependencies = {
  resolveMovie(input: {
    movieId: string;
    locale: Locale;
    preference: "requested-source-first";
    signal?: AbortSignal;
  }): Promise<MovieResolution>;
  localSource: MovieDataSource;
  remoteDetailsSource?: RemoteMovieDetailsSource;
  remoteCreditsSource: RemoteMovieCreditsSource;
};

function detailsFailure(resolution: Exclude<MovieResolution, { status: "resolved" }>): PageFailureReason {
  if (resolution.status === "invalid") return "invalid-identity";
  if (resolution.reason === "local-not-found" || resolution.reason === "remote-not-found") {
    return "not-found";
  }
  return resolution.reason;
}

export function classifyCreditsOutcome(credits: MovieCredits): CreditsOutcome {
  return credits.cast.length === 0
    ? { status: "empty", credits }
    : { status: "success", credits };
}

export async function loadMoviePageData(
  input: { movieId: string; locale: Locale; signal?: AbortSignal },
  dependencies: PageDataDependencies,
): Promise<MoviePageData> {
  const resolution = await dependencies.resolveMovie({
    movieId: input.movieId,
    locale: input.locale,
    preference: "requested-source-first",
    signal: input.signal,
  });
  if (resolution.status !== "resolved") {
    return {
      status: "failure",
      requestedId: input.movieId,
      reason: detailsFailure(resolution),
    };
  }

  if (resolution.resolvedBy === "local") {
    const localMovie = await dependencies.localSource.getMovieById(resolution.movie.id);
    const credits = localMovie
      ? classifyCreditsOutcome(adaptLocalMovieToCredits(localMovie))
      : { status: "failure" as const, reason: "temporarily-unavailable" as const };
    return {
      status: "success",
      requestedId: input.movieId,
      details: resolution.movie,
      resolvedBy: "local",
      credits,
    };
  }

  const tmdbId = getTmdbId(resolution.movie.id);
  if (tmdbId === undefined) {
    return {
      status: "failure",
      requestedId: input.movieId,
      reason: "temporarily-unavailable",
    };
  }
  let resolvedDetails = resolution.movie;
  if (
    input.locale === "fr" &&
    resolvedDetails.synopsis === null &&
    dependencies.remoteDetailsSource
  ) {
    const english = await dependencies.remoteDetailsSource.getMovieDetails({
      tmdbId,
      locale: "en",
      signal: input.signal,
    });
    if (
      english.ok &&
      english.data.id === resolvedDetails.id &&
      english.data.synopsis?.text
    ) {
      resolvedDetails = {
        ...resolvedDetails,
        synopsis: {
          text: english.data.synopsis.text,
          language: "en",
          source: "english-fallback",
        },
      };
    }
  }

  const remoteCredits = await dependencies.remoteCreditsSource.getMovieCredits({
    tmdbId,
    locale: input.locale,
    signal: input.signal,
  });
  return {
    status: "success",
    requestedId: input.movieId,
    details: resolvedDetails,
    resolvedBy: "tmdb",
    credits: remoteCredits.ok
      ? classifyCreditsOutcome(remoteCredits.data)
      : { status: "failure", reason: remoteCredits.reason },
  };
}
