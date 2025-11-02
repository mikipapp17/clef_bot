'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface LatencyData {
  totalLatency: number;
  firstTokenLatency: number | null;
}

const calculatePercentile = (arr: number[], percentile: number): number => {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
};

export const LatencyChart = ({ data }: { data: LatencyData[] }) => {
  const latencies = data.map(d => d.totalLatency).filter(Boolean);

  const p50 = calculatePercentile(latencies, 50);
  const p95 = calculatePercentile(latencies, 95);
  const p99 = calculatePercentile(latencies, 99);
  const avg = latencies.length > 0
    ? latencies.reduce((a, b) => a + b, 0) / latencies.length
    : 0;

  const buckets = [
    { range: '0-500ms', count: latencies.filter(l => l < 500).length },
    { range: '500-1000ms', count: latencies.filter(l => l >= 500 && l < 1000).length },
    { range: '1000-2000ms', count: latencies.filter(l => l >= 1000 && l < 2000).length },
    { range: '2000ms+', count: latencies.filter(l => l >= 2000).length },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Latency Distribution</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-4 gap-4 mb-4">
          <div className="text-center">
            <div className="text-sm text-muted-foreground">P50</div>
            <div className="text-2xl font-bold">{Math.round(p50)}ms</div>
          </div>
          <div className="text-center">
            <div className="text-sm text-muted-foreground">P95</div>
            <div className="text-2xl font-bold">{Math.round(p95)}ms</div>
          </div>
          <div className="text-center">
            <div className="text-sm text-muted-foreground">P99</div>
            <div className="text-2xl font-bold">{Math.round(p99)}ms</div>
          </div>
          <div className="text-center">
            <div className="text-sm text-muted-foreground">Avg</div>
            <div className="text-2xl font-bold">{Math.round(avg)}ms</div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={buckets}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="range" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="count" fill="#8884d8" />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};
