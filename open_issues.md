# Wandolo — Open Issues

Tracking known concerns, deferrals, and design gaps surfaced during implementation. Each item carries: the concern, why we deferred it, the trigger that would make us revisit, and the plan stage(s) it relates to.

**Conventions**
- `[ ]` = unresolved
- `[~]` = mitigated but watch
- `[x]` = closed; preserved for audit
- Each item links to a plan stage in `/home/abioye/wandolo/wandolo-doc/build-stages/` where it'll be properly addressed.

---

## Database & schema

### OI-01 — Counter contention on `users` row at high scale
**[ ]** Every `POST /progress/explore` and `POST /challenge/submit` writes to the same row (`xpTotal`, `level`, `streakDays`, `countriesExploredCount`, `continentsTouched`, sometimes `perfectScoresCount`). At a power user's pace that's 3–5 writes/session.

**Why deferred:** at the V1 target (10k MAU per `01-OVERVIEW.md §6`) this is ~1–2 writes/sec aggregate — Postgres laughs at it. Rate-limit (F-14) caps per-user abuse.

**Revisit when:** sustained write QPS on `users` > 100/sec, or p99 update latency > 50ms in production traces.

**Future fix:** split hot counters into a `user_counters` side-table joined by `id`, leaving `users` mostly read-only. Or move authoritative XP to Redis (`HINCRBY`) and reconcile to Postgres periodically.

**Stages:** F-04, H-02, I-03.

---

### OI-02 — `continentsTouched` jsonb can go stale if we ever decrement
**[~]** The denormalized array is updated on first exploration per continent (I-06 / F-04 fast-path). If we ever delete progress (Q-07 cascade, admin disabling a country, etc.), this column won't recompute itself.

**Why deferred:** V1 doesn't decrement — Q-07 hard-deletes the whole user, and admin country-disable doesn't unlink existing `user_progress`.

**Revisit when:** any V2/V3 stage introduces partial progress removal, OR if achievement A10 (`continental`) starts paying out incorrectly.

**Future fix:** add a `recomputeUserAggregates(userId)` job and call it after any progress-deletion path.

**Stages:** I-06, Q-07.

---

### OI-03 — Anonymous → permanent linking orphan rows
**[ ]** When an anonymous user signs in with Google/Apple and the OAuth account already exists, C-08 says the anonymous progress is "discarded". The exact disposition of the anonymous `users` row is undefined.

**Why deferred:** C-08 hasn't been implemented yet; the choice (hard delete / soft delete + audit / merge marker) will be settled there.

**Revisit:** during C-08 stage execution.

**Candidate fix:** add `merged_into_user_id uuid REFERENCES users(id)` (nullable) so we can preserve the discarded row's id for analytics / forensics without polluting active reads. Single column; easy to add later.

**Stages:** C-08.

---

### OI-04 — No `status` enum (suspension / ban)
**[ ]** O-07 anti-cheat flags users into `flagged_users` but the `users` row itself has no flag preventing access. A flagged user keeps playing until manually reviewed.

**Why deferred:** V1's anti-cheat is observe-only per `07-GAM §6`. Real suspension is an admin workflow.

**Revisit when:** O-07 lands and admin UI (U-02 / V-* / Z-13) needs a soft-revocation lever short of full deletion.

**Future fix:** add `status text NOT NULL DEFAULT 'active'` (enum-style: `active | suspended | banned | deleted`). Middleware checks `status === 'active'` before allowing protected routes.

**Stages:** O-07, possibly U-02 admin.

---

### OI-05 — No roles / `is_admin`
**[ ]** Phase O's `/admin/flagged` endpoint and any future admin UIs (U-02, V-*, Z-13) need access control. We have nothing.

**Why deferred:** no admin UI in V1.

**Revisit:** when the first `/admin/*` route lands (likely O-07 for anti-cheat review, or U-02 for compare admin).

**Future fix:** in V1, email allow-list in middleware. From Z-12 (B2B) onward, proper `roles` table + per-route checks.

**Stages:** O-07, U-02, Z-12.

---

### OI-06 — Streak update can race across midnight UTC
**[ ]** Two concurrent `POST /progress/explore` calls crossing 00:00 UTC could both see "yesterday was last active" and bump the streak by 2 instead of 1.

**Why deferred:** schema is fine; this is an I-04 implementation detail.

**Revisit:** I-04 implementation.

