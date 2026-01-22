import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, DollarSign, Users, CreditCard, Repeat, Banknote } from "lucide-react";

interface CurrentYearOverview {
  totalServices: number;
  mrcServices: number;
  otcServices: number;
  totalSales: number; 
  totalAccounts: number;
  arpu: number;
  totalMRC: number;
  totalOTC: number;
}

interface CurrentYearOverviewProps {
  entity: string;
}

export function CurrentYearOverview({ entity }: CurrentYearOverviewProps) {
  const { data: overview, isLoading } = useQuery<CurrentYearOverview>({
    queryKey: [`/api/analytics/${entity}/current-year-overview`],
    enabled: entity === 'retails'
  });

  if (entity !== 'retails') {
    return null;
  }

  const formatNumber = (num: number): string => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatCurrency = (num: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  };

  const kpiCards = [
    {
      title: "MRC Services",
      value: overview?.mrcServices ?? 0,
      icon: Repeat,
      format: formatNumber,
      description: "Monthly Recurring services"
    },
    {
      title: "OTC Services",
      value: overview?.otcServices ?? 0,
      icon: Banknote,
      format: formatNumber,
      description: "One-Time Charge services"
    },
    {
      title: "Total Accounts", 
      value: overview?.totalAccounts ?? 0,
      icon: Users,
      format: formatNumber,
      description: "Unique customers"
    },
    {
      title: "Total MRC",
      value: overview?.totalMRC ?? 0,
      icon: DollarSign,
      format: formatCurrency,
      description: "Monthly Recurring Charges"
    },
    {
      title: "Total OTC",
      value: overview?.totalOTC ?? 0,
      icon: CreditCard,
      format: formatCurrency,
      description: "One-Time Charges"
    },
    {
      title: "ARPU",
      value: overview?.arpu ?? 0,
      icon: BarChart3,
      format: formatCurrency,
      description: "Average Revenue Per User"
    }
  ];

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Current Year Overview</h2>
        <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="pb-2">
                <div className="h-4 bg-gray-200 rounded w-24"></div>
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-gray-200 rounded w-32 mb-2"></div>
                <div className="h-3 bg-gray-100 rounded w-40"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Current Year Overview</h2>
      <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.title} className="hover:shadow-md transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {kpi.title}
                </CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid={`metric-${kpi.title.toLowerCase().replace(/\s+/g, '-')}`}>
                  {kpi.format(kpi.value)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {kpi.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}