CREATE TABLE "billing_cancellations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"site_id" uuid,
	"reason" text NOT NULL,
	"comment" text,
	"kept_by" text,
	"ends_at" timestamp with time zone,
	"undone_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "billing_accounts" ADD COLUMN "collection" text;--> statement-breakpoint
ALTER TABLE "billing_accounts" ADD COLUMN "days_until_due" integer;--> statement-breakpoint
ALTER TABLE "billing_accounts" ADD COLUMN "first_payment_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "billing_accounts" ADD COLUMN "free_plan" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "billing_cancellations" ADD CONSTRAINT "billing_cancellations_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billing_cancellations" ADD CONSTRAINT "billing_cancellations_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE set null ON UPDATE no action;