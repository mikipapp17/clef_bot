import { db } from "@/lib/db";
import { requests, evaluations } from "@/lib/db/schema/monitoring";
import { desc, sql } from "drizzle-orm";

export const getMetricsSummary = async () => {
  const result = await db
    .select({
      totalRequests: sql<number>`count(*)::int`,
      totalTokens: sql<number>`coalesce(sum(${requests.totalTokens}), 0)::int`,
      totalCost: sql<number>`coalesce(sum(cast(${requests.cost} as numeric)), 0)::numeric`,
      avgLatency: sql<number>`coalesce(avg(${requests.totalLatency}), 0)::int`,
      avgFirstToken: sql<number>`coalesce(avg(${requests.firstTokenLatency}), 0)::int`,
    })
    .from(requests);

  return result[0] || {
    totalRequests: 0,
    totalTokens: 0,
    totalCost: 0,
    avgLatency: 0,
    avgFirstToken: 0,
  };
};

export const getTokenUsageOverTime = async (limit: number = 100) => {
  return await db
    .select({
      timestamp: requests.timestamp,
      promptTokens: requests.promptTokens,
      completionTokens: requests.completionTokens,
      totalTokens: requests.totalTokens,
    })
    .from(requests)
    .orderBy(desc(requests.timestamp))
    .limit(limit);
};

export const getLatencyDistribution = async () => {
  return await db
    .select({
      totalLatency: requests.totalLatency,
      firstTokenLatency: requests.firstTokenLatency,
    })
    .from(requests)
    .orderBy(desc(requests.timestamp))
    .limit(500);
};

export const calculatePercentile = (data: number[], percentile: number): number => {
  if (data.length === 0) return 0;
  const sorted = [...data].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
};

export const getRerankMetrics = async () => {
  const result = await db
    .select({
      totalRequests: sql<number>`count(*)::int`,
      rerankUsedCount: sql<number>`count(*) filter (where ${requests.rerankUsed} = true)::int`,
      rerankSuccessCount: sql<number>`count(*) filter (where ${requests.rerankSuccessful} = true)::int`,
      avgRerankLatency: sql<number>`coalesce(avg(${requests.rerankLatency}) filter (where ${requests.rerankLatency} is not null), 0)::int`,
      avgChunksBefore: sql<number>`coalesce(avg(${requests.chunksBefore}) filter (where ${requests.chunksBefore} is not null), 0)::numeric`,
      avgChunksAfter: sql<number>`coalesce(avg(${requests.chunksAfter}) filter (where ${requests.chunksAfter} is not null), 0)::numeric`,
    })
    .from(requests);

  const data = result[0];
  const usagePercentage = data.totalRequests > 0
    ? (data.rerankUsedCount / data.totalRequests) * 100
    : 0;
  const successRate = data.rerankUsedCount > 0
    ? (data.rerankSuccessCount / data.rerankUsedCount) * 100
    : 0;

  return {
    totalRequests: data.totalRequests,
    rerankUsedCount: data.rerankUsedCount,
    rerankSuccessCount: data.rerankSuccessCount,
    usagePercentage: Math.round(usagePercentage * 10) / 10,
    successRate: Math.round(successRate * 10) / 10,
    avgRerankLatency: data.avgRerankLatency,
    avgChunksBefore: Math.round(parseFloat(data.avgChunksBefore.toString()) * 10) / 10,
    avgChunksAfter: Math.round(parseFloat(data.avgChunksAfter.toString()) * 10) / 10,
  };
};

export const getRerankUsageOverTime = async (limit: number = 100) => {
  return await db
    .select({
      timestamp: requests.timestamp,
      rerankUsed: requests.rerankUsed,
      rerankLatency: requests.rerankLatency,
      rerankSuccessful: requests.rerankSuccessful,
    })
    .from(requests)
    .orderBy(desc(requests.timestamp))
    .limit(limit);
};
