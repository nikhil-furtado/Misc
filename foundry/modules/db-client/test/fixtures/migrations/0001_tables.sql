-- Fixture: generated-style DDL for test/fixtures/schema.ts, split by Drizzle statement breakpoints.
CREATE TABLE "dbc_fx_customers" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "dbc_fx_orders" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"customer_id" varchar(36) NOT NULL,
	"total_paise" bigint NOT NULL,
	"tip_cents" bigint,
	"meta" jsonb,
	"placed_at" timestamp with time zone NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
-- a comment-only chunk is skipped
--> statement-breakpoint
CREATE INDEX "dbc_fx_orders_customer_idx" ON "dbc_fx_orders" USING btree ("customer_id");
