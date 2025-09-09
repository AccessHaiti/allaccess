import { useQuery } from "@tanstack/react-query";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/formatters";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-media-query";
import type { Entity } from "@shared/schema";

interface RegionComparisonChartProps {
  entity: Entity;
}

// Regional mapping based on business logic
const regionMapping: { [key: string]: string } = {
  // Southeastern Focus
  'Jacmel': 'Southeastern Focus',
  'Miragoâne': 'Southeastern Focus', 
  'Petit-Goâve': 'Southeastern Focus',
  'Grand-Goâve': 'Southeastern Focus',
  'Léogâne': 'Southeastern Focus',
  
  // Southern Expansion
  'Les Cayes': 'Southern Expansion',
  'Port-Salut': 'Southern Expansion',
  'Aquin': 'Southern Expansion',
  'Jérémie': 'Southern Expansion',
  'Camp-Perrin': 'Southern Expansion',
  
  // Northern Excellence
  'Gonaïves': 'Northern Excellence',
  'Saint-Marc': 'Northern Excellence',
  'Montrouis': 'Northern Excellence',
  'Port-de-Paix': 'Northern Excellence',
  
  // Central Plateau
  'Cap-Haitien': 'Central Plateau',
  'Ouanaminthe': 'Central Plateau',
  'Fort-Liberté': 'Central Plateau',
  
  // Central Progress
  'Hinche': 'Central Progress',
  'Maissade': 'Central Progress',
  'Mirebalais': 'Central Progress',
  'Pignon': 'Central Progress'
};

// Color palette for different regions
const regionColors = [
  "hsl(142 76% 36%)", // Green - Southeastern Focus
  "hsl(217 91% 60%)", // Blue - Southern Expansion
  "hsl(262 83% 58%)", // Purple - Northern Excellence  
  "hsl(47 96% 53%)",  // Yellow - Central Plateau
  "hsl(0 72% 51%)",   // Red - Central Progress
];

export default function RegionComparisonChart({ entity }: RegionComparisonChartProps) {
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  const { data: regionTrendsData, isLoading } = useQuery({
    queryKey: ["/api/analytics", entity, "region-trends"],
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

  if (!regionTrendsData || !Array.isArray(regionTrendsData)) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-20 text-muted-foreground">
            Failed to load region comparison data
          </div>
        </CardContent>
      </Card>
    );
  }

  // Group cities by regions and aggregate revenue by month
  const regionData = new Map();
  
  regionTrendsData.forEach((item: any) => {
    const region = regionMapping[item.city];
    if (!region) return; // Skip unmapped cities
    
    const key = `${item.month}-${region}`;
    if (!regionData.has(key)) {
      regionData.set(key, {
        month: item.month,
        region: region,
        revenue: item.revenue,
        transactions: item.transactions,
        customers: item.customers
      });
    } else {
      const existing = regionData.get(key);
      existing.revenue += item.revenue;
      existing.transactions += item.transactions;
      existing.customers += item.customers;
    }
  });

  // Transform data to have months as x-axis and regions as separate lines
  const monthsMap = new Map();
  regionData.forEach((item) => {
    if (!monthsMap.has(item.month)) {
      monthsMap.set(item.month, { month: item.month });
    }
    monthsMap.get(item.month)[item.region] = item.revenue;
  });

  let chartData = Array.from(monthsMap.values()).sort((a, b) => a.month.localeCompare(b.month));

  // Get all 5 regions (they should all be represented)
  const allRegions = [
    'Southeastern Focus',
    'Southern Expansion', 
    'Northern Excellence',
    'Central Plateau',
    'Central Progress'
  ];

  // Filter chart data for mobile (last 12 months)
  if (isMobile && chartData.length > 12) {
    chartData = chartData.slice(-12);
  }

  return (
    <Card data-testid="card-region-comparison">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Comparaison des Régions sur l'Année</h3>
            <p className="text-sm text-muted-foreground">
              {isMobile ? '5 régions business - 12 derniers mois' : '5 régions business - Données complètes'}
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
              
              {allRegions.map((region, index) => (
                <Line 
                  key={region}
                  type="monotone" 
                  dataKey={region} 
                  stroke={regionColors[index]}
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