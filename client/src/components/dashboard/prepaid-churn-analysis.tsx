import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, Area } from "recharts";
import { TrendingDown, Users, UserMinus, UserPlus, AlertTriangle } from "lucide-react";
import { formatNumber } from "@/lib/utils";
import type { Filters } from "@shared/schema";

interface PrepaidChurnData {
  currentChurnRate: number;
  activeBaseStart: number;
  currentlyActive: number;
  churnedCustomers: number;
  newCustomers: number;
  monthlyTrend: Array<{
    month: string;
    activeBase: number;
    churned: number;
    churnRate: number;
  }>;
  churnByDepartment: Array<{
    department: string;
    totalCustomers: number;
    churnedCustomers: number;
    churnRate: number;
  }>;
}

interface PrepaidChurnAnalysisProps {
  filters?: Filters;
}

export function PrepaidChurnAnalysis({ filters }: PrepaidChurnAnalysisProps) {
  const queryParams = new URLSearchParams();
  if (filters?.vendeur) queryParams.set('vendeur', filters.vendeur);
  if (filters?.plan) queryParams.set('plan', filters.plan);
  if (filters?.departement) queryParams.set('departement', filters.departement);
  if (filters?.ville) queryParams.set('ville', filters.ville);
  
  const queryString = queryParams.toString();
  const apiUrl = `/api/analytics/alez/prepaid-churn${queryString ? '?' + queryString : ''}`;

  const { data: churnData, isLoading } = useQuery<PrepaidChurnData>({
    queryKey: ['/api/analytics/alez/prepaid-churn', filters],
    queryFn: () => fetch(apiUrl).then(res => res.json()),
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingDown className="h-5 w-5" />
            Analyse du Churn Prepaid
          </CardTitle>
          <CardDescription>Chargement des données de churn...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!churnData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingDown className="h-5 w-5" />
            Analyse du Churn Prepaid
          </CardTitle>
          <CardDescription>Aucune donnée disponible</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const netChange = churnData.newCustomers - churnData.churnedCustomers;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingDown className="h-5 w-5 text-orange-600" />
            Analyse du Churn Prepaid (90 jours d'inactivité)
          </CardTitle>
          <CardDescription>
            Un abonné est considéré comme churné s'il n'a pas effectué de recharge pendant 90 jours consécutifs
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card data-testid="card-prepaid-churn-rate">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-red-600" />
              Taux de Churn
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-prepaid-churn-rate">
              {churnData.currentChurnRate > 0 ? `${churnData.currentChurnRate.toFixed(2)}%` : 'N/A'}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Base active début de mois
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-active-base">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-600" />
              Base Active (Début)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600" data-testid="text-active-base">
              {formatNumber(churnData.activeBaseStart)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Clients actifs (90j)</p>
          </CardContent>
        </Card>

        <Card data-testid="card-currently-active">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Users className="h-4 w-4 text-green-600" />
              Actifs Actuels
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600" data-testid="text-currently-active">
              {formatNumber(churnData.currentlyActive)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Recharge {"<"} 90j</p>
          </CardContent>
        </Card>

        <Card data-testid="card-churned-customers">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <UserMinus className="h-4 w-4 text-red-600" />
              Clients Churné
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600" data-testid="text-churned-customers">
              {formatNumber(churnData.churnedCustomers)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Inactifs {">"} 90j</p>
          </CardContent>
        </Card>

        <Card data-testid="card-prepaid-net-change">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <UserPlus className="h-4 w-4" />
              Changement Net
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${netChange >= 0 ? 'text-green-600' : 'text-red-600'}`} data-testid="text-prepaid-net-change">
              {netChange >= 0 ? '+' : ''}{formatNumber(netChange)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Nouveaux - Churnés</p>
          </CardContent>
        </Card>
      </div>

      {churnData.monthlyTrend.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingDown className="h-5 w-5" />
              Évolution Mensuelle du Churn
            </CardTitle>
            <CardDescription>Taux de churn et clients perdus sur les 12 derniers mois</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-80 sm:h-96">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={churnData.monthlyTrend} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    dataKey="month" 
                    tick={{ fontSize: 11 }}
                    angle={-45}
                    textAnchor="end"
                    height={80}
                    interval={0}
                  />
                  <YAxis 
                    yAxisId="left"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(val) => formatNumber(val)}
                  />
                  <YAxis 
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(val) => `${val}%`}
                    domain={[0, 'auto']}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                    formatter={(value: number, name: string) => {
                      if (name === 'Taux de Churn') return [`${value.toFixed(2)}%`, name];
                      return [formatNumber(value), name];
                    }}
                  />
                  <Legend />
                  <Area 
                    yAxisId="left" 
                    type="monotone" 
                    dataKey="activeBase" 
                    fill="hsl(210, 100%, 50%)" 
                    fillOpacity={0.2}
                    stroke="hsl(210, 100%, 50%)" 
                    name="Base Active" 
                  />
                  <Bar 
                    yAxisId="left" 
                    dataKey="churned" 
                    fill="hsl(0, 84%, 60%)" 
                    name="Clients Churnés"
                    radius={[4, 4, 0, 0]}
                  />
                  <Line 
                    yAxisId="right" 
                    type="monotone" 
                    dataKey="churnRate" 
                    stroke="hsl(38, 92%, 50%)" 
                    name="Taux de Churn" 
                    strokeWidth={3}
                    dot={{ fill: 'hsl(38, 92%, 50%)', strokeWidth: 2, r: 4 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {churnData.churnByDepartment.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-orange-600" />
              Churn par Département (Top 5)
            </CardTitle>
            <CardDescription>Départements avec les taux de churn les plus élevés</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart 
                  data={churnData.churnByDepartment} 
                  layout="vertical"
                  margin={{ top: 20, right: 30, left: 100, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    type="number" 
                    tickFormatter={(val) => `${val}%`}
                    domain={[0, 'auto']}
                  />
                  <YAxis 
                    dataKey="department" 
                    type="category" 
                    tick={{ fontSize: 12 }}
                    width={90}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                    formatter={(value: number, name: string) => {
                      if (name === 'Taux de Churn') return [`${value.toFixed(2)}%`, name];
                      return [formatNumber(value), name];
                    }}
                  />
                  <Legend />
                  <Bar 
                    dataKey="churnRate" 
                    fill="hsl(0, 84%, 60%)" 
                    name="Taux de Churn"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-3">Département</th>
                    <th className="text-right py-2 px-3">Clients Total</th>
                    <th className="text-right py-2 px-3">Churnés</th>
                    <th className="text-right py-2 px-3">Taux</th>
                  </tr>
                </thead>
                <tbody>
                  {churnData.churnByDepartment.map((dept, idx) => (
                    <tr key={idx} className="border-b last:border-0">
                      <td className="py-2 px-3 font-medium">{dept.department}</td>
                      <td className="text-right py-2 px-3">{formatNumber(dept.totalCustomers)}</td>
                      <td className="text-right py-2 px-3 text-red-600">{formatNumber(dept.churnedCustomers)}</td>
                      <td className="text-right py-2 px-3 font-bold text-red-600">{dept.churnRate.toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
