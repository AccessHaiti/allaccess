import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { 
  Target, Users, TrendingUp, TrendingDown, Activity, 
  BarChart3, RefreshCw, MessageSquare, AlertTriangle, CheckCircle, XCircle, Download, LogOut
} from "lucide-react";
import { useBigQueryAuth } from "@/hooks/useBigQueryAuth";
import { formatNumber } from "@/lib/utils";
import { exportMultipleSheets } from "@/lib/export-utils";
import { 
  LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  ComposedChart, ReferenceLine,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend 
} from "recharts";

interface KPITrackerData {
  periodLabel: string;
  summary: {
    objectifTotal: number;
    realiseTotal: number;
    pctAtteinte: number;
    ecart: number;
    objectifClients: number;
    realiseClients: number;
    ratioServicesClient: number;
    ratioTarget: number;
    daysElapsed: number;
    daysInMonth: number;
  };
  mix: {
    newSales: { objectif: number; realise: number; pct: number };
    upgradeUpsale: { objectif: number; realise: number; pct: number };
    winback: { objectif: number; realise: number; pct: number };
    migration: { objectif: number; realise: number; pct: number };
  };
  dailyTrend: Array<{
    date: string;
    jour: string;
    newSales: number;
    upgrade: number;
    upsale: number;
    winback: number;
    migration: number;
    reconexion: number;
    totalJour: number;
    cumul: number;
    objCumul: number;
    pctAtteinte: number;
    clients: number;
  }>;
  weeklyProgress: Array<{
    weekLabel: string;
    dates: string;
    objectif: number;
    realise: number;
    pctAtteinte: number;
    cumulObj: number;
    cumulReal: number;
    pctCumul: number;
  }>;
  posPerformance: Array<{
    pos: string;
    objectif: number;
    total: number;
    pctAtteinte: number;
    ecart: number;
    statut: string;
    contribution: number;
  }>;
  zonePerformance: Array<{
    zone: string;
    objectif: number;
    realise: number;
    pctAtteinte: number;
    contribution: number;
  }>;
  categoryPerformance: Array<{
    category: string;
    objectif: number;
    realise: number;
    salesCount: number;
    totalPrice: number;
    pctAtteinte: number;
    contribution: number;
  }>;
  planPerformance: Array<{
    plan: string;
    category: string;
    objectif: number;
    realise: number;
    totalPrice: number;
    pctAtteinte: number;
  }>;
}

const COLORS = {
  newSales: "#3b82f6",
  upgrade: "#10b981",
  upsale: "#f59e0b",
  winback: "#8b5cf6",
  migration: "#ec4899",
  reconexion: "#06b6d4",
  total: "#1f2937",
  target: "#dc2626"
};

const PIE_COLORS = ["#3b82f6", "#10b981", "#8b5cf6", "#ec4899"];

const formatCurrency = (value: number) => {
  if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `$${(value / 1000).toFixed(1)}K`;
  return `$${value.toFixed(2)}`;
};

