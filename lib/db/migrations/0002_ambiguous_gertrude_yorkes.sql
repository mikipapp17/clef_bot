CREATE TABLE IF NOT EXISTS "evaluations" (
	"id" varchar(191) PRIMARY KEY NOT NULL,
	"type" varchar(50) NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL,
	"total_tests" integer NOT NULL,
	"passed" integer NOT NULL,
	"failed" integer NOT NULL,
	"precision" numeric(5, 4),
	"recall" numeric(5, 4),
	"f1_score" numeric(5, 4),
	"results_json" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "requests" (
	"id" varchar(191) PRIMARY KEY NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL,
	"prompt_tokens" integer NOT NULL,
	"completion_tokens" integer NOT NULL,
	"total_tokens" integer NOT NULL,
	"first_token_latency" integer,
	"total_latency" integer NOT NULL,
	"model" varchar(100) NOT NULL,
	"cost" numeric(10, 6) NOT NULL,
	"query" text,
	"chunks_retrieved" integer,
	"session_id" varchar(191)
);
