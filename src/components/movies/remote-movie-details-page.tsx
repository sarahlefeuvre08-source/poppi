"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";

import { retryMovieCredits } from "@/app/movies/[id]/credits-action";
import { MovieDetailsBackButton } from "@/components/navigation/movie-details-back-button";
import { useI18n } from "@/i18n/provider";
import type { MovieSource } from "@/lib/movie-navigation";
import type { CreditsOutcome } from "@/lib/movies/movie-page-data";
import type { MovieDetails } from "@/types/movie-contracts";

function CreditsPreview({ movieId, initial }: { movieId: string; initial: CreditsOutcome }) {
  const { locale, t } = useI18n();
  const [result, setResult] = useState({ locale, outcome: initial });
  const [pending, startTransition] = useTransition();
  const request = useRef(0);
  if (result.locale !== locale) {
    setResult({ locale, outcome: initial });
  }
  const outcome = result.locale === locale ? result.outcome : initial;

  if (outcome.status === "empty") return null;
  if (outcome.status === "failure") {
    return (
      <section aria-labelledby="actors-heading">
        <h2 id="actors-heading" className="text-lg font-bold">{t("movie.actors")}</h2>
        <p className="mt-2 text-sm text-text-secondary">{t("movie.castLoadError")}</p>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            const currentRequest = ++request.current;
            startTransition(async () => {
              const next = await retryMovieCredits(movieId, locale);
              if (request.current === currentRequest) {
                setResult((current) =>
                  current.locale === locale ? { locale, outcome: next } : current,
                );
              }
            });
          }}
          className="secondary-text-action mt-2 min-h-11 rounded-sm text-sm font-semibold disabled:opacity-60"
        >
          {pending ? t("movie.loadingCast") : t("movie.tryAgain")}
        </button>
      </section>
    );
  }

  return (
    <section aria-labelledby="actors-heading">
      <h2 id="actors-heading" className="mb-3 text-lg font-bold">{t("movie.actors")}</h2>
      <div className="grid grid-cols-3 gap-3">
        {outcome.credits.cast.slice(0, 3).map((actor) => (
          <article key={actor.id} className="min-w-0 text-center">
            <div className="relative mx-auto aspect-square w-full max-w-28 overflow-hidden rounded-full bg-surface">
              {actor.portrait ? (
                <Image src={actor.portrait.url} alt={actor.name} fill sizes="(max-width: 416px) calc((100vw - 4rem) / 3), 112px" className="object-cover object-top" />
              ) : (
                <div aria-hidden="true" className="grid h-full place-items-center text-2xl text-white/45">●</div>
              )}
            </div>
            <h3 className="mt-2 text-sm leading-4 font-semibold">{actor.name}</h3>
            {actor.character && <p className="mt-1 text-xs text-text-secondary">{actor.character}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

export function RemoteMovieDetailsPage({ details, credits, source }: { details: MovieDetails; credits: CreditsOutcome; source: MovieSource }) {
  const { formatGenre, formatMovieRuntime, locale, t } = useI18n();
  const title = details.title ?? details.originalTitle ?? t("movie.unknownTitle");
  const artwork = details.artwork.backdrop ?? details.artwork.poster;
  const metadata = [
    details.runtimeMinutes === null ? null : formatMovieRuntime(details.runtimeMinutes),
    details.year,
    details.genres.map((genre) => genre.canonicalId ? formatGenre(genre.canonicalId) : null).filter(Boolean).join(", ") || null,
  ].filter((value) => value !== null && value !== "");
  const directors = credits.status === "failure" ? details.directors : credits.credits.directors;

  return (
    <div className="flex flex-col gap-5 pb-5">
      <header><MovieDetailsBackButton fallbackSource={source} movieId={details.id} /></header>
      <article>
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-white/10 bg-surface shadow-[0_20px_55px_rgba(0,0,0,0.38)]">
          {artwork && <Image src={artwork.url} alt={t("movie.posterAlt", { title })} fill priority sizes="(max-width: 480px) calc(100vw - 2rem), 448px" className="object-cover" />}
        </div>
        <h1 className="mt-4 text-[1.8rem] leading-none font-bold tracking-[-0.04em]">{title}</h1>
        {metadata.length > 0 && <p className="mt-3 text-base leading-5 text-text-secondary">{metadata.join(" · ")}</p>}
        {directors && directors.length > 0 && <p className="mt-3 text-sm text-text-secondary">{t("movie.directedBy")} <span className="font-medium text-white">{directors.map((director) => director.name).join(", ")}</span></p>}
        <div className="mt-3 text-xs font-semibold">
          {details.rating.status === "rated" ? (
            <span>{details.rating.source.toUpperCase()} {new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(details.rating.average)} ★</span>
          ) : <span className="text-text-secondary">{t("movie.notRated")}</span>}
        </div>
      </article>
      <section aria-labelledby="synopsis-heading">
        <h2 id="synopsis-heading" className="text-lg font-bold">{t("movie.synopsis")}</h2>
        <p className="mt-1.5 text-sm leading-[1.35] text-white/90">{details.synopsis?.text ?? t("movie.noSynopsis")}</p>
        {details.synopsis?.source === "english-fallback" && <p className="mt-1 text-xs text-text-secondary">{t("movie.englishOnly")}</p>}
      </section>
      <CreditsPreview movieId={details.id} initial={credits} />
    </div>
  );
}
