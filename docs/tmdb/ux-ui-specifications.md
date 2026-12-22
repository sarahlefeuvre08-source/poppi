# Poppi --- TMDB UX & UI Specifications

**Version:** 1.0 --- Design handoff baseline\
**Phase:** 2 --- TMDB Integration / UX & Data Mapping\
**Status:** Ready for owner review; not authorization to implement\
**Date:** 2026-12-15

## 01 --- Purpose & Scope

Integrate real movie metadata into Poppi while preserving its mobile-first visual identity, bilingual English/French experience and personal movie-management workflows. Reduce unnecessary redesign and make the interface resilient to incomplete external data.

This handoff covers Home (Today's Movie), Movie Details, shared artwork, metadata, and Where to Watch. Search, Watched and To Watch are covered only by shared artwork rules. Full search behavior, recommendation migration, API architecture, security, caching, identity migration and LLM integration are outside this handoff. Existing personal actions and preferences must not regress. No implementation is authorized by this document alone.

**Requirement convention:** MUST identifies an approved design requirement or a proposed acceptance condition derived from it; SHOULD identifies implementation guidance to review; OPEN identifies an unresolved decision. Proposed acceptance conditions are not evidence of completed testing.

## 02 --- Design References

Figma is the visual source of truth; this document is the functional reference. Use the latest approved Home cinematic artwork, Movie Details hybrid artwork, missing-image components, and Where to Watch Success, Loading, Empty and Error variants. The earlier Ambient design is retained only as historical design evidence and is superseded for Movie Details by DD-012.

- [Figma file — Poppi](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=13-179&t=HsnqgIYf8REeGlHT-1)
- [Home Screen — Cinematic Artwork](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=918-2774&t=HsnqgIYf8REeGlHT-4)
- [Movie Details — Hybrid Artwork](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=924-4589&t=HsnqgIYf8REeGlHT-4)
- [Ambient Artwork — Historical fallback, superseded by DD-012](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=1564-2936&t=HsnqgIYf8REeGlHT-4)
- [Missing Image Components](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=1512-2362&t=HsnqgIYf8REeGlHT-4)
- [Where to Watch — Success](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=924-4589&t=HsnqgIYf8REeGlHT-4)
- [Where to Watch — Loading](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=1622-4255&t=HsnqgIYf8REeGlHT-4)
- [Where to Watch — Empty](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=1671-4679&t=HsnqgIYf8REeGlHT-4)
- [Where to Watch — Error](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=1622-4504&t=HsnqgIYf8REeGlHT-4)


-   Exact component dimensions, typography, spacing, radii, colors and icons: follow approved Figma components; do not infer pixel values from screenshots.
-   Reference screenshots use Midsommar and illustrative provider availability. They are not live data fixtures or authoritative ratings.
-   Existing wallpaper, navigation, action styling and general visual identity remain unchanged unless separately approved.

## 03 --- Movie Artwork System

  ---------------------------------------------------------------------------------------------------------------------------------------------------------------------
  Variant           Source                            Placement                           Requirement
  ----------------- --------------------------------- ----------------------------------- -----------------------------------------------------------------------------
  Cinematic         `backdrop_path`                   Home / large recommendations        Landscape 16:9

  Hybrid            `backdrop_path` + `poster_path`   Movie Details                       Landscape 16:9 hero; small 2:3 poster beside metadata below title

  Standard          `poster_path`                     Search, Watched, To Watch           Portrait 2:3

  Poster Only       `poster_path`                     Fallback when backdrop is missing   Centered, uncropped portrait directly over the global background
  ---------------------------------------------------------------------------------------------------------------------------------------------------------------------

MUST preserve the hero as the dominant visual element. In Hybrid, the title spans the available width; the poster is secondary and metadata can wrap beside it. Preserve the final Figma order: duration/year, genres, director and TMDB rating. Do not truncate meaningful metadata merely to match poster height.

### Artwork fallback matrix

  -----------------------------------------------------------------------------------------------------------------------------------------------
  Available artwork   Home / Cinematic        Movie Details / Hybrid                              Standard
  ------------------- ----------------------- --------------------------------------------------- -----------------------------------------------
  Both                Backdrop                Backdrop + small poster                             Poster

  Backdrop only       Backdrop                Backdrop; remove small poster and expand metadata   Portrait missing-image placeholder (proposed)

  Poster only         Existing Home fallback  Centered poster only; no duplicate miniature        Poster

  Neither             Landscape placeholder   Main neutral placeholder; no miniature              Portrait placeholder
  -----------------------------------------------------------------------------------------------------------------------------------------------

For Movie Details, DD-012 replaces Ambient with Poster Only when a backdrop is unavailable. Remove a missing secondary poster and use neutral placeholders when neither image exists. Existing Home fallback behavior and Standard backdrop-only behavior remain outside this decision.

MUST use the approved dark neutral missing-image components, matching the relevant image slot. SHOULD treat null, empty paths and image load failures consistently; avoid repeated fallback loops. Reserve image space to reduce layout shift. Preserve the poster's composition using contain for Poster Only; use a suitable cover treatment for landscape imagery. Do not stretch images.

Image URL construction: configured TMDB image base URL + supported size + returned path. Select sizes appropriate to rendered dimensions and device pixel ratio; avoid original-size assets by default in production. Exact sizing, caching and image optimization are OPEN.

## 04 --- Movie Metadata & Data Mapping

Endpoint paths below are relative to the TMDB v3 API. They describe data needs, not a required request strategy.

  ---------------------------------------------------------------------------------------------------------------------------------------------------
  UI element              Source / property                                                    Presentation
  ----------------------- -------------------------------------------------------------------- ------------------------------------------------------
  Title                   `/movie/{movie_id}` --- `title`, `original_title`                    Localized title; original fallback

  Duration                `runtime`                                                            Minutes formatted as hours/minutes in existing style

  Release year            `release_date`                                                       Valid year only

  Genres                  `genres[].name`                                                      Localized labels; wrap naturally

  Director                `/movie/{movie_id}/credits` --- `crew[]` where `job` is `Director`   Names; support multiple directors

  Rating                  `vote_average`, `vote_count`                                         TMDB attribution, readable numeric value, star

  Synopsis                `overview`                                                           Localized text

  Actor portrait          Credits --- `cast[].profile_path`                                    Circular portrait or neutral avatar

  Actor name              `cast[].name`                                                        Text

  Character               `cast[].character`                                                   Secondary text

  See all                 Credits cast collection                                              Existing cast navigation; exact behavior to verify

  Watched / bookmark      Poppi user state                                                     Preserve existing actions and persistence
  ---------------------------------------------------------------------------------------------------------------------------------------------------

Search/discovery summaries may expose `genre_ids` rather than named genres; map through `/genre/movie/list` in the relevant locale when needed. Do not assume summary responses include runtime, director or full cast. Detail fetching strategy and `append_to_response` usage are OPEN.

MUST replace IMDb branding for TMDB-sourced ratings. Never label TMDB votes as IMDb votes. Use a readable foreground color for the numeric value. DD-008A approves one locale-aware decimal and requires the rating source to remain visibly identifiable. Preserve IMDb attribution for applicable legacy local ratings and use TMDB attribution for TMDB ratings. A zero-vote record is not a genuine zero rating; show the localized unrated state.

Today's Movie explanation is Poppi-generated, not a TMDB field. Do not claim a psychological or emotional genre match unless supported by Poppi's recommendation logic. Recommendation migration is outside this handoff.

## 05 --- Data Resilience & Fallbacks

  ----------------------------------------------------------------------------------------------------------------------------------------------------------------
  Missing or unusable data            Required UI behavior / guidance
  ----------------------------------- ----------------------------------------------------------------------------------------------------------------------------
  Localized title                     Use original title if available; if both absent, proposed localized unknown-title label

  Runtime                             Hide value and unnecessary separator; treat nonpositive runtime as unknown

  Release date                        Hide year and unnecessary separator

  Genres                              Hide genre text and unnecessary separator

  Director                            Hide director row

  Rating / no votes                   Show localized Not rated rather than fabricated zero

  Synopsis                            Prefer requested locale; disclose an English fallback in French; otherwise show localized missing-content message

  Actor portrait                      Neutral avatar

  Actor character                     Omit missing secondary text (proposed)

  Empty cast                          Hide cast section

  Provider logo                       Approved neutral TV placeholder; retain provider name

  Provider availability               Use distinct Empty or Error state, not a fabricated provider
  ----------------------------------------------------------------------------------------------------------------------------------------------------------------

Missing secondary metadata must not leave orphan separators, blank rows or broken layouts. A missing optional field is not a whole-page error. Preserve valid data when other fields are missing. Do not substitute invented titles, ratings, credits or availability.

## 06 --- Where to Watch

### Data mapping

Use `/movie/{movie_id}/watch/providers`, selecting `results[countryCode]`. Country is a viewing-region preference independent of the interface language. Spain in the mockup is an example, not an approved universal default.

  -----------------------------------------------------------------------------------
  UI group                            TMDB field
  ----------------------------------- -----------------------------------------------
  Streaming                           `flatrate`

  Rent or buy                         `rent` + `buy`

  Free                                `free`

  With ads                            `ads`

  Provider name / logo / identity     `provider_name` / `logo_path` / `provider_id`

  View availability                   Region-specific `link`
  -----------------------------------------------------------------------------------

MUST combine rent and buy, deduplicating by `provider_id` within that combined group. A provider may legitimately appear in different access categories. Show Free and With ads when supplied; hide empty groups. Preserve names with missing logos. SHOULD use provider display priority when supplied, with deterministic fallback ordering. Do not imply that rental or purchase is included in a subscription.

### Layout and interaction

Follow the final Figma layout: section heading and globe/country/chevron control; grouped provider tiles; divider; View availability with external-link icon; separate JustWatch attribution. Tiles have consistent widths, aligned logos and wrapping labels. Use a wrapping grid rather than a horizontal carousel. Exact column count and tile dimensions follow Figma and responsive testing.

Provider tiles are informational by default (proposed); do not invent platform playback URLs. View availability uses the returned regional link, not an assumed direct streaming link. Hide the action when no valid link exists (proposed). Validate external URLs and make external navigation clear.

Country selector remains usable in Success, Loading, Empty and Error. Selecting a country refreshes the availability section without resetting the rest of the film page. SHOULD prevent stale results from a previous country appearing under the new country label. Country list source, default, persistence, picker design and unsupported-country handling remain OPEN. Do not infer country solely from language or request precise location without a separate approved need.

## 07 --- UI States

### Where to Watch --- approved visual states

  -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  State                   Trigger                                                                   UI and behavior
  ----------------------- ------------------------------------------------------------------------- -----------------------------------------------------------------------------------------------------
  Success                 Successful response with supported provider entries for selected region   Show nonempty groups, provider tiles, available link and attribution

  Loading                 Initial availability fetch or region change / retry                       Keep heading and country control; show approved skeleton structure; no misleading old provider data

  Empty                   Successful valid response with no supported provider entries for region   TV icon, No availability information, localized contextual message

  Error                   Failed request or unusable response                                       Cloud-off icon, localized error copy, Try again button
  -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

Empty means information is absent, not proof the movie cannot be watched in that country. Retry only the availability request; do not reload the whole page. Keep film details and personal actions usable during availability loading or failure. Prevent duplicate retry requests while pending (guidance). Skeleton animation is optional; respect reduced-motion preferences.

### Global Movie Details states — approved for EP-02

-   Initial detail loading (DD-005): show a skeleton matching the approved Movie Details hierarchy, reserve stable layout, preserve navigation, announce loading accessibly and suppress nonessential motion when reduced motion is requested.
-   Temporary detail failure (DD-006): show the localized recoverable error and targeted retry while preserving navigation. Do not expose technical/authentication details or add retries beyond the server-client policy.
-   Confirmed movie not found (DD-006): show the resource-specific message and safe return action; distinguish it from a temporary failure and from search returning zero results.
-   Credits loading/failure (DD-007): keep successful Details visible; show a cast skeleton while pending and a localized section-level error with a credits-only retry on recoverable failure. Do not classify failure as an empty result.
-   Empty credits (DD-007): when credits successfully resolve with no cast, hide the Cast preview.
-   Search: distinguish initial empty input from successful zero results and request failure; full search specifications are outside this document.

## 08 --- Localization

Approved Where to Watch copy:

  ------------------------------------------------------------------------------------------------------------------------------------------------------------------
  English                                                                   French
  ------------------------------------------------------------------------- ----------------------------------------------------------------------------------------
  Where to watch                                                            Où regarder

  Streaming                                                                 Streaming

  Rent or buy                                                               Louer ou acheter

  Free                                                                      Gratuit

  With ads                                                                  Avec publicité

  View availability                                                         Voir les disponibilités

  Availability data provided by JustWatch                                   Données de disponibilité fournies par JustWatch

  No availability information                                               Aucune information de disponibilité

  We don't have viewing availability information for this movie in Spain.   Nous ne disposons pas d'informations sur les plateformes proposant ce film en Espagne.

  Couldn't load availability                                                Impossible de charger les disponibilités

  Please try again in a moment.                                             Veuillez réessayer dans un instant.

  Try again                                                                 Réessayer
  ------------------------------------------------------------------------------------------------------------------------------------------------------------------

Spain is illustrative; generate localized country names and grammatically correct sentences for all supported regions. Avoid naive concatenation of French country prepositions. A neutral alternative template may be proposed for owner approval if necessary.

Approved EP-02 Movie Details copy (implementation remains subject to owner visual QA):

| English | French |
|---|---|
| Movie not found | Film introuvable |
| This movie couldn't be found. | Ce film est introuvable. |
| Go back | Retour |
| Couldn't load movie | Impossible de charger le film |
| Please try again in a moment. | Veuillez réessayer dans un instant. |
| Try again | Réessayer |
| Couldn't load cast | Impossible de charger le casting |
| Loading movie… | Chargement du film… |
| Loading cast… | Chargement du casting… |
| Available in English only | Disponible en anglais uniquement |
| No synopsis available. | Aucun synopsis disponible. |
| Not rated | Non noté |

Reuse existing translation keys where their meaning matches. Loading
announcements are available to assistive technology and do not need visible text
beside the skeletons.

Use existing i18n infrastructure and preserve the saved interface language. Request localized TMDB metadata where supported (e.g. en-US / fr-FR); exact locale mapping is an implementation decision. Names and IDs must not be arbitrarily translated. Country changes must not change interface language, and language changes must not reset viewing country.

## 09 --- Accessibility, Responsive Design & Attribution

SHOULD test 320, 375, 390 and 480 CSS px widths, long titles, multiple directors, long provider names and both locales. Avoid horizontal overflow. Keep bottom navigation from obscuring final content by reserving sufficient scroll-end space and safe-area padding. Verify contrast on the actual wallpaper, especially ratings and secondary text. Follow WCAG AA contrast targets (4.5:1 normal text, 3:1 large text); verify rather than infer from screenshots.

Interactive controls need accessible names, keyboard operation, visible focus and appropriate touch targets. Announce loading/error changes without excessive announcements; decorative skeletons and redundant icons should not be read as content. Provide meaningful image alternatives where informative and empty alternatives where redundant. Respect reduced motion. ENV-001 remains Open — Deferred. RA11, FV06 and FV08 remain FAIL; RA12, FV07 and FV09 remain Blocked. AC-26 is an explicit delivery exception accepted by the owner on 2026-12-22; it remains unresolved and requires accessibility revalidation before public portfolio release. Successful offline Chromium evidence does not override these manual results or establish an environmental root cause.

TMDB attribution: plan an About/Credits section with an approved TMDB logo and the required notice, subject to confirmation of current terms:

> This product uses the TMDB API but is not endorsed or certified by TMDB.

JustWatch attribution must accompany availability data. Keep the approved visible attribution in the section. Confirm exact current attribution, branding and licensing conditions before release; API access does not automatically grant unrestricted trademark rights. Do not introduce unofficial logos as official assets.

Official references for later verification (not independently rechecked for this handoff):

-   https://developer.themoviedb.org/docs/image-basics
-   https://developer.themoviedb.org/reference/movie-details
-   https://developer.themoviedb.org/reference/movie-credits
-   https://developer.themoviedb.org/reference/movie-watch-providers
-   https://developer.themoviedb.org/reference/watch-providers-movie-list
-   https://developer.themoviedb.org/docs/faq

## 10 --- Acceptance Criteria

Verification baseline. TMDB-007 integration and TMDB-008 deterministic, owner
design, resilience, physical-device and final technical evidence are recorded
in the QA plan. TMDB-008 is Delivered with Documented Accessibility Exception;
AC-26 remains unresolved, ENV-001 remains Open — Deferred, and the ticket is not
production ready. Criteria for later EP-02/EP-03 tickets remain unexecuted unless the QA
plan explicitly records otherwise.

  -----------------------------------------------------------------------------------------------------------------------------------------------------------------------
  ID                      Given / When                                               Then
  ----------------------- ---------------------------------------------------------- ------------------------------------------------------------------------------------
  AC-01                   Home movie has a valid backdrop / rendered                 16:9 cinematic artwork is displayed without distortion

  AC-02                   Detail has both images / rendered                          Hybrid layout shows hero and secondary 2:3 poster as in Figma

  AC-03                   Detail poster is missing / rendered                        Secondary poster is omitted and metadata expands

  AC-04                   Backdrop is missing but poster exists / rendered           Poster Only displays one clear centered poster without decorative duplicate or miniature

  AC-05                   Neither image is usable / rendered                         Appropriate neutral placeholder appears without broken-image UI

  AC-06                   Image request fails / fallback applied                     UI remains stable and does not enter a retry loop

  AC-07                   Optional metadata is missing / rendered                    Missing fields and redundant separators are omitted

  AC-08                   Long title, genres or director names / narrow screen       Text wraps without overlap or horizontal overflow

  AC-09                   TMDB rating exists / displayed                             One locale-aware decimal and correct visible source are shown; no IMDb branding

  AC-10                   No rating votes / displayed                                Localized unrated state replaces numeric rating

  AC-11                   Synopsis or cast information missing/fails / rendered      Disclosed synopsis fallback/missing copy and independent Cast states do not block details

  AC-12                   Regional providers returned / rendered                     Nonempty access groups and correct names/logos appear

  AC-13                   Provider appears in rent and buy / rendered                One tile appears in combined group

  AC-14                   Free or ad-supported entries exist / rendered              Corresponding localized groups appear

  AC-15                   Provider logo unavailable / rendered                       TV placeholder and provider name remain visible

  AC-16                   Valid regional link exists / activated                     Returned availability destination opens; no invented playback link

  AC-17                   Country changed / availability refreshed                   Correct region results replace old results; rest of details remain intact

  AC-18                   Availability request pending / rendered                    Skeleton and usable country selector are displayed

  AC-19                   Valid response has no regional providers / rendered        Empty state does not assert movie is unavailable

  AC-20                   Availability request fails / rendered                      Local error state appears; film details and actions remain usable

  AC-21                   Error state / Try again activated                          Only availability request is retried and state updates accordingly

  AC-22                   Locale changes EN/FR / rendered                            Approved copy and supported metadata localization apply; Streaming stays unchanged

  AC-23                   Locale or country changes / state updated                  Other preference and personal movie actions remain intact

  AC-24                   Many providers or long labels / narrow screen              Tiles wrap, logos align and labels remain readable

  AC-25                   User scrolls to bottom / any supported viewport            Last content is reachable above navigation

  AC-26                   Keyboard, touch and assistive technology / controls used   Controls are operable, named and visibly focused where appropriate

  AC-27                   Reduced motion enabled / loading displayed                 Nonessential animation is suppressed

  AC-28                   TMDB and provider data displayed / release review          Required attribution and approved assets meet confirmed terms

  AC-29                   Core details fail or return not found / rendered           Approved temporary retry or confirmed not-found return state appears with navigation

  AC-30                   Existing watched/bookmark data / integration exercised     Local actions persist; remote-only actions remain hidden and cannot write unsupported state
  -----------------------------------------------------------------------------------------------------------------------------------------------------------------------

Use deterministic fixtures for missing data, errors, race conditions and long content, plus live API smoke tests. Live provider lists and ratings may change; do not hardcode screenshot values as expected results. Existing Postman baseline: user-reported 17/17 assertions passed; expanded independent test exercise deferred, not a blocker for design handoff.

## 11 --- Open Decisions & Dependencies

### EP-02 approved design decisions — 2026-12-18

- **DD-005 — Loading:** hierarchy-matched skeleton, stable navigation/layout,
  accessible loading announcement and reduced-motion support.
- **DD-006 — Errors:** distinct confirmed not-found and temporary-failure states;
  safe return for not found; retry for temporary failure; sanitized copy and
  existing retry/rate-limit constraints.
- **DD-007 — Credits:** independent Details/Credits results; Cast skeleton while
  loading; localized section error and credits-only retry for recoverable
  failure; successful empty cast hides the preview.
- **DD-008A — Rating:** one locale-aware decimal, visible source, legacy IMDb and
  remote TMDB attribution preserved, and localized unrated state for no votes.
- **DD-008B — Synopsis:** requested synopsis first; disclosed English fallback
  in French; localized missing-content message when neither is available;
  requested locale alone is not proof of content language.
- **DD-009 — Remote actions:** hide watched/bookmark controls for remote-only
  movies that cannot yet be safely persisted, and enforce the restriction at
  the action boundary. Local actions remain unchanged; remote persistence stays
  deferred to EP-05.
- **DD-010 — Single artwork placeholder:** when neither backdrop nor poster is
  usable, render one neutral horizontal 16:9 placeholder, omit any portrait
  placeholder and give title/metadata the full content width.
- **DD-011 — Adaptive metadata layout:** when both images are usable, prefer the
  horizontal poster-and-metadata composition with natural wrapping and variable
  height. Below 360 CSS px, stack the 2:3 poster above full-width metadata rather
  than shrinking typography or forcing a fixed-height container. Backdrop-only,
  Poster Only and missing-artwork metadata always use the full content width.
- **DD-012 — Replace Ambient with Poster Only (Approved — Verified):** when only the poster remains,
  render one sharp, centered 2:3 poster directly over Poppi's global background.
  Do not render a decorative derivative, mask, filter, halo, card surface,
  border or shadow. Preserve the approved poster dimensions and failure path.

### TMDB-008 implementation notes — 2026-12-21

The contract-driven Movie Details presentation implements Hybrid,
backdrop-only, Poster Only and missing-artwork configurations. Runtime image errors
remove only the failed source and deterministically transition to the remaining
valid configuration; changing movie identity or artwork URLs resets failure
state. Poster Only uses one contained 2:3 foreground poster with no decorative
layer. The internal artwork-state value remains `ambient` as a compatibility
identifier; it no longer describes the rendered treatment. Hybrid backdrop
artwork is decorative when the informative poster is also present, avoiding
duplicate announcements.

For French remote details with no requested synopsis, the server page loader
makes at most one additional English **Details** operation. It never requests
fallback Credits, never recurses and never discards successful French details
if fallback fails. A successful English synopsis is marked
`english-fallback`; otherwise the localized missing-content copy is used. This
adds at most one logical request and, under the existing two-attempt transport
policy, at most two HTTP attempts per French page load. A French page therefore
has at most three logical operations (French Details, English Details fallback,
French Credits) and six transport attempts before the separate controlled
single-process budget can fail closed.

The development-only `/dev/movie-details` harness uses synthetic contracts and
existing local artwork. It is bypassed around onboarding only in development
and returns Not Found when `NODE_ENV` is not `development`; it has no production
mock API, credential path or remote fixture access.

### TMDB-008 visual refinements — 2026-12-22

- **DQ-01 — Resolved — Verified:** Movie Details artwork has
  no decorative border, stroke or ring in Hybrid, backdrop-only, Poster Only or
  missing-artwork states. Corner radii, ratios and responsive dimensions remain
  unchanged.
- **DQ-02 — Superseded by DD-012:** Ambient used a more
  visible, color-preserving poster-derived halo with increased scale and blur.
  Refinement 03 corrects the remaining straight-edge clipping: the former
  default ellipse did not reach full transparency before the parent overflow
  boundary. An explicitly sized elliptical mask now uses progressive opacity
  stops and becomes transparent inside every container edge. This preserves the
  approved cinematic intensity around the poster while dissolving into the
  existing Poppi background without a framed edge or recognizable duplicate
  artwork. The sharp foreground poster remains singular, centered and unchanged
  in size. The same treatment applied to the backdrop-failed transition.
  Following three refinement iterations, the owner replaced this decorative
  direction with DD-012 Poster Only. The historical findings remain recorded;
  no Ambient halo is present in the current implementation.
- **DQ-03 — Resolved — Verified:** the DD-010 placeholder is
  one opaque `#262626` 16:9 surface with no border and a muted inline
  image-unavailable icon with a small cross. Both-image failure uses the same
  placeholder through the existing artwork-state transition.

  --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  Topic                                Status / next action
  ------------------------------------ -------------------------------------------------------------------------------------------------------------------------------------------------------------------
  Figma reference URLs                 Recorded above; Figma remains visual source of truth

  Repository documentation structure   Verify existing folders before adding this file

  Viewing country                      Decide default, supported regions, persistence, picker and unsupported region behavior

  Artwork edge cases                   Confirm Home Ambient height, Standard backdrop-only placeholder and image sizes

  EP-02 metadata and states            Resolved through DD-005–DD-009; implementation remains subject to owner visual QA

  API architecture & security          Define server boundary, secret storage, validation, caching, rate limits, retries and request cancellation; never expose credentials in client code or repository

  Identity & migration                 Inspect existing local/TMDB identity model and preserve saved preferences, watched and watchlist records

  Global Movie Details states          Resolved for EP-02 through DD-005–DD-007

  Attribution & licensing              Verify current TMDB/JustWatch terms and approved assets; assess commercial licensing if scope changes

  Accessibility & performance          Validate contrast, focus, real devices, image loading and layout stability

  Delivery                             Confirm earlier Phase 1 ticket status and repository baseline before implementation
  --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

### Handoff completion gate

DD-005–DD-009 and the EP-02 bilingual copy are owner-approved implementation
inputs subject to visual QA. Other rows explicitly marked OPEN remain unresolved.
Commit documentation separately from application changes. Implementers must
inspect the existing repository and report conflicts rather than silently
overriding approved design decisions.
