import { useQuery } from "@tanstack/react-query";
import { Calendar, TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import type { Entity } from "@shared/schema";

interface MonthlyPerformanceProps {
  entity: Entity;
  filters?: any;
}

interface PerformanceMetric {
  label: string;
  value: string;
  change: string;
  changeType: "positive" | "negative";
  icon: string;
}

export default function MonthlyPerformance({ entity, filters }: MonthlyPerformanceProps) {
  const queryParams = new URLSearchParams();
  if (filters?.vendeur) queryParams.set('vendeur', filters.vendeur);
  if (filters?.plan) queryParams.set('plan', filters.plan);
  if (filters?.departement) queryParams.set('departement', filters.departement);
  if (filters?.ville) queryParams.set('ville', filters.ville);
  if (filters?.periode) queryParams.set('periode', filters.periode);
  if (filters?.startDate) queryParams.set('startDate', filters.startDate);
  if (filters?.endDate) queryParams.set('endDate', filters.endDate);
  
  const queryString = queryParams.toString();
  const mtdUrl = `/api/analytics/${entity}/mtd-performance${queryString ? '?' + queryString : ''}`;

  const { data: mtdData, isLoading, error } = useQuery({
    queryKey: [mtdUrl, filters],
    queryFn: async () => {
      const response = await fetch(mtdUrl);
      if (!response.ok) {
        throw new Error('Failed to fetch MTD data');
      }
      return await response.json();
    }
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse">
            <div className="h-6 bg-muted rounded mb-4"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-24 bg-muted rounded"></div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-8 text-red-500">
            Error loading MTD data: {(error as Error).message}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!mtdData) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-8 text-muted-foreground">
            No MTD performance data available
          </div>
        </CardContent>
      </Card>
    );
  }

  // Extract MTD data
  const { currentMTD, previousMTD, period } = mtdData as any;

  const calculateChange = (current: number, previous: number): { change: string, type: "positive" | "negative" } => {
    if (!previous || previous === 0) return { change: "N/A", type: "positive" };
    const percentChange = ((current - previous) / previous) * 100;
    return {
      change: `${percentChange > 0 ? '+' : ''}${percentChange.toFixed(1)}%`,
      type: percentChange >= 0 ? "positive" : "negative"
    };
  };

  const transactionChange = calculateChange(currentMTD.transactions, previousMTD.transactions);
  const revenueChange = calculateChange(currentMTD.revenue, previousMTD.revenue);
  const customerChange = calculateChange(currentMTD.customers, previousMTD.customers);
  
  // Calculate daily average for current MTD period
  const dailyAverage = Math.round(currentMTD.transactions / (period?.dayOfMonth || 1));
  const previousDailyAverage = Math.round(previousMTD.transactions / (period?.dayOfMonth || 1));
  const avgTransactionChange = calculateChange(dailyAverage, previousDailyAverage);

  const performanceMetrics: PerformanceMetric[] = [
    {
      label: "Transactions this month (MTD)",
      value: formatNumber(currentMTD.transactions),
      change: `${transactionChange.change} vs same period last month (${formatNumber(previousMTD.transactions)})`,
      changeType: transactionChange.type,
      icon: "📊"
    },
    {
      label: "Revenue this month (MTD)",
      value: `${formatCurrency(currentMTD.revenue)} USD`,
      change: `${revenueChange.change} vs same period last month (${formatCurrency(previousMTD.revenue)})`,
      changeType: revenueChange.type,
      icon: "$"
    },
    {
      label: "Active customers this month (MTD)",
      value: formatNumber(currentMTD.customers),
      change: `${customerChange.change} vs same period last month (${formatNumber(previousMTD.customers)})`,
      changeType: customerChange.type,
      icon: "👥"
    },
    {
      label: "Daily Average (MTD)",
      value: dailyAverage.toString(),
      change: `${avgTransactionChange.change} vs same period last month (${previousDailyAverage})`,
      changeType: avgTransactionChange.type,
      icon: "🎯"
    }
  ];

  return (
    <Card data-testid="card-monthly-performance">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-2">
            <Calendar className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="text-lg font-semibold text-foreground">Performance Month-to-Date</h3>
              <p className="text-xs text-muted-foreground">
                {period?.dayOfMonth ? `Day ${period.dayOfMonth} of month - Fair comparison` : 'MTD Comparison'}
              </p>
            </div>
          </div>
          <div className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded font-medium">
            MTD
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {performanceMetrics.map((metric, index) => (
            <div 
              key={index}
              className="bg-muted/30 rounded-lg p-4 border border-border/50"
              data-testid={`metric-${index}`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center space-x-2">
                  <span className="text-sm">{metric.icon}</span>
                  <p className="text-sm font-medium text-gray-600">{metric.label}</p>
                </div>
              </div>
              
              <p className="text-xl font-bold text-foreground mb-2">{metric.value}</p>
              
              <div className="flex items-center space-x-1">
                {metric.changeType === "positive" ? (
                  <TrendingUp className="w-3 h-3 text-green-600" />
                ) : (
                  <TrendingDown className="w-3 h-3 text-red-600" />
                )}
                <span className={`text-xs ${
                  metric.changeType === "positive" ? "text-green-600" : "text-red-600"
                }`}>
                  {metric.change}
                </span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}