import type { Locale } from "@/i18n/types";
import { createTmdbMovieIdentity } from "@/lib/movies/movie-identity";
import {
  validateTmdbMovieCredits,
  validateTmdbMovieDetails,
  validateTmdbMovieSummary,
  tmdbImagePathPattern,
  type TmdbMovieCreditsDto,
  type TmdbMovieDetailsDto,
  type TmdbMovieSummaryDto,
  type TmdbValidationFailure,
} from "@/lib/movies/tmdb-schemas";
import type { CountryId, GenreId } from "@/types/metadata";
import type { Movie, MovieMetadataField, RecommendationTag } from "@/types/movie";
import type {
  Artwork,
  ArtworkAsset,
  LanguageProvenance,
  MovieCredits,
  MovieDetails,
  MovieDirector,
  MovieGenre,
  MovieSummary,
  SourceAwareRating,
  TmdbLocale,
} from "@/types/movie-contracts";

export type TmdbMoviePayload = TmdbMovieDetailsDto & {
  credits?: Omit<TmdbMovieCreditsDto, "id">;
};

export type TmdbMappingContext = {
  locale: Locale;
  confirmedSynopsisLanguage?: string | null;
  englishSynopsisFallback?: string | null;
};

export type TmdbMappingResult<T> =
  | { success: true; data: T }
  | { success: false; error: TmdbValidationFailure };

export type TmdbMapperOptions = {
  posterSize?: TmdbPosterSize;
  profileSize?: TmdbProfileSize;
  fallbackPosterSrc?: string;
  recommendationTags?: RecommendationTag[];
  locale?: Locale;
};

type TmdbPosterSize = "w342" | "w500" | "w780" | "original";
type TmdbBackdropSize = "w780" | "w1280" | "original";
type TmdbProfileSize = "w185" | "h632" | "original";
type TmdbImageSize = TmdbPosterSize | TmdbBackdropSize | TmdbProfileSize;

const tmdbImageOrigin = "https://image.tmdb.org/t/p";

const tmdbGenreIds = new Map<number, GenreId>([
  [28, "action"],
  [12, "adventure"],
  [16, "animation"],
  [35, "comedy"],
  [80, "crime"],
  [99, "documentary"],
  [18, "drama"],
  [10751, "family"],
  [14, "fantasy"],
  [36, "history"],
  [27, "horror"],
  [10402, "music"],
  [9648, "mystery"],
  [10749, "romance"],
  [878, "sci-fi"],
  [53, "thriller"],
  [10752, "war"],
  [37, "western"],
]);

const legacyCountryIds: ReadonlySet<string> = new Set([
  "AR", "AT", "AU", "BR", "CA", "CN", "DE", "DK", "ES", "FR", "GB",
  "IE", "IN", "IT", "JP", "KR", "MX", "NO", "NZ", "SE", "US",
]);

export function toTmdbLocale(locale: Locale): TmdbLocale {
  return locale === "fr" ? "fr-FR" : "en-US";
}

export function buildTmdbImageUrl(path: string, size: TmdbImageSize) {
  if (!tmdbImagePathPattern.test(path)) {
    throw new TypeError("Expected a validated TMDB image path.");
  }
  return `${tmdbImageOrigin}/${size}${path}`;
}

function isLegacyCountryId(code: string): code is CountryId {
  return legacyCountryIds.has(code);
}

function trimmed(value: string | null | undefined) {
  const result = value?.trim();
  return result || null;
}

function normalizedLanguage(value: string | null | undefined) {
  const language = trimmed(value)?.toLocaleLowerCase();
  return language && /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(language)
    ? language
    : null;
}

function yearFromReleaseDate(releaseDate: string | null | undefined) {
  const match = releaseDate?.match(/^(\d{4})(?:-|$)/);
  if (!match) return null;
  const year = Number(match[1]);
  return Number.isSafeInteger(year) && year > 0 ? year : null;
}

function artworkAsset(
  path: string | null | undefined,
  size: TmdbImageSize,
): ArtworkAsset | null {
  return path
    ? { source: "tmdb", path, url: buildTmdbImageUrl(path, size) }
    : null;
}

