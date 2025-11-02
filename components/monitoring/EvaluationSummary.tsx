import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, XCircle } from 'lucide-react';

interface EvalResults {
  total: number;
  passed: number;
  failed: number;
  metrics?: Record<string, number>;
}

const EvaluationCard = ({ title, results }: { title: string; results: EvalResults }) => {
  const passRate = results.total > 0 ? ((results.passed / results.total) * 100).toFixed(1) : '0.0';

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm">Pass Rate</span>
            <span className="text-2xl font-bold">{passRate}%</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span className="text-sm">{results.passed} passed</span>
            </div>
            <div className="flex items-center gap-1">
              <XCircle className="h-4 w-4 text-red-500" />
              <span className="text-sm">{results.failed} failed</span>
            </div>
          </div>
          {results.metrics && Object.keys(results.metrics).length > 0 && (
            <div className="pt-2 border-t space-y-1">
              {Object.entries(results.metrics).map(([key, value]) => {
                const isScoreOutOfFive = key === 'completeness' || key === 'accuracy';
                const displayValue = isScoreOutOfFive
                  ? `${value.toFixed(1)}/5.0`
                  : value < 1
                    ? `${(value * 100).toFixed(1)}%`
                    : `${value.toFixed(1)}%`;

                return (
                  <div key={key} className="flex justify-between text-sm">
                    <span className="text-muted-foreground capitalize">{key.replace('_', ' ')}</span>
                    <span className="font-medium">{displayValue}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

interface EvaluationSummaryProps {
  ragResults: EvalResults;
  promptResults: EvalResults;
  appResults: EvalResults;
}

export const EvaluationSummary = ({ ragResults, promptResults, appResults }: EvaluationSummaryProps) => (
  <div className="grid gap-4 md:grid-cols-3">
    <EvaluationCard title="RAG Level Evaluation" results={ragResults} />
    <EvaluationCard title="Prompt Level Evaluation" results={promptResults} />
    <EvaluationCard title="Application Level Evaluation" results={appResults} />
  </div>
);
