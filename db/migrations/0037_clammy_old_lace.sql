CREATE TABLE "marketing_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"path" text NOT NULL,
	"ref" text,
	"country" text,
	"device" text,
	"browser" text,
	"os" text,
	"visit" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "marketing_views_created_idx" ON "marketing_views" USING btree ("created_at");