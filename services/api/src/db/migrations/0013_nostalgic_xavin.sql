CREATE TABLE "weekly_challenge_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"week_id" text NOT NULL,
	"score" integer NOT NULL,
	"total_questions" integer NOT NULL,
	"xp_earned" integer NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "weekly_challenge_results_user_week_uq" UNIQUE("user_id","week_id"),
	CONSTRAINT "weekly_challenge_results_score_chk" CHECK ("weekly_challenge_results"."score" >= 0 AND "weekly_challenge_results"."score" <= "weekly_challenge_results"."total_questions"),
	CONSTRAINT "weekly_challenge_results_xp_nonneg_chk" CHECK ("weekly_challenge_results"."xp_earned" >= 0)
);
--> statement-breakpoint
ALTER TABLE "weekly_challenge_results" ADD CONSTRAINT "weekly_challenge_results_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;