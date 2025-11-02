import { NextResponse } from 'next/server';
import { getRerankMetrics, getRerankUsageOverTime } from '@/lib/monitoring/aggregator';

export async function GET() {
  try {
    const metrics = await getRerankMetrics();
    const usageOverTime = await getRerankUsageOverTime(50);

    return NextResponse.json({
      metrics,
      usageOverTime,
    });
  } catch (error) {
    console.error('[GET /api/monitoring/rerank] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch rerank metrics' },
      { status: 500 }
    );
  }
}
