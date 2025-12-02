import { useQuery } from "@tanstack/react-query";
import { ComposedChart, Bar, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { TrendingUp, Calendar, Award, BarChart3 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { Entity } from "@shared/schema";

interface RevenueGrowthProps {
  entity: Entity;
  filters?: any;
}

interface ChartData {
  month: string;
  monthLabel: string;
  transactions: number;
  revenue: number;
  customers: number;
}

export default function RevenueGrowth({ entity, filters }: RevenueGrowthProps) {
  // Build query parameters for filters
  const queryParams = new URLSearchParams();
  if (filters?.vendeur) queryParams.set('vendeur', filters.vendeur);
  if (filters?.plan) queryParams.set('plan', filters.plan);
  if (filters?.departement) queryParams.set('departement', filters.departement);
  if (filters?.ville) queryParams.set('ville', filters.ville);
  if (filters?.periode) queryParams.set('periode', filters.periode);
  if (filters?.startDate) queryParams.set('startDate', filters.startDate);
  if (filters?.endDate) queryParams.set('endDate', filters.endDate);
  
  const queryString = queryParams.toString();
  const metricsUrl = `/api/analytics/${entity}/metrics${queryString ? '?' + queryString : ''}`;
  const trendsUrl = `/api/analytics/${entity}/trends${queryString ? '?' + queryString : ''}`;

  const { data: trends, isLoading: trendsLoading } = useQuery({
    queryKey: [trendsUrl, filters],
    queryFn: () => fetch(trendsUrl).then(res => res.json()),
  });

  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: [metricsUrl, filters],
    queryFn: () => fetch(metricsUrl).then(res => res.json()),
  });

  const isLoading = trendsLoading || metricsLoading;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse">
            <div className="flex items-center justify-between mb-6">
              <div>
                <div className="h-6 bg-muted rounded w-48 mb-2"></div>
                <div className="h-4 bg-muted rounded w-64"></div>
              </div>
              <div className="h-8 bg-muted rounded w-32"></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-24 bg-muted rounded"></div>
              ))}
            </div>
            <div className="h-64 sm:h-96 bg-muted rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!trends || !metrics || !Array.isArray(trends) || trends.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-8 text-muted-foreground">
            No revenue growth data available
          </div>
        </CardContent>
      </Card>
    );
  }

  // Type guard and data extraction - filter out 2022 data first
  const allTrendsArray = Array.isArray(trends) ? trends : [];
  const trendsArray = allTrendsArray.filter(data => !data.month.startsWith('2022')); // Remove 2022 data
  const metricsData = metrics as any;

  // Calculate growth metrics using filtered data
  const firstMonth = trendsArray[0];
  const lastMonth = trendsArray[trendsArray.length - 1];
  const totalGrowth = firstMonth && lastMonth 
    ? ((lastMonth.revenue - firstMonth.revenue) / firstMonth.revenue * 100)
    : 0;

  // Calculate monthly average growth
  let totalMonthlyGrowth = 0;
  let validMonths = 0;
  for (let i = 1; i < trendsArray.length; i++) {
    const current = trendsArray[i];
    const previous = trendsArray[i - 1];
    if (current && previous && previous.revenue > 0) {
      totalMonthlyGrowth += (current.revenue - previous.revenue) / previous.revenue * 100;
      validMonths++;
    }
  }
  const monthlyAvgGrowth = validMonths > 0 ? totalMonthlyGrowth / validMonths : 0;

  // Find peak performance month using filtered data
  const peakMonth = trendsArray.length > 0 ? trendsArray.reduce((peak, month) => 
    month.revenue > peak.revenue ? month : peak, trendsArray[0]
  ) : null;

  // Format chart data using already filtered data
  const chartData: ChartData[] = trendsArray
    .map((trend: any) => {
      // Parse the month string (e.g., '2024-01' -> January 2024)
      const [year, monthNum] = trend.month.split('-');
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                         'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthLabel = `${monthNames[parseInt(monthNum) - 1]} ${year.slice(-2)}`;
      
      return {
        month: trend.month,
        monthLabel: monthLabel,
        transactions: trend.transactions, // Exact figures
        revenue: trend.revenue, // Exact figures
        customers: trend.uniqueCustomers || trend.customers // Exact figures
      };
    });

  return (
    <Card data-testid="card-revenue-growth">
      <CardContent className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <TrendingUp className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="text-lg font-semibold text-foreground">Revenue & Growth</h3>
              <p className="text-sm text-muted-foreground">
                Temporal trend analysis | {trendsArray.length} months of data
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-xs bg-gray-100 px-2 py-1 rounded">{trendsArray.length} months</span>
            <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded font-medium">
              +{totalGrowth.toFixed(1)}% total growth
            </span>
          </div>
        </div>

        {/* KPI Cards - Hidden per user request */}
        {false && (
          <div className="grid grid-cols-4 gap-4 mb-6">
            <div className="text-center p-4 bg-green-50 rounded-lg" data-testid="kpi-growth-total">
              <div className="text-2xl font-bold text-green-600 mb-1">+{totalGrowth.toFixed(1)}%</div>
              <div className="text-sm font-medium text-green-700 mb-1">Total Growth</div>
              <div className="text-xs text-muted-foreground">Over 32 months</div>
            </div>

            <div className="text-center p-4 bg-blue-50 rounded-lg" data-testid="kpi-growth-monthly">
              <div className="text-2xl font-bold text-blue-600 mb-1">+{monthlyAvgGrowth.toFixed(1)}%</div>
              <div className="text-sm font-medium text-blue-700 mb-1">Average Monthly Growth</div>
              <div className="text-xs text-muted-foreground">Per month on average</div>
            </div>

            <div className="text-center p-4 bg-purple-50 rounded-lg" data-testid="kpi-peak-month">
              <div className="text-2xl font-bold text-purple-600 mb-1">
                {new Date(peakMonth.month + '-01').toLocaleDateString('en-US', { 
                  month: 'short', 
                  year: 'numeric' 
                })}
              </div>
              <div className="text-sm font-medium text-purple-700 mb-1">Performance Peak</div>
              <div className="text-xs text-muted-foreground">{peakMonth ? formatCurrency(peakMonth.revenue) : 'N/A'}</div>
            </div>

            <div className="text-center p-4 bg-orange-50 rounded-lg" data-testid="kpi-analysis-period">
              <div className="text-2xl font-bold text-orange-600 mb-1">{trendsArray.length} months</div>
              <div className="text-sm font-medium text-orange-700 mb-1">Analysis Period</div>
              <div className="text-xs text-muted-foreground">
                {firstMonth && lastMonth ? `${new Date(firstMonth.month + '-01').toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} - ${new Date(lastMonth.month + '-01').toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}` : 'N/A'}
              </div>
            </div>
          </div>
        )}

        {/* Section Title */}
        <div className="flex items-center space-x-2 mb-4">
          <BarChart3 className="w-4 h-4 text-foreground" />
          <h4 className="font-semibold text-foreground">Monthly Evolution: Transactions, Customers & Revenue</h4>
          <span className="text-sm text-muted-foreground">
            Total number of transactions, customers, and revenue by month
          </span>
        </div>

        {/* Combined Chart */}
        <div className="h-96" data-testid="revenue-growth-chart">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
              <XAxis 
                dataKey="monthLabel"
                tick={{ fill: "hsl(215.4 16.3% 46.9%)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis 
                yAxisId="left"
                tick={{ fill: "hsl(215.4 16.3% 46.9%)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                label={{ value: 'Revenue ($) & Customers', angle: -90, position: 'insideLeft' }}
              />
              <YAxis 
                yAxisId="right"
                orientation="right"
                tick={{ fill: "hsl(215.4 16.3% 46.9%)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                label={{ value: 'Transactions', angle: 90, position: 'insideRight' }}
              />
              <Tooltip 
                formatter={(value, name) => {
                  if (name === 'Total Transactions') return [`${formatNumber(Number(value))} transactions`, name];
                  if (name === 'Total Revenue') return [`${formatCurrency(Number(value))}`, name];
                  if (name === 'Total Customers') return [`${formatNumber(Number(value))} customers`, name];
                  return [value, name];
                }}
                labelFormatter={(label) => `Month: ${label}`}
                contentStyle={{ 
                  backgroundColor: 'white', 
                  border: '1px solid #e5e7eb',
                  borderRadius: '6px'
                }}
              />
              <Legend 
                wrapperStyle={{ paddingTop: '20px' }}
                formatter={(value) => value}
              />
              <Bar 
                yAxisId="right"
                dataKey="transactions" 
                fill="hsl(142 76% 36%)" 
                fillOpacity={0.8}
                radius={[2, 2, 0, 0]}
                name="Total Transactions"
              />
              <Line 
                yAxisId="left"
                type="monotone" 
                dataKey="revenue" 
                stroke="hsl(220 70% 50%)" 
                strokeWidth={3}
                dot={{ fill: "hsl(220 70% 50%)", strokeWidth: 2, r: 4 }}
                name="Total Revenue"
              />
              <Line 
                yAxisId="left"
                type="monotone" 
                dataKey="customers" 
                stroke="hsl(45 93% 47%)" 
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={{ fill: "hsl(45 93% 47%)", strokeWidth: 2, r: 3 }}
                name="Total Customers"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}