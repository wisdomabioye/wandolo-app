CREATE TABLE "challenge_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"country_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"type" text NOT NULL,
	"difficulty" smallint NOT NULL,
	"question" text NOT NULL,
	"image_url" text,
	"options" jsonb NOT NULL,
	"correct_index" smallint NOT NULL,
	"explanation" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "challenge_questions_type_chk" CHECK ("challenge_questions"."type" IN ('multiple_choice', 'true_false', 'image_identify', 'flag_match', 'map_tap')),
	CONSTRAINT "challenge_questions_difficulty_chk" CHECK ("challenge_questions"."difficulty" BETWEEN 1 AND 3),
	CONSTRAINT "challenge_questions_options_min_chk" CHECK (jsonb_array_length("challenge_questions"."options") >= 2),
	CONSTRAINT "challenge_questions_correct_index_chk" CHECK ("challenge_questions"."correct_index" >= 0 AND "challenge_questions"."correct_index" < jsonb_array_length("challenge_questions"."options"))
);
--> statement-breakpoint
CREATE TABLE "challenge_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"country_id" uuid NOT NULL,
	"score" smallint NOT NULL,
	"total_questions" smallint NOT NULL,
	"time_seconds" integer NOT NULL,
	"xp_earned" integer NOT NULL,
	"question_ids_seen" jsonb NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "challenge_results_score_nonneg_chk" CHECK ("challenge_results"."score" >= 0),
	CONSTRAINT "challenge_results_total_questions_pos_chk" CHECK ("challenge_results"."total_questions" > 0),
	CONSTRAINT "challenge_results_score_le_total_chk" CHECK ("challenge_results"."score" <= "challenge_results"."total_questions"),
	CONSTRAINT "challenge_results_time_nonneg_chk" CHECK ("challenge_results"."time_seconds" >= 0),
	CONSTRAINT "challenge_results_xp_nonneg_chk" CHECK ("challenge_results"."xp_earned" >= 0),
	CONSTRAINT "challenge_results_question_ids_count_chk" CHECK (jsonb_array_length("challenge_results"."question_ids_seen") = "challenge_results"."total_questions")
);
--> statement-breakpoint
ALTER TABLE "challenge_questions" ADD CONSTRAINT "challenge_questions_country_id_countries_id_fk" FOREIGN KEY ("country_id") REFERENCES "public"."countries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_results" ADD CONSTRAINT "challenge_results_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_results" ADD CONSTRAINT "challenge_results_country_id_countries_id_fk" FOREIGN KEY ("country_id") REFERENCES "public"."countries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "challenge_questions_country_slug_uniq" ON "challenge_questions" USING btree ("country_id","slug");--> statement-breakpoint
CREATE INDEX "challenge_questions_country_difficulty_active_idx" ON "challenge_questions" USING btree ("country_id","difficulty") WHERE "challenge_questions"."is_active" = true;--> statement-breakpoint
CREATE INDEX "challenge_results_user_completed_idx" ON "challenge_results" USING btree ("user_id","completed_at" DESC);--> statement-breakpoint
CREATE INDEX "challenge_results_country_idx" ON "challenge_results" USING btree ("country_id");