export type Actor = {
  name: string;
  character: string;
  imageSrc: string;
};

export type RecommendationTag =
  | "comforting"
  | "emotional"
  | "funny"
  | "light"
  | "romantic"
  | "scary"
  | "tense"
  | "uplifting";

export type MovieDataSourceId = "local" | "tmdb";

export type MovieMetadataField =
  | "title"
  | "year"
  | "runtime"
  | "director"
  | "countries"
  | "genres"
  | "rating"
  | "poster"
  | "synopsis";

export type MovieRating = {
  source: "imdb" | "tmdb";
  value: number;
};

export type Movie = {
  id: string;
  source: MovieDataSourceId;
  sourceId: string;
  title: string;
  year: number;
  runtime: string;
  runtimeMinutes: number;
  director: string;
  countries: CountryId[];
  genres: GenreId[];
  recommendationTags: RecommendationTag[];
  imdbRating: number;
  posterSrc: string;
  synopsis?: string;
  actors?: Actor[];
  rating?: MovieRating;
  missingMetadata?: MovieMetadataField[];
  watched?: boolean;
  favorite?: boolean;
  inWatchlist?: boolean;
};
import type { CountryId, GenreId } from "@/types/metadata";
