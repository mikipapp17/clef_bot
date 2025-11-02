import { sql } from "drizzle-orm";
import { pgTable, varchar, text, integer, timestamp, decimal, boolean } from "drizzle-orm/pg-core";
import { nanoid } from "@/lib/utils";

export const requests = pgTable("requests", {
  id: varchar("id", { length: 191 })
    .primaryKey()
    .$defaultFn(() => nanoid()),
  timestamp: timestamp("timestamp")
    .notNull()
    .default(sql`now()`),

  promptTokens: integer("prompt_tokens").notNull(),
  completionTokens: integer("completion_tokens").notNull(),
  totalTokens: integer("total_tokens").notNull(),

  firstTokenLatency: integer("first_token_latency"),
  totalLatency: integer("total_latency").notNull(),

  model: varchar("model", { length: 100 }).notNull(),
  cost: decimal("cost", { precision: 15, scale: 10 }).notNull(),

  query: text("query"),
  chunksRetrieved: integer("chunks_retrieved"),

  rerankUsed: boolean("rerank_used"),
  rerankLatency: integer("rerank_latency"),
  rerankSuccessful: boolean("rerank_successful"),
  chunksBefore: integer("chunks_before"),
  chunksAfter: integer("chunks_after"),

  sessionId: varchar("session_id", { length: 191 }),
});

export const evaluations = pgTable("evaluations", {
  id: varchar("id", { length: 191 })
    .primaryKey()
    .$defaultFn(() => nanoid()),
  type: varchar("type", { length: 50 }).notNull(),
  timestamp: timestamp("timestamp")
    .notNull()
    .default(sql`now()`),

  totalTests: integer("total_tests").notNull(),
  passed: integer("passed").notNull(),
  failed: integer("failed").notNull(),

  precision: decimal("precision", { precision: 5, scale: 4 }),
  recall: decimal("recall", { precision: 5, scale: 4 }),
  f1Score: decimal("f1_score", { precision: 5, scale: 4 }),

  resultsJson: text("results_json").notNull(),
});

export const sessions = pgTable("sessions", {
  id: varchar("id", { length: 191 })
    .primaryKey()
    .$defaultFn(() => nanoid()),
  createdAt: timestamp("created_at")
    .notNull()
    .default(sql`now()`),
  updatedAt: timestamp("updated_at")
    .notNull()
    .default(sql`now()`),

  messageCount: integer("message_count").notNull().default(0),
  totalTokens: integer("total_tokens").notNull().default(0),
  totalCost: decimal("total_cost", { precision: 15, scale: 10 }).notNull().default("0"),

  metadata: text("metadata"),
});

export const messages = pgTable("messages", {
  id: varchar("id", { length: 191 })
    .primaryKey()
    .$defaultFn(() => nanoid()),
  sessionId: varchar("session_id", { length: 191 }).notNull(),
  timestamp: timestamp("timestamp")
    .notNull()
    .default(sql`now()`),

  role: varchar("role", { length: 20 }).notNull(),
  content: text("content").notNull(),

  promptTokens: integer("prompt_tokens"),
  completionTokens: integer("completion_tokens"),
  totalTokens: integer("total_tokens"),
});
