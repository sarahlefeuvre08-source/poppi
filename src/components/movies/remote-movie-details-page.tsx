"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";

import { retryMovieCredits } from "@/app/movies/[id]/credits-action";
import { MovieDetailsPresentation } from "@/components/movies/movie-details-presentation";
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
  const directors = credits.status === "failure" ? details.directors : credits.credits.directors;

  return (
    <div className="flex flex-col gap-5 pb-5">
      <header><MovieDetailsBackButton fallbackSource={source} movieId={details.id} /></header>
      <MovieDetailsPresentation details={details} directors={directors} />
      <CreditsPreview movieId={details.id} initial={credits} />
    </div>
  );
}