function mapArtwork(
  payload: Pick<TmdbMovieSummaryDto, "poster_path" | "backdrop_path">,
): Artwork {
  return {
    poster: artworkAsset(payload.poster_path, "w500"),
    backdrop: artworkAsset(payload.backdrop_path, "w1280"),
  };
}

function mapGenres(ids: readonly number[]): MovieGenre[] {
  return [...new Set(ids)].map((tmdbId) => ({
    tmdbId,
    canonicalId: tmdbGenreIds.get(tmdbId) ?? null,
  }));
}

function mapRating(
  voteAverage: number | null | undefined,
  voteCount: number | null | undefined,
): SourceAwareRating {
  if (voteCount === 0) return { status: "unrated", source: "tmdb", voteCount: 0 };
  if (voteCount == null || voteAverage == null) return { status: "missing" };
  return {
    status: "rated",
    source: "tmdb",
    average: voteAverage,
    voteCount,
  };
}

function mapLanguage(
  payload: Pick<TmdbMovieSummaryDto, "title" | "original_title" | "original_language">,
  locale: Locale,
): LanguageProvenance {
  const localizedTitle = trimmed(payload.title);
  const originalTitle = trimmed(payload.original_title);
  return {
    requestedLocale: locale,
    requestedTmdbLocale: toTmdbLocale(locale),
    originalLanguage: normalizedLanguage(payload.original_language),
    titleSource: localizedTitle
      ? "localized"
      : originalTitle
        ? "original"
        : "unavailable",
  };
}

function summaryFields(
  payload: TmdbMovieSummaryDto,
  locale: Locale,
  genreIds: readonly number[],
): Omit<MovieSummary, "kind"> {
  const identity = createTmdbMovieIdentity(payload.id);
  return {
    ...identity,
    title: trimmed(payload.title) ?? trimmed(payload.original_title),
    originalTitle: trimmed(payload.original_title),
    year: yearFromReleaseDate(payload.release_date),
    genres: mapGenres(genreIds),
    artwork: mapArtwork(payload),
    rating: mapRating(payload.vote_average, payload.vote_count),
    language: mapLanguage(payload, locale),
  };
}

export function parseTmdbMovieSummary(
  input: unknown,
  locale: Locale,
): TmdbMappingResult<MovieSummary> {
  const result = validateTmdbMovieSummary(input);
  if (!result.success) return result;
  return {
    success: true,
    data: {
      kind: "summary",
      ...summaryFields(result.data, locale, result.data.genre_ids ?? []),
    },
  };
}

export function parseTmdbMovieDetails(
  input: unknown,
  context: TmdbMappingContext,
): TmdbMappingResult<MovieDetails> {
  const result = validateTmdbMovieDetails(input);
  if (!result.success) return result;
  const payload = result.data;
  const overview = trimmed(payload.overview);
  const englishFallback = trimmed(context.englishSynopsisFallback);
  const synopsis = overview
    ? {
        text: overview,
        language: normalizedLanguage(context.confirmedSynopsisLanguage),
        source: "requested" as const,
      }
    : context.locale === "fr" && englishFallback
      ? {
          text: englishFallback,
          language: "en",
          source: "english-fallback" as const,
        }
      : null;

  return {
    success: true,
    data: {
      kind: "details",
      ...summaryFields(payload, context.locale, (payload.genres ?? []).map(({ id }) => id)),
      runtimeMinutes: payload.runtime && payload.runtime > 0 ? payload.runtime : null,
      synopsis,
      directors: null,
      productionCountries: (payload.production_countries ?? []).map((country) => ({
        code: country.iso_3166_1.toUpperCase(),
        name: trimmed(country.name),
      })),
    },
  };
}

