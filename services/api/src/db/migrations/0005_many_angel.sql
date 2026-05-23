CREATE TABLE "learning_paths" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"cover_image_url" text,
	"country_ids" jsonb NOT NULL,
	"estimated_minutes" integer,
	"difficulty" text DEFAULT 'beginner' NOT NULL,
	"is_premium" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learning_paths_slug_unique" UNIQUE("slug"),
	CONSTRAINT "learning_paths_difficulty_chk" CHECK ("learning_paths"."difficulty" IN ('beginner', 'intermediate', 'advanced')),
	CONSTRAINT "learning_paths_country_ids_min_chk" CHECK (jsonb_array_length("learning_paths"."country_ids") >= 1),
	CONSTRAINT "learning_paths_estimated_minutes_nonneg_chk" CHECK ("learning_paths"."estimated_minutes" IS NULL OR "learning_paths"."estimated_minutes" >= 0)
);
--> statement-breakpoint
CREATE TABLE "daily_discoveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"country_id" uuid NOT NULL,
	"featured_date" date NOT NULL,
	"headline" text,
	"preview_fact" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_discoveries_featured_date_unique" UNIQUE("featured_date")
);
--> statement-breakpoint
ALTER TABLE "daily_discoveries" ADD CONSTRAINT "daily_discoveries_country_id_countries_id_fk" FOREIGN KEY ("country_id") REFERENCES "public"."countries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "learning_paths_active_sort_idx" ON "learning_paths" USING btree ("sort_order") WHERE "learning_paths"."is_active" = true;--> statement-breakpoint
CREATE INDEX "daily_discoveries_featured_date_idx" ON "daily_discoveries" USING btree ("featured_date" DESC);