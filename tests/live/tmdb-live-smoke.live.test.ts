import { expect, it } from "vitest";

import {
  formatTmdbLiveSmokeReport,
  runTmdbLiveSmoke,
} from "@/lib/tmdb/server/live-smoke";

it("runs only the explicitly approved TMDB live smoke scope", async () => {
  const report = await runTmdbLiveSmoke();

  // The formatter contains only the allowlisted report contract; never log raw
  // responses, request headers, environment values or thrown exceptions.
  console.log(formatTmdbLiveSmokeReport(report));

  if (report.overall === "SKIPPED") return;
  expect(report.overall).toBe("PASS");
});