export function parseTmdbMovieCredits(input: unknown): TmdbMappingResult<MovieCredits> {
  const result = validateTmdbMovieCredits(input);
  if (!result.success) return result;
  const payload = result.data;
  const movie = createTmdbMovieIdentity(payload.id);
  const directors: MovieDirector[] = (payload.crew ?? [])
    .filter((member) => member.job === "Director")
    .map((member) => ({
      id: `tmdb-person:${member.id}`,
      source: "tmdb",
      sourceId: String(member.id),
      name: member.name,
    }));

  return {
    success: true,
    data: {
      movie,
      directors,
      cast: (payload.cast ?? []).map((member) => ({
        id: `tmdb-person:${member.id}`,
        source: "tmdb",
        sourceId: String(member.id),
        name: member.name,
        character: trimmed(member.character),
        order: member.order,
        portrait: artworkAsset(member.profile_path, "w185"),
      })),
    },
  };
}

export function attachCreditsToMovieDetails(
  details: MovieDetails,
  credits: MovieCredits,
): MovieDetails {
  if (details.id !== credits.movie.id) {
    throw new TypeError("Movie details and credits must refer to the same movie.");
  }
  return { ...details, directors: credits.directors };
}

function formatRuntime(minutes: number) {
  if (minutes <= 0) return "";
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours > 0
    ? `${hours}h${String(remainingMinutes).padStart(2, "0")}`
    : `${remainingMinutes}min`;
}

/** Compatibility adapter for the existing required-field Movie UI contract. */
export function mapTmdbMovie(
  input: unknown,
  options: TmdbMapperOptions = {},
): Movie {
  const detailsResult = parseTmdbMovieDetails(input, { locale: options.locale ?? "en" });
  if (!detailsResult.success) {
    const paths = detailsResult.error.issues.map((issue) => issue.path || "payload");
    throw new TypeError(`Invalid TMDB movie payload: ${paths.join(", ")}`);
  }

  const details = detailsResult.data;
  const raw = typeof input === "object" && input !== null ? input : {};
  const rawCredits = "credits" in raw ? raw.credits : undefined;
  const embeddedCredits = rawCredits && typeof rawCredits === "object"
    ? parseTmdbMovieCredits({ id: Number(details.sourceId), ...rawCredits })
    : null;
  if (embeddedCredits && !embeddedCredits.success) {
    throw new TypeError("Invalid embedded TMDB credits payload.");
  }
  const credits = embeddedCredits?.success ? embeddedCredits.data : null;
  const director = credits?.directors[0]?.name ?? "";
  const posterSrc = details.artwork.poster
    ? buildTmdbImageUrl(details.artwork.poster.path, options.posterSize ?? "w500")
    : options.fallbackPosterSrc ?? "";
  const rating = details.rating.status === "rated"
    ? { source: "tmdb" as const, value: details.rating.average }
    : undefined;
  const genres = details.genres.flatMap(({ canonicalId }) => canonicalId ? [canonicalId] : []);
  const missingMetadata: MovieMetadataField[] = [];
  if (!details.title) missingMetadata.push("title");
  if (details.year === null) missingMetadata.push("year");
  if (details.runtimeMinutes === null) missingMetadata.push("runtime");
  if (!director) missingMetadata.push("director");
  if (details.productionCountries.length === 0) missingMetadata.push("countries");
  if (genres.length === 0) missingMetadata.push("genres");
  if (details.rating.status !== "rated") missingMetadata.push("rating");
  if (!posterSrc) missingMetadata.push("poster");
  if (!details.synopsis) missingMetadata.push("synopsis");

  return {
    id: details.id,
    source: details.source,
    sourceId: details.sourceId,
    title: details.title ?? "",
    year: details.year ?? 0,
    runtime: formatRuntime(details.runtimeMinutes ?? 0),
    runtimeMinutes: details.runtimeMinutes ?? 0,
    director,
    countries: details.productionCountries.flatMap(({ code }) =>
      isLegacyCountryId(code) ? [code] : [],
    ),
    genres,
    recommendationTags: options.recommendationTags ?? [],
    imdbRating: 0,
    posterSrc,
    synopsis: details.synopsis?.text,
    actors: credits?.cast.length
      ? credits.cast.map((actor) => ({
          name: actor.name,
          character: actor.character ?? "",
          imageSrc: actor.portrait
            ? buildTmdbImageUrl(actor.portrait.path, options.profileSize ?? "w185")
            : "",
        }))
      : undefined,
    rating,
    missingMetadata: missingMetadata.length ? missingMetadata : undefined,
  };
}
