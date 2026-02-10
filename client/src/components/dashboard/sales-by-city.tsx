import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, Loader2 } from "lucide-react";
import type { Entity, Filters } from "@shared/schema";

interface SalesByCityProps {
  entity: Entity;
  filters?: Filters;
}

interface CityData {
  city: string;
  mrcCount: number;
  otcCount: number;
  totalRevenue: number;
  mrcRevenue: number;
  otcRevenue: number;
}

export function SalesByCity({ entity, filters }: SalesByCityProps) {
  const queryParams = new URLSearchParams();
  if (filters?.vendeur) queryParams.set('vendeur', filters.vendeur);
  if (filters?.plan) queryParams.set('plan', filters.plan);
  if (filters?.departement) queryParams.set('departement', filters.departement);
  if (filters?.ville) queryParams.set('ville', filters.ville);
  const queryString = queryParams.toString();
  const apiUrl = `/api/analytics/${entity}/sales-by-city${queryString ? '?' + queryString : ''}`;

  const { data, isLoading, error } = useQuery<CityData[]>({
    queryKey: [apiUrl, filters],
    queryFn: () => fetch(apiUrl).then(res => res.json()),
    enabled: entity === 'retails',
  });

  if (entity !== 'retails') {
    return null;
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat('en-US').format(value);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-purple-600" />
            <CardTitle className="text-lg">Ventes par Ville</CardTitle>
          </div>
          <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded">
            {new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
          </span>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <div className="text-center py-8 text-muted-foreground">
            Erreur lors du chargement des données
          </div>
        ) : !data || data.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            Aucune donnée disponible
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-2 font-medium text-muted-foreground">Ville</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">MRC</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">OTC</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">$MRC</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">$OTC</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Total $</th>
                </tr>
              </thead>
              <tbody>
                {data.map((city, index) => (
                  <tr key={city.city} className={index % 2 === 0 ? 'bg-muted/30' : ''}>
                    <td className="py-2 px-2 font-medium">{city.city}</td>
                    <td className="py-2 px-2 text-right text-blue-600">{formatNumber(city.mrcCount)}</td>
                    <td className="py-2 px-2 text-right text-orange-600">{formatNumber(city.otcCount)}</td>
                    <td className="py-2 px-2 text-right text-blue-600">{formatCurrency(city.mrcRevenue)}</td>
                    <td className="py-2 px-2 text-right text-orange-600">{formatCurrency(city.otcRevenue)}</td>
                    <td className="py-2 px-2 text-right font-semibold">{formatCurrency(city.totalRevenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
