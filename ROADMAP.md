# Wandolo — Launch Roadmap

> **Status (2026-06-03): V1 is feature-complete.** The core loop, gamification,
> GDPR, security, and CI are all built and green. What remains for V1 is content
> finalization, smoke tests, and launch-ops provisioning. The V2 backlog is at
> the bottom.

---

## V1 — Remaining

### 🎯 Smoke / critical-path E2E (R-08/09) — *the one implementable engineering task*
No E2E layer exists yet (no Maestro/Detox/Playwright). Two layers:

- [ ] **API critical-path E2E** *(CI-runnable, can build + verify now)* — one seeded
      journey against fresh Postgres + Redis chaining the real endpoints:
      `health` → `GET /countries` → `GET /countries/:code` → `POST /progress/explore`
      → challenge start → submit (score/stars/XP) → journal save → `GET /achievements`
      → `GET /leagues/me` → `GET /users/me/export` → anonymous → linked-upgrade keeps `users.id`.
- [ ] **Mobile UI smoke (Maestro)** *(device/emulator — can't run headless)* — cold start →
      onboarding → Discover → open country → Explore → start challenge → answer → stars →
      journal save → daily card → leagues/leaderboard render → sign-in upgrade keeps progress.

### Content finalization (the long pole)
- [ ] **Images: 12 countries remain** — AR AU BR CA DE FR GB IT MX NZ PE US (8 done:
      cn eg in jp ke ng th za). Via the AI fetch → vision-pick → review loop.
- [ ] **Maps (`map.png`)** — manual per country (never auto-fetched).
- [ ] ⚠️ **Human fact/sensitivity review** of all 20 profiles + 300 questions — hard gate
      before production (content was AI-assisted).

### Launch-ops (V1-blocking, but provisioning-gated — needs accounts/keys, not code)
- [ ] **Hosting** — deploy API on Coolify; co-located internal Redis (`redis://`, AOF on,
      `maxmemory`+`allkeys-lru`); run migrations at deploy; scheduled Postgres backups → S3.
- [ ] **App store** — listings + screenshots + credentials; Android **release SHA-256** →
      `assetlinks`/`.well-known`; Apple **TEAM ID**.
- [ ] **Keys** — Sentry DSN, PostHog key, Resend (waitlist), Vercel (web OG-image/backends).
      All code shipped; just needs keys.
- [ ] **Legal** — real Privacy/Terms copy (scaffold ships with a "pending" banner).

### Done this cycle ✅
- [x] Gamification engine — stars, learning-path node-map, **21 achievements**, **leagues + mobile screen**
- [x] GDPR — `GET /users/me/export` + deletion/purge job
- [x] Security — Helmet + prod CORS allowlist · CI quality-gate · Dockerfile + compose
- [x] AI image pipeline — multi-source (Wikimedia-first) + vision pick + dedup + `?v=` cache-bust + Redis-flush-on-seed
- [x] Daily-exploration cap **flag-gated OFF** (`EXPLORE_DAILY_LIMIT`, V1 default)
- [x] Dev query-persistence disabled so content re-seeds reflect on reload

---

## V2 — Backlog

### Deferred features
- [ ] **Globe (Phase G)** — interactive `@shopify/react-native-skia` + `d3-geo` orthographic
      globe (ADR-0004, *Proposed*); device-gated, OTA-able. G-02 TopoJSON asset prep can go first.
- [ ] **Premium / RevenueCat (Phase M)** — paywall, offerings, entitlement; **flip
      `EXPLORE_DAILY_LIMIT=5`** so the daily cap becomes the premium relief valve.
- [ ] **Content expansion (Phase Y)** — 20 → 50 → 195 countries / 750+ questions (same
      AI-draft → human-review pipeline).
- [x] **Push notifications (Phase T)** — shipped.
- [x] **Social features (Phase V)** — friendships + requests; shipped.
- [x] **Weekly challenge (Phase W)** — shipped.
- [x] **Journal map view (K-03)** — full-screen, pinch/pan/zoomable flat Skia + d3-geo
      choropleth (shares the globe stack; no Mapbox/token). Device-verified.
- [x] **Leaderboard: friends scope (J-02)** — DB-backed board of caller + accepted
      friends, ranked by XP; Global/Friends scope chips on mobile. Shipped 2026-06-03.
- [ ] **Leaderboard: continental scope (J-02)** — **DEFERRED (decision below).**
- [x] **Continent-chip multi-select** API (F-12 multi-toggle) — shipped.
- [x] **Interactive globe (Phase G)** — UI-thread Skia + d3 orthographic, 60fps, tap-to-explore.

### Deferred decisions (rationale)

**Continental leaderboard (J-02) — deferred 2026-06-03.**
- *Why deferred:* it's a large *anonymous* cohort — less motivating than the friends
  board (you don't know these people) and less aspirational than global. Its only real
  upside is making rank feel attainable ("#40 in Africa" vs "#6,000 globally"), and that
  only materializes once continents are populated. At current scale cohorts are sparse,
  so the cost (region-selection UX + column + edge cases) outruns the payoff. Revisit
  when user volume per continent is meaningful, or for a "regional pride" engagement hook.
- *How to determine continent when built — NOT IP.* IP is volatile location-tracking
  (travel / mobile / VPN); a leaderboard cohort must be a **stable identity/affiliation**.
  Use a **user-set `users.continent` profile field, defaulted from device locale**
  (`expo-localization` region → continent via the existing CONTINENT enum), user-overridable
  in settings. Treat "not set" as scope-unavailable with a prompt.
- *Cheap implementation* (when built): a Postgres continent-filtered top-N query mirroring
  `friendsLeaderboard`. Defer per-continent Redis sorted sets (+ move-on-change migration)
  until scale actually demands them.

### Post-launch polish / hardening
- [x] **Anti-cheat wiring (O-07)** — sliding-window rate guard wired into challenge submit.
- [x] **O-02 remainder** — per-service child loggers + per-XP-award forensic logs.
- [ ] **esbuild → distroless image** — bundle entry points, drop `tsx` at runtime (~300MB
      image). Infra optimization, not a bug.