export default function KPITrackerDashboard() {
  const [, setLocation] = useLocation();

  const { data, isLoading, error, refetch } = useQuery<KPITrackerData>({
    queryKey: ["/api/analytics/kpi-tracker"],
    refetchInterval: 60000,
  });

  const handleEntityChange = (entity: string) => {
    if (entity === "kpi-tracker") return;
    setLocation(`/${entity}`);
  };

  const handleExport = () => {
    if (!data) return;
    const sheets: { name: string; data: Record<string, any>[] }[] = [];
    const { summary, mix, dailyTrend, weeklyProgress, posPerformance, zonePerformance, categoryPerformance, planPerformance } = data;

    sheets.push({
      name: 'KPI Summary',
      data: [{
        'Period': data.periodLabel,
        'Objectif Total': summary.objectifTotal,
        'Realise Total': summary.realiseTotal,
        'Atteinte (%)': (summary.pctAtteinte * 100).toFixed(1),
        'Ecart': summary.ecart,
        'Objectif Clients': summary.objectifClients,
        'Realise Clients': summary.realiseClients,
        'Ratio Services/Client': summary.ratioServicesClient,
        'Days Elapsed': summary.daysElapsed,
        'Days in Month': summary.daysInMonth,
      }]
    });

    sheets.push({
      name: 'Sales Mix',
      data: [
        { 'Category': 'New Sales', 'Objectif': mix.newSales.objectif, 'Realise': mix.newSales.realise, 'Atteinte (%)': (mix.newSales.pct * 100).toFixed(1) },
        { 'Category': 'Upgrade/Upsale', 'Objectif': mix.upgradeUpsale.objectif, 'Realise': mix.upgradeUpsale.realise, 'Atteinte (%)': (mix.upgradeUpsale.pct * 100).toFixed(1) },
        { 'Category': 'Winback', 'Objectif': mix.winback.objectif, 'Realise': mix.winback.realise, 'Atteinte (%)': (mix.winback.pct * 100).toFixed(1) },
        { 'Category': 'Migration', 'Objectif': mix.migration.objectif, 'Realise': mix.migration.realise, 'Atteinte (%)': (mix.migration.pct * 100).toFixed(1) },
      ]
    });

    if (dailyTrend?.length) {
      sheets.push({
        name: 'Daily Trend',
        data: dailyTrend.map(d => ({
          'Date': d.date,
          'Day': d.jour,
          'New Sales': d.newSales,
          'Upgrade': d.upgrade,
          'Upsale': d.upsale,
          'Winback': d.winback,
          'Migration': d.migration,
          'Reconnexion': d.reconexion,
          'Total Jour': d.totalJour,
          'Cumul': d.cumul,
          'Obj Cumul': d.objCumul,
          'Atteinte (%)': (d.pctAtteinte * 100).toFixed(1),
          'Clients': d.clients,
        }))
      });
    }

    if (weeklyProgress?.length) {
      sheets.push({
        name: 'Weekly Progress',
        data: weeklyProgress.map(w => ({
          'Week': w.weekLabel,
          'Dates': w.dates,
          'Objectif': w.objectif,
          'Realise': w.realise,
          'Atteinte (%)': (w.pctAtteinte * 100).toFixed(1),
          'Cumul Objectif': w.cumulObj,
          'Cumul Realise': w.cumulReal,
          'Cumul Atteinte (%)': (w.pctCumul * 100).toFixed(1),
        }))
      });
    }

    if (posPerformance?.length) {
      sheets.push({
        name: 'POS Performance',
        data: posPerformance.map(p => ({
          'POS': p.pos,
          'Objectif': p.objectif,
          'Total': p.total,
          'Atteinte (%)': (p.pctAtteinte * 100).toFixed(1),
          'Ecart': p.ecart,
          'Status': p.statut,
          'Contribution (%)': (p.contribution * 100).toFixed(1),
        }))
      });
    }

    if (zonePerformance?.length) {
      sheets.push({
        name: 'Zone Performance',
        data: zonePerformance.map(z => ({
          'Zone': z.zone,
          'Objectif': z.objectif,
          'Realise': z.realise,
          'Atteinte (%)': (z.pctAtteinte * 100).toFixed(1),
          'Contribution (%)': (z.contribution * 100).toFixed(1),
        }))
      });
    }

    if (categoryPerformance?.length) {
      sheets.push({
        name: 'Category Performance',
        data: categoryPerformance.map(c => ({
          'Category': c.category,
          'Objectif': c.objectif,
          'Realise': c.realise,
          'Sales Count': c.salesCount,
          'Total Price ($)': c.totalPrice,
          'Atteinte (%)': (c.pctAtteinte * 100).toFixed(1),
          'Contribution (%)': (c.contribution * 100).toFixed(1),
        }))
      });
    }

    if (planPerformance?.length) {
      sheets.push({
        name: 'Plan Performance',
        data: planPerformance.map(p => ({
          'Plan': p.plan,
          'Category': p.category,
          'Objectif': p.objectif,
          'Realise': p.realise,
          'Total Price ($)': p.totalPrice,
          'Atteinte (%)': (p.pctAtteinte * 100).toFixed(1),
        }))
      });
    }

    exportMultipleSheets(sheets, 'HTV_KPI_Tracker_Report');
  };

  const getStatusBadge = (pct: number) => {
    if (pct >= 0.9) return <Badge className="bg-green-500">En bonne voie</Badge>;
    if (pct >= 0.7) return <Badge className="bg-yellow-500">Attention</Badge>;
    return <Badge className="bg-red-500">En retard</Badge>;
  };

  const getStatusIcon = (pct: number) => {
    if (pct >= 0.9) return <CheckCircle className="h-5 w-5 text-green-500" />;
    if (pct >= 0.7) return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
    return <XCircle className="h-5 w-5 text-red-500" />;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header onEntityChange={handleEntityChange} onRefresh={refetch} />
        <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">KPI Tracker - Chargement...</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-8">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6">
                  <Skeleton className="h-4 w-24 mb-4" />
                  <Skeleton className="h-8 w-32 mb-2" />
                  <Skeleton className="h-4 w-20" />
                </CardContent>
              </Card>
            ))}
          </div>
        </main>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background">
        <Header onEntityChange={handleEntityChange} onRefresh={refetch} />
        <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-6">
              <p className="text-red-600">Erreur lors du chargement des données KPI</p>
              <Button onClick={() => refetch()} className="mt-4">Réessayer</Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const { summary, mix, dailyTrend, weeklyProgress, posPerformance, zonePerformance, categoryPerformance, planPerformance } = data;

  const mixChartData = [
    { name: "New Sales", value: mix.newSales.realise, target: mix.newSales.objectif },
    { name: "Upgrade/Upsale", value: mix.upgradeUpsale.realise, target: mix.upgradeUpsale.objectif },
    { name: "Winback", value: mix.winback.realise, target: mix.winback.objectif },
    { name: "Migration", value: mix.migration.realise, target: mix.migration.objectif }
  ];

  const totalSales = categoryPerformance.reduce((s, c) => s + c.totalPrice, 0);
  const totalTransactions = categoryPerformance.reduce((s, c) => s + c.salesCount, 0);

  return (
    <div className="min-h-screen bg-background">
      <Header onEntityChange={handleEntityChange} onRefresh={refetch} onExport={handleExport} />
      
      <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">KPI Tracker - {data.periodLabel || 'Mois en cours'}</h1>
            <p className="text-muted-foreground mt-1">Suivi des activations et performance commerciale</p>
          </div>
          <div className="flex items-center gap-2 mt-4 md:mt-0">
            {getStatusBadge(summary.pctAtteinte)}
          </div>
        </div>

        {/* Indicateurs Clés - Mois en Cours */}
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-blue-600" />
              Indicateurs Clés - Mois en Cours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
              {[
                { label: "Total Activations", target: summary.objectifTotal, realise: summary.realiseTotal },
                { label: "New Sales", target: mix.newSales.objectif, realise: mix.newSales.realise },
                { label: "Upgrade/Upsale", target: mix.upgradeUpsale.objectif, realise: mix.upgradeUpsale.realise },
                { label: "Winback", target: mix.winback.objectif, realise: mix.winback.realise },
                { label: "Migration", target: mix.migration.objectif, realise: mix.migration.realise },
                { label: "Clients Acquis", target: summary.objectifClients, realise: summary.realiseClients }
              ].map((item) => {
                const pct = item.target > 0 ? item.realise / item.target : 0;
                const pctDisplay = Math.round(pct * 100);
                const color = pct >= 0.9 ? "#10b981" : pct >= 0.5 ? "#f59e0b" : "#ef4444";
                return (
                  <div key={item.label} className="border rounded-lg p-4 text-center">
                    <p className="text-xs text-muted-foreground mb-1">{item.label}</p>
                    <p className="text-xs text-muted-foreground">Target: {formatNumber(item.target)}</p>
                    <div className="relative w-20 h-20 mx-auto my-3">
                      <svg viewBox="0 0 36 36" className="w-20 h-20 transform -rotate-90">
                        <path
                          d="M18 2.0845a 15.9155 15.9155 0 0 1 0 31.831a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none" stroke="#e5e7eb" strokeWidth="3"
                        />
                        <path
                          d="M18 2.0845a 15.9155 15.9155 0 0 1 0 31.831a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none" stroke={color} strokeWidth="3"
                          strokeDasharray={`${Math.min(pctDisplay, 100)}, 100`}
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold" style={{ color }}>
                        {pctDisplay}%
                      </span>
                    </div>
                    <p className="text-2xl font-bold">{formatNumber(item.realise)}</p>
                    <p className="text-xs text-muted-foreground">Réalisé</p>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-blue-700 dark:text-blue-400">{formatNumber(summary.realiseTotal)}</p>
                <p className="text-sm text-muted-foreground">Total Activations</p>
              </div>
              <div className="bg-green-50 dark:bg-green-950/30 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-green-700 dark:text-green-400">{formatNumber(summary.realiseClients)}</p>
                <p className="text-sm text-muted-foreground">Total Clients</p>
              </div>
              <div className="bg-purple-50 dark:bg-purple-950/30 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-purple-700 dark:text-purple-400">{summary.ratioServicesClient.toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">Ratio Client/Service</p>
              </div>
              <div className={`rounded-lg p-4 text-center ${summary.pctAtteinte >= 0.5 ? 'bg-green-50 dark:bg-green-950/30' : 'bg-red-50 dark:bg-red-950/30'}`}>
                <p className={`text-3xl font-bold ${summary.pctAtteinte >= 0.5 ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
                  {(summary.pctAtteinte * 100).toFixed(0)}%
                </p>
                <p className="text-sm text-muted-foreground">Overall Progress</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Sales Targets - Current Month (by product category) */}
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-green-600" />
              Sales Targets - Current Month
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
              {categoryPerformance.map((cat) => {
                const pct = cat.objectif > 0 ? cat.totalPrice / cat.objectif : 0;
                const pctDisplay = Math.round(pct * 100);
                const color = pct >= 0.9 ? "#10b981" : pct >= 0.5 ? "#f59e0b" : "#ef4444";
                return (
                  <div key={cat.category} className="border rounded-lg p-4 text-center">
                    <p className="text-sm font-semibold mb-1">{cat.category}</p>
                    <p className="text-xs text-muted-foreground">Total Price</p>
                    <p className="text-lg font-bold text-blue-600">{formatCurrency(cat.totalPrice)}</p>
                    <p className="text-xs text-muted-foreground">Target: {formatCurrency(cat.objectif)}</p>
                    <div className="relative w-16 h-16 mx-auto my-2">
                      <svg viewBox="0 0 36 36" className="w-16 h-16 transform -rotate-90">
                        <path d="M18 2.0845a 15.9155 15.9155 0 0 1 0 31.831a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="#e5e7eb" strokeWidth="3" />
                        <path d="M18 2.0845a 15.9155 15.9155 0 0 1 0 31.831a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke={color} strokeWidth="3" strokeDasharray={`${Math.min(pctDisplay, 100)}, 100`} />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold" style={{ color }}>{pctDisplay}%</span>
                    </div>
                    <p className="text-xl font-bold">{formatNumber(cat.salesCount)}</p>
                    <p className="text-xs text-muted-foreground">Sales</p>
                    <div className="mt-2">
                      <Progress value={Math.min((cat.salesCount / (cat.objectif > 0 ? cat.objectif / 50 : 1)) * 100, 100)} className="h-1.5" />
                      <div className="flex justify-between text-xs text-muted-foreground mt-1">
                        <span>0</span>
                        <span>{formatNumber(Math.round(cat.objectif / 50))}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-slate-50 dark:bg-slate-950/30 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold">{formatCurrency(totalSales)}</p>
                <p className="text-sm text-muted-foreground">Total Sales</p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-950/30 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold">{formatCurrency(categoryPerformance.reduce((s, c) => s + c.objectif, 0))}</p>
                <p className="text-sm text-muted-foreground">Total Targets</p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-950/30 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold">{formatNumber(totalTransactions)}</p>
                <p className="text-sm text-muted-foreground">Total Transactions</p>
              </div>
              <div className={`rounded-lg p-3 text-center ${totalSales / categoryPerformance.reduce((s, c) => s + c.objectif, 1) >= 0.5 ? 'bg-green-50 dark:bg-green-950/30' : 'bg-red-50 dark:bg-red-950/30'}`}>
                <p className={`text-2xl font-bold ${totalSales / categoryPerformance.reduce((s, c) => s + c.objectif, 1) >= 0.5 ? 'text-green-600' : 'text-red-600'}`}>
                  {(totalSales / categoryPerformance.reduce((s, c) => s + c.objectif, 1) * 100).toFixed(0)}%
                </p>
                <p className="text-sm text-muted-foreground">Overall Progress</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Progression Hebdomadaire */}
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle>Progression Hebdomadaire</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="text-left p-3 font-medium">Semaine</th>
                    <th className="text-left p-3 font-medium">Dates</th>
                    <th className="text-right p-3 font-medium">Objectif</th>
                    <th className="text-right p-3 font-medium">Réalisé</th>
                    <th className="text-right p-3 font-medium">% Atteinte</th>
                    <th className="text-right p-3 font-medium">Cumul Obj</th>
                    <th className="text-right p-3 font-medium">Cumul Réel</th>
                    <th className="text-right p-3 font-medium">% Cumul</th>
                  </tr>
                </thead>
                <tbody>
                  {weeklyProgress.map((week, index) => (
                    <tr key={week.weekLabel} className={index % 2 === 0 ? "bg-background" : "bg-muted/30"}>
                      <td className="p-3 font-medium">{week.weekLabel}</td>
                      <td className="p-3 text-muted-foreground">{week.dates}</td>
                      <td className="p-3 text-right">{formatNumber(week.objectif)}</td>
                      <td className="p-3 text-right font-bold">{formatNumber(week.realise)}</td>
                      <td className={`p-3 text-right ${week.pctAtteinte >= 0.9 ? 'text-green-600' : week.pctAtteinte >= 0.5 ? 'text-yellow-600' : 'text-red-600'}`}>
                        {(week.pctAtteinte * 100).toFixed(1)}%
                      </td>
                      <td className="p-3 text-right">{formatNumber(week.cumulObj)}</td>
                      <td className="p-3 text-right font-bold">{formatNumber(week.cumulReal)}</td>
                      <td className={`p-3 text-right ${week.pctCumul >= 0.9 ? 'text-green-600' : week.pctCumul >= 0.5 ? 'text-yellow-600' : 'text-red-600'}`}>
                        {(week.pctCumul * 100).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle>Progression Cumulative vs Objectif</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={2} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip 
                      formatter={(value: number, name: string) => [formatNumber(value), name === "cumul" ? "Réalisé" : "Objectif"]}
                    />
                    <Legend />
                    <Area type="monotone" dataKey="objCumul" name="Objectif Cumul" stroke={COLORS.target} fill={COLORS.target} fillOpacity={0.1} strokeDasharray="5 5" />
                    <Area type="monotone" dataKey="cumul" name="Cumul Réalisé" stroke={COLORS.newSales} fill={COLORS.newSales} fillOpacity={0.3} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activations Quotidiennes vs Cible</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={dailyTrend.map(d => ({ ...d, cibleJour: Math.round(summary.objectifTotal / summary.daysInMonth) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={2} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value: number, name: string) => [
                      formatNumber(value), 
                      name === "totalJour" ? "Réalisé" : name === "cibleJour" ? "Cible" : name
                    ]} />
                    <Legend />
                    <Bar dataKey="totalJour" name="Activations" fill={COLORS.newSales} />
                    <Line type="monotone" dataKey="cibleJour" name="Cible Jour" stroke={COLORS.target} strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Daily Activations by Type */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Détail Activations par Type</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={1} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="newSales" name="New Sales" stackId="a" fill={COLORS.newSales} />
                  <Bar dataKey="upgrade" name="Upgrade" stackId="a" fill={COLORS.upgrade} />
                  <Bar dataKey="upsale" name="Upsale" stackId="a" fill={COLORS.upsale} />
                  <Bar dataKey="winback" name="Winback" stackId="a" fill={COLORS.winback} />
                  <Bar dataKey="migration" name="Migration" stackId="a" fill={COLORS.migration} />
                  <Bar dataKey="reconexion" name="Reconexion" stackId="a" fill={COLORS.reconexion} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle>Mix des Ventes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={mixChartData}
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    >
                      {mixChartData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => formatNumber(value)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 space-y-2">
                {[
                  { label: "New Sales (cible 77.5%)", color: "bg-blue-500", pct: mix.newSales.pct },
                  { label: "Upgrade/Upsale (cible 15%)", color: "bg-green-500", pct: mix.upgradeUpsale.pct },
                  { label: "Winback (cible 5%)", color: "bg-purple-500", pct: mix.winback.pct },
                  { label: "Migration (cible 2.5%)", color: "bg-pink-500", pct: mix.migration.pct },
                ].map((item) => (
                  <div key={item.label} className="flex justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${item.color}`}></div>
                      {item.label}
                    </span>
                    <span className="font-medium">{(item.pct * 100).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Progression Hebdomadaire</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyProgress} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="weekLabel" tick={{ fontSize: 11 }} width={50} />
                    <Tooltip formatter={(value: number) => formatNumber(value)} />
                    <Legend />
                    <Bar dataKey="objectif" name="Objectif" fill="#e5e7eb" />
                    <Bar dataKey="realise" name="Réalisé" fill={COLORS.newSales} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Performance par Zone</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={zonePerformance} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="zone" tick={{ fontSize: 10 }} width={80} />
                    <Tooltip formatter={(value: number) => `${(value * 100).toFixed(1)}%`} />
                    <Bar dataKey="contribution" name="Contribution" fill={COLORS.newSales}>
                      {zonePerformance.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.contribution >= 0.3 ? "#10b981" : entry.contribution >= 0.1 ? "#f59e0b" : "#ef4444"} 
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Category and Plan Performance */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle>Activations par Catégorie</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value: number, name: string) => [formatNumber(value), name === "salesCount" ? "Réalisé" : name === "totalPrice" ? "Revenue" : name]} />
                    <Legend />
                    <Bar dataKey="salesCount" name="Activations" fill="#8b5cf6" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {categoryPerformance.map((c) => (
                  <div key={c.category} className="flex justify-between items-center text-sm p-2 bg-muted/30 rounded">
                    <span className="font-medium">{c.category}</span>
                    <div className="text-right">
                      <span className="text-blue-600 font-medium">{formatNumber(c.salesCount)}</span>
                      <span className="text-muted-foreground ml-1 text-xs">({(c.contribution * 100).toFixed(0)}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Top Plans (par nombre de ventes)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[280px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-background">
                    <tr className="border-b">
                      <th className="text-left p-2 font-medium">Plan</th>
                      <th className="text-left p-2 font-medium">Cat.</th>
                      <th className="text-right p-2 font-medium">Ventes</th>
                      <th className="text-right p-2 font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {planPerformance.map((p, idx) => (
                      <tr key={`${p.plan}-${idx}`} className={idx % 2 === 0 ? "" : "bg-muted/30"}>
                        <td className="p-2 font-medium text-xs">{p.plan}</td>
                        <td className="p-2 text-xs text-muted-foreground">{p.category}</td>
                        <td className="p-2 text-right font-medium">{formatNumber(p.realise)}</td>
                        <td className="p-2 text-right text-blue-600">{formatCurrency(p.totalPrice)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* POS Performance Table */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Performance par Point de Vente</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted">
                    <th className="text-left p-3 font-medium">POS</th>
                    <th className="text-right p-3 font-medium">Activations</th>
                    <th className="text-right p-3 font-medium">Contribution</th>
                  </tr>
                </thead>
                <tbody>
                  {posPerformance.slice(0, 20).map((pos, index) => (
                    <tr key={pos.pos} className={index % 2 === 0 ? "bg-background" : "bg-muted/50"}>
                      <td className="p-3 font-medium">{pos.pos}</td>
                      <td className="p-3 text-right font-bold">{formatNumber(pos.total)}</td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-20">
                            <Progress value={pos.contribution * 100} className="h-2" />
                          </div>
                          <span className="text-muted-foreground w-12 text-right">{(pos.contribution * 100).toFixed(1)}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

function Header({ onEntityChange, onRefresh, onExport }: { onEntityChange: (entity: string) => void; onRefresh?: () => void; onExport?: () => void }) {
  const { logout } = useBigQueryAuth();
  return (
    <header className="bg-gradient-to-r from-slate-800 to-slate-900 text-white shadow-lg">
      <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-4">
            <Link href="/">
              <span className="text-lg sm:text-xl font-bold tracking-tight cursor-pointer hover:text-blue-300">
                HTV Group Analytics
              </span>
            </Link>
            <span className="text-slate-400 text-sm hidden md:inline">/ KPI Tracker</span>
          </div>
          
          <div className="flex items-center space-x-2 sm:space-x-4">
            <Select defaultValue="kpi-tracker" onValueChange={onEntityChange}>
              <SelectTrigger className="bg-white/10 text-white border-white/20 w-32 sm:w-40 text-sm" data-testid="select-entity-kpi">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ceo">CEO Dashboard</SelectItem>
                <SelectItem value="kpi-tracker">KPI Tracker</SelectItem>
                <SelectItem value="alez">Alez</SelectItem>
                <SelectItem value="retails">Retails</SelectItem>
                <SelectItem value="billing">Billing</SelectItem>
              </SelectContent>
            </Select>

            {onExport && (
              <Button variant="ghost" size="sm" className="bg-white/10 hover:bg-white/20 text-white" onClick={onExport}>
                <Download className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Export</span>
              </Button>
            )}

            <Link href="/query-center">
              <Button variant="ghost" size="sm" className="bg-white/10 hover:bg-white/20 text-white" data-testid="button-query-center-kpi">
                <MessageSquare className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Query Center</span>
              </Button>
            </Link>
            
            {onRefresh && (
              <Button variant="ghost" size="sm" className="bg-white/10 hover:bg-white/20 text-white p-2" onClick={() => onRefresh()} data-testid="button-refresh-kpi">
                <RefreshCw className="w-4 h-4" />
              </Button>
            )}

            <Button variant="ghost" size="sm" className="bg-red-500/20 hover:bg-red-500/40 text-red-300 hover:text-white p-2" onClick={() => logout().then(() => window.location.reload())} title="Sign Out">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
