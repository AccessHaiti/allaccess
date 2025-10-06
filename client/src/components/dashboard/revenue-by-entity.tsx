import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface EntityRevenue {
  brand: string;
  paymentType: string;
  tariff: string;
  subscribers: number;
  revenue: number;
  arpu: number;
}

interface RevenueByEntityProps {
  entity: string;
}

export function RevenueByEntity({ entity }: RevenueByEntityProps) {
  const { data: entityData, isLoading } = useQuery<EntityRevenue[]>({
    queryKey: [`/api/analytics/${entity}/by-entity`],
    enabled: entity === 'revenue'
  });

  if (entity !== 'revenue') {
    return null;
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const aggregateByBrand = (data: EntityRevenue[]) => {
    const brandMap = new Map<string, { revenue: number; subscribers: number }>();
    
    data.forEach(item => {
      const existing = brandMap.get(item.brand) || { revenue: 0, subscribers: 0 };
      brandMap.set(item.brand, {
        revenue: existing.revenue + item.revenue,
        subscribers: existing.subscribers + item.subscribers
      });
    });

    return Array.from(brandMap.entries()).map(([brand, data]) => ({
      brand,
      revenue: data.revenue,
      subscribers: data.subscribers,
      arpu: data.subscribers > 0 ? data.revenue / data.subscribers : 0
    }));
  };

  const chartData = entityData ? aggregateByBrand(entityData) : [];

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Facturation par Entité</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-80 flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Facturation par Entité (AH, HN, TH)</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={350}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="brand" />
            <YAxis yAxisId="left" tickFormatter={formatCurrency} />
            <YAxis yAxisId="right" orientation="right" />
            <Tooltip formatter={(value: number) => formatCurrency(value)} />
            <Legend />
            <Bar yAxisId="left" dataKey="revenue" fill="#8884d8" name="Facturation" />
            <Bar yAxisId="right" dataKey="subscribers" fill="#82ca9d" name="Abonnés" />
          </BarChart>
        </ResponsiveContainer>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {chartData.map((item) => (
            <div key={item.brand} className="border rounded-lg p-4">
              <h3 className="font-semibold text-lg">{item.brand}</h3>
              <div className="mt-2 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Facturation:</span>
                  <span className="font-medium">{formatCurrency(item.revenue)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Abonnés:</span>
                  <span className="font-medium">{item.subscribers.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">ARPU:</span>
                  <span className="font-medium">{formatCurrency(item.arpu)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
