import type { Artwork } from "@/types/movie-contracts";
import type { Locale } from "@/i18n/types";

export type MovieArtworkConfiguration =
  | "hybrid"
  | "backdrop-only"
  | "ambient"
  | "missing";

export function getMovieArtworkConfiguration(
  artwork: Artwork,
  failedUrls: ReadonlySet<string> = new Set(),
): MovieArtworkConfiguration {
  const backdropAvailable = Boolean(
    artwork.backdrop && !failedUrls.has(artwork.backdrop.url),
  );
  const posterAvailable = Boolean(
    artwork.poster && !failedUrls.has(artwork.poster.url),
  );

  if (backdropAvailable && posterAvailable) return "hybrid";
  if (backdropAvailable) return "backdrop-only";
  if (posterAvailable) return "ambient";
  return "missing";
}

export function formatMovieRating(average: number, locale: Locale) {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(average);
}
