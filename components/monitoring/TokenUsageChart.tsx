'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format } from 'date-fns';

interface TokenData {
  timestamp: Date;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export const TokenUsageChart = ({ data }: { data: TokenData[] }) => {
  const chartData = data.map(item => ({
    time: format(new Date(item.timestamp), 'HH:mm'),
    'Prompt Tokens': item.promptTokens,
    'Completion Tokens': item.completionTokens,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Token Usage Over Time</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="time" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="Prompt Tokens" stroke="#8884d8" />
            <Line type="monotone" dataKey="Completion Tokens" stroke="#82ca9d" />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};
