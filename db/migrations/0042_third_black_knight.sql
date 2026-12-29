ALTER TABLE "form_replies" ADD COLUMN "event_page_id" uuid;--> statement-breakpoint
ALTER TABLE "form_replies" ADD COLUMN "event_key" text;--> statement-breakpoint
ALTER TABLE "form_replies" ADD COLUMN "event_places" integer;--> statement-breakpoint
ALTER TABLE "form_replies" ADD COLUMN "event_released" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "event" jsonb;--> statement-breakpoint
CREATE INDEX "form_replies_event_idx" ON "form_replies" USING btree ("event_page_id","event_key");