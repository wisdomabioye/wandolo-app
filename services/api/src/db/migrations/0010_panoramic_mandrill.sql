CREATE TABLE "league_resolutions" (
	"week_id" text PRIMARY KEY NOT NULL,
	"resolved_at" timestamp with time zone DEFAULT now() NOT NULL
);
