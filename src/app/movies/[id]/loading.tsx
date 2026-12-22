"use client";

import { useI18n } from "@/i18n/provider";

export default function MovieDetailsLoading() {
  const { t } = useI18n();
  return (
    <main aria-busy="true" aria-label={t("movie.loading")} className="animate-pulse space-y-5 motion-reduce:animate-none">
      <span className="sr-only" aria-live="polite">{t("movie.loading")}</span>
      <div className="h-12 w-12 rounded-full bg-white/10" />
      <div className="aspect-video rounded-xl bg-white/10" />
      <div className="h-9 w-2/3 rounded bg-white/10" />
      <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-4 max-[359px]:grid-cols-1">
        <div className="aspect-[2/3] w-28 rounded-lg bg-white/10 max-[359px]:mx-auto" />
        <div className="space-y-3">
          <div className="h-5 w-2/3 rounded bg-white/10" />
          <div className="h-4 w-full rounded bg-white/10" />
          <div className="h-4 w-4/5 rounded bg-white/10" />
        </div>
      </div>
      <div className="h-24 rounded bg-white/10" />
    </main>
  );
}
