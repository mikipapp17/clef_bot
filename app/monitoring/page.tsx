import { MetricsGrid } from '@/components/monitoring/MetricsGrid';
import { TokenUsageChart } from '@/components/monitoring/TokenUsageChart';
import { LatencyChart } from '@/components/monitoring/LatencyChart';
import { EvaluationSummary } from '@/components/monitoring/EvaluationSummary';
import { SessionManagement } from '@/components/monitoring/SessionManagement';
import { getMetricsSummary, getTokenUsageOverTime, getLatencyDistribution, getRerankMetrics } from '@/lib/monitoring/aggregator';
import { db } from '@/lib/db';
import { evaluations } from '@/lib/db/schema/monitoring';
import { desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default async function MonitoringPage() {
  const summary = await getMetricsSummary();
  const tokenUsage = await getTokenUsageOverTime(50);
  const latencyData = await getLatencyDistribution();
  const rerankMetrics = await getRerankMetrics();

  const latestEvaluations = await db
    .select()
    .from(evaluations)
    .orderBy(desc(evaluations.timestamp))
    .limit(3);

  const ragEval = latestEvaluations.find(e => e.type === 'rag');
  const promptEval = latestEvaluations.find(e => e.type === 'prompt');
  const appEval = latestEvaluations.find(e => e.type === 'application');

  const ragResults = ragEval ? {
    total: ragEval.totalTests,
    passed: ragEval.passed,
    failed: ragEval.failed,
    metrics: {
      precision: parseFloat(ragEval.precision || '0'),
      recall: parseFloat(ragEval.recall || '0'),
      f1: parseFloat(ragEval.f1Score || '0'),
    },
  } : { total: 0, passed: 0, failed: 0 };

  const promptResults = promptEval ? {
    total: promptEval.totalTests,
    passed: promptEval.passed,
    failed: promptEval.failed,
    metrics: {
      correctness: parseFloat(promptEval.precision || '0'),
      relevance: parseFloat(promptEval.recall || '0'),
      'no hallucination': parseFloat(promptEval.f1Score || '0'),
    },
  } : { total: 0, passed: 0, failed: 0 };

  const appResults = appEval ? {
    total: appEval.totalTests,
    passed: appEval.passed,
    failed: appEval.failed,
    metrics: {
      completeness: parseFloat(appEval.precision || '0') * 5.0,
      accuracy: parseFloat(appEval.recall || '0') * 5.0,
      satisfaction: parseFloat(appEval.f1Score || '0') * 100.0,
    },
  } : { total: 0, passed: 0, failed: 0 };

  return (
    <div className="container mx-auto py-8 space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Back to Chat
        </Link>
      </div>

      <div>
        <h1 className="text-3xl font-bold">ClefBot Monitoring Dashboard</h1>
        <p className="text-muted-foreground">Real-time metrics and evaluation results</p>
      </div>

      <MetricsGrid
        totalRequests={summary.totalRequests}
        totalTokens={summary.totalTokens}
        totalCost={parseFloat(summary.totalCost?.toString() || '0')}
        avgLatency={summary.avgLatency}
        rerankUsagePercentage={rerankMetrics.usagePercentage}
        avgRerankLatency={rerankMetrics.avgRerankLatency}
        rerankSuccessRate={rerankMetrics.successRate}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <TokenUsageChart data={tokenUsage} />
        <LatencyChart data={latencyData} />
      </div>

      <div>
        <h2 className="text-2xl font-bold mb-4">Evaluation Results</h2>
        <EvaluationSummary
          ragResults={ragResults}
          promptResults={promptResults}
          appResults={appResults}
        />
      </div>

      <div>
        <h2 className="text-2xl font-bold mb-4">Session Management</h2>
        <SessionManagement />
      </div>
    </div>
  );
}