**Future fix:** wrap the streak read/write in `SELECT ... FOR UPDATE` inside the same transaction as the XP award.

**Stages:** I-04.

---

### OI-07 — `isPremium` can lag RevenueCat by ~30s
**[~]** RevenueCat webhook syncs `users.is_premium`; if the webhook is dropped or the network blips, the user keeps free-tier limits despite having paid. M-02 includes an audit log and M-03 sets the SLA at "≤30s post-foreground" via the F-16 session refresh.

**Why deferred:** acceptable for V1 launch metrics; user perception of "instant" upgrade is satisfied by the M-05 in-flow paywall code path that force-refreshes on `purchaseCompleted`.

**Revisit when:** support tickets surface delayed-premium complaints.

**Future fix:** include `is_premium` in JWT claims and trigger a forced refresh via WebSocket/SSE on webhook receipt (option B from M-03).

**Stages:** M-02, M-03, F-16.

---

### OI-08 — No `lastActiveAt` for the WAE metric
**[~]** Wandolo's North Star is Weekly Active Explorers (`01-OVERVIEW.md §6 — 3 countries/week`). We rely on `streakLastDate` (ticks on any qualifying action) + PostHog for the real metric.

**Why deferred:** `streakLastDate` is a reasonable proxy and PostHog owns analytics.

**Revisit when:** product or analytics needs the value server-side (e.g. churn-prediction job, in-app "welcome back" copy).

**Future fix:** add `last_active_at timestamp with timezone` updated on any authenticated request (cheap — one UPDATE per request feels heavy, but cached + debounced is fine).

**Stages:** O-05, O-06.

---

### OI-09 — `users.email` not indexed
**[ ]** Use cases (admin lookup, GDPR export by email, account-link conflict detection) are all low-frequency. Sequential scan is fine until the table is large.

**Revisit when:** admin tooling lands or user count > 100k.

**Future fix:** `CREATE INDEX users_email_idx ON users (lower(email)) WHERE email IS NOT NULL` — case-insensitive partial index.

**Stages:** Q-06, future admin work.

---

### OI-10 — Soft-delete + unique-index interaction
**[ ]** A soft-deleted user's `(auth_provider, auth_provider_uid)` is still in the unique index, blocking re-signup with the same OAuth identity. That's intentional during the 30-day cooldown per Q-07, but blocks return after hard-delete.

**Update 2026-05-31:** Q-07's 30-day hard-delete job IS now built — `services/userPurge.ts` (`purgeDeletedUsers`, retention 30d) + `jobs/purgeDeletedUsers.cli.ts` (`pnpm job:purge-deleted`, run by the host scheduler). So soft-deleted rows ARE purged after the window (CASCADE wipes children, audit log SET-NULL'd). This OI's remaining concern is narrower: re-signup with the same OAuth identity is blocked only *during* the 30-day window (the unique index still holds), which is the intended cooldown.

**Why deferred (original):** Q-07's 30-day hard-delete job hadn't been built. The soft-delete row gets purged eventually.

**Revisit:** if "return after delete within cooldown" becomes a real flow (then make the unique index partial `WHERE deleted_at IS NULL`).

**Future fix:** if "return after delete" is a real flow, convert the unique index to partial: `WHERE deleted_at IS NULL`. Currently we don't, so the simpler invariant "one row per OAuth identity ever" holds.

**Stages:** Q-07.

---

### OI-12 — Postgres pool size vs managed-DB free-tier connection budgets
**[ ]** `services/api/src/db/client.ts` sets `max: 10` connections per API instance. Multi-instance deploys × 10 can saturate managed Postgres free tiers (e.g. Supabase free = 60 total).

**Why deferred:** single-instance dev is fine. Production sizing is a P-03 (host pick) concern.

**Revisit:** P-03 when picking the host + Q-02 production hardening.

**Future fix:** size `max` from env, default 10; pair with PgBouncer or a managed pooler when above ~50 total connections.

**Stages:** P-03, Q-02.

---

### OI-13 — `$onUpdate` only fires on Drizzle typed `.update()` — not on raw SQL
**[~]** The `users.updatedAt` `$onUpdate(() => sql\`now()\`)` ticks the timestamp on every `db.update(users)...` call. If we ever issue `db.execute(sql\`UPDATE users SET ...\`)` directly (e.g. bulk-fix scripts, migrations), `updated_at` stays stale.

