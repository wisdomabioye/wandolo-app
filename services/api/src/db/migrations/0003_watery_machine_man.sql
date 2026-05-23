CREATE TABLE "achievements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"icon_url" text,
	"xp_reward" integer DEFAULT 25 NOT NULL,
	"criteria" jsonb NOT NULL,
	"category" text NOT NULL,
	"tier" text DEFAULT 'bronze' NOT NULL,
	"is_secret" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "achievements_slug_unique" UNIQUE("slug"),
	CONSTRAINT "achievements_category_chk" CHECK ("achievements"."category" IN ('exploration', 'challenges', 'streaks', 'milestones', 'social')),
	CONSTRAINT "achievements_tier_chk" CHECK ("achievements"."tier" IN ('bronze', 'silver', 'gold', 'platinum', 'diamond')),
	CONSTRAINT "achievements_criteria_type_chk" CHECK ("achievements"."criteria"->>'type' IN ('countries_explored', 'challenges_completed', 'perfect_scores', 'streak_days', 'continents_touched', 'continent_complete', 'custom')),
	CONSTRAINT "achievements_xp_reward_nonneg_chk" CHECK ("achievements"."xp_reward" >= 0)
);
--> statement-breakpoint
CREATE TABLE "user_achievements" (
	"user_id" uuid NOT NULL,
	"achievement_id" uuid NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_achievements_user_id_achievement_id_pk" PRIMARY KEY("user_id","achievement_id")
);
--> statement-breakpoint
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_achievement_id_achievements_id_fk" FOREIGN KEY ("achievement_id") REFERENCES "public"."achievements"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "achievements_category_idx" ON "achievements" USING btree ("category");--> statement-breakpoint
CREATE INDEX "user_achievements_achievement_idx" ON "user_achievements" USING btree ("achievement_id");