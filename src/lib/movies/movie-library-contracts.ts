import { z } from "zod";

import {
  canonicalizeMovieId,
  type MovieAliasRegistry,
} from "@/lib/movies/movie-aliases";
import { parseMovieIdentity } from "@/lib/movies/movie-identity";
import { tmdbImagePathPattern } from "@/lib/movies/tmdb-schemas";

export const movieIdentitySchema = z
  .object({
    id: z.string(),
    source: z.enum(["local", "tmdb"]),
    sourceId: z.string(),
  })
  .strict()
  .superRefine((identity, context) => {
    const parsed = parseMovieIdentity(identity.id);
    if (!parsed.valid) {
      context.addIssue({ code: "custom", message: "Invalid movie identity." });
      return;
    }
    if (
      parsed.identity.source !== identity.source ||
      parsed.identity.sourceId !== identity.sourceId
    ) {
      context.addIssue({
        code: "custom",
        message: "Movie identity source fields are inconsistent.",
      });
    }
  });

export const savedArtworkReferenceSchema = z
  .object({
    source: z.enum(["local", "tmdb"]),
    path: z.string().min(1),
  })
  .strict()
  .superRefine((artwork, context) => {
    const valid =
      artwork.source === "tmdb"
        ? tmdbImagePathPattern.test(artwork.path)
        : /^\/(?!\/)[^\s?#]+$/.test(artwork.path);
    if (!valid) {
      context.addIssue({
        code: "custom",
        path: ["path"],
        message: "Invalid saved artwork reference.",
      });
    }
  });

export const savedMovieSnapshotSchema = z
  .object({
    canonicalId: z.string(),
    identity: movieIdentitySchema,
    title: z.string().min(1).nullable(),
    year: z.number().int().min(1870).max(9999).nullable(),
    artwork: savedArtworkReferenceSchema.nullable(),
    language: z
      .object({
        requestedLocale: z.enum(["en", "fr"]),
        requestedTmdbLocale: z.enum(["en-US", "fr-FR"]),
        originalLanguage: z.string().min(1).nullable(),
        titleSource: z.enum(["localized", "original", "catalog", "unavailable"]),
      })
      .strict()
      .superRefine((language, context) => {
        const expected = language.requestedLocale === "fr" ? "fr-FR" : "en-US";
        if (language.requestedTmdbLocale !== expected) {
          context.addIssue({
            code: "custom",
            message: "Requested UI and TMDB locales are inconsistent.",
          });
        }
      }),
    refreshedAt: z.iso.datetime({ offset: true }),
  })
  .strict()
  .superRefine((snapshot, context) => {
    if (!parseMovieIdentity(snapshot.canonicalId).valid) {
      context.addIssue({ code: "custom", message: "Invalid canonical movie ID." });
    }
  });

export type SavedArtworkReference = z.infer<typeof savedArtworkReferenceSchema>;
export type SavedMovieSnapshot = z.infer<typeof savedMovieSnapshotSchema>;

export type SavedMovieSnapshotDiagnostic = {
  code:
    | "invalid-snapshot-structure"
    | "snapshot-identity-mismatch"
    | "snapshot-request-mismatch";
  message: string;
  paths?: string[];
};

export type SavedMovieSnapshotValidation =
  | { valid: true; snapshot: SavedMovieSnapshot }
  | { valid: false; diagnostic: SavedMovieSnapshotDiagnostic };

/**
 * Adds registry-aware semantic validation to the structural snapshot schema.
 * Titles and other metadata never participate in identity equivalence.
 */
export function validateSavedMovieSnapshotForCanonical(
  input: unknown,
  expectedCanonicalId: string,
  registry: MovieAliasRegistry,
): SavedMovieSnapshotValidation {
  const parsed = savedMovieSnapshotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      valid: false,
      diagnostic: {
        code: "invalid-snapshot-structure",
        message: "The saved movie snapshot is structurally invalid.",
        paths: parsed.error.issues.map((issue) => issue.path.join(".")),
      },
    };
  }

  const snapshotCanonicalId = canonicalizeMovieId(
    parsed.data.canonicalId,
    registry,
  );
  const metadataCanonicalId = canonicalizeMovieId(
    parsed.data.identity.id,
    registry,
  );
  if (
    snapshotCanonicalId === undefined ||
    metadataCanonicalId === undefined ||
    snapshotCanonicalId !== metadataCanonicalId
  ) {
    return {
      valid: false,
      diagnostic: {
        code: "snapshot-identity-mismatch",
        message: "Snapshot metadata identity is unrelated to its canonical identity.",
      },
    };
  }

  const requestedCanonicalId = canonicalizeMovieId(expectedCanonicalId, registry);
  if (
    requestedCanonicalId === undefined ||
    snapshotCanonicalId !== requestedCanonicalId
  ) {
    return {
      valid: false,
      diagnostic: {
        code: "snapshot-request-mismatch",
        message: "The saved movie snapshot belongs to a different movie.",
      },
    };
  }

  return { valid: true, snapshot: parsed.data };
}

export const storedMovieMembershipsSchema = z
  .object({
    watchedIds: z.array(z.string()),
    watchlistIds: z.array(z.string()),
    favoriteIds: z.array(z.string()),
  })
  .strict();

export const storedMovieLibraryV1Schema = storedMovieMembershipsSchema;

export const storedMovieLibraryV2Schema = z
  .object({
    version: z.literal(2),
    memberships: storedMovieMembershipsSchema,
    snapshots: z.record(z.string(), savedMovieSnapshotSchema),
  })
  .strict()
  .superRefine((library, context) => {
    for (const [key, snapshot] of Object.entries(library.snapshots)) {
      if (key !== snapshot.canonicalId) {
        context.addIssue({
          code: "custom",
          path: ["snapshots", key],
          message: "Snapshot key must match its canonical movie ID.",
        });
      }
    }
  });

export type StoredMovieMemberships = z.infer<typeof storedMovieMembershipsSchema>;
export type StoredMovieLibraryV1 = z.infer<typeof storedMovieLibraryV1Schema>;
export type StoredMovieLibraryV2 = z.infer<typeof storedMovieLibraryV2Schema>;
