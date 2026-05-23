CREATE TABLE "user_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"country_id" uuid NOT NULL,
	"first_explored_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_visited_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"challenge_attempted" boolean DEFAULT false NOT NULL,
	"challenge_best_score" integer,
	"challenge_attempts" integer DEFAULT 0 NOT NULL,
	"last_challenge_at" timestamp with time zone,
	"saved_to_journal" boolean DEFAULT false NOT NULL,
	"journal_note" text,
	"journal_saved_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_progress_best_score_nonneg_chk" CHECK ("user_progress"."challenge_best_score" IS NULL OR "user_progress"."challenge_best_score" >= 0),
	CONSTRAINT "user_progress_attempts_nonneg_chk" CHECK ("user_progress"."challenge_attempts" >= 0)
);
--> statement-breakpoint
CREATE TABLE "user_progress_visits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_progress_id" uuid NOT NULL,
	"visited_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_progress" ADD CONSTRAINT "user_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_progress" ADD CONSTRAINT "user_progress_country_id_countries_id_fk" FOREIGN KEY ("country_id") REFERENCES "public"."countries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_progress_visits" ADD CONSTRAINT "user_progress_visits_user_progress_id_user_progress_id_fk" FOREIGN KEY ("user_progress_id") REFERENCES "public"."user_progress"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "user_progress_user_country_uniq" ON "user_progress" USING btree ("user_id","country_id");--> statement-breakpoint
CREATE INDEX "user_progress_user_last_visited_idx" ON "user_progress" USING btree ("user_id","last_visited_at" DESC);--> statement-breakpoint
CREATE INDEX "user_progress_country_idx" ON "user_progress" USING btree ("country_id");--> statement-breakpoint
CREATE INDEX "user_progress_user_journal_idx" ON "user_progress" USING btree ("user_id") WHERE "user_progress"."saved_to_journal" = true;--> statement-breakpoint
CREATE INDEX "user_progress_visits_progress_visited_idx" ON "user_progress_visits" USING btree ("user_progress_id","visited_at" DESC);