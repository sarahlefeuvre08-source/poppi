"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { useState } from "react";

import { useI18n } from "@/i18n/provider";
import { formatMovieRating, getMovieArtworkConfiguration } from "@/lib/movies/movie-artwork-state";
import type {
  Artwork,
  MovieDetails,
  MovieDirector,
  SourceAwareRating,
} from "@/types/movie-contracts";

function Rating({ rating }: { rating: SourceAwareRating }) {
  const { locale, t } = useI18n();
  if (rating.status !== "rated") {
    return <p className="text-sm font-medium text-text-secondary">{t("movie.notRated")}</p>;
  }

  const value = formatMovieRating(rating.average, locale);

  return (
    <div className="flex items-center gap-2.5 text-sm font-semibold">
      <span
        className={rating.source === "imdb"
          ? "rounded-sm bg-[#f5c518] px-1.5 py-0.5 text-xs font-black tracking-[-0.06em] text-ink"
          : "rounded-sm border border-white/30 bg-white/10 px-1.5 py-0.5 text-[0.68rem] font-bold tracking-[0.06em] text-white"}
      >
        {rating.source === "imdb" ? "IMDb" : "TMDB"}
      </span>
      <span className="text-white">{value} <span aria-hidden="true" className="text-[#f5c518]">★</span></span>
    </div>
  );
}

function Metadata({ details, directors }: { details: MovieDetails; directors: MovieDirector[] | null }) {
  const { formatGenre, formatMovieRuntime, t } = useI18n();
  const facts = [
    details.runtimeMinutes === null ? null : formatMovieRuntime(details.runtimeMinutes),
    details.year === null ? null : String(details.year),
  ].filter((value): value is string => Boolean(value));
  const genres = details.genres
    .map((genre) => genre.canonicalId ? formatGenre(genre.canonicalId) : null)
    .filter((genre): genre is string => Boolean(genre));

  return (
    <div className="min-w-0 space-y-3">
      {facts.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base leading-5 text-text-secondary">
          {facts.map((fact, index) => (
            <span key={fact} className="contents">
              {index > 0 && <span aria-hidden="true" className="text-white/40">·</span>}
              <span>{fact}</span>
            </span>
          ))}
        </p>
      )}
      {genres.length > 0 && <p className="text-sm leading-5 text-text-secondary">{genres.join(", ")}</p>}
      {directors && directors.length > 0 && (
        <p className="text-sm leading-5 text-text-secondary">
          {t("movie.directedBy")} <span className="font-medium text-white">{directors.map(({ name }) => name).join(", ")}</span>
        </p>
      )}
      <Rating rating={details.rating} />
    </div>
  );
}

function MissingArtwork({ label }: { label: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="grid aspect-video place-items-center overflow-hidden rounded-xl bg-[#262626] text-[#858585] shadow-[0_20px_55px_rgba(0,0,0,0.28)]"
    >
      <svg aria-hidden="true" viewBox="0 0 48 48" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="7" y="10" width="34" height="28" rx="4" />
        <circle cx="18" cy="20" r="3" />
        <path d="m10 34 9-9 7 7 5-5 7 7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m33.5 14.5 5 5m0-5-5 5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function ArtworkLayout({
  artwork,
  metadata,
  title,
}: {
  artwork: Artwork;
  metadata: ReactNode;
  title: string;
}) {
  const { t } = useI18n();
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());
  const configuration = getMovieArtworkConfiguration(artwork, failedUrls);
  const backdrop = artwork.backdrop && !failedUrls.has(artwork.backdrop.url) ? artwork.backdrop : null;
  const poster = artwork.poster && !failedUrls.has(artwork.poster.url) ? artwork.poster : null;
  const fail = (url: string) => setFailedUrls((current) => new Set(current).add(url));

  const backdropArtwork = backdrop && (
    <div className="relative aspect-video overflow-hidden rounded-xl bg-surface shadow-[0_20px_55px_rgba(0,0,0,0.38)]">
      <Image
        src={backdrop.url}
        alt={configuration === "hybrid" ? "" : t("movie.backdropAlt", { title })}
        fill
        preload
        sizes="(max-width: 480px) calc(100vw - 2rem), 400px"
        className="object-cover"
        onError={() => fail(backdrop.url)}
      />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/35 to-transparent" />
    </div>
  );

  const titleNode = <h1 className="text-[clamp(1.75rem,8vw,2.25rem)] leading-[1.02] font-bold tracking-[-0.04em] text-pretty">{title}</h1>;

  if (configuration === "ambient" && poster) {
    return (
      <div className="space-y-4">
        <div className="flex justify-center">
          <div className="relative aspect-[2/3] w-[clamp(10.5rem,58vw,14.5rem)] overflow-hidden rounded-lg">
            <Image src={poster.url} alt={t("movie.posterAlt", { title })} fill preload sizes="(max-width: 480px) 58vw, 232px" className="object-contain" onError={() => fail(poster.url)} />
          </div>
        </div>
        {titleNode}
        {metadata}
      </div>
    );
  }

  if (configuration === "hybrid" && backdrop && poster) {
    return (
      <div className="space-y-4">
        {backdropArtwork}
        {titleNode}
        <div className="grid gap-4 min-[360px]:grid-cols-[7rem_minmax(0,1fr)] min-[360px]:items-start">
          <div className="relative mx-auto aspect-[2/3] w-28 overflow-hidden rounded-lg bg-surface shadow-xl min-[360px]:mx-0">
            <Image src={poster.url} alt={t("movie.posterAlt", { title })} fill sizes="112px" className="object-contain" onError={() => fail(poster.url)} />
          </div>
          {metadata}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {configuration === "backdrop-only" ? backdropArtwork : <MissingArtwork label={t("movie.artworkUnavailable")} />}
      {titleNode}
      {metadata}
    </div>
  );
}

export function MovieDetailsPresentation({
  actions,
  details,
  directors = details.directors,
}: {
  actions?: ReactNode;
  details: MovieDetails;
  directors?: MovieDirector[] | null;
}) {
  const { t } = useI18n();
  const title = details.title ?? details.originalTitle ?? t("movie.unknownTitle");
  const artworkKey = `${details.id}:${details.artwork.backdrop?.url ?? ""}:${details.artwork.poster?.url ?? ""}`;

  return (
    <article>
      <ArtworkLayout
        key={artworkKey}
        artwork={details.artwork}
        title={title}
        metadata={<Metadata details={details} directors={directors} />}
      />
      {actions && <div className="mt-5">{actions}</div>}
      <section aria-labelledby="synopsis-heading" className="mt-6">
        <h2 id="synopsis-heading" className="text-lg font-bold">{t("movie.synopsis")}</h2>
        <p className="mt-1.5 text-sm leading-[1.45] text-white/90">{details.synopsis?.text ?? t("movie.noSynopsis")}</p>
        {details.synopsis?.source === "english-fallback" && (
          <p className="mt-2 text-xs font-medium text-text-secondary">{t("movie.englishOnly")}</p>
        )}
      </section>
    </article>
  );
}
