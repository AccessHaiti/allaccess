import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { TrendingUp } from "lucide-react";

interface TrendRow {
  month: string;
  brand: string;
  revenue: number;
  subscribers: number;
  transactions: number;
}

const BRAND_COLORS: Record<string, string> = {
  AH: "#8b5cf6",
  HN: "#3b82f6",
  TH: "#10b981",
};

export function BillingTrendsChart() {
  const { data: trends, isLoading } = useQuery<TrendRow[]>({
    queryKey: ['/api/analytics/revenue/trends'],
  });

  const formatCurrency = (value: number) => {
    if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `$${(value / 1000).toFixed(0)}K`;
    return `$${value.toFixed(0)}`;
  };

  const pivotData = (data: TrendRow[]) => {
    const monthMap = new Map<string, Record<string, number>>();
    data.forEach(row => {
      const existing = monthMap.get(row.month) || { month: 0 };
      (existing as any).month = row.month;
      (existing as any)[`${row.brand}_revenue`] = (existing as any)[`${row.brand}_revenue`] || 0;
      (existing as any)[`${row.brand}_revenue`] += row.revenue;
      (existing as any).total = ((existing as any).total || 0) + row.revenue;
      monthMap.set(row.month, existing);
    });
    return Array.from(monthMap.values()).sort((a: any, b: any) => a.month.localeCompare(b.month));
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Monthly Billing Trends
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-80 flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const chartData = trends ? pivotData(trends) : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          Monthly Billing Trends by Entity
        </CardTitle>
        <CardDescription>Subscription billing over the last 12 months (USD)</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 12 }}
                angle={-45}
                textAnchor="end"
                height={60}
              />
              <YAxis tickFormatter={formatCurrency} />
              <Tooltip
                formatter={(value: number, name: string) => {
                  const label = name.replace('_revenue', '');
                  return [formatCurrency(value), label];
                }}
                labelFormatter={(label) => `Month: ${label}`}
              />
              <Legend formatter={(value) => value.replace('_revenue', '')} />
              {Object.entries(BRAND_COLORS).map(([brand, color]) => (
                <Line
                  key={brand}
                  type="monotone"
                  dataKey={`${brand}_revenue`}
                  stroke={color}
                  name={`${brand}_revenue`}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                />
              ))}
              <Line
                type="monotone"
                dataKey="total"
                stroke="#f59e0b"
                name="Total"
                strokeWidth={3}
                strokeDasharray="5 5"
                dot={{ r: 3 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
