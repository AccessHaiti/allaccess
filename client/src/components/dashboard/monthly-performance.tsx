import { useQuery } from "@tanstack/react-query";
import { Calendar, TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import type { Entity } from "@shared/schema";

interface MonthlyPerformanceProps {
  entity: Entity;
}

interface PerformanceMetric {
  label: string;
  value: string;
  change: string;
  changeType: "positive" | "negative";
  icon: string;
}

export default function MonthlyPerformance({ entity }: MonthlyPerformanceProps) {
  const { data: trends, isLoading } = useQuery({
    queryKey: ["/api/analytics", entity, "trends"],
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

  if (!trends || trends.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-8 text-muted-foreground">
            No performance data available
          </div>
        </CardContent>
      </Card>
    );
  }

  // Get current month (latest) and previous month data
  const currentMonth = trends[trends.length - 1];
  const previousMonth = trends.length > 1 ? trends[trends.length - 2] : null;

  const calculateChange = (current: number, previous: number | null): { change: string, type: "positive" | "negative" } => {
    if (!previous) return { change: "N/A", type: "positive" };
    const percentChange = ((current - previous) / previous) * 100;
    return {
      change: `${percentChange > 0 ? '+' : ''}${percentChange.toFixed(1)}%`,
      type: percentChange >= 0 ? "positive" : "negative"
    };
  };

  const transactionChange = calculateChange(currentMonth.transactions, previousMonth?.transactions || null);
  const revenueChange = calculateChange(currentMonth.revenue, previousMonth?.revenue || null);
  const customerChange = calculateChange(currentMonth.uniqueCustomers, previousMonth?.uniqueCustomers || null);
  const avgTransactionChange = calculateChange(currentMonth.avgTransaction, previousMonth?.avgTransaction || null);

  const performanceMetrics: PerformanceMetric[] = [
    {
      label: "Transactions ce mois",
      value: formatNumber(currentMonth.transactions),
      change: `${transactionChange.change} vs mois dernier`,
      changeType: transactionChange.type,
      icon: "📊"
    },
    {
      label: "Revenus ce mois",
      value: `${formatCurrency(currentMonth.revenue)} USD`,
      change: `${revenueChange.change} vs mois dernier`,
      changeType: revenueChange.type,
      icon: "$"
    },
    {
      label: "Clients actifs ce mois",
      value: formatNumber(currentMonth.uniqueCustomers),
      change: `${customerChange.change} vs mois dernier`,
      changeType: customerChange.type,
      icon: "👥"
    },
    {
      label: "Moyenne Quotidienne",
      value: Math.round(currentMonth.transactions / 30).toString(),
      change: `${avgTransactionChange.change} vs mois dernier`,
      changeType: avgTransactionChange.type,
      icon: "🎯"
    }
  ];

  return (
    <Card data-testid="card-monthly-performance">
      <CardContent className="p-6">
        <div className="flex items-center space-x-2 mb-6">
          <Calendar className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-semibold text-foreground">Performance du Dernier Mois</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {performanceMetrics.map((metric, index) => (
            <div 
              key={index}
              className="bg-gray-50 rounded-lg p-4 border border-gray-100"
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