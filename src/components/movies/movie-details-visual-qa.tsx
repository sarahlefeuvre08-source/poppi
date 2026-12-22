"use client";

import { useState } from "react";

import { MovieActions } from "@/components/movies/movie-actions";
import { MovieDetailsPresentation } from "@/components/movies/movie-details-presentation";
import { useI18n } from "@/i18n/provider";
import type { MovieDetails } from "@/types/movie-contracts";

const poster = { source: "local" as const, path: "/assets/midsommar.jpg", url: "/assets/midsommar.jpg" };
const backdrop = { source: "local" as const, path: "/assets/background.webp", url: "/assets/background.webp" };

type FixtureName =
  | "hybrid"
  | "backdrop"
  | "poster-only"
  | "missing"
  | "backdrop-failed"
  | "poster-failed"
  | "both-failed"
  | "long"
  | "minimal"
  | "unrated"
  | "french-synopsis"
  | "english-fallback"
  | "missing-synopsis"
  | "credits-unavailable"
  | "local-actions";

const fixtureNames: FixtureName[] = [
  "hybrid", "backdrop", "poster-only", "missing", "backdrop-failed", "poster-failed",
  "both-failed", "long", "minimal", "unrated", "french-synopsis",
  "english-fallback", "missing-synopsis", "credits-unavailable", "local-actions",
];

function fixture(name: FixtureName): MovieDetails {
  const missingBackdrop = ["poster-only", "missing", "backdrop-failed", "both-failed"].includes(name);
  const missingPoster = ["backdrop", "missing", "poster-failed", "both-failed"].includes(name);
  const minimal = name === "minimal";
  const synopsis = name === "missing-synopsis"
    ? null
    : name === "english-fallback"
      ? { text: "A synthetic English fallback synopsis used only for offline visual inspection.", language: "en", source: "english-fallback" as const }
      : name === "french-synopsis"
        ? { text: "Un synopsis français synthétique pour vérifier la mise en page localisée.", language: "fr", source: "requested" as const }
        : { text: "A synthetic synopsis for deterministic offline layout review. No TMDB payload or network access is involved.", language: "en", source: "requested" as const };

  return {
    kind: "details",
    id: name === "local-actions" ? "midsommar" : `tmdb:${1000 + fixtureNames.indexOf(name)}`,
    source: name === "local-actions" ? "local" : "tmdb",
    sourceId: name === "local-actions" ? "midsommar" : String(1000 + fixtureNames.indexOf(name)),
    title: name === "long" ? "A Very Long Synthetic Movie Title That Wraps Naturally Without Squeezing Its Metadata" : "Synthetic Movie",
    originalTitle: "Synthetic Movie",
    year: minimal ? null : 2026,
    genres: minimal ? [] : [
      { tmdbId: 18, canonicalId: "drama" },
      { tmdbId: 878, canonicalId: "sci-fi" },
      ...(name === "long" ? [{ tmdbId: 53, canonicalId: "thriller" as const }] : []),
    ],
    artwork: {
      backdrop: missingBackdrop ? null : backdrop,
      poster: missingPoster ? null : poster,
    },
    rating: name === "unrated" || minimal
      ? { status: "unrated", source: "tmdb", voteCount: 0 }
      : { status: "rated", source: name === "local-actions" ? "imdb" : "tmdb", average: 8.5, voteCount: 1200 },
    language: {
      requestedLocale: name === "french-synopsis" || name === "english-fallback" ? "fr" : "en",
      requestedTmdbLocale: name === "french-synopsis" || name === "english-fallback" ? "fr-FR" : "en-US",
      originalLanguage: "en",
      titleSource: "localized",
    },
    runtimeMinutes: minimal ? null : 169,
    synopsis,
    directors: minimal ? [] : name === "long"
      ? [
          { id: "director:1", source: "tmdb", sourceId: "1", name: "Alexandria Very-Long-Director-Name" },
          { id: "director:2", source: "tmdb", sourceId: "2", name: "Jean-Baptiste Example" },
        ]
      : [{ id: "director:1", source: "tmdb", sourceId: "1", name: "Example Director" }],
    productionCountries: [],
  };
}

export function MovieDetailsVisualQa() {
  const [selected, setSelected] = useState<FixtureName>("hybrid");
  const { t } = useI18n();
  const details = fixture(selected);
  const localActions = selected === "local-actions"
    ? <MovieActions movieId="midsommar" title="Synthetic Movie" />
    : undefined;

  return (
    <div className="space-y-5 pb-6">
      <aside className="rounded-xl border border-white/15 bg-black/70 p-3">
        <label htmlFor="movie-details-fixture" className="text-sm font-semibold">Offline Movie Details state</label>
        <select
          id="movie-details-fixture"
          value={selected}
          onChange={(event) => setSelected(event.target.value as FixtureName)}
          className="mt-2 min-h-11 w-full rounded-lg border border-white/30 bg-[#202020] px-3 text-sm text-white"
        >
          {fixtureNames.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
        <p className="mt-2 text-xs text-text-secondary">Development only. All data and artwork are local synthetic fixtures.</p>
      </aside>
      <MovieDetailsPresentation details={details} actions={localActions} />
      {selected === "credits-unavailable" && (
        <section aria-labelledby="qa-cast-heading">
          <h2 id="qa-cast-heading" className="text-lg font-bold">{t("movie.actors")}</h2>
          <p className="mt-2 text-sm text-text-secondary">{t("movie.castLoadError")}</p>
          <button type="button" className="secondary-text-action mt-2 min-h-11 rounded-sm text-sm font-semibold">{t("movie.tryAgain")}</button>
        </section>
      )}
    </div>
  );
}
