-- Postgres extensions used by Wandolo (B-01).
-- `unaccent` is needed by F-12 accent-insensitive search; safe to enable here.
-- `pgcrypto` is required for `gen_random_uuid()` on Postgres <13 (no-op on 13+
-- where it's built into the `random()` family, but cheap insurance).
CREATE EXTENSION IF NOT EXISTS "unaccent";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_provider_uid" text NOT NULL,
	"auth_provider" text DEFAULT 'anonymous' NOT NULL,
	"email" text,
	"username" text,
	"display_name" text,
	"avatar_url" text,
	"xp_total" integer DEFAULT 0 NOT NULL,
	"level" integer DEFAULT 1 NOT NULL,
	"streak_days" integer DEFAULT 0 NOT NULL,
	"streak_last_date" timestamp with time zone,
	"is_premium" boolean DEFAULT false NOT NULL,
	"premium_expires_at" timestamp with time zone,
	"countries_explored_count" integer DEFAULT 0 NOT NULL,
	"challenges_completed_count" integer DEFAULT 0 NOT NULL,
	"perfect_scores_count" integer DEFAULT 0 NOT NULL,
	"continents_touched" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"locale" text DEFAULT 'en' NOT NULL,
	"tz" text DEFAULT 'UTC' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "users_provider_uid_uniq" ON "users" USING btree ("auth_provider","auth_provider_uid");--> statement-breakpoint
CREATE UNIQUE INDEX "users_username_uniq" ON "users" USING btree ("username") WHERE "users"."username" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "users_streak_last_date_idx" ON "users" USING btree ("streak_last_date");