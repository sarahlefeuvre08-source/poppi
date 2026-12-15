import type { Locale } from "@/i18n/types";
import type { MovieIdentity } from "@/lib/movies/movie-identity";
import type { GenreId } from "@/types/metadata";

export type TmdbLocale = "en-US" | "fr-FR";

export type ArtworkAsset = {
  source: "local" | "tmdb";
  path: string;
  url: string;
};

export type Artwork = {
  poster: ArtworkAsset | null;
  backdrop: ArtworkAsset | null;
};

export type MovieGenre = {
  tmdbId: number | null;
  canonicalId: GenreId | null;
};

export type ProductionCountry = {
  code: string;
  name: string | null;
};

export type SourceAwareRating =
  | { status: "missing" }
  | { status: "unrated"; source: "tmdb"; voteCount: 0 }
  | {
      status: "rated";
      source: "imdb" | "tmdb";
      average: number;
      voteCount: number | null;
    };

export type TitleProvenance = "localized" | "original" | "catalog" | "unavailable";

export type LanguageProvenance = {
  requestedLocale: Locale;
  requestedTmdbLocale: TmdbLocale;
  originalLanguage: string | null;
  titleSource: TitleProvenance;
};

export type MovieSynopsis = {
  text: string;
  language: string | null;
  source: "requested" | "english-fallback" | "catalog";
};

export type MovieSummary = MovieIdentity & {
  kind: "summary";
  title: string | null;
  originalTitle: string | null;
  year: number | null;
  genres: MovieGenre[];
  artwork: Artwork;
  rating: SourceAwareRating;
  language: LanguageProvenance;
};

export type MovieDirector = {
  id: string;
  source: "local" | "tmdb";
  sourceId: string;
  name: string;
};

export type MovieDetails = Omit<MovieSummary, "kind"> & {
  kind: "details";
  runtimeMinutes: number | null;
  synopsis: MovieSynopsis | null;
  directors: MovieDirector[] | null;
  productionCountries: ProductionCountry[];
};

export type CastMember = {
  id: string;
  source: "local" | "tmdb";
  sourceId: string;
  name: string;
  character: string | null;
  order: number;
  portrait: ArtworkAsset | null;
};

export type MovieCredits = {
  movie: MovieIdentity;
  directors: MovieDirector[];
  cast: CastMember[];
};
