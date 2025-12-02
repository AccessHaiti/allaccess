import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/formatters";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-media-query";
import type { Entity } from "@shared/schema";

interface RegionComparisonChartProps {
  entity: Entity;
  filters?: any;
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

export default function RegionComparisonChart({ entity, filters }: RegionComparisonChartProps) {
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
  const regionTrendsUrl = `/api/analytics/${entity}/region-trends${queryString ? '?' + queryString : ''}`;
  
  const { data: regionTrendsData, isLoading } = useQuery({
    queryKey: [regionTrendsUrl, filters],
    queryFn: () => fetch(regionTrendsUrl).then(res => res.json()),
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

  // Get the most recent year from the data
  const availableYears = Array.from(new Set(regionTrendsData.map((item: any) => item.month.substring(0, 4))));
  const currentYear = Math.max(...availableYears.map(year => parseInt(year))).toString();
  
  // Filter data for current year only (12 months)
  const currentYearData = regionTrendsData.filter((item: any) => item.month.startsWith(currentYear));
  
  // Group cities by regions and aggregate revenue by month for current year
  const regionData = new Map();
  
  currentYearData.forEach((item: any) => {
    const region = regionMapping[item.city];
    if (!region) return; // Skip unmapped cities
    
    const monthDisplay = item.month.substring(5); // Get MM part for display
    const key = `${monthDisplay}-${region}`;
    if (!regionData.has(key)) {
      regionData.set(key, {
        month: monthDisplay,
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

  // Transform data to have months as x-axis and regions as separate bars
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

  return (
    <Card data-testid="card-region-comparison">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Regions Comparison by Year</h3>
            <p className="text-sm text-muted-foreground">
              {isMobile ? `5 business regions - Year ${currentYear}` : `5 business regions - Year ${currentYear}`}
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
              
              {allRegions.map((region, index) => (
                <Bar 
                  key={region}
                  dataKey={region} 
                  fill={regionColors[index]}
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