**Why deferred:** all current write paths go through Drizzle's typed API. We catch it via code review.

**Revisit when:** the first raw-SQL admin script lands, OR a Postgres trigger becomes cheaper than discipline.

**Future fix:** swap the `$onUpdate` for a `BEFORE UPDATE` trigger in a future migration:
```sql
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

**Stages:** none yet — file when first raw-SQL writer lands.

---

## Build / tooling

### OI-14 — Mobile React Navigation theme not bridged to Saffron & Slate
**[~]** `apps/mobile/src/app/_layout.tsx` (pre-existing scaffold code) wraps the tree in React Navigation's `ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}`. Those defaults are RN-Navigation's blue/grey — nav chrome (header background, back-arrow tint, divider) won't match Saffron & Slate until we bridge.

**Why deferred:** D-05 (custom tab bar + stack routers) is the natural place to wire a custom `NavigationTheme` derived from our tokens.

**Revisit:** D-05 implementation.

**Future fix:** build a `getNavigationTheme(unistylesTheme)` adapter in `apps/mobile/theme/` that returns React Navigation's `Theme` shape (`{ dark, colors: {primary, background, card, text, border, notification} }`) from our `AppTheme.colors`. Pass to `ThemeProvider`.

**Stages:** D-05.

---

### OI-18 — `challenge_results.questionIdsSeen` stores question UUIDs in jsonb without FK
**[~]** Question UUIDs live inside a `jsonb` array on `challenge_results`. Postgres can't enforce referential integrity into jsonb, so if a question is ever purged from `challenge_questions` (today blocked by RESTRICT, but via a future "deactivate then purge" admin cycle), historical result rows hold orphan IDs.

**Why accepted as design tradeoff:** the alternative — a junction table `user_questions_seen (result_id, question_id)` — adds a write per question per attempt (5× row count on the hottest write path) for a referential guarantee that V1 doesn't strictly need. Historical attempt data with stale IDs is still meaningful ("you saw a question that no longer exists in the active catalog").

**Revisit when:** product asks for strict per-question audit (e.g., "show me Alice's exact answers on attempt #5 with the original question text"), OR if H-01 no-repeat memory needs richer per-question state (already-flagged in OI-19).

**Future fix:** introduce `user_questions_seen` junction with FK to `challenge_questions`; backfill from existing `questionIdsSeen` jsonb arrays; deprecate the jsonb column.

**Stages:** B-06 (current shape), revisit during H-01 / H-02 if no-repeat memory needs richer state.

---

### OI-22 — Seed upserts not wrapped in per-row transactions
**[~]** `services/api/src/db/seed/utils.ts` upsert primitives do SELECT-then-INSERT/UPDATE as two separate statements without a transaction wrapper. Concurrent seed runs against the same env (e.g. two CI jobs racing) could observe the row mid-write and either insert a duplicate (caught by UNIQUE → error reported) or update a row another seed just changed (last-write-wins).

**Why deferred:** V1 seed scripts run sequentially per env (one CI job, one operator running `pnpm seed:all`). The race window is narrow and the failure mode is "the second seed reports the row as 'updated' instead of 'unchanged'" — wrong report, not data corruption.

**Revisit when:** Z-* multi-env pipelines run seeds concurrently, OR a CI flake surfaces a duplicate-key error from racing seed jobs.

**Future fix:** wrap each upsert body in `db.transaction(async (tx) => ...)`. The SELECT and the INSERT/UPDATE share the tx → row-level lock prevents the race.

**Stages:** B-09 (current behavior), revisit when concurrent seeding becomes a real workflow.

---

### OI-21 — Zod schemas are stricter than DB CHECKs in five places
**[~]** B-08 deliberately makes Zod stricter than the DB on five fields where the DB CHECK was either tunable (journalNote cap, difficultyLevel range) or didn't justify a full regex (slug, code alpha-only, per-option non-empty). The asymmetry means: any path that bypasses Zod and writes a DB-valid-but-Zod-invalid value will cause subsequent reads through Zod to fail with `.parse()` throwing.

**Affected fields:**
- `countries.code` / `code3` — Zod requires `^[A-Z]{2,3}$`; DB allows digits
- `*.slug` (achievements, challenge_questions, learning_paths) — Zod requires `^[a-z0-9_-]+$`; DB has no format CHECK
- `user_progress.journalNote` — Zod `.max(100)`; DB has no length CHECK
- `countries.difficultyLevel` — Zod `.min(1).max(3)`; DB has no range CHECK
- `challenge_questions.options[i]` — Zod requires non-empty string per element; DB only checks array length

**Why deferred:** V1 row counts are zero; seeds go through B-09 harness which uses Zod. The asymmetry only bites if raw-SQL admin scripts or third-party imports write data without re-validating.

**Revisit when:** any raw-SQL admin tool or external data import path lands (likely O-07 or first ETL stage), OR if production traces show `.parse()` throwing on read paths.

**Related symmetric gap (inconsistency, not asymmetry):** `users` table counter columns (`xpTotal`, `level`, `streakDays`, `countriesExploredCount`, `challengesCompletedCount`, `perfectScoresCount`) have NO non-negative invariant at either layer — neither DB CHECK nor Zod `.min(0)`. Sibling tables (`user_progress`, `challenge_results`, `achievements`) all have the equivalent CHECKs. The bundled fix should align both layers symmetrically: add DB CHECK `>= 0` AND Zod `.min(0)` together (adding only Zod first would make corrupted historical data throw on read).

**Future fix:** tighten the DB CHECKs to match Zod regex/min/max in a follow-up migration. ALTER TABLE adds are cheap; new constraints don't affect existing rows unless they're violated. Bundle the user-counter symmetric gap into the same migration.

**Stages:** B-08 (current asymmetry), revisit during the first stage that introduces a non-Zod write path.

---

### OI-20 — `learning_paths.country_ids` stores UUIDs in jsonb without FK
**[~]** Country UUIDs live inside a `jsonb` array on `learning_paths`. Same shape as OI-18 (`challenge_results.question_ids_seen`) — Postgres can't enforce referential integrity into jsonb, so if a country is ever deleted (today blocked by RESTRICT from `user_progress`, but a brand-new country with no progress yet could be deleted), historical path rows hold orphan IDs.

**Why accepted as design tradeoff:** ordered sequences are the natural shape of a learning path. The alternative — a junction table `learning_path_countries (path_id, country_id, position)` — adds a query join for the only V1 read pattern ("render this path's countries in order") with no offsetting benefit until product asks "which paths include Japan?" (no V1 feature does). Risk surface is small (~10-20 paths total, countries are RESTRICTed when in user_progress).

**Revisit when:** product asks "which learning paths include this country?" (reverse-lookup feature), OR catalog QA surfaces orphan IDs in production.

**Future fix:** introduce `learning_path_countries (path_id FK, country_id FK, position int)` junction with composite PK (path_id, position) and FK to countries; backfill from existing `country_ids` jsonb arrays; deprecate the jsonb column.

**Stages:** B-07 (current shape), revisit during whichever stage adds the reverse-lookup feature.

---

### OI-19 — H-01 no-repeat aggregation cost ceiling
**[~]** H-01 "don't repeat questions the user has already seen" reads via `jsonb_array_elements_text(question_ids_seen)` aggregated across all of a user's `challenge_results` rows for a country. Linear in the user's attempt count for that country. Fine at V1 attempt counts (<10 per country); slows down once a power user crosses ~50 attempts on one country.

**Why deferred:** no V1 user will hit the threshold; H-01 selection happens once per challenge start (~seconds of leeway).

**Revisit when:** p99 H-01 selection latency > 100ms in production traces, OR a "best of N attempts" leaderboard surfaces aggressive replayers.

**Future fix (two options):**
- Cheaper: add a GIN index on `(user_id, country_id, question_ids_seen)` — speeds up the aggregation without schema change.
- Cleaner: graduate to the `user_questions_seen` junction table (also closes OI-18); a single `SELECT question_id FROM user_questions_seen WHERE user_id=? AND country_id=?` replaces the aggregation.

**Stages:** B-06 (current shape), revisit during H-01 if latency budget is hit.

---

### OI-17 — `user_progress.completed` is snapshot-at-write
**[ ]** The `completed` boolean means "viewed all country-detail tabs at the time the row was written". The set of tabs is defined by F-10. If V2 adds a new tab (e.g., a "Music" tab), every existing `completed=true` row is silently lying — the user never saw the new tab but the flag still reads true.

**Why deferred:** YAGNI for V1 — the tab set is fixed. Switching to a `tabsViewed jsonb<string[]>` representation now would add write-side complexity for a speculative future change.

**Revisit when:** any V2 stage adds a new tab to the country-detail screen, OR product asks "show me users who completed the NEW definition".

**Future fix:** swap `completed` for `tabsViewed jsonb<string[]>`, derive `completed` at read time from the current required-tab list. Backfill existing `completed=true` rows by assuming they saw the V1 tab set.

**Stages:** B-04 (current shape), revisit during whichever V2 stage edits the country-detail tab list.

---

### OI-16 — Doc drift: how many "touchable" continents for achievement A10?
**[x] RESOLVED 2026-05-31 — split into 6 (North + South America separate).** This DIVERGES from current code (`packages/shared` continent enum is 5-merged-Americas): the fix implies rewriting the enum to split N/S America, restamping every country's `continent`, setting **A10 threshold = 6**, and patching `05-FEATURES-V1 §F3` (regroup the 10 American countries). **Do this BEFORE content authoring (E-07).** See [[project_v1_scope_reassessment]].

Original concern (kept for audit): Two source docs disagree:
- `07-GAMIFICATION.md §4 A10` says **6** touchable continents, listing them as `Africa, Asia, Europe, North America, South America, Oceania`.
- `05-FEATURES-V1.md §F3` groups Americas under one "Americas" entry — so 5 inhabited continents total.

**Current code:** `packages/shared/src/enums/continent.ts` follows §F3 (5 inhabited + Antarctica = 6 total). `TOUCHABLE_CONTINENTS` has 5 entries, so A10's `threshold` is effectively 5, not the 6 listed in `07-GAM`.

**Why deferred:** product decision — does Wandolo split Americas into N/S for V1, or stay merged? `05-FEATURES-V1` is the more recent and explicit list (it names the 10 V1 American countries collectively).

**Revisit:** before E-07 (authoring the 50 countries) so each country's `continent` field is stamped consistently, AND before I-06 (achievement evaluator) so A10's threshold matches the enum length.

**Fix paths:**
- Accept §F3 (merged Americas, threshold 5): patch `07-GAM §4 A10` to read `threshold: 5` and remove the N/S America split from the comment.
- Switch to §07-GAM split: rewrite `CONTINENTS` to 7 entries (`North America`, `South America` instead of `Americas`) and patch §F3 to regroup the 10 American countries.

**Stages:** I-06, E-07.

---

### OI-15 — API CORS prod branch is permissive
**[x] RESOLVED (verified 2026-05-31).** Q-02 is implemented: `server.ts` prod branch allows only `corsAllowedOrigins()` (first-party `BRAND.webDomain` + `adminDomain` via `@wandolo/config`, plus `CORS_ALLOWED_ORIGINS` extras, deduped) and origin-less requests (native mobile); unknown origins get `cb(null, false)`. Tested in `server-security.test.ts` (allowed/extra reflected, unknown rejected) + `env.test.ts` (allowlist builder, dedup, whitespace). Original concern below, kept for audit:

**[ ]** `services/api/src/server.ts` registers `@fastify/cors` with `origin: isDev ? true : (origin, cb) => cb(null, true)`. The prod branch accepts every origin — that's NOT a real allowlist.

**Why deferred:** intentional placeholder until Q-02 wires the real allowlist (`https://wandolo.com` + staging + mobile origin-less requests).

**Risk in current state:** if we deploy api to production before Q-02 ships, any third-party site can hit the api via the user's browser. Mobile is unaffected (no `Origin` header from native fetch).

**Revisit:** Q-02 must land before any production deploy.

**Stages:** Q-02.

---

## Mobile

### OI-11 — Real device verification for A-07 Unistyles wiring pending
**[~]** A-07 was verified via `expo export --platform ios` — the bundle compiles cleanly and contains the Saffron & Slate palette + Unistyles bootstrap calls. The actual "renders correctly on a sim or device" check hasn't been done.

**Why deferred:** no sim spun up yet; user runs the app manually.

**Revisit:** any time apps/mobile is first launched on a device.

**Stages:** A-07 (done in code; pending live verification).

---

## How to update this file

- Add new items at the bottom of the relevant section with the next `OI-NN` number.
- When closing an item, change `[ ]` / `[~]` to `[x]` and add a one-line resolution note. Don't delete — the audit trail is the point.
- Link to commit / PR / stage that resolved it.
