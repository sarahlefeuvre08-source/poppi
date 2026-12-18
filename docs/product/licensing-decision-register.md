# Poppi Licensing Decision Register

**Date:** 2026-12-17

**Status:** Open — external clarification required before live execution or public use

## Unresolved licensing decisions

| ID | Topic | Current decision | Required evidence / next action |
|---|---|---|---|
| LIC-01 | Non-commercial portfolio use with deterministic recommendations | Unresolved | Obtain project-specific confirmation that the proposed usage is permitted. |
| LIC-02 | Public portfolio demonstration and attribution | Unresolved | Confirm permitted public display, required notice, logo/assets and placement. |
| LIC-03 | Controlled local compatibility testing | Unresolved | Confirm permission before configuring a credential or authorizing the live smoke test. |
| LIC-04 | AI/ML/LLM use | Prohibited pending clarification | Do not use TMDB content for AI/ML/LLM workflows without compatible terms or explicit permission; assess alternative/multi-source architecture separately. |
| LIC-05 | Caching, snapshots, retention and removal | Unresolved | Confirm what may be cached or persisted, retention limits, refresh/removal duties and deletion handling. |

The TMDB discussion at
<https://www.themoviedb.org/talk/6b224c704904b6d1c9329042> is retained only
as a future research reference. It is contextual evidence, not a project-specific
authorization. This register does not infer a staff response or permission.

## Pre-live documentation observations

| ID | Observation | Gate |
|---|---|---|
| DOC-03 | Verify the documented zsh signal handling and safe termination using synthetic credentials and a harmless command substitute. | Must be addressed before actual live execution. |
| DOC-04 | Explicitly retain the residual limitation that full subprocess-level Vitest reporter capture has not been exercised. | Must be addressed before actual live execution. |

Licensing clearance, developer-documentation closure and explicit owner
authorization are separate gates. Passing offline tests does not satisfy them.
