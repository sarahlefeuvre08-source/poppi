# Poppi Licensing Decision Register

**Date:** 2026-12-18

**Status:** Owner interpretation approved for current non-commercial scope; continuing obligations remain open

## Reassessment basis

The owner supplied screenshots and URLs of TMDB staff discussions providing
favorable guidance for non-commercial portfolio projects and LLM inference use.
The discussions were not independently accessed or verified during PSU-002.
They are documented staff guidance supporting the owner's interpretation, not a
formal amendment to the API Terms or project-specific approval of Poppi.

- <https://www.themoviedb.org/talk/6aae9df18873121c28afbba4>
- <https://www.themoviedb.org/talk/6ad372361e2def6740b406a5>
- <https://www.themoviedb.org/talk/587dde02c3a36847e8024d10>

## Current decisions and open obligations

| ID | Topic | Current decision | Required evidence / next action |
|---|---|---|---|
| LIC-01 | Non-commercial portfolio use with deterministic recommendations | Owner-approved interpretation supported by staff guidance | Keep Poppi non-commercial and reassess if scope or terms change. This is not project-specific contractual approval. |
| LIC-02 | Public portfolio demonstration and attribution | Supported in the owner's interpretation; obligations remain open | Confirm and implement current notice, logo/assets and placement requirements before public demonstration. |
| LIC-03 | Controlled local compatibility testing | Licensing hold removed by owner decision | DOC-03/DOC-04 are closed; explicit owner execution authorization remains mandatory before the live smoke test. |
| LIC-04 | AI/ML/LLM use | Future inference direction remains credible; implementation not authorized | Reassess terms and third-party processing/training policy; prohibit training or fine-tuning on TMDB data. |
| LIC-05 | Caching, snapshots, retention and removal | Unresolved | Confirm what may be cached or persisted, retention limits, refresh/removal duties and deletion handling. |
| LIC-06 | Commercialization | Commercial licensing required if Poppi becomes monetized | Reassess before advertisements, subscriptions, paid access or other commercial use. |

The TMDB discussion at
<https://www.themoviedb.org/talk/6b224c704904b6d1c9329042> is retained only
as a future research reference. It is contextual evidence, not a project-specific
authorization. This register does not infer a staff response or permission.

## Decision history

Product Strategy v1.1 applied a conservative blanket hold while the available
evidence was limited. Based on the additional owner-supplied staff guidance, v1.2
removes that internal hold for the current non-commercial integration and
restores the sequential roadmap. This change does not resolve the continuing
obligations above or claim that TMDB specifically approved Poppi.

## Pre-live documentation observations

| ID | Observation | Gate |
|---|---|---|
| DOC-03 | Verify the documented zsh signal handling and safe termination using synthetic credentials and a harmless command substitute. | Resolved — Verified on 2026-12-18; corrected terminating signal traps and EXIT cleanup are documented. |
| DOC-04 | Explicitly retain the residual limitation that full subprocess-level Vitest reporter capture has not been exercised. | Resolved — Verified on 2026-12-18; the limitation and mandatory post-smoke review are explicit. |

Developer-documentation closure is complete. Explicit owner authorization
remains a separate pre-live gate; passing offline tests or adopting the owner
licensing interpretation does not satisfy it.
