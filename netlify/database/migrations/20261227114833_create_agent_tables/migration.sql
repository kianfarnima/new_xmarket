CREATE TABLE "supplier_offers" (
	"id" serial PRIMARY KEY,
	"supplier" text NOT NULL,
	"fob" double precision NOT NULL,
	"freight" double precision NOT NULL,
	"quantity" double precision NOT NULL,
	"expiry" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "predictions" (
	"symbol" text,
	"origin" text,
	"horizon" integer,
	"issued" timestamp with time zone DEFAULT now() NOT NULL,
	"estimate" double precision NOT NULL,
	"low" double precision NOT NULL,
	"high" double precision NOT NULL,
	"spot" double precision NOT NULL,
	"realized" double precision,
	"settled" text,
	CONSTRAINT "predictions_pkey" PRIMARY KEY("symbol","origin","horizon")
);
--> statement-breakpoint
CREATE TABLE "agent_runs" (
	"id" serial PRIMARY KEY,
	"made" timestamp with time zone DEFAULT now() NOT NULL,
	"trigger" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"memo" text
);
