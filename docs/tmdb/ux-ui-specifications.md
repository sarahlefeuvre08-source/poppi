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

Figma is the visual source of truth; this document is the functional reference. Use the latest approved Home cinematic artwork, Movie Details hybrid artwork, missing-image components, and Where to Watch Success, Loading, Empty and Error variants. The earlier ambient-only design is retained as a fallback reference, not the default Movie Details layout.

- [Figma file — Poppi](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=13-179&t=HsnqgIYf8REeGlHT-1)
- [Home Screen — Cinematic Artwork](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=918-2774&t=HsnqgIYf8REeGlHT-4)
- [Movie Details — Hybrid Artwork](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=924-4589&t=HsnqgIYf8REeGlHT-4)
- [Ambient Artwork — Fallback](https://www.figma.com/design/mc1QvjT8TLki8FzC1rHu6s/Poppi-App---Your-Movie-Buddy?node-id=1564-2936&t=HsnqgIYf8REeGlHT-4)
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

  Ambient           `poster_path`                     Fallback when backdrop is missing   Uncropped portrait foreground over blurred/dimmed poster-derived background
  ---------------------------------------------------------------------------------------------------------------------------------------------------------------------

MUST preserve the hero as the dominant visual element. In Hybrid, the title spans the available width; the poster is secondary and metadata can wrap beside it. Preserve the final Figma order: duration/year, genres, director and TMDB rating. Do not truncate meaningful metadata merely to match poster height.

### Artwork fallback matrix

  -----------------------------------------------------------------------------------------------------------------------------------------------
  Available artwork   Home / Cinematic        Movie Details / Hybrid                              Standard
  ------------------- ----------------------- --------------------------------------------------- -----------------------------------------------
  Both                Backdrop                Backdrop + small poster                             Poster

  Backdrop only       Backdrop                Backdrop; remove small poster and expand metadata   Portrait missing-image placeholder (proposed)

  Poster only         Ambient fallback        Ambient fallback; no duplicate miniature            Poster

  Neither             Landscape placeholder   Main neutral placeholder; no miniature              Portrait placeholder
  -----------------------------------------------------------------------------------------------------------------------------------------------

The approved fallback principle is to use Ambient when a backdrop is unavailable, remove a missing secondary poster, and use neutral placeholders when neither image exists. The exact Home Ambient container height and Standard backdrop-only behavior are proposed refinements to confirm during planning.

MUST use the approved dark neutral missing-image components, matching the relevant image slot. SHOULD treat null, empty paths and image load failures consistently; avoid repeated fallback loops. Reserve image space to reduce layout shift. Preserve the poster's composition using contain for the Ambient foreground; use a suitable cover treatment for landscape imagery. Do not stretch images. Background blur must not reduce text contrast or obscure controls.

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

MUST replace IMDb branding for TMDB-sourced ratings. Never label TMDB votes as IMDb votes. Use a readable foreground color for the numeric value. Rating precision of one decimal is proposed, consistent with the mockups. A zero-vote record is not a genuine zero rating.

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

  Synopsis                            Show explicit localized unavailable message; alternative-language synopsis only with a clear language label if implemented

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

### Global movie states --- proposed, pending design/architecture review

-   Initial detail loading: reserve stable layout and show loading feedback; do not present invented data.
-   Detail request failure: localized recoverable error with retry; preserve navigation.
-   Movie not found: resource-specific message and navigation back; distinguish from search returning zero results.
-   Partial failure: retain valid core details if credits or availability fail; exact credits error treatment is OPEN.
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

Additional proposed copy (not yet explicitly approved): Not rated / Non noté; Synopsis unavailable / Synopsis indisponible; Movie not found / Film introuvable; Unknown title / Titre inconnu.

Use existing i18n infrastructure and preserve the saved interface language. Request localized TMDB metadata where supported (e.g. en-US / fr-FR); exact locale mapping is an implementation decision. Names and IDs must not be arbitrarily translated. Country changes must not change interface language, and language changes must not reset viewing country.

## 09 --- Accessibility, Responsive Design & Attribution

SHOULD test 320, 375, 390 and 480 CSS px widths, long titles, multiple directors, long provider names and both locales. Avoid horizontal overflow. Keep bottom navigation from obscuring final content by reserving sufficient scroll-end space and safe-area padding. Verify contrast on the actual wallpaper, especially ratings and secondary text. Follow WCAG AA contrast targets (4.5:1 normal text, 3:1 large text); verify rather than infer from screenshots.

Interactive controls need accessible names, keyboard operation, visible focus and appropriate touch targets. Announce loading/error changes without excessive announcements; decorative skeletons and redundant icons should not be read as content. Provide meaningful image alternatives where informative and empty alternatives where redundant. Respect reduced motion. Existing manual keyboard environment issue ENV-001 remains a separate deferred investigation; do not treat automated checks alone as proof of manual accessibility.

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

Proposed verification baseline. All criteria are untested against the future integration. ACs marked provisional depend on unresolved design or architecture decisions.

  -----------------------------------------------------------------------------------------------------------------------------------------------------------------------
  ID                      Given / When                                               Then
  ----------------------- ---------------------------------------------------------- ------------------------------------------------------------------------------------
  AC-01                   Home movie has a valid backdrop / rendered                 16:9 cinematic artwork is displayed without distortion

  AC-02                   Detail has both images / rendered                          Hybrid layout shows hero and secondary 2:3 poster as in Figma

  AC-03                   Detail poster is missing / rendered                        Secondary poster is omitted and metadata expands

  AC-04                   Backdrop is missing but poster exists / rendered           Ambient fallback displays one clear foreground poster without duplicate miniature

  AC-05                   Neither image is usable / rendered                         Appropriate neutral placeholder appears without broken-image UI

  AC-06                   Image request fails / fallback applied                     UI remains stable and does not enter a retry loop

  AC-07                   Optional metadata is missing / rendered                    Missing fields and redundant separators are omitted

  AC-08                   Long title, genres or director names / narrow screen       Text wraps without overlap or horizontal overflow

  AC-09                   TMDB rating exists / displayed                             Correct source and readable value are shown; no IMDb branding

  AC-10                   No rating votes / displayed                                Localized unrated state replaces numeric rating

  AC-11                   Synopsis or cast information missing / rendered            Appropriate fallback or omission is applied without blocking details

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

  AC-29 (provisional)     Core details fail or return not found / rendered           Distinct recoverable global states appear with navigation

  AC-30                   Existing watched/bookmark data / integration exercised     Existing actions and persisted identities are not lost or duplicated
  -----------------------------------------------------------------------------------------------------------------------------------------------------------------------

Use deterministic fixtures for missing data, errors, race conditions and long content, plus live API smoke tests. Live provider lists and ratings may change; do not hardcode screenshot values as expected results. Existing Postman baseline: user-reported 17/17 assertions passed; expanded independent test exercise deferred, not a blocker for design handoff.

## 11 --- Open Decisions & Dependencies

  --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  Topic                                Status / next action
  ------------------------------------ -------------------------------------------------------------------------------------------------------------------------------------------------------------------
  Figma reference URLs                 Owner to add exact file/node links

  Repository documentation structure   Verify existing folders before adding this file

  Viewing country                      Decide default, supported regions, persistence, picker and unsupported region behavior

  Artwork edge cases                   Confirm Home Ambient height, Standard backdrop-only placeholder and image sizes

  Metadata                             Confirm additional copy, rating precision, alternative-language synopsis and credits partial-error treatment

  API architecture & security          Define server boundary, secret storage, validation, caching, rate limits, retries and request cancellation; never expose credentials in client code or repository

  Identity & migration                 Inspect existing local/TMDB identity model and preserve saved preferences, watched and watchlist records

  Global UI states                     Review proposed states and existing components before implementation

  Attribution & licensing              Verify current TMDB/JustWatch terms and approved assets; assess commercial licensing if scope changes

  Accessibility & performance          Validate contrast, focus, real devices, image loading and layout stability

  Delivery                             Confirm earlier Phase 1 ticket status and repository baseline before implementation
  --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

### Handoff completion gate

Owner reviews this baseline, adds visual references and confirms proposed refinements or leaves them explicitly open. Commit documentation separately from application changes. Next phase: Architecture & Security, followed by implementation planning and QA. Codex should inspect the existing repository before proposing changes and report conflicts rather than silently overriding approved design decisions.
