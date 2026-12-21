import "server-only";

import type { TmdbLocale } from "@/types/movie-contracts";

export const controlledLiveValidation = {
  environmentVariable: "POPPI_TMDB_CONTROLLED_LIVE_VALIDATION",
  movieId: 157336,
  maximumAttempts: 8,
  locales: ["en-US", "fr-FR"] as const,
  operations: ["details", "credits"] as const,
} as const;

type ControlledOperation = (typeof controlledLiveValidation.operations)[number];
type ControlledRequest = {
  operation: ControlledOperation;
  movieId: number;
  locale: TmdbLocale;
};

type BudgetState = { attempts: number };

const stateKey = Symbol.for("poppi.tmdb.controlled-live-validation-budget");
type GlobalWithBudget = typeof globalThis & { [stateKey]?: BudgetState };

function mode() {
  const value = process.env[controlledLiveValidation.environmentVariable];
  if (value === undefined || value === "") return "disabled" as const;
  return value === "1" ? "enabled" as const : "invalid" as const;
}

function state() {
  const globalBudget = globalThis as GlobalWithBudget;
  globalBudget[stateKey] ??= { attempts: 0 };
  return globalBudget[stateKey];
}

function isInScope(request: ControlledRequest) {
  return (
    request.movieId === controlledLiveValidation.movieId &&
    controlledLiveValidation.operations.includes(request.operation) &&
    controlledLiveValidation.locales.includes(request.locale)
  );
}

export function validateControlledLiveScope(request: ControlledRequest) {
  const currentMode = mode();
  if (currentMode === "disabled") return { allowed: true, controlled: false } as const;
  if (currentMode === "invalid" || !isInScope(request)) {
    return { allowed: false, controlled: true, reason: "invalid-scope" } as const;
  }
  return { allowed: true, controlled: true } as const;
}

export function admitControlledLiveAttempt(request: ControlledRequest) {
  const scope = validateControlledLiveScope(request);
  if (!scope.allowed) return scope;
  if (!scope.controlled) return scope;

  const budget = state();
  if (budget.attempts >= controlledLiveValidation.maximumAttempts) {
    return {
      allowed: false,
      controlled: true,
      reason: "budget-exhausted",
      attemptCount: budget.attempts,
    } as const;
  }

  // JavaScript executes this check-and-increment synchronously in one Node.js
  // process, so concurrent promises cannot admit the same remaining unit.
  budget.attempts += 1;
  console.info(
    `[TMDB controlled validation] attempt ${budget.attempts}/${controlledLiveValidation.maximumAttempts}: ${request.operation} ${request.movieId} ${request.locale}`,
  );
  return {
    allowed: true,
    controlled: true,
    attemptCount: budget.attempts,
  } as const;
}

export function getControlledLiveAttemptCount() {
  return mode() === "enabled" ? state().attempts : 0;
}

export function resetControlledLiveBudgetForTests() {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("The controlled validation budget can only be reset by tests.");
  }
  state().attempts = 0;
}
