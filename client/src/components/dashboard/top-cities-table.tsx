import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import type { Entity } from "@shared/schema";

interface TopCitiesTableProps {
  entity: Entity;
  filters?: any;
}

export default function TopCitiesTable({ entity, filters }: TopCitiesTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  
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

  if (isLoading) {
    return (
      <div className="lg:col-span-2">
        <Card>
          <CardContent className="p-6">
            <div className="animate-pulse">
              <div className="h-6 bg-muted rounded mb-4"></div>
              <div className="h-96 bg-muted rounded"></div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!geoData) {
    return (
      <div className="lg:col-span-2">
        <Card>
          <CardContent className="p-6">
            <div className="text-center py-20 text-muted-foreground">
              Failed to load cities data
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Filter and sort cities
  const filteredCities = geoData
    .filter(city => 
      city.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      city.department.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => b.revenue - a.revenue);

  const displayedCities = searchTerm ? filteredCities : filteredCities.slice(0, 10);

  return (
    <div className="lg:col-span-2">
      <Card data-testid="card-top-cities">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Top Performing Cities</h3>
              <p className="text-sm text-muted-foreground">Ranked by total revenue</p>
            </div>
            <div className="flex items-center space-x-2">
              <div className="relative">
                <Input
                  type="text"
                  placeholder="Search cities..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="text-sm pr-8"
                  data-testid="input-search-cities"
                />
                <Search className="absolute right-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              </div>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-2 font-medium text-muted-foreground">Rank</th>
                  <th className="text-left py-3 px-2 font-medium text-muted-foreground">City</th>
                  <th className="text-left py-3 px-2 font-medium text-muted-foreground">Department</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Transactions</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Revenue</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Avg. Transaction</th>
                </tr>
              </thead>
              <tbody>
                {displayedCities.map((city, index) => (
                  <tr 
                    key={`${city.city}-${city.department}-${index}`} 
                    className="border-b border-border hover:bg-muted/50 transition-colors"
                    data-testid={`row-city-${index}`}
                  >
                    <td className="py-3 px-2 font-medium text-foreground">{index + 1}</td>
                    <td className="py-3 px-2 text-foreground">{city.city}</td>
                    <td className="py-3 px-2 text-muted-foreground">{city.department}</td>
                    <td className="py-3 px-2 text-right text-foreground">{formatNumber(city.transactions)}</td>
                    <td className="py-3 px-2 text-right font-medium text-foreground">{formatCurrency(city.revenue)}</td>
                    <td className="py-3 px-2 text-right text-foreground">{formatCurrency(city.avgTransaction)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {displayedCities.length} of {geoData.length} cities
            </p>
            {!searchTerm && geoData.length > 10 && (
              <Button variant="link" className="text-sm font-medium" data-testid="button-show-all-cities">
                View All Cities →
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
