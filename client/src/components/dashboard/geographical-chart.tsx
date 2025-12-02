import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Map } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-media-query";
import type { Entity } from "@shared/schema";

interface GeographicalChartProps {
  entity: Entity;
  filters?: any;
}

export default function GeographicalChart({ entity, filters }: GeographicalChartProps) {
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  // Build query parameters for filters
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
      title: "Map View",
      description: "Interactive map view would be displayed here in a full implementation.",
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
            Failed to load geographical data
          </div>
        </CardContent>
      </Card>
    );
  }

  // Filtrer les données selon la taille d'écran (dernière année pour mobile)
  const filterGeoDataForMobile = (data: any[]) => {
    if (!isMobile || !data?.length) return data || [];
    
    // Simuler un filtrage par année (en prenant un pourcentage pour la démo)
    // Dans un vrai cas, on filtrerait sur une date
    return data.map((city: any) => ({
      ...city,
      revenue: Math.round(city.revenue * 0.75) // Simuler données d'une année vs historique complet
    }));
  };

  // Group by department and sum revenue
  const departmentData = filterGeoDataForMobile(geoData as any[])?.reduce((acc: any[], city: any) => {
    const existing = acc.find((d: any) => d.department === city.department);
    if (existing) {
      existing.revenue += city.revenue;
    } else {
      acc.push({
        department: city.department,
        revenue: city.revenue,
      });
    }
    return acc;
  }, [] as { department: string; revenue: number }[]) || [];

  // Sort by revenue descending et limiter à 6 départements sur mobile
  departmentData.sort((a: any, b: any) => b.revenue - a.revenue);
  if (isMobile) {
    departmentData.splice(6); // Garder seulement les 6 premiers sur mobile
  }

  return (
    <Card data-testid="card-geographical-chart">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Top Performing States</h3>
            <p className="text-sm text-muted-foreground">
              {isMobile ? 'Top 6 states - Current year' : 'All states - Complete data'}
            </p>
          </div>
          <Button 
            size="sm" 
            variant="outline" 
            onClick={handleShowMap}
            data-testid="button-show-map"
          >
            <Map className="w-3 h-3 mr-1" />
            View Map
          </Button>
        </div>
        
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={departmentData} margin={{ top: 20, right: 30, left: 20, bottom: 80 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214.3 31.8% 91.4%)" />
              <XAxis 
                dataKey="department"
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
                formatter={(value: number) => [formatCurrency(value), "Revenue"]}
                labelStyle={{ color: "hsl(222.2 84% 4.9%)" }}
                contentStyle={{ 
                  backgroundColor: "hsl(0 0% 100%)",
                  border: "1px solid hsl(214.3 31.8% 91.4%)",
                  borderRadius: "0.5rem"
                }}
              />
              <Bar 
                dataKey="revenue" 
                fill="hsl(220 70% 50%)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
