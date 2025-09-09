import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/formatters";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-media-query";
import type { Entity } from "@shared/schema";

interface CityComparisonChartProps {
  entity: Entity;
}

// Color palette for different cities
const cityColors = [
  "hsl(142 76% 36%)", // Green
  "hsl(217 91% 60%)", // Blue  
  "hsl(262 83% 58%)", // Purple
  "hsl(47 96% 53%)",  // Yellow
  "hsl(0 72% 51%)",   // Red
  "hsl(24 87% 56%)",  // Orange
  "hsl(173 58% 39%)", // Teal
  "hsl(321 44% 52%)", // Pink
];

export default function CityComparisonChart({ entity }: CityComparisonChartProps) {
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  const { data: cityTrendsData, isLoading } = useQuery({
    queryKey: ["/api/analytics", entity, "city-trends"],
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

  if (!cityTrendsData || !Array.isArray(cityTrendsData)) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-20 text-muted-foreground">
            Failed to load city comparison data
          </div>
        </CardContent>
      </Card>
    );
  }

  // Get the most recent year from the data
  const availableYears = Array.from(new Set(cityTrendsData.map((item: any) => item.month.substring(0, 4))));
  const currentYear = Math.max(...availableYears.map(year => parseInt(year))).toString();
  
  // Filter data for current year only (12 months)
  const currentYearData = cityTrendsData.filter((item: any) => item.month.startsWith(currentYear));
  
  // Transform data to have months as x-axis and cities as separate bars
  const monthsMap = new Map();
  currentYearData.forEach((item: any) => {
    // Format month to show only MM format for better display
    const monthDisplay = item.month.substring(5); // Get MM part
    if (!monthsMap.has(monthDisplay)) {
      monthsMap.set(monthDisplay, { month: monthDisplay });
    }
    monthsMap.get(monthDisplay)[item.city] = item.revenue;
  });

  let chartData = Array.from(monthsMap.values()).sort((a, b) => a.month.localeCompare(b.month));

  // Get unique cities and apply mobile filtering
  const allCities = Array.from(new Set(currentYearData.map((item: any) => item.city)));
  const displayCities = isMobile ? allCities.slice(0, 5) : allCities; // Top 5 cities on mobile

  return (
    <Card data-testid="card-city-comparison">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Comparaison des Villes sur l'Année</h3>
            <p className="text-sm text-muted-foreground">
              {isMobile ? `Top 5 villes - Année ${currentYear}` : `Toutes les villes - Année ${currentYear}`}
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
              
              {displayCities.map((city, index) => (
                <Bar 
                  key={city}
                  dataKey={city} 
                  fill={cityColors[index % cityColors.length]}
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