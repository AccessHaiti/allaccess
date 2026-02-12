import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, Users, TrendingUp, AlertTriangle, Activity, Percent } from "lucide-react";

interface RevenueOverview {
  totalMRR: number;
  totalSubscribers: number;
  overallARPU: number;
  totalChurnRate: number;
  activeSubscriptions: number;
  totalRevenue: number;
  period: string;
}

interface RevenueOverviewProps {
  entity: string;
}

export function RevenueOverview({ entity }: RevenueOverviewProps) {
  const { data: overview, isLoading } = useQuery<RevenueOverview>({
    queryKey: [`/api/analytics/${entity}/overview`],
    enabled: entity === 'revenue'
  });

  if (entity !== 'revenue') {
    return null;
  }

  const formatCurrency = (num: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatNumber = (num: number): string => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatPercent = (num: number): string => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(num) + '%';
  };

  const kpiCards = [
    {
      title: "MRR Total Facturé",
      value: overview?.totalMRR ?? 0,
      icon: DollarSign,
      format: formatCurrency,
      description: "Facturation Mensuelle Récurrente"
    },
    {
      title: "Abonnés Actifs",
      value: overview?.activeSubscriptions ?? 0,
      icon: Users,
      format: formatNumber,
      description: "Total abonnements actifs"
    },
    {
      title: "ARPU Général",
      value: overview?.overallARPU ?? 0,
      icon: TrendingUp,
      format: formatCurrency,
      description: "Facturation moyenne par utilisateur"
    },
    {
      title: "Taux de Churn",
      value: overview?.totalChurnRate ?? 0,
      icon: AlertTriangle,
      format: formatPercent,
      description: "Résiliations mensuelles"
    },
    {
      title: "Total Abonnés",
      value: overview?.totalSubscribers ?? 0,
      icon: Activity,
      format: formatNumber,
      description: "Tous les abonnés (actifs + inactifs)"
    },
    {
      title: "Facturation Totale",
      value: overview?.totalRevenue ?? 0,
      icon: Percent,
      format: formatCurrency,
      description: "Total facturé (12 derniers mois)"
    }
  ];

  const formatPeriod = (period: string | undefined): string => {
    if (!period) return '';
    const [year, month] = period.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Vue d'Ensemble - Facturation HTV Group</h2>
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
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Vue d'Ensemble - Facturation HTV Group</h2>
        {overview?.period && (
          <span className="text-sm text-muted-foreground bg-muted px-3 py-1 rounded-full">
            {formatPeriod(overview.period)}
          </span>
        )}
      </div>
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
