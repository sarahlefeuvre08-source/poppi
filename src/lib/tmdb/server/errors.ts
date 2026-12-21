export type TmdbClientError =
  | { code: "invalid_request"; message: string }
  | { code: "misconfigured"; message: string }
  | { code: "upstream_authentication"; message: string; status: 401 | 403 }
  | { code: "not_found"; message: string }
  | {
      code: "rate_limited";
      message: string;
      retryAfterSeconds: number | null;
    }
  | { code: "timeout"; message: string }
  | { code: "cancelled"; message: string }
  | { code: "validation_budget_exhausted"; message: string }
  | { code: "upstream_unavailable"; message: string; status: number | null }
  | { code: "invalid_response"; message: string };

export type TmdbClientResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: TmdbClientError };

export const tmdbErrors = {
  invalidRequest(): TmdbClientError {
    return { code: "invalid_request", message: "The movie request is invalid." };
  },
  misconfigured(): TmdbClientError {
    return { code: "misconfigured", message: "The movie service is not configured." };
  },
  authentication(status: 401 | 403): TmdbClientError {
    return {
      code: "upstream_authentication",
      message: "The movie service could not authenticate.",
      status,
    };
  },
  notFound(): TmdbClientError {
    return { code: "not_found", message: "The requested movie was not found." };
  },
  rateLimited(retryAfterSeconds: number | null): TmdbClientError {
    return {
      code: "rate_limited",
      message: "The movie service is temporarily rate limited.",
      retryAfterSeconds,
    };
  },
  timeout(): TmdbClientError {
    return { code: "timeout", message: "The movie service timed out." };
  },
  cancelled(): TmdbClientError {
    return { code: "cancelled", message: "The movie request was cancelled." };
  },
  validationBudgetExhausted(): TmdbClientError {
    return {
      code: "validation_budget_exhausted",
      message: "The controlled validation request budget is exhausted.",
    };
  },
  unavailable(status: number | null = null): TmdbClientError {
    return {
      code: "upstream_unavailable",
      message: "The movie service is temporarily unavailable.",
      status,
    };
  },
  invalidResponse(): TmdbClientError {
    return {
      code: "invalid_response",
      message: "The movie service returned an invalid response.",
    };
  },
} as const;
