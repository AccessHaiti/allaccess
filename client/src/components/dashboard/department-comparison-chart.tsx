import { useQuery } from "@tanstack/react-query";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/formatters";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-media-query";
import type { Entity } from "@shared/schema";

interface DepartmentComparisonChartProps {
  entity: Entity;
}

// Color palette for different departments
const departmentColors = [
  "hsl(142 76% 36%)", // Green - Ouest
  "hsl(217 91% 60%)", // Blue - Nord
  "hsl(262 83% 58%)", // Purple - Artibonite  
  "hsl(47 96% 53%)",  // Yellow - Sud
  "hsl(0 72% 51%)",   // Red - Sud-Est
  "hsl(24 87% 56%)",  // Orange - Nord-Est
  "hsl(173 58% 39%)", // Teal - Centre
  "hsl(321 44% 52%)", // Pink - Grand'Anse
];

export default function DepartmentComparisonChart({ entity }: DepartmentComparisonChartProps) {
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  const { data: departmentTrendsData, isLoading } = useQuery({
    queryKey: ["/api/analytics", entity, "department-trends"],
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

  if (!departmentTrendsData || !Array.isArray(departmentTrendsData)) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-20 text-muted-foreground">
            Failed to load department comparison data
          </div>
        </CardContent>
      </Card>
    );
  }

  // Transform data to have months as x-axis and departments as separate lines
  const monthsMap = new Map();
  departmentTrendsData.forEach((item: any) => {
    if (!monthsMap.has(item.month)) {
      monthsMap.set(item.month, { month: item.month });
    }
    monthsMap.get(item.month)[item.department] = item.revenue;
  });

  let chartData = Array.from(monthsMap.values()).sort((a, b) => a.month.localeCompare(b.month));

  // Get unique departments and apply mobile filtering
  const allDepartments = Array.from(new Set(departmentTrendsData.map((item: any) => item.department)));
  const displayDepartments = isMobile ? allDepartments.slice(0, 4) : allDepartments; // Top 4 departments on mobile

  // Filter chart data for mobile (last 12 months)
  if (isMobile && chartData.length > 12) {
    chartData = chartData.slice(-12);
  }

  return (
    <Card data-testid="card-department-comparison">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Comparaison des États sur l'Année</h3>
            <p className="text-sm text-muted-foreground">
              {isMobile ? 'Top 4 états - 12 derniers mois' : 'Tous les états - Données complètes'}
            </p>
          </div>
        </div>
        
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 80 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214.3 31.8% 91.4%)" />
              <XAxis 
                dataKey="month"
                tick={{ fill: "hsl(215.4 16.3% 46.9%)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis
                tick={{ fill: "hsl(215.4 16.3% 46.9%)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={80}
                tickFormatter={(value) => formatCurrency(value, true)}
              />
              <Tooltip
                formatter={(value: number, name: string) => [
                  formatCurrency(value), 
                  name
                ]}
                labelStyle={{ color: "hsl(222.2 84% 4.9%)" }}
                contentStyle={{ 
                  backgroundColor: "hsl(0 0% 100%)",
                  border: "1px solid hsl(214.3 31.8% 91.4%)",
                  borderRadius: "0.5rem"
                }}
              />
              <Legend 
                wrapperStyle={{ paddingTop: "20px" }}
                iconType="line"
              />
              
              {displayDepartments.map((department, index) => (
                <Line 
                  key={department}
                  type="monotone" 
                  dataKey={department} 
                  stroke={departmentColors[index % departmentColors.length]}
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}