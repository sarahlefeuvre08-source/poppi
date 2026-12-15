import { z } from "zod";

const positiveSafeInteger = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const nullableText = z.string().nullable().optional();
export const tmdbImagePathPattern =
  /^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.[A-Za-z0-9]+$/;
const tmdbImagePath = z
  .string()
  .regex(tmdbImagePathPattern, "Expected a TMDB image path.")
  .nullable()
  .optional();

const movieBaseShape = {
  id: positiveSafeInteger,
  title: nullableText,
  original_title: nullableText,
  release_date: nullableText,
  original_language: nullableText,
  poster_path: tmdbImagePath,
  backdrop_path: tmdbImagePath,
  vote_average: z.number().min(0).max(10).nullable().optional(),
  vote_count: z.number().int().nonnegative().nullable().optional(),
};

export const tmdbMovieSummarySchema = z.object({
  ...movieBaseShape,
  genre_ids: z.array(positiveSafeInteger).optional(),
});

export const tmdbMovieDetailsSchema = z.object({
  ...movieBaseShape,
  runtime: z.number().int().nonnegative().nullable().optional(),
  overview: nullableText,
  genres: z.array(z.object({ id: positiveSafeInteger, name: nullableText })).optional(),
  production_countries: z
    .array(z.object({ iso_3166_1: z.string().regex(/^[A-Za-z]{2}$/), name: nullableText }))
    .optional(),
});

export const tmdbMovieCreditsSchema = z.object({
  id: positiveSafeInteger,
  cast: z
    .array(
      z.object({
        id: positiveSafeInteger,
        name: z.string().trim().min(1),
        character: nullableText,
        order: z.number().int().nonnegative(),
        profile_path: tmdbImagePath,
      }),
    )
    .optional(),
  crew: z
    .array(
      z.object({
        id: positiveSafeInteger,
        name: z.string().trim().min(1),
        job: nullableText,
        department: nullableText,
      }),
    )
    .optional(),
});

export type TmdbMovieSummaryDto = z.infer<typeof tmdbMovieSummarySchema>;
export type TmdbMovieDetailsDto = z.infer<typeof tmdbMovieDetailsSchema>;
export type TmdbMovieCreditsDto = z.infer<typeof tmdbMovieCreditsSchema>;

export type TmdbValidationIssue = { path: string; code: string; message: string };
export type TmdbValidationFailure = {
  code: "invalid_tmdb_payload";
  issues: TmdbValidationIssue[];
};
export type TmdbValidationResult<T> =
  | { success: true; data: T }
  | { success: false; error: TmdbValidationFailure };

function safeValidate<T>(schema: z.ZodType<T>, input: unknown): TmdbValidationResult<T> {
  const result = schema.safeParse(input);
  if (result.success) return result;

  return {
    success: false,
    error: {
      code: "invalid_tmdb_payload",
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        code: issue.code,
        message: issue.message,
      })),
    },
  };
}

export function validateTmdbMovieSummary(input: unknown) {
  return safeValidate(tmdbMovieSummarySchema, input);
}

export function validateTmdbMovieDetails(input: unknown) {
  return safeValidate(tmdbMovieDetailsSchema, input);
}

export function validateTmdbMovieCredits(input: unknown) {
  return safeValidate(tmdbMovieCreditsSchema, input);
}
