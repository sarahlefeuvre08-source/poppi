# Poppi Product Strategy

**Version:** 1.2

**Date:** 2026-12-18

**Status:** Approved product direction; implementation remains separately authorized

## 1. Purpose

Poppi will resume the normal sequential TMDB roadmap for the non-commercial
Portfolio Edition while keeping licensing, attribution and release obligations
explicit. This strategy distinguishes portfolio completion, offline technical
readiness, live integration readiness and production release readiness.

## 2. Milestone A — Poppi: Portfolio Edition

The Portfolio Edition is the current product priority. Its completion objectives
are:

1. A polished, responsive and visually coherent interface.
2. Functional core user journeys.
3. Personalized, deterministic rule-based movie recommendations.
4. A stable and presentable product demonstration.
5. A complete, compelling and evidence-based UX/UI portfolio case study.

Poppi Chat remains a core feature. The Portfolio Edition does not require an LLM
or a commercial launch. It remains non-commercial, without advertisements,
subscriptions or monetization. Its roadmap includes a dynamic movie catalogue,
Movie Details and Cast, Where to Watch, Movie Search, the Personal Movie
Library, Home and Onboarding, deterministic recommendations, portfolio-quality
UX/UI and case-study evidence.

After completing the Portfolio Edition and enriching its case study, the owner
intends to undertake another UX/UI project to diversify the portfolio before
returning to Poppi.

## 3. Milestone B — Poppi: Intelligent Movie Companion

Possible future work includes:

- alternative movie-data-provider feasibility research;
- a multi-source architecture;
- provider-independent identity and metadata contracts;
- safe provider migration;
- intelligent recommendations and potential LLM integration; and
- potential commercial development.

These are directions, not implementation commitments. No alternative provider
has been selected, and alternative-provider migration is optional rather than a
prerequisite. LLM integration remains deferred by product priority, not by an
assumed blanket prohibition. Before any LLM implementation, reassess applicable
terms and staff guidance, verify the third-party provider's processing and
training policies, prevent TMDB content from being used for training or
fine-tuning, and review retention, privacy and commercialization requirements.

## 4. Licensing reassessment and roadmap resumption

The owner has adopted a favorable interpretation for Poppi's current
non-commercial portfolio scope based on documented TMDB staff guidance. The
guidance is evidence supporting that internal decision; it is not a formal terms
amendment or project-specific contractual authorization. Attribution, caching,
retention, content-removal and future commercialization obligations remain.

TMDB-006 and EP-01 — Technical Foundations are **Delivered**.

- Offline implementation and technical security validation are complete.
- TMDB-006-B01 and TMDB-006-B02 are resolved and verified.
- DOC-03 and DOC-04 are closed with their evidence and residual limitations
  recorded in the live-smoke developer and QA documentation.
- The owner authorized and successfully executed the fixed-scope live smoke.
- Repository/artifact and offline technical validation are complete.
- Final owner terminal-output review, standard Turbopack build and repository
  integrity checks passed.
- All six EP-01 tickets and all seven TMDB-006 acceptance criteria are complete.

All existing request budgets, acceptance criteria, security controls and release
gates remain in force.

The active sequence is EP-02 — Movie Details & Cast detailed implementation
planning, then EP-03 through EP-08.
The v1.1 offline EP-02 dependency exception is retired as the active approach.
Its conservative rationale and approved planning findings remain historical
evidence; no EP-02 implementation commit was created under the exception.

## 5. Readiness definitions

| State | Meaning |
|---|---|
| Offline implementation readiness | Deterministic implementation and tests are complete without live credentials or requests. |
| Live integration readiness | The owner licensing assessment, pre-live documentation and execution authorization gates are complete; controlled live validation and post-smoke review pass. |
| Portfolio Edition completion | The approved functional TMDB integration roadmap and core UX journeys are implemented, polished and validated for the non-commercial portfolio scope, with case-study evidence complete. This does not imply production release readiness. |
| Production release readiness | Licensing, attribution, security, deployment, monitoring, data-retention and full release QA gates pass. |

One state does not imply another.

## 6. Portfolio case-study evidence

Collect evidence alongside meaningful implementation milestones, without
creating a separate reporting burden:

- before/after screenshots at representative mobile widths;
- links to the approved Figma references;
- the UX problem and concise design rationale;
- important product and technical constraints;
- accessibility and responsive validation evidence;
- relevant QA outcomes; and
- lessons learned and clearly labelled future opportunities.

Do not fabricate user research, metrics, usage outcomes or commercial claims.

## 7. Next step

Begin EP-02 — Movie Details & Cast detailed implementation planning. Reuse the
approved EP-02 planning findings, Figma references, artwork fallbacks, UX writing
and before-implementation evidence. EP-01 delivery does not imply production
release readiness; attribution, licensing, retention and release obligations
remain active.
