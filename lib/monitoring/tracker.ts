import { db } from "@/lib/db";
import { requests } from "@/lib/db/schema/monitoring";
import { nanoid } from "@/lib/utils";

export interface RequestMetrics {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  firstTokenLatency?: number;
  totalLatency: number;
  model: string;
  query: string;
  chunksRetrieved: number;
  sessionId?: string;
  rerankUsed?: boolean;
  rerankLatency?: number | null;
  rerankSuccessful?: boolean;
  chunksBefore?: number;
  chunksAfter?: number;
}

const PRICING = {
  "gemini-2.5-flash": {
    input: 0.075,
    output: 0.30,
  },
  "text-embedding-3-small": {
    input: 0.02,
  },
} as const;

export const calculateCost = (
  model: string,
  promptTokens: number,
  completionTokens: number
): number => {
  const modelKey = model as keyof typeof PRICING;
  const pricing = PRICING[modelKey] || PRICING["gemini-2.5-flash"];

  return (
    (promptTokens / 1000000) * pricing.input +
    (completionTokens / 1000000) * (pricing.output || 0)
  );
};

export const trackRequest = async (metrics: RequestMetrics) => {
  const cost = calculateCost(
    metrics.model,
    metrics.promptTokens,
    metrics.completionTokens
  );

  await db.insert(requests).values({
    id: nanoid(),
    timestamp: new Date(),
    promptTokens: metrics.promptTokens,
    completionTokens: metrics.completionTokens,
    totalTokens: metrics.totalTokens,
    firstTokenLatency: metrics.firstTokenLatency,
    totalLatency: metrics.totalLatency,
    model: metrics.model,
    cost: cost.toString(),
    query: metrics.query,
    chunksRetrieved: metrics.chunksRetrieved,
    sessionId: metrics.sessionId,
    rerankUsed: metrics.rerankUsed,
    rerankLatency: metrics.rerankLatency,
    rerankSuccessful: metrics.rerankSuccessful,
    chunksBefore: metrics.chunksBefore,
    chunksAfter: metrics.chunksAfter,
  });

  return cost;
};
