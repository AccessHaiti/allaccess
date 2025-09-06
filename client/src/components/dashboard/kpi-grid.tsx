import { useQuery } from "@tanstack/react-query";
import { Activity, DollarSign, Users, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import type { Entity } from "@shared/schema";

interface KPIGridProps {
  entity: Entity;
}

export default function KPIGrid({ entity }: KPIGridProps) {
  const { data: metrics, isLoading } = useQuery({
    queryKey: ["/api/analytics", entity, "metrics"],
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="h-20 bg-muted rounded"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Failed to load metrics data
      </div>
    );
  }

  const metricsData = metrics as any;
  
  const kpiCards = [
    {
      title: "Total Transactions",
      value: formatNumber(metricsData?.totalTransactions || 0),
      change: "+12.5% from last month",
      changeType: "positive" as const,
      icon: Activity,
      iconBg: "bg-blue-100",
      iconColor: "text-blue-600",
      testId: "metric-transactions",
    },
    {
      title: "Total Revenue",
      value: formatCurrency(metricsData?.totalRevenue || 0),
      change: "+8.3% from last month",
      changeType: "positive" as const,
      icon: DollarSign,
      iconBg: "bg-green-100",
      iconColor: "text-green-600",
      testId: "metric-revenue",
    },
    {
      title: "Unique Customers",
      value: formatNumber(metricsData?.uniqueCustomers || 0),
      change: "+15.2% from last month",
      changeType: "positive" as const,
      icon: Users,
      iconBg: "bg-purple-100",
      iconColor: "text-purple-600",
      testId: "metric-customers",
    },
    {
      title: "ARPU",
      value: formatCurrency(metricsData?.arpu || 0),
      change: "-2.1% from last month",
      changeType: "negative" as const,
      icon: TrendingUp,
      iconBg: "bg-orange-100",
      iconColor: "text-orange-600",
      testId: "metric-arpu",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {kpiCards.map((card) => {
        const Icon = card.icon;
        return (
          <Card 
            key={card.title} 
            className="transition-all duration-200 hover:shadow-lg hover:-translate-y-1"
            data-testid={card.testId}
          >
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{card.title}</p>
                  <p className="text-2xl font-bold text-foreground mt-2">{card.value}</p>
                  <p className={`text-sm mt-1 ${card.changeType === 'positive' ? 'text-green-600' : 'text-red-600'}`}>
                    <span className="inline-flex items-center">
                      <TrendingUp className={`w-3 h-3 mr-1 ${card.changeType === 'negative' ? 'rotate-180' : ''}`} />
                      {card.change}
                    </span>
                  </p>
                </div>
                <div className={`${card.iconBg} p-3 rounded-full`}>
                  <Icon className={`w-6 h-6 ${card.iconColor}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
