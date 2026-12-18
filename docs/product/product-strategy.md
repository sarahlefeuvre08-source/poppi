# Poppi Product Strategy

**Version:** 1.1

**Date:** 2026-12-17

**Status:** Approved product direction; implementation remains separately authorized

## 1. Purpose

Poppi will temporarily follow two coordinated tracks so the owner can complete
a polished UX/UI portfolio project without presenting unresolved live-data or
licensing work as finished. This strategy distinguishes portfolio completion,
offline technical readiness, live integration readiness and production release
readiness.

## 2. Milestone A — Poppi: Portfolio Edition

The Portfolio Edition is the current product priority. Its completion objectives
are:

1. A polished, responsive and visually coherent interface.
2. Functional core user journeys.
3. Personalized, deterministic rule-based movie recommendations.
4. A stable and presentable product demonstration.
5. A complete, compelling and evidence-based UX/UI portfolio case study.

Poppi Chat remains a core feature. The Portfolio Edition does not require an LLM
or a commercial launch. Existing local data and authorized synthetic fixtures
may support the demonstration. TMDB remains a candidate transitional data
provider, subject to licensing clearance; technical readiness does not grant
permission to use TMDB content publicly.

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
has been selected. AI/ML/LLM use of TMDB content is prohibited until compatible
licensing or explicit permission has been established.

## 4. Parallel tracks

### Track A — TMDB integration

TMDB-006 is **Technically Ready — Blocked by Licensing**.

- Offline implementation and technical security validation are complete.
- TMDB-006-B01 and TMDB-006-B02 are resolved and verified.
- Licensing clearance and separate owner execution authorization are outstanding.
- The live smoke test has not been executed.
- Post-smoke validation remains outstanding.
- TMDB-006 and EP-01 are not delivered.

All existing request budgets, acceptance criteria, security controls and release
gates remain in force.

### Track B — Portfolio Edition

The owner authorizes preparation of offline EP-02 work before TMDB-006 live
completion as a limited dependency exception. Permitted work is restricted to:

- Movie Details layout redesign;
- independent poster and backdrop components;
- the approved artwork fallback matrix;
- missing-metadata presentation;
- cast presentation, including missing portraits;
- responsive and accessibility behavior;
- deterministic UI/component tests; and
- lightweight portfolio evidence collection.

Only existing authorized local data and synthetic fixtures may be used. This
exception does not permit new real TMDB content, remote-source activation,
credentials, live requests, public API endpoints or remote persistence. Existing
movie identities, personal state and recommendation behavior must remain intact.
Synthetic or local ratings must never be presented as real TMDB ratings.

The exception changes sequencing only; it does not waive EP-01 live acceptance
or production release gates.

## 5. Readiness definitions

| State | Meaning |
|---|---|
| Offline implementation readiness | Deterministic implementation and tests are complete without live credentials or requests. |
| Live integration readiness | Licensing and owner authorization are complete, the controlled live validation passes and post-smoke review is complete. |
| Portfolio Edition completion | Approved local/synthetic UX journeys and case-study evidence are polished and validated. |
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

## 7. Working-tree separation

The validated TMDB-006 offline foundation, this strategy update and future
offline EP-02 work should use separate commit boundaries:

1. Commit the nine validated TMDB-006 files with wording that states offline
   technical readiness and does not imply live validation or delivery.
2. Commit product-strategy, roadmap and licensing documentation separately.
3. Begin future EP-02 offline work only after those boundaries are reviewed,
   preferably on a dedicated `codex/` feature branch from the resulting clean
   baseline.

This keeps technical evidence reviewable, avoids mixing product policy with
implementation and makes the temporary dependency exception explicit. The main
risk is accidentally staging both current documentation and the uncommitted
TMDB-006 work together; always stage explicit paths and inspect the staged diff.
No Git operation is authorized by this document.

## 8. Next planning step

Prepare a narrow EP-02 offline planning ticket for one local/synthetic vertical
slice: Movie Details and Cast presentation using existing contracts and the
approved fallback matrix. Define affected components, synthetic fixtures,
accessibility/responsive checks and case-study evidence before implementation.
Keep live data, public endpoints and persistence explicitly out of scope.
