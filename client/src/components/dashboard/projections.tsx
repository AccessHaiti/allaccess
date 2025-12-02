import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendingUp, Users, DollarSign, UserMinus, Calendar, Target } from "lucide-react";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

interface ProjectionsData {
  currentPeriod: {
    month: string;
    quarter: string;
    year: number;
    dayOfMonth: number;
    daysInMonth: number;
    percentComplete: number;
    hasCurrentMonthData?: boolean;
  };
  actual: {
    revenue: number;
    newSales: number;
    clientBase: number;
    churnRate: number;
    isLastMonthData?: boolean;
  };
  monthProjection: {
    revenue: number;
    newSales: number;
    clientBase: number;
    churnedCustomers: number;
    churnRate: number;
  };
  quarterProjection: {
    revenue: number;
    newSales: number;
    clientBase: number;
    churnedCustomers: number;
    churnRate: number;
  };
  previousQuarter: {
    label: string;
    revenue: number;
    newSales: number;
    customers: number;
  };
  yearProjection: {
    revenue: number;
    newSales: number;
    clientBase: number;
    churnedCustomers: number;
    churnRate: number;
  };
  previousYear: {
    label: string;
    revenue: number;
    newSales: number;
    customers: number;
  };
  averages: {
    monthlyRevenue: number;
    monthlyNewCustomers: number;
    monthlyTransactions: number;
  };
}

interface ProjectionCardProps {
  title: string;
  icon: React.ReactNode;
  actual: number | string;
  projected: number | string;
  format: 'currency' | 'number' | 'percent';
  trend?: 'up' | 'down' | 'neutral';
  actualLabel?: string;
}

