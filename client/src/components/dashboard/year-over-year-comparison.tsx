import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from "recharts";
import { TrendingUp, Users, DollarSign } from "lucide-react";

interface YoYData {
  year: number;
  brand: string;
  totalSubscribers: number;
  activeSubscribers: number;
  totalBilling: number;
  arpu: number;
}

export function YearOverYearComparison() {
  const { data: yoyData, isLoading } = useQuery<YoYData[]>({
    queryKey: ['/api/analytics/revenue/year-over-year'],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Year-over-Year Comparison</CardTitle>
          <CardDescription>Loading yearly trends...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-96 flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!yoyData || yoyData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Year-over-Year Comparison</CardTitle>
          <CardDescription>No data available</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  // Group by year and aggregate
  const yearlyTotals = yoyData.reduce((acc, item) => {
    const existing = acc.find(x => x.year === item.year);
    if (existing) {
      existing.totalBilling += item.totalBilling;
      existing.totalSubscribers += item.totalSubscribers;
      existing.activeSubscribers += item.activeSubscribers;
    } else {
      acc.push({
        year: item.year,
        totalBilling: item.totalBilling,
        totalSubscribers: item.totalSubscribers,
        activeSubscribers: item.activeSubscribers,
      });
    }
    return acc;
  }, [] as Array<{year: number; totalBilling: number; totalSubscribers: number; activeSubscribers: number}>);

  yearlyTotals.sort((a, b) => a.year - b.year);

  // Calculate year-over-year growth
  const yoyGrowth = yearlyTotals.map((item, idx) => {
    if (idx === 0) return { ...item, billingGrowth: 0, subscriberGrowth: 0, arpu: item.totalBilling / item.totalSubscribers };
    const prev = yearlyTotals[idx - 1];
    return {
      ...item,
      billingGrowth: prev.totalBilling > 0 ? ((item.totalBilling - prev.totalBilling) / prev.totalBilling) * 100 : 0,
      subscriberGrowth: prev.totalSubscribers > 0 ? ((item.totalSubscribers - prev.totalSubscribers) / prev.totalSubscribers) * 100 : 0,
      arpu: item.totalBilling / item.totalSubscribers,
    };
  });

  const formatCurrency = (value: number) => {
    if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `$${(value / 1000).toFixed(1)}K`;
    return `$${value.toFixed(0)}`;
  };

  const formatNumber = (value: number) => {
    if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
    return value.toFixed(0);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Year-over-Year Comparison (2020-2025)
          </CardTitle>
          <CardDescription>Annual billing, subscribers, and ARPU trends across all entities</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yoyGrowth}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="year" 
                  tick={{ fontSize: 12 }}
                />
                <YAxis 
                  yAxisId="left"
                  tick={{ fontSize: 12 }}
                  tickFormatter={formatCurrency}
                />
                <YAxis 
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 12 }}
                  tickFormatter={formatNumber}
                />
                <Tooltip 
                  formatter={(value: number, name: string) => {
                    if (name === 'Total Billing') return [formatCurrency(value), name];
                    if (name === 'Total Subscribers' || name === 'Active Subscribers') return [formatNumber(value), name];
                    return [value, name];
                  }}
                />
                <Legend />
                <Bar yAxisId="left" dataKey="totalBilling" fill="#3b82f6" name="Total Billing" />
                <Bar yAxisId="right" dataKey="totalSubscribers" fill="#10b981" name="Total Subscribers" />
                <Bar yAxisId="right" dataKey="activeSubscribers" fill="#8b5cf6" name="Active Subscribers" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            ARPU Evolution
          </CardTitle>
          <CardDescription>Average Revenue Per User by year</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={yoyGrowth}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="year" />
                <YAxis tickFormatter={(val) => `$${val.toFixed(0)}`} />
                <Tooltip formatter={(value: number) => [`$${value.toFixed(2)}`, 'ARPU']} />
                <Legend />
                <Line type="monotone" dataKey="arpu" stroke="#f59e0b" strokeWidth={2} name="ARPU" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {yoyGrowth.slice(-2).map((item) => (
          <Card key={item.year} data-testid={`card-yoy-${item.year}`}>
            <CardHeader>
              <CardTitle>{item.year} Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="text-sm text-muted-foreground">Total Billing</div>
                  <div className="text-2xl font-bold" data-testid={`text-billing-${item.year}`}>
                    {formatCurrency(item.totalBilling)}
                  </div>
                  {item.billingGrowth !== 0 && (
                    <div className={`text-sm ${item.billingGrowth > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {item.billingGrowth > 0 ? '↑' : '↓'} {Math.abs(item.billingGrowth).toFixed(1)}% YoY
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Total Subscribers</div>
                  <div className="text-2xl font-bold" data-testid={`text-subscribers-${item.year}`}>
                    {item.totalSubscribers.toLocaleString('en-US')}
                  </div>
                  {item.subscriberGrowth !== 0 && (
                    <div className={`text-sm ${item.subscriberGrowth > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {item.subscriberGrowth > 0 ? '↑' : '↓'} {Math.abs(item.subscriberGrowth).toFixed(1)}% YoY
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">ARPU</div>
                  <div className="text-2xl font-bold" data-testid={`text-arpu-${item.year}`}>
                    ${item.arpu.toFixed(2)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
