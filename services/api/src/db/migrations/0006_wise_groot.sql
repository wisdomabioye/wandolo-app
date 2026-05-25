CREATE TABLE "path_completions" (
	"user_id" uuid NOT NULL,
	"path_id" uuid NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "path_completions_user_id_path_id_pk" PRIMARY KEY("user_id","path_id")
);
--> statement-breakpoint
ALTER TABLE "path_completions" ADD CONSTRAINT "path_completions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "path_completions" ADD CONSTRAINT "path_completions_path_id_learning_paths_id_fk" FOREIGN KEY ("path_id") REFERENCES "public"."learning_paths"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "path_completions_path_idx" ON "path_completions" USING btree ("path_id");