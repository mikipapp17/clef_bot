ALTER TABLE "requests" ADD COLUMN "rerank_used" boolean;--> statement-breakpoint
ALTER TABLE "requests" ADD COLUMN "rerank_latency" integer;--> statement-breakpoint
ALTER TABLE "requests" ADD COLUMN "rerank_successful" boolean;--> statement-breakpoint
ALTER TABLE "requests" ADD COLUMN "chunks_before" integer;--> statement-breakpoint
ALTER TABLE "requests" ADD COLUMN "chunks_after" integer;