function ProjectionCard({ title, icon, actual, projected, format, trend, actualLabel = "Actuel" }: ProjectionCardProps) {
  const formatValue = (value: number | string) => {
    if (typeof value === 'string') return value;
    switch (format) {
      case 'currency':
        return formatCurrency(value);
      case 'percent':
        return `${value.toFixed(2)}%`;
      default:
        return formatNumber(value);
    }
  };

  const trendColor = trend === 'up' ? 'text-green-600' : trend === 'down' ? 'text-red-600' : 'text-muted-foreground';

  return (
    <Card className="relative overflow-hidden">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="p-2 rounded-lg bg-primary/10">
            {icon}
          </div>
          <span className="text-sm font-medium text-muted-foreground">{title}</span>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between items-baseline">
            <span className="text-xs text-muted-foreground">{actualLabel}</span>
            <span className="text-lg font-semibold">{formatValue(actual)}</span>
          </div>
          <div className="flex justify-between items-baseline">
            <span className="text-xs text-muted-foreground">Projection</span>
            <span className={`text-xl font-bold ${trendColor}`}>{formatValue(projected)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function Projections() {
  const { data: projections, isLoading } = useQuery<ProjectionsData>({
    queryKey: ['/api/analytics/alez/projections'],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Projections
          </CardTitle>
          <CardDescription>Chargement des projections...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-48 flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!projections) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Projections
          </CardTitle>
          <CardDescription>Aucune donnée disponible</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const { currentPeriod, actual, monthProjection, quarterProjection, previousQuarter, yearProjection, previousYear } = projections;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              Projections
            </CardTitle>
            <CardDescription>
              Nouvelles ventes, revenus, base clients et churn projetés
              {actual.isLastMonthData && (
                <span className="block text-xs text-amber-600 mt-1">
                  Basé sur les données du mois dernier (données du mois en cours non disponibles)
                </span>
              )}
            </CardDescription>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <span>{currentPeriod.month}</span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <Progress value={currentPeriod.percentComplete} className="w-24 h-2" />
              <span className="text-xs text-muted-foreground">
                Jour {currentPeriod.dayOfMonth}/{currentPeriod.daysInMonth}
              </span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="month" className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-6">
            <TabsTrigger value="month" data-testid="tab-month-projection">
              Fin de Mois
            </TabsTrigger>
            <TabsTrigger value="quarter" data-testid="tab-quarter-projection">
              Fin de Trimestre
            </TabsTrigger>
            <TabsTrigger value="year" data-testid="tab-year-projection">
              Fin d'Année
            </TabsTrigger>
          </TabsList>

          <TabsContent value="month" className="space-y-4">
            <div className="text-sm text-muted-foreground mb-4">
              Projection pour fin {currentPeriod.month}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <ProjectionCard
                title="Nouvelles Ventes"
                icon={<TrendingUp className="h-4 w-4 text-green-600" />}
                actual={actual.newSales}
                projected={monthProjection.newSales}
                format="number"
                trend="up"
                actualLabel={actual.isLastMonthData ? "Mois dernier" : "Actuel"}
              />
              <ProjectionCard
                title="Revenus"
                icon={<DollarSign className="h-4 w-4 text-blue-600" />}
                actual={actual.revenue}
                projected={monthProjection.revenue}
                format="currency"
                trend="up"
                actualLabel={actual.isLastMonthData ? "Mois dernier" : "Actuel"}
              />
              <ProjectionCard
                title="Base Clients"
                icon={<Users className="h-4 w-4 text-purple-600" />}
                actual={actual.clientBase}
                projected={monthProjection.clientBase}
                format="number"
                trend={monthProjection.clientBase > actual.clientBase ? 'up' : 'down'}
                actualLabel="Base Actuelle"
              />
              <ProjectionCard
                title="Taux de Churn"
                icon={<UserMinus className="h-4 w-4 text-red-600" />}
                actual={actual.churnRate}
                projected={monthProjection.churnRate}
                format="percent"
                trend="down"
                actualLabel="Taux Actuel"
              />
            </div>
          </TabsContent>

          <TabsContent value="quarter" className="space-y-4">
            <div className="text-sm text-muted-foreground mb-4">
              Projection pour fin {currentPeriod.quarter} vs {previousQuarter.label}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <ProjectionCard
                title="Nouvelles Ventes"
                icon={<TrendingUp className="h-4 w-4 text-green-600" />}
                actual={previousQuarter.newSales}
                projected={quarterProjection.newSales}
                format="number"
                trend={quarterProjection.newSales > previousQuarter.newSales ? 'up' : 'down'}
                actualLabel={previousQuarter.label}
              />
              <ProjectionCard
                title="Revenus"
                icon={<DollarSign className="h-4 w-4 text-blue-600" />}
                actual={previousQuarter.revenue}
                projected={quarterProjection.revenue}
                format="currency"
                trend={quarterProjection.revenue > previousQuarter.revenue ? 'up' : 'down'}
                actualLabel={previousQuarter.label}
              />
              <ProjectionCard
                title="Base Clients"
                icon={<Users className="h-4 w-4 text-purple-600" />}
                actual={previousQuarter.customers}
                projected={quarterProjection.clientBase}
                format="number"
                trend={quarterProjection.clientBase > previousQuarter.customers ? 'up' : 'down'}
                actualLabel={previousQuarter.label}
              />
              <ProjectionCard
                title="Taux de Churn"
                icon={<UserMinus className="h-4 w-4 text-red-600" />}
                actual={actual.churnRate}
                projected={quarterProjection.churnRate}
                format="percent"
                trend="down"
                actualLabel="Taux Actuel"
              />
            </div>
          </TabsContent>

          <TabsContent value="year" className="space-y-4">
            <div className="text-sm text-muted-foreground mb-4">
              Projection pour fin {currentPeriod.year} vs {previousYear.label}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <ProjectionCard
                title="Nouvelles Ventes"
                icon={<TrendingUp className="h-4 w-4 text-green-600" />}
                actual={previousYear.newSales}
                projected={yearProjection.newSales}
                format="number"
                trend={yearProjection.newSales > previousYear.newSales ? 'up' : 'down'}
                actualLabel={previousYear.label}
              />
              <ProjectionCard
                title="Revenus"
                icon={<DollarSign className="h-4 w-4 text-blue-600" />}
                actual={previousYear.revenue}
                projected={yearProjection.revenue}
                format="currency"
                trend={yearProjection.revenue > previousYear.revenue ? 'up' : 'down'}
                actualLabel={previousYear.label}
              />
              <ProjectionCard
                title="Base Clients"
                icon={<Users className="h-4 w-4 text-purple-600" />}
                actual={previousYear.customers}
                projected={yearProjection.clientBase}
                format="number"
                trend={yearProjection.clientBase > previousYear.customers ? 'up' : 'down'}
                actualLabel={previousYear.label}
              />
              <ProjectionCard
                title="Taux de Churn"
                icon={<UserMinus className="h-4 w-4 text-red-600" />}
                actual={actual.churnRate}
                projected={yearProjection.churnRate}
                format="percent"
                trend="down"
                actualLabel="Taux Actuel"
              />
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
