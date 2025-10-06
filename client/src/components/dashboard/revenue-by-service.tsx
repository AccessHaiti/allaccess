import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface ServiceRevenue {
  service: string;
  brand: string;
  subscribers: number;
  revenue: number;
  arpu: number;
  transactions: number;
}

interface RevenueByServiceProps {
  entity: string;
}

export function RevenueByService({ entity }: RevenueByServiceProps) {
  const { data: serviceData, isLoading } = useQuery<ServiceRevenue[]>({
    queryKey: [`/api/analytics/${entity}/by-service`],
    enabled: entity === 'revenue'
  });

  if (entity !== 'revenue') {
    return null;
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat('en-US').format(value);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Facturation par Service</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-96 flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Facturation par Service (Top 30)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-auto max-h-96">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead>Entité</TableHead>
                <TableHead className="text-right">Abonnés</TableHead>
                <TableHead className="text-right">Facturation</TableHead>
                <TableHead className="text-right">ARPU</TableHead>
                <TableHead className="text-right">Transactions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {serviceData?.slice(0, 30).map((item, index) => (
                <TableRow key={`${item.service}-${item.brand}-${index}`}>
                  <TableCell className="font-medium">{item.service}</TableCell>
                  <TableCell>{item.brand}</TableCell>
                  <TableCell className="text-right">{formatNumber(item.subscribers)}</TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(item.revenue)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(item.arpu)}</TableCell>
                  <TableCell className="text-right">{formatNumber(item.transactions)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
