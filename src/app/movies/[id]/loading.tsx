"use client";

import { useI18n } from "@/i18n/provider";

export default function MovieDetailsLoading() {
  const { t } = useI18n();
  return (
    <main aria-busy="true" aria-label={t("movie.loading")} className="animate-pulse space-y-5 motion-reduce:animate-none">
      <span className="sr-only" aria-live="polite">{t("movie.loading")}</span>
      <div className="h-12 w-12 rounded-full bg-white/10" />
      <div className="aspect-[4/3] rounded-xl bg-white/10" />
      <div className="h-8 w-2/3 rounded bg-white/10" />
      <div className="h-5 w-full rounded bg-white/10" />
      <div className="h-24 rounded bg-white/10" />
    </main>
  );
}
