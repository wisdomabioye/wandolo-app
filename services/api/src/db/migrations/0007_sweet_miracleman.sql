CREATE TABLE "users_deletion_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"triggered_by" text NOT NULL,
	"deleted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	CONSTRAINT "users_deletion_log_triggered_by_chk" CHECK ("users_deletion_log"."triggered_by" IN ('self', 'admin'))
);
--> statement-breakpoint
ALTER TABLE "users_deletion_log" ADD CONSTRAINT "users_deletion_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "users_deletion_log_user_idx" ON "users_deletion_log" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "users_deletion_log_deleted_at_idx" ON "users_deletion_log" USING btree ("deleted_at" DESC);