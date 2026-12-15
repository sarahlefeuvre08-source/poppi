import { describe, expect, it } from "vitest";

import {
  getMockPoppiResponse,
  initialRecommendationContext,
} from "@/lib/mock-poppi";

const nothingWatched = () => false;

describe("Poppi recommendation integrity", () => {
  it("adds a funny mood without inventing a runtime constraint", () => {
    const response = getMockPoppiResponse(
      "make-me-laugh",
      "welcome",
      initialRecommendationContext,
      nothingWatched,
    );

    expect(response.recommendationContext.preferredMoods).toContain("funny");
    expect(response.recommendationContext.minRuntimeExclusive).toBeUndefined();
    expect(response.recommendationContext.maxRuntimeExclusive).toBeUndefined();
  });

  it("replaces comedy with horror after an explicit change of mind", () => {
    const comedy = getMockPoppiResponse(
      "I want a comedy",
      "welcome",
      initialRecommendationContext,
      nothingWatched,
    );
    const horror = getMockPoppiResponse(
      "Actually, I'd rather watch a horror movie",
      comedy.stage,
      comedy.recommendationContext,
      nothingWatched,
    );

    expect(horror.recommendationContext.requiredGenres).toEqual(["horror"]);
    expect(horror.recommendationContext.preferredMoods).not.toContain("funny");
    expect(horror.recommendationContext.currentRecommendationId).toBeDefined();
    expect(horror.recommendationContext.excludedMovieIds).toContain(
      comedy.recommendationId,
    );
  });

  it("preserves a compatible explicit runtime constraint when taste direction changes", () => {
    const comedy = getMockPoppiResponse(
      "I want a comedy under 2 hours",
      "welcome",
      initialRecommendationContext,
      nothingWatched,
    );
    const horror = getMockPoppiResponse(
      "Actually, I'd rather watch a horror movie",
      comedy.stage,
      comedy.recommendationContext,
      nothingWatched,
    );

    expect(horror.recommendationContext.requiredGenres).toEqual(["horror"]);
    expect(horror.recommendationContext.maxRuntimeExclusive).toBe(120);
  });

  it("keeps hard constraints and excludes the current movie during refinement", () => {
    const first = getMockPoppiResponse(
      "I want a comedy under 2 hours",
      "welcome",
      initialRecommendationContext,
      nothingWatched,
    );
    const alternative = getMockPoppiResponse(
      "something-else",
      first.stage,
      first.recommendationContext,
      nothingWatched,
    );

    expect(alternative.recommendationContext.requiredGenres).toContain("comedy");
    expect(alternative.recommendationContext.maxRuntimeExclusive).toBe(120);
    expect(alternative.recommendationContext.excludedMovieIds).toContain(
      first.recommendationId,
    );
  });

  it("never returns a watched movie or a movie violating a hard runtime constraint", () => {
    const response = getMockPoppiResponse(
      "I want a horror movie under 2 hours",
      "welcome",
      initialRecommendationContext,
      (movieId) => movieId === "get-out",
    );

    expect(response.recommendationId).toBeUndefined();
    expect(response.recommendationContext.requiredGenres).toContain("horror");
    expect(response.recommendationContext.maxRuntimeExclusive).toBe(120);
  });
});
