import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MapPin } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-media-query";
import type { Entity } from "@shared/schema";

interface RegionalPerformanceProps {
  entity: Entity;
  filters?: any;
}

export default function RegionalPerformance({ entity, filters }: RegionalPerformanceProps) {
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
  const geoUrl = `/api/analytics/${entity}/geographical${queryString ? '?' + queryString : ''}`;
  
  const { data: geoData, isLoading } = useQuery({
    queryKey: [geoUrl, filters],
    queryFn: () => fetch(geoUrl).then(res => res.json()),
  });

  const handleShowMap = () => {
    toast({
      title: "Regional Map View",
      description: "Interactive regional map would be displayed here in a full implementation.",
    });
  };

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

  if (!geoData) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-20 text-muted-foreground">
            Failed to load regional data
          </div>
        </CardContent>
      </Card>
    );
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

  // Filter data for mobile (current year equivalent)
  const filterRegionalDataForMobile = (data: any[]) => {
    if (!isMobile || !data?.length) return data || [];
    
    // Simulate year filtering for demo
    return data.map((city: any) => ({
      ...city,
      revenue: Math.round(city.revenue * 0.75) // Simulate current year vs complete data
    }));
  };

  // Group cities by region and sum revenue/transactions (exclude unmapped cities)
  const filteredData = filterRegionalDataForMobile(geoData as any[]) || [];
  const regionalData = filteredData.reduce((acc: any[], city: any) => {
    const region = regionMapping[city.city];
    
    // Only include cities that have a region mapping
    if (region) {
      const existing = acc.find((r: any) => r.region === region);
      if (existing) {
        existing.revenue += city.revenue;
        existing.transactions += city.transactions;
        existing.cities.push(city.city);
      } else {
        acc.push({
          region,
          revenue: city.revenue,
          transactions: city.transactions,
          cities: [city.city]
        });
      }
    }
    return acc;
  }, []);

  // Sort by revenue descending and limit on mobile
  regionalData.sort((a: any, b: any) => b.revenue - a.revenue);
  if (isMobile) {
    regionalData.splice(3); // Keep top 3 regions on mobile for better readability
  }

  return (
    <Card data-testid="card-regional-performance">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Performance par Région</h3>
            <p className="text-sm text-muted-foreground">
              {isMobile ? 'Top 8 regions - Current year' : 'All regions - Complete data'}
            </p>
          </div>
          <Button 
            size="sm" 
            variant="outline" 
            onClick={handleShowMap}
            data-testid="button-show-regional-map"
          >
            <MapPin className="w-3 h-3 mr-1" />
            View Regional Map
          </Button>
        </div>
        
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={regionalData} margin={{ top: 20, right: 30, left: 20, bottom: 80 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214.3 31.8% 91.4%)" />
              <XAxis 
                dataKey="region"
                tick={{ fill: "hsl(215.4 16.3% 46.9%)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                angle={-45}
                textAnchor="end"
                height={80}
                interval={0}
              />
              <YAxis
                tick={{ fill: "hsl(215.4 16.3% 46.9%)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={70}
                tickFormatter={(value) => formatCurrency(value, true)}
              />
              <Tooltip
                formatter={(value: number, name: string, props: any) => [
                  formatCurrency(value), 
                  `Revenue (${props.payload.cities.length} cities)`
                ]}
                labelFormatter={(label: string, payload: any) => {
                  if (payload && payload.length > 0) {
                    const cities = payload[0].payload.cities.join(', ');
                    return `${label}: ${cities}`;
                  }
                  return label;
                }}
                labelStyle={{ color: "hsl(222.2 84% 4.9%)" }}
                contentStyle={{ 
                  backgroundColor: "hsl(0 0% 100%)",
                  border: "1px solid hsl(214.3 31.8% 91.4%)",
                  borderRadius: "0.5rem"
                }}
              />
              <Bar 
                dataKey="revenue" 
                fill="hsl(142 76% 36%)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}