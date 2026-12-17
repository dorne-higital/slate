CREATE TABLE "slate_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"site_id" uuid,
	"rating" integer NOT NULL,
	"text" text NOT NULL,
	"name_style" text DEFAULT 'full' NOT NULL,
	"show_link" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"used_text" text,
	"used_rating" integer,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "slate_reviews_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "slate_reviews" ADD CONSTRAINT "slate_reviews_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slate_reviews" ADD CONSTRAINT "slate_reviews_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE set null ON UPDATE no action;