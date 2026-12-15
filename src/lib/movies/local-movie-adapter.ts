import type { Locale } from "@/i18n/types";
import { toTmdbLocale } from "@/lib/movies/tmdb-mapper";
import type { Movie } from "@/types/movie";
import type {
  ArtworkAsset,
  MovieCredits,
  MovieDetails,
  MovieGenre,
  MovieSummary,
  ProductionCountry,
} from "@/types/movie-contracts";

function localArtwork(path: string): ArtworkAsset {
  return { source: "local", path, url: path };
}

function localGenres(movie: Movie): MovieGenre[] {
  return movie.genres.map((canonicalId) => ({ tmdbId: null, canonicalId }));
}

function localCountries(movie: Movie): ProductionCountry[] {
  return movie.countries.map((code) => ({ code, name: null }));
}

export function adaptLocalMovieToSummary(movie: Movie, locale: Locale): MovieSummary {
  return {
    kind: "summary",
    id: movie.id,
    source: movie.source,
    sourceId: movie.sourceId,
    title: movie.title,
    originalTitle: movie.title,
    year: movie.year,
    genres: localGenres(movie),
    artwork: { poster: localArtwork(movie.posterSrc), backdrop: null },
    rating: {
      status: "rated",
      source: "imdb",
      average: movie.imdbRating,
      voteCount: null,
    },
    language: {
      requestedLocale: locale,
      requestedTmdbLocale: toTmdbLocale(locale),
      originalLanguage: null,
      titleSource: "catalog",
    },
  };
}

export function adaptLocalMovieToCredits(movie: Movie): MovieCredits {
  return {
    movie: { id: movie.id, source: movie.source, sourceId: movie.sourceId },
    directors: movie.director
      ? [{
          id: `local:${movie.id}:director:0`,
          source: "local",
          sourceId: `${movie.id}:director:0`,
          name: movie.director,
        }]
      : [],
    cast: (movie.actors ?? []).map((actor, order) => ({
      id: `local:${movie.id}:cast:${order}`,
      source: "local",
      sourceId: `${movie.id}:cast:${order}`,
      name: actor.name,
      character: actor.character || null,
      order,
      portrait: actor.imageSrc ? localArtwork(actor.imageSrc) : null,
    })),
  };
}

export function adaptLocalMovieToDetails(movie: Movie, locale: Locale): MovieDetails {
  const summary = adaptLocalMovieToSummary(movie, locale);
  const credits = adaptLocalMovieToCredits(movie);
  return {
    ...summary,
    kind: "details",
    runtimeMinutes: movie.runtimeMinutes,
    synopsis: movie.synopsis
      ? { text: movie.synopsis, language: "en", source: "catalog" }
      : null,
    directors: credits.directors,
    productionCountries: localCountries(movie),
  };
}
