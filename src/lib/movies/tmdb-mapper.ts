import { createTmdbMovieIdentity } from "@/lib/movies/movie-identity";
import type { CountryId, GenreId } from "@/types/metadata";
import type {
  Movie,
  MovieMetadataField,
  RecommendationTag,
} from "@/types/movie";

type TmdbGenre = {
  id: number;
  name?: string;
};

type TmdbCountry = {
  iso_3166_1?: string;
};

type TmdbCastMember = {
  name?: string;
  character?: string;
  profile_path?: string | null;
};

type TmdbCrewMember = {
  name?: string;
  job?: string;
};

export type TmdbMoviePayload = {
  id: number;
  title?: string;
  original_title?: string;
  release_date?: string;
  runtime?: number | null;
  genre_ids?: number[];
  genres?: TmdbGenre[];
  production_countries?: TmdbCountry[];
  vote_average?: number | null;
  poster_path?: string | null;
  overview?: string | null;
  credits?: {
    cast?: TmdbCastMember[];
    crew?: TmdbCrewMember[];
  };
};

export type TmdbMapperOptions = {
  imageBaseUrl?: string;
  posterSize?: string;
  profileSize?: string;
  fallbackPosterSrc?: string;
  recommendationTags?: RecommendationTag[];
};

const defaultImageBaseUrl = "https://image.tmdb.org/t/p";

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

const supportedCountries = new Set<CountryId>([
  "AR", "AT", "AU", "BR", "CA", "CN", "DE", "DK", "ES", "FR", "GB",
  "IE", "IN", "IT", "JP", "KR", "MX", "NO", "NZ", "SE", "US",
]);

function imageUrl(
  path: string | null | undefined,
  size: string,
  baseUrl: string,
) {
  if (!path) return undefined;
  return `${baseUrl.replace(/\/$/, "")}/${size}/${path.replace(/^\//, "")}`;
}

function yearFromReleaseDate(releaseDate?: string) {
  const year = Number(releaseDate?.slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : undefined;
}

function formatRuntime(minutes: number) {
  if (minutes <= 0) return "";
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours > 0
    ? `${hours}h${String(remainingMinutes).padStart(2, "0")}`
    : `${remainingMinutes}min`;
}

function mapGenres(payload: TmdbMoviePayload) {
  const ids = payload.genres?.map((genre) => genre.id) ?? payload.genre_ids ?? [];
  return [...new Set(ids.flatMap((id) => {
    const genre = tmdbGenreIds.get(id);
    return genre ? [genre] : [];
  }))];
}

function mapCountries(payload: TmdbMoviePayload) {
  return [...new Set((payload.production_countries ?? []).flatMap((country) => {
    const code = country.iso_3166_1?.toUpperCase() as CountryId | undefined;
    return code && supportedCountries.has(code) ? [code] : [];
  }))];
}

/**
 * Converts a TMDB-shaped record into Poppi's stable internal Movie model.
 * Required fields keep their existing types; missing remote metadata is marked
 * explicitly so future UI work can show localized fallbacks instead of guessing.
 */
export function mapTmdbMovie(
  payload: TmdbMoviePayload,
  options: TmdbMapperOptions = {},
): Movie {
  const identity = createTmdbMovieIdentity(payload.id);
  const imageBaseUrl = options.imageBaseUrl ?? defaultImageBaseUrl;
  const title = payload.title?.trim() || payload.original_title?.trim() || "";
  const year = yearFromReleaseDate(payload.release_date);
  const runtimeMinutes =
    typeof payload.runtime === "number" && payload.runtime > 0
      ? Math.round(payload.runtime)
      : 0;
  const director = payload.credits?.crew?.find((member) => member.job === "Director")
    ?.name?.trim() ?? "";
  const genres = mapGenres(payload);
  const countries = mapCountries(payload);
  const posterSrc = imageUrl(
    payload.poster_path,
    options.posterSize ?? "w500",
    imageBaseUrl,
  ) ?? options.fallbackPosterSrc ?? "";
  const synopsis = payload.overview?.trim() || undefined;
  const rating =
    typeof payload.vote_average === "number" && payload.vote_average > 0
      ? { source: "tmdb" as const, value: payload.vote_average }
      : undefined;
  const actors = payload.credits?.cast?.flatMap((member) => {
    const name = member.name?.trim();
    const imageSrc = imageUrl(
      member.profile_path,
      options.profileSize ?? "w185",
      imageBaseUrl,
    );
    if (!name || !imageSrc) return [];
    return [{ name, character: member.character?.trim() ?? "", imageSrc }];
  });

  const missingMetadata: MovieMetadataField[] = [];
  if (!title) missingMetadata.push("title");
  if (year === undefined) missingMetadata.push("year");
  if (runtimeMinutes === 0) missingMetadata.push("runtime");
  if (!director) missingMetadata.push("director");
  if (countries.length === 0) missingMetadata.push("countries");
  if (genres.length === 0) missingMetadata.push("genres");
  if (!rating) missingMetadata.push("rating");
  if (!posterSrc) missingMetadata.push("poster");
  if (!synopsis) missingMetadata.push("synopsis");

  return {
    ...identity,
    title,
    year: year ?? 0,
    runtime: formatRuntime(runtimeMinutes),
    runtimeMinutes,
    director,
    countries,
    genres,
    recommendationTags: options.recommendationTags ?? [],
    // Existing local screens expect this compatibility field. TMDB ratings are
    // kept separately above and must not be presented as IMDb ratings.
    imdbRating: 0,
    posterSrc,
    synopsis,
    actors: actors?.length ? actors : undefined,
    rating,
    missingMetadata: missingMetadata.length ? missingMetadata : undefined,
  };
}
