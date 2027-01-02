# React Migration Ledger

This ledger is the source of truth for legacy retirement. `Parity` means the React/API flow preserves the useful behavior; `redesign` means the replacement intentionally changes presentation while preserving product meaning. No primary area remains legacy-only.

| Area | Legacy source | React replacement | Status | Decision | Test coverage |
|---|---|---|---|---|---|
| Public shell and navigation | Jinja base/nav | `PublicLayout` | parity | React primary; mobile and accessible dropdowns | unit, E2E, visual, axe |
| Landing variants | legacy modes | Hero with map | redesign | single approved layout | visual |
| Calendar variants | legacy modes | Month Grid and responsive Agenda | redesign | Agenda at 60em and below | unit, E2E, visual, axe |
| Event domain and API | model/template helpers | generated event registry and typed `/api/v1` contract | parity | Python source, generated TypeScript snapshot | contract tests |
| Event detail | Jinja post detail | `EventDetailPage` | parity | complete metadata and feature slots | unit, E2E, visual |
| Event maps | demo libraries | shared `EventMap` | redesign | OpenLayers for trips; amCharts for country/region/venue | contract, failure E2E, visual |
| Contact and suggestion forms | Jinja forms | React forms plus Flask validation | parity | migrated | API, E2E, axe |
| Language Tandem form | Jinja variants | three-step React form | parity | migrated | API, E2E, visual |
| Event registration and tracking | Jinja form/status | React form, status page, QR | parity | explicit server transition matrix | lifecycle, E2E, visual |
| Payments and refunds | partial mock workflow | registration-bound adapter and admin audit | parity | payment drives confirmation | lifecycle, webhook, E2E |
| Karaoke | standalone public page | event-scoped feature and admin queue | redesign | no global public product | API and demo scoping tests, E2E |
| Offers | authored/duplicated grids | one structured React grid | parity | explicit icon system and embedded forms | unit, E2E, visual |
| Board Games and Dance | offer-only cards | dedicated content routes | redesign | placeholder information pages | route crawl, visual |
| Team | standalone Jinja page | About section | redesign | `/team` compatibility redirect | unit, visual |
| Posts and templates admin | Jinja admin | `PostsPanel` | parity | explicit clears and scheduled defaults | API and unit |
| Forms Inbox | separate admin lists | shared `DataViews` panel | parity | per-section table/card preference | unit, E2E, visual |
| Registration admin | Jinja queues | `EventRegistrationsPanel` | parity | API-provided actions only | lifecycle, E2E, visual |
| Tandem admin | multiple capability pages | one progressive panel | parity | blind/private/corrections capabilities | API, merge, demo tests |
| Access keys | Jinja admin | React key/QR/scanner panel | parity | secret visible once | API, E2E |
| Social publications | request-triggered mock | admin panel and dedicated worker | redesign | idempotent worker with bounded backoff | worker/API tests |
| Theme governance | page previews, votes and overrides | fixed layouts | retired | old preview links use approved layouts; historical data retained | API, E2E, visual |
| Appearance | theme-coupled styles | persistent light/dark semantic palette | redesign | device preference set in the site header | E2E, visual, axe |
| Localization | partial Jinja translations | EN/DE React locale context | parity for public and admin routes | CMS-like content (posts, kept edition records, recipes, wiki documents) stays in the language it was written in | key, route, E2E |
| Demo fixtures | independent offsets | canonical generated Tuesday/Saturday catalog | parity | same contracts and business rules | snapshot and demo-provider tests |
| Database evolution | startup mutation | frozen Alembic revisions | parity | PostgreSQL production; explicit legacy stamp path | fresh/legacy migration tests |
| Production routing and SEO | Jinja URLs and `/app/#` | BrowserRouter canonical URLs | redesign | HashRouter only in static demo | route crawl/direct-load/meta tests |
| Legacy templates and widgets | Jinja UI | React primary frontend | retired from primary use | retained temporarily as compatibility code only; no React link targets it | route matrix |

## Operational Decisions

- PostgreSQL is the only supported production database. A locked `Post` row serializes capacity decisions across workers. SQLite receives an additional process lock for local/test determinism but is not a supported multi-worker deployment.
- Rate-limit buckets are atomically stored in the shared production database. Forwarded addresses are trusted only when `TRUST_PROXY_HEADERS` and the exact proxy count are configured.
- The static demo deliberately keeps HashRouter because it has no rewrite-capable server. Production uses BrowserRouter and Flask shell responses with per-event metadata.
- Public pages and the admin panel support English and German, including navigation, forms, statuses, capability names, dates, and shared states. Authored content (posts, kept edition records and recipes, wiki documents) and API error messages are shown as written.
- Map dependency, license, attribution, CSP, integrity, and fallback decisions are recorded in `docs/map-delivery.md`.
