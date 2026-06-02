CREATE TABLE "league_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"week_id" text NOT NULL,
	"division" text NOT NULL,
	"cohort_id" uuid NOT NULL,
	"weekly_xp" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "league_memberships_user_week_uq" UNIQUE("user_id","week_id"),
	CONSTRAINT "league_memberships_division_chk" CHECK ("league_memberships"."division" IN ('bronze', 'silver', 'gold', 'sapphire', 'diamond')),
	CONSTRAINT "league_memberships_weekly_xp_nonneg_chk" CHECK ("league_memberships"."weekly_xp" >= 0)
);
--> statement-breakpoint
ALTER TABLE "league_memberships" ADD CONSTRAINT "league_memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "league_memberships_cohort_idx" ON "league_memberships" USING btree ("week_id","division","cohort_id");