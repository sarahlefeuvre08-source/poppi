// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import type { ImageProps } from "next/image";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";

import { MovieDetailsPresentation } from "@/components/movies/movie-details-presentation";
import type { MovieDetails } from "@/types/movie-contracts";

vi.mock("next/image", () => ({
  default: ({ fill, preload, src, ...props }: ImageProps) => {
    void fill;
    void preload;
    return createElement("img", { ...props, src: typeof src === "string" ? src : "" });
  },
}));

vi.mock("@/i18n/provider", () => ({
  useI18n: () => ({
    locale: "en",
    t: (key: string, values?: Record<string, string>) => ({
      "movie.artworkUnavailable": "Artwork unavailable",
      "movie.backdropAlt": `Artwork for ${values?.title}`,
      "movie.posterAlt": `${values?.title} poster`,
      "movie.directedBy": "Directed by",
      "movie.notRated": "Not rated",
      "movie.noSynopsis": "No synopsis available.",
      "movie.synopsis": "Synopsis",
      "movie.unknownTitle": "Untitled movie",
      "movie.englishOnly": "Available in English only",
    })[key] ?? key,
    formatGenre: (genre: string) => genre,
    formatMovieRuntime: (minutes: number) => `${minutes} min`,
  }),
}));

const poster = { source: "local" as const, path: "/poster.jpg", url: "/poster.jpg" };
const backdrop = { source: "local" as const, path: "/backdrop.jpg", url: "/backdrop.jpg" };

function details(overrides: Partial<MovieDetails> = {}): MovieDetails {
  return {
    kind: "details",
    id: "tmdb:1",
    source: "tmdb",
    sourceId: "1",
    title: "Fixture",
    originalTitle: "Fixture",
    year: 2026,
    genres: [{ tmdbId: 18, canonicalId: "drama" }],
    artwork: { poster, backdrop },
    rating: { status: "rated", source: "tmdb", average: 8.5, voteCount: 2 },
    language: { requestedLocale: "en", requestedTmdbLocale: "en-US", originalLanguage: "en", titleSource: "localized" },
    runtimeMinutes: 120,
    synopsis: { text: "Fixture synopsis", language: "en", source: "requested" },
    directors: [{ id: "director:1", source: "tmdb", sourceId: "1", name: "Director" }],
    productionCountries: [],
    ...overrides,
  };
}

describe("MovieDetailsPresentation", () => {
  it("renders a hybrid layout and moves through poster/backdrop failures", () => {
    const { container } = render(<MovieDetailsPresentation details={details()} />);
    expect(container.querySelectorAll("img")).toHaveLength(2);
    expect(screen.getByAltText("Fixture poster")).toBeTruthy();

    fireEvent.error(screen.getByAltText("Fixture poster"));
    expect(container.querySelectorAll("img")).toHaveLength(1);
    expect(screen.getByAltText("Artwork for Fixture")).toBeTruthy();

    fireEvent.error(screen.getByAltText("Artwork for Fixture"));
    expect(screen.getByRole("img", { name: "Artwork unavailable" })).toBeTruthy();
    expect(container.querySelectorAll("img")).toHaveLength(0);
  });

  it("moves from hybrid to poster only when the backdrop fails", () => {
    const { container } = render(<MovieDetailsPresentation details={details()} />);
    const decorativeBackdrop = container.querySelector('img[alt=""]');
    expect(decorativeBackdrop).toBeTruthy();
    fireEvent.error(decorativeBackdrop!);

    expect(screen.getByAltText("Fixture poster")).toBeTruthy();
    expect(container.querySelector('img[alt=""]')).toBeNull();
    expect(container.querySelectorAll("img")).toHaveLength(1);
  });

  it("omits missing metadata without orphaned separators and shows unrated copy", () => {
    render(<MovieDetailsPresentation details={details({
      runtimeMinutes: null,
      year: null,
      genres: [],
      directors: [],
      rating: { status: "unrated", source: "tmdb", voteCount: 0 },
      synopsis: null,
      artwork: { poster: null, backdrop: null },
    })} />);

    const placeholder = screen.getByRole("img", { name: "Artwork unavailable" });
    expect(placeholder.className).toContain("bg-[#262626]");
    expect(placeholder.className).not.toContain("border");
    expect(screen.getByText("Not rated")).toBeTruthy();
    expect(screen.getByText("No synopsis available.")).toBeTruthy();
    expect(screen.queryByText("·")).toBeNull();
  });

  it("keeps rating source explicit and exposes the English fallback disclosure", () => {
    render(<MovieDetailsPresentation details={details({
      rating: { status: "rated", source: "imdb", average: 7.25, voteCount: null },
      synopsis: { text: "Fallback", language: "en", source: "english-fallback" },
    })} />);

    expect(screen.getByText("IMDb")).toBeTruthy();
    expect(screen.getByText(/7\.3/)).toBeTruthy();
    expect(screen.getByText("Available in English only")).toBeTruthy();
  });
});
