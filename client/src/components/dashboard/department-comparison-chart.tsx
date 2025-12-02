import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/formatters";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-media-query";
import type { Entity } from "@shared/schema";

interface DepartmentComparisonChartProps {
  entity: Entity;
  filters?: any;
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

export default function DepartmentComparisonChart({ entity, filters }: DepartmentComparisonChartProps) {
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  const queryParams = new URLSearchParams();
  if (filters?.vendeur) queryParams.set('vendeur', filters.vendeur);
  if (filters?.plan) queryParams.set('plan', filters.plan);
  if (filters?.departement) queryParams.set('departement', filters.departement);
  if (filters?.ville) queryParams.set('ville', filters.ville);
  if (filters?.periode) queryParams.set('periode', filters.periode);
  if (filters?.startDate) queryParams.set('startDate', filters.startDate);
  if (filters?.endDate) queryParams.set('endDate', filters.endDate);
  
  const queryString = queryParams.toString();
  const departmentTrendsUrl = `/api/analytics/${entity}/department-trends${queryString ? '?' + queryString : ''}`;
  
  const { data: departmentTrendsData, isLoading } = useQuery({
    queryKey: [departmentTrendsUrl, filters],
    queryFn: () => fetch(departmentTrendsUrl).then(res => res.json()),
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

  // Get the most recent year from the data
  const availableYears = Array.from(new Set(departmentTrendsData.map((item: any) => item.month.substring(0, 4))));
  const currentYear = Math.max(...availableYears.map(year => parseInt(year))).toString();
  
  // Filter data for current year only (12 months)
  const currentYearData = departmentTrendsData.filter((item: any) => item.month.startsWith(currentYear));
  
  // Transform data to have months as x-axis and departments as separate bars
  const monthsMap = new Map();
  currentYearData.forEach((item: any) => {
    // Format month to show only MM format for better display
    const monthDisplay = item.month.substring(5); // Get MM part
    if (!monthsMap.has(monthDisplay)) {
      monthsMap.set(monthDisplay, { month: monthDisplay });
    }
    monthsMap.get(monthDisplay)[item.department] = item.revenue;
  });

  let chartData = Array.from(monthsMap.values()).sort((a, b) => a.month.localeCompare(b.month));

  // Get unique departments and apply mobile filtering
  const allDepartments = Array.from(new Set(currentYearData.map((item: any) => item.department)));
  const displayDepartments = isMobile ? allDepartments.slice(0, 4) : allDepartments; // Top 4 departments on mobile

  return (
    <Card data-testid="card-department-comparison">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-foreground">States Comparison by Year</h3>
            <p className="text-sm text-muted-foreground">
              {isMobile ? `Top 4 states - Year ${currentYear}` : `All states - Year ${currentYear}`}
            </p>
          </div>
        </div>
        
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 80 }}>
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
                iconType="rect"
              />
              
              {displayDepartments.map((department, index) => (
                <Bar 
                  key={department}
                  dataKey={department} 
                  fill={departmentColors[index % departmentColors.length]}
                  radius={[2, 2, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}