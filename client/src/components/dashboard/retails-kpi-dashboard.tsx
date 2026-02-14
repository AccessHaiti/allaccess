import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, Check, AlertTriangle } from "lucide-react";

interface KPIIndicator {
  label: string;
  target: number;
  actual: number;
  percentage: number;
}

interface MixRow {
  type: string;
  ciblePercent: number;
  realise: number;
  realisePercent: number;
  ecartPercent: number;
  conforme: boolean;
}

interface WeeklyRow {
  semaine: string;
  dates: string;
  objectif: number;
  realise: number;
  percentAtteinte: number;
  cumulObj: number;
  cumulReel: number;
  percentCumul: number;
}

interface RetailsKPIData {
  period: string;
  objectifActivations: number;
  ratioClientService: number;
  indicators: KPIIndicator[];
  summary: {
    totalActivations: number;
    totalClients: number;
    ratioClientService: number;
    overallProgress: number;
  };
  mixTracking: MixRow[];
  weeklyProgression: WeeklyRow[];
}

function CircularProgress({ percentage, color, size = 80 }: { percentage: number; color: string; size?: number }) {
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const cappedPercentage = Math.min(percentage, 100);
  const offset = circumference - (cappedPercentage / 100) * circumference;
  
  const getColor = () => {
    if (percentage >= 100) return "#22c55e";
    if (percentage >= 75) return "#84cc16";
    if (percentage >= 50) return "#f97316";
    return "#ef4444";
  };

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        <circle
          className="text-gray-200"
          strokeWidth={strokeWidth}
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        <circle
          className="transition-all duration-500 ease-out"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          stroke={color || getColor()}
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-sm font-bold" style={{ color: color || getColor() }}>
          {percentage > 999 ? '999+' : Math.round(percentage)}%
        </span>
      </div>
    </div>
  );
}

function formatNumber(num: number): string {
  return new Intl.NumberFormat('en-US').format(num);
}

