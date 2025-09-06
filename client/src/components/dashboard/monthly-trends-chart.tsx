import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import { useIsMobile } from "@/hooks/use-media-query";
import type { Entity } from "@shared/schema";

interface MonthlyTrendsChartProps {
  entity: Entity;
}

export default function MonthlyTrendsChart({ entity }: MonthlyTrendsChartProps) {
  const [activeMetric, setActiveMetric] = useState<"transactions" | "revenue">("transactions");
  const isMobile = useIsMobile();
  
  const { data: trends, isLoading } = useQuery({
    queryKey: ["/api/analytics", entity, "trends"],
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse">
            <div className="h-6 bg-muted rounded mb-4"></div>
            <div className="h-80 bg-muted rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!trends) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-20 text-muted-foreground">
            Failed to load trends data
          </div>
        </CardContent>
      </Card>
    );
  }

  const formatMonth = (month: string) => {
    const date = new Date(month + "-01");
    return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  };

  // Filtrer les données selon la taille d'écran
  const filterDataForMobile = (data: any[]) => {
    if (!data?.length) return [];
    
    // Trier par date
    const sorted = [...data].sort((a, b) => new Date(a.month + '-01').getTime() - new Date(b.month + '-01').getTime());
    
    // Sur mobile : prendre les 12 derniers mois
    // Sur desktop : tout afficher
    return isMobile ? sorted.slice(-12) : sorted;
  };

  const chartData = filterDataForMobile(trends as any[])?.map((trend: any) => ({
    month: formatMonth(trend.month),
    transactions: trend.transactions,
    revenue: trend.revenue,
  })) || [];

  return (
    <Card data-testid="card-monthly-trends">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Monthly Trends</h3>
            <p className="text-sm text-muted-foreground">
              {isMobile ? 'Last 12 months - Mobile view' : 'Complete historical data'}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              size="sm"
              variant={activeMetric === "transactions" ? "default" : "outline"}
              onClick={() => setActiveMetric("transactions")}
              data-testid="button-toggle-transactions"
            >
              Transactions
            </Button>
            <Button
              size="sm"
              variant={activeMetric === "revenue" ? "default" : "outline"}
              onClick={() => setActiveMetric("revenue")}
              data-testid="button-toggle-revenue"
            >
              Revenue
            </Button>
          </div>
        </div>
        
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214.3 31.8% 91.4%)" />
              <XAxis 
                dataKey="month" 
                tick={{ fill: "hsl(215.4 16.3% 46.9%)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                angle={-45}
                textAnchor="end"
                height={60}
                interval={0}
              />
              <YAxis
                tick={{ fill: "hsl(215.4 16.3% 46.9%)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={60}
                tickFormatter={(value) => 
                  activeMetric === "revenue" ? formatCurrency(value, true) : formatNumber(value, true)
                }
              />
              <Tooltip
                formatter={(value: number) => [
                  activeMetric === "revenue" ? formatCurrency(value) : formatNumber(value),
                  activeMetric === "revenue" ? "Revenue" : "Transactions"
                ]}
                labelStyle={{ color: "hsl(222.2 84% 4.9%)" }}
                contentStyle={{ 
                  backgroundColor: "hsl(0 0% 100%)",
                  border: "1px solid hsl(214.3 31.8% 91.4%)",
                  borderRadius: "0.5rem"
                }}
              />
              <Line 
                type="monotone" 
                dataKey={activeMetric}
                stroke="hsl(220 70% 50%)" 
                strokeWidth={3}
                dot={{ fill: "hsl(220 70% 50%)", strokeWidth: 2, r: 5 }}
                activeDot={{ r: 8, stroke: "hsl(220 70% 50%)", strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
