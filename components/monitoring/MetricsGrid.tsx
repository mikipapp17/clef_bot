import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Activity, Coins, DollarSign, Clock, RefreshCw, Zap, CheckCircle2 } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
}

const MetricCard = ({ title, value, icon }: MetricCardProps) => (
  <Card>
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium">{title}</CardTitle>
      {icon}
    </CardHeader>
    <CardContent>
      <div className="text-2xl font-bold">{value}</div>
    </CardContent>
  </Card>
);

interface MetricsGridProps {
  totalRequests: number;
  totalTokens: number;
  totalCost: number;
  avgLatency: number;
  rerankUsagePercentage?: number;
  avgRerankLatency?: number;
  rerankSuccessRate?: number;
}

export const MetricsGrid = ({
  totalRequests,
  totalTokens,
  totalCost,
  avgLatency,
  rerankUsagePercentage,
  avgRerankLatency,
  rerankSuccessRate,
}: MetricsGridProps) => (
  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
    <MetricCard
      title="Total Requests"
      value={totalRequests.toLocaleString()}
      icon={<Activity className="h-4 w-4 text-muted-foreground" />}
    />
    <MetricCard
      title="Total Tokens"
      value={totalTokens.toLocaleString()}
      icon={<Coins className="h-4 w-4 text-muted-foreground" />}
    />
    <MetricCard
      title="Total Cost"
      value={`$${totalCost.toFixed(8)}`}
      icon={<DollarSign className="h-4 w-4 text-muted-foreground" />}
    />
    <MetricCard
      title="Avg Latency"
      value={`${Math.round(avgLatency)}ms`}
      icon={<Clock className="h-4 w-4 text-muted-foreground" />}
    />
    {rerankUsagePercentage !== undefined && (
      <MetricCard
        title="Rerank Usage"
        value={`${rerankUsagePercentage.toFixed(1)}%`}
        icon={<RefreshCw className="h-4 w-4 text-blue-500" />}
      />
    )}
    {avgRerankLatency !== undefined && avgRerankLatency > 0 && (
      <MetricCard
        title="Avg Rerank Latency"
        value={`${Math.round(avgRerankLatency)}ms`}
        icon={<Zap className="h-4 w-4 text-yellow-500" />}
      />
    )}
    {rerankSuccessRate !== undefined && (
      <MetricCard
        title="Rerank Success Rate"
        value={`${rerankSuccessRate.toFixed(1)}%`}
        icon={<CheckCircle2 className="h-4 w-4 text-green-500" />}
      />
    )}
  </div>
);
