"use client";

import { useRouter } from "next/navigation";

import { MovieDetailsBackButton } from "@/components/navigation/movie-details-back-button";
import { useI18n } from "@/i18n/provider";
import type { MovieSource } from "@/lib/movie-navigation";
import type { PageFailureReason } from "@/lib/movies/movie-page-data";

export function MoviePageFailure({
  movieId,
  reason,
  source,
}: {
  movieId: string;
  reason: PageFailureReason;
  source: MovieSource;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const notFound = reason === "invalid-identity" || reason === "not-found";

  return (
    <div className="flex min-h-[65dvh] flex-col">
      <header><MovieDetailsBackButton fallbackSource={source} movieId={movieId} /></header>
      <main className="flex flex-1 flex-col items-center justify-center px-4 text-center">
        <h1 className="text-2xl font-bold">
          {t(notFound ? "movie.notFoundTitle" : "movie.loadErrorTitle")}
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          {t(notFound ? "movie.notFoundDescription" : "movie.loadErrorDescription")}
        </p>
        {notFound ? (
          <button type="button" onClick={() => router.push(source)} className="poppi-control mt-5 min-h-11 rounded-full border border-white/40 px-6 text-sm font-semibold">
            {t("movie.goBack")}
          </button>
        ) : (
          <button type="button" onClick={() => router.refresh()} className="poppi-control mt-5 min-h-11 rounded-full bg-accent px-6 text-sm font-semibold text-white">
            {t("movie.tryAgain")}
          </button>
        )}
      </main>
    </div>
  );
}