export function RetailsKPIDashboard({ entity, filters }: { entity: string; filters?: any }) {
  const queryParams = new URLSearchParams();
  if (filters?.vendeur) queryParams.set('vendeur', filters.vendeur);
  if (filters?.plan) queryParams.set('plan', filters.plan);
  if (filters?.departement) queryParams.set('departement', filters.departement);
  if (filters?.ville) queryParams.set('ville', filters.ville);
  const queryString = queryParams.toString();
  const apiUrl = `/api/analytics/retails/kpi-dashboard${queryString ? '?' + queryString : ''}`;

  const { data, isLoading, error } = useQuery<RetailsKPIData>({
    queryKey: [apiUrl, filters],
    queryFn: () => fetch(apiUrl).then(res => res.json()),
    enabled: entity === 'retails',
  });

  if (entity !== 'retails') return null;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-full" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="bg-red-50 border-red-200">
        <CardContent className="p-4">
          <p className="text-red-600">Erreur lors du chargement des KPIs</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-primary text-primary-foreground p-4 rounded-t-lg">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <TrendingUp className="h-6 w-6" />
          TABLEAU DE BORD KPI - HTV {data.period.toUpperCase()}
        </h2>
        <p className="text-sm text-gray-300 mt-1">
          Objectif: {formatNumber(data.objectifActivations)} Activations | 
          Ratio Client/Services: 1/{data.ratioClientService} | 
          Période: {data.period}
        </p>
      </div>

      {/* Indicateurs Clés - Mois en Cours */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg text-[#1e3a5f] flex items-center gap-2">
            <span className="text-2xl">📊</span>
            Indicateurs Clés - Mois en Cours
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {data.indicators.map((indicator, index) => (
              <div key={index} className="flex flex-col items-center p-4 bg-muted/30 rounded-lg">
                <p className="text-xs text-gray-600 text-center mb-1">{indicator.label}</p>
                <p className="text-xs text-gray-500 mb-2">Target: {formatNumber(indicator.target)}</p>
                <CircularProgress 
                  percentage={indicator.percentage} 
                  color={indicator.percentage >= 100 ? "#22c55e" : indicator.percentage >= 75 ? "#84cc16" : "#f97316"}
                />
                <p className="text-lg font-bold mt-2">{formatNumber(indicator.actual)}</p>
                <p className="text-xs text-gray-500">Réalisé</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-white border-l-4 border-l-blue-500">
          <CardContent className="p-4">
            <p className="text-3xl font-bold text-blue-600">{formatNumber(data.summary.totalActivations)}</p>
            <p className="text-sm text-gray-600">Total Activations</p>
          </CardContent>
        </Card>
        <Card className="bg-white border-l-4 border-l-green-500">
          <CardContent className="p-4">
            <p className="text-3xl font-bold text-green-600">{formatNumber(data.summary.totalClients)}</p>
            <p className="text-sm text-gray-600">Total Clients</p>
          </CardContent>
        </Card>
        <Card className="bg-white border-l-4 border-l-purple-500">
          <CardContent className="p-4">
            <p className="text-3xl font-bold text-purple-600">{data.summary.ratioClientService.toFixed(2)}</p>
            <p className="text-sm text-gray-600">Ratio Client/Service</p>
          </CardContent>
        </Card>
        <Card className="bg-green-50 border-l-4 border-l-green-600">
          <CardContent className="p-4">
            <p className="text-3xl font-bold text-green-600">{data.summary.overallProgress}%</p>
            <p className="text-sm text-gray-600">Overall Progress</p>
          </CardContent>
        </Card>
      </div>

      {/* Suivi du Mix */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg text-[#1e3a5f]">SUIVI DU MIX</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-primary text-primary-foreground">
                  <th className="text-left p-3">Type</th>
                  <th className="text-right p-3">Cible %</th>
                  <th className="text-right p-3">Réalisé</th>
                  <th className="text-right p-3">Réalisé %</th>
                  <th className="text-right p-3">Écart %</th>
                  <th className="text-center p-3">Conforme</th>
                </tr>
              </thead>
              <tbody>
                {data.mixTracking.map((row, index) => (
                  <tr key={index} className={index % 2 === 0 ? 'bg-muted/30' : 'bg-background'}>
                    <td className="p-3 font-medium">{row.type}</td>
                    <td className="p-3 text-right">{row.ciblePercent.toFixed(1)}%</td>
                    <td className="p-3 text-right font-semibold">{formatNumber(row.realise)}</td>
                    <td className="p-3 text-right">{row.realisePercent.toFixed(1)}%</td>
                    <td className={`p-3 text-right font-semibold ${row.ecartPercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {row.ecartPercent >= 0 ? '+' : ''}{row.ecartPercent.toFixed(1)}%
                    </td>
                    <td className="p-3 text-center">
                      {row.conforme ? (
                        <Check className="h-5 w-5 text-green-600 mx-auto" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-yellow-500 mx-auto" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Progression Hebdomadaire */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg text-[#1e3a5f]">PROGRESSION HEBDOMADAIRE</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-primary text-primary-foreground">
                  <th className="text-left p-3">Semaine</th>
                  <th className="text-left p-3">Dates</th>
                  <th className="text-right p-3">Objectif</th>
                  <th className="text-right p-3">Réalisé</th>
                  <th className="text-right p-3">% Atteinte</th>
                  <th className="text-right p-3">Cumul Obj</th>
                  <th className="text-right p-3">Cumul Réel</th>
                  <th className="text-right p-3">% Cumul</th>
                </tr>
              </thead>
              <tbody>
                {data.weeklyProgression.map((row, index) => (
                  <tr key={index} className={index % 2 === 0 ? 'bg-muted/30' : 'bg-background'}>
                    <td className="p-3 font-medium">{row.semaine}</td>
                    <td className="p-3">{row.dates}</td>
                    <td className="p-3 text-right">{formatNumber(row.objectif)}</td>
                    <td className="p-3 text-right font-semibold">{formatNumber(row.realise)}</td>
                    <td className={`p-3 text-right ${row.percentAtteinte >= 100 ? 'text-green-600' : 'text-gray-600'}`}>
                      {row.percentAtteinte.toFixed(1)}%
                    </td>
                    <td className="p-3 text-right text-gray-600">{formatNumber(row.cumulObj)}</td>
                    <td className="p-3 text-right font-semibold">{formatNumber(row.cumulReel)}</td>
                    <td className={`p-3 text-right font-semibold ${row.percentCumul >= 100 ? 'text-green-600' : 'text-gray-600'}`}>
                      {row.percentCumul.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
