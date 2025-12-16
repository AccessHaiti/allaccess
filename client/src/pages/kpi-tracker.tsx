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
  BarChart3, RefreshCw, MessageSquare, AlertTriangle, CheckCircle, XCircle
} from "lucide-react";
import { formatNumber } from "@/lib/utils";
import { 
  LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  ComposedChart, ReferenceLine,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend 
} from "recharts";

interface KPITrackerData {
  summary: {
    objectifTotal: number;
    realiseTotal: number;
    pctAtteinte: number;
    ecart: number;
    objectifClients: number;
    realiseClients: number;
    ratioServicesClient: number;
    ratioTarget: number;
  };
  mix: {
    newSales: { objectif: number; realise: number; pct: number };
    upgradeUpsale: { objectif: number; realise: number; pct: number };
    winback: { objectif: number; realise: number; pct: number };
  };
  dailyTrend: Array<{
    date: string;
    jour: string;
    newSales: number;
    upgrade: number;
    upsale: number;
    winback: number;
    totalJour: number;
    cumul: number;
    objCumul: number;
    pctAtteinte: number;
    clients: number;
  }>;
  weeklyProgress: Array<{
    weekLabel: string;
    objectif: number;
    realise: number;
    pctAtteinte: number;
  }>;
  posPerformance: Array<{
    pos: string;
    objectif: number;
    total: number;
    pctAtteinte: number;
    ecart: number;
    statut: string;
  }>;
  zonePerformance: Array<{
    zone: string;
    objectif: number;
    realise: number;
    pctAtteinte: number;
    contribution: number;
  }>;
  servicePerformance: Array<{
    service: string;
    objectif: number;
    realise: number;
    pctAtteinte: number;
    contribution: number;
  }>;
  planPerformance: Array<{
    plan: string;
    objectif: number;
    realise: number;
    pctAtteinte: number;
    arpu: number;
  }>;
}

const COLORS = {
  newSales: "#3b82f6",
  upgrade: "#10b981",
  upsale: "#f59e0b",
  winback: "#8b5cf6",
  total: "#1f2937",
  target: "#dc2626"
};

const PIE_COLORS = ["#3b82f6", "#10b981", "#8b5cf6"];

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

  const { summary, mix, dailyTrend, weeklyProgress, posPerformance, zonePerformance, servicePerformance, planPerformance } = data;

  const mixChartData = [
    { name: "New Sales", value: mix.newSales.realise, target: mix.newSales.objectif },
    { name: "Upgrade/Upsale", value: mix.upgradeUpsale.realise, target: mix.upgradeUpsale.objectif },
    { name: "Winback", value: mix.winback.realise, target: mix.winback.objectif }
  ];

  return (
    <div className="min-h-screen bg-background">
      <Header onEntityChange={handleEntityChange} onRefresh={refetch} />
      
      <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">KPI Tracker - Décembre 2025</h1>
            <p className="text-muted-foreground mt-1">Suivi des activations et performance commerciale</p>
          </div>
          <div className="flex items-center gap-2 mt-4 md:mt-0">
            {getStatusBadge(summary.pctAtteinte)}
          </div>
        </div>

        {/* KPI Summary Cards - Row 1 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          <Card className="border-l-4 border-l-blue-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-blue-600 mb-2">
                <Target className="h-5 w-5" />
                <span className="text-sm font-medium">Total Activations</span>
              </div>
              <p className="text-3xl font-bold text-foreground">
                {formatNumber(summary.realiseTotal)}
                <span className="text-lg text-muted-foreground ml-2">/ {formatNumber(summary.objectifTotal)}</span>
              </p>
              <div className="mt-3">
                <Progress value={summary.pctAtteinte * 100} className="h-2" />
                <p className={`text-sm mt-1 ${summary.pctAtteinte >= 0.9 ? "text-green-600" : summary.pctAtteinte >= 0.7 ? "text-yellow-600" : "text-red-600"}`}>
                  {(summary.pctAtteinte * 100).toFixed(1)}% atteint ({summary.ecart >= 0 ? "+" : ""}{formatNumber(summary.ecart)})
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-green-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-green-600 mb-2">
                <Users className="h-5 w-5" />
                <span className="text-sm font-medium">Clients Acquis</span>
              </div>
              <p className="text-3xl font-bold text-foreground">
                {formatNumber(summary.realiseClients)}
                <span className="text-lg text-muted-foreground ml-2">/ {formatNumber(summary.objectifClients)}</span>
              </p>
              <div className="mt-3">
                <Progress value={(summary.realiseClients / summary.objectifClients) * 100} className="h-2" />
                <p className="text-sm mt-1 text-muted-foreground">
                  {((summary.realiseClients / summary.objectifClients) * 100).toFixed(1)}% de l'objectif
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-purple-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-purple-600 mb-2">
                <Activity className="h-5 w-5" />
                <span className="text-sm font-medium">Ratio Services/Client</span>
              </div>
              <p className="text-3xl font-bold text-foreground">
                {summary.ratioServicesClient.toFixed(2)}
                <span className="text-lg text-muted-foreground ml-2">/ {summary.ratioTarget.toFixed(1)}</span>
              </p>
              <p className={`text-sm mt-3 ${summary.ratioServicesClient >= summary.ratioTarget ? "text-green-600" : "text-yellow-600"}`}>
                {summary.ratioServicesClient >= summary.ratioTarget ? "Objectif atteint" : "En dessous de la cible"}
              </p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-cyan-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-cyan-600 mb-2">
                <TrendingUp className="h-5 w-5" />
                <span className="text-sm font-medium">Moyenne/Jour</span>
              </div>
              <p className="text-3xl font-bold text-foreground">
                {dailyTrend.length > 0 ? (summary.realiseTotal / dailyTrend.length).toFixed(1) : "0"}
              </p>
              <p className="text-sm mt-3 text-muted-foreground">
                Cible: {(summary.objectifTotal / 31).toFixed(1)}/jour
              </p>
            </CardContent>
          </Card>
        </div>

        {/* KPI Summary Cards - Row 2 (Mix Breakdown) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="border-l-4 border-l-orange-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-orange-600 mb-2">
                <BarChart3 className="h-5 w-5" />
                <span className="text-sm font-medium">New Sales</span>
              </div>
              <p className="text-3xl font-bold text-foreground">
                {formatNumber(mix.newSales.realise)}
                <span className="text-lg text-muted-foreground ml-2">/ {formatNumber(mix.newSales.objectif)}</span>
              </p>
              <div className="mt-3">
                <Progress value={mix.newSales.pct * 100} className="h-2" />
                <p className={`text-sm mt-1 ${mix.newSales.pct >= 0.5 ? "text-green-600" : "text-yellow-600"}`}>
                  {(mix.newSales.pct * 100).toFixed(1)}% (cible 80%)
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-emerald-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-emerald-600 mb-2">
                <TrendingUp className="h-5 w-5" />
                <span className="text-sm font-medium">Upgrade/Upsale</span>
              </div>
              <p className="text-3xl font-bold text-foreground">
                {formatNumber(mix.upgradeUpsale.realise)}
                <span className="text-lg text-muted-foreground ml-2">/ {formatNumber(mix.upgradeUpsale.objectif)}</span>
              </p>
              <div className="mt-3">
                <Progress value={mix.upgradeUpsale.pct * 100} className="h-2" />
                <p className={`text-sm mt-1 ${mix.upgradeUpsale.pct >= 0.5 ? "text-green-600" : "text-yellow-600"}`}>
                  {(mix.upgradeUpsale.pct * 100).toFixed(1)}% (cible 15%)
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-violet-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-violet-600 mb-2">
                <Activity className="h-5 w-5" />
                <span className="text-sm font-medium">Winback</span>
              </div>
              <p className="text-3xl font-bold text-foreground">
                {formatNumber(mix.winback.realise)}
                <span className="text-lg text-muted-foreground ml-2">/ {formatNumber(mix.winback.objectif)}</span>
              </p>
              <div className="mt-3">
                <Progress value={Math.min(mix.winback.pct * 100, 100)} className="h-2" />
                <p className={`text-sm mt-1 ${mix.winback.pct >= 1 ? "text-green-600" : "text-yellow-600"}`}>
                  {(mix.winback.pct * 100).toFixed(1)}% (cible 5%)
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-rose-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-rose-600 mb-2">
                <Target className="h-5 w-5" />
                <span className="text-sm font-medium">Projection Fin Mois</span>
              </div>
              <p className="text-3xl font-bold text-foreground">
                {dailyTrend.length > 0 ? formatNumber(Math.round((summary.realiseTotal / dailyTrend.length) * 31)) : "0"}
              </p>
              <p className={`text-sm mt-3 ${(summary.realiseTotal / dailyTrend.length) * 31 >= summary.objectifTotal ? "text-green-600" : "text-red-600"}`}>
                {dailyTrend.length > 0 ? (
                  (summary.realiseTotal / dailyTrend.length) * 31 >= summary.objectifTotal 
                    ? `+${formatNumber(Math.round((summary.realiseTotal / dailyTrend.length) * 31 - summary.objectifTotal))} vs objectif`
                    : `${formatNumber(Math.round((summary.realiseTotal / dailyTrend.length) * 31 - summary.objectifTotal))} vs objectif`
                ) : "N/A"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Cumulative Progress */}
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
                    <Area 
                      type="monotone" 
                      dataKey="objCumul" 
                      name="Objectif Cumul" 
                      stroke={COLORS.target} 
                      fill={COLORS.target}
                      fillOpacity={0.1}
                      strokeDasharray="5 5"
                    />
                    <Area 
                      type="monotone" 
                      dataKey="cumul" 
                      name="Cumul Réalisé" 
                      stroke={COLORS.newSales} 
                      fill={COLORS.newSales}
                      fillOpacity={0.3}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Daily Activations vs Target */}
          <Card>
            <CardHeader>
              <CardTitle>Activations Quotidiennes vs Cible</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={dailyTrend.map(d => ({ ...d, cibleJour: Math.round(summary.objectifTotal / 31) }))}>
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
                    <ReferenceLine y={Math.round(summary.objectifTotal / 31)} stroke={COLORS.target} strokeDasharray="5 5" label={{ value: "Cible", position: "right", fontSize: 10, fill: COLORS.target }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Charts Row 1b - Detailed breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-1 gap-6 mb-8">
          {/* Daily Activations by Type */}
          <Card>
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
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Mix Chart */}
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
                <div className="flex justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                    New Sales (cible 80%)
                  </span>
                  <span className="font-medium">{(mix.newSales.pct * 100).toFixed(1)}%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-green-500"></div>
                    Upgrade/Upsale (cible 15%)
                  </span>
                  <span className="font-medium">{(mix.upgradeUpsale.pct * 100).toFixed(1)}%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-purple-500"></div>
                    Winback (cible 5%)
                  </span>
                  <span className="font-medium">{(mix.winback.pct * 100).toFixed(1)}%</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Weekly Progress */}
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

          {/* Zone Performance */}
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
                    <Bar dataKey="pctAtteinte" name="% Atteinte" fill={COLORS.newSales}>
                      {zonePerformance.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.pctAtteinte >= 0.9 ? "#10b981" : entry.pctAtteinte >= 0.7 ? "#f59e0b" : "#ef4444"} 
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Services and Plans Performance */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Service Performance */}
          <Card>
            <CardHeader>
              <CardTitle>Performance par Service</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={servicePerformance} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="service" tick={{ fontSize: 10 }} width={60} />
                    <Tooltip formatter={(value: number, name: string) => [formatNumber(value), name === "realise" ? "Réalisé" : "Objectif"]} />
                    <Legend />
                    <Bar dataKey="objectif" name="Objectif" fill="#e5e7eb" />
                    <Bar dataKey="realise" name="Réalisé" fill="#8b5cf6" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 space-y-2">
                {servicePerformance?.slice(0, 3).map((s) => (
                  <div key={s.service} className="flex justify-between items-center text-sm">
                    <span className="font-medium">{s.service}</span>
                    <div className="flex items-center gap-2">
                      <span className={s.pctAtteinte >= 0.5 ? "text-green-600" : "text-yellow-600"}>
                        {(s.pctAtteinte * 100).toFixed(1)}%
                      </span>
                      <span className="text-muted-foreground">({(s.contribution * 100).toFixed(0)}% contrib)</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Plan Performance */}
          <Card>
            <CardHeader>
              <CardTitle>Performance par Plan</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={planPerformance} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="plan" tick={{ fontSize: 10 }} width={80} />
                    <Tooltip formatter={(value: number, name: string) => [formatNumber(value), name === "realise" ? "Réalisé" : "Objectif"]} />
                    <Legend />
                    <Bar dataKey="objectif" name="Objectif" fill="#e5e7eb" />
                    <Bar dataKey="realise" name="Réalisé" fill="#f59e0b" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 space-y-2">
                {planPerformance?.slice(0, 3).map((p) => (
                  <div key={p.plan} className="flex justify-between items-center text-sm">
                    <span className="font-medium">{p.plan}</span>
                    <div className="flex items-center gap-2">
                      <span className={p.pctAtteinte >= 0.5 ? "text-green-600" : "text-yellow-600"}>
                        {(p.pctAtteinte * 100).toFixed(1)}%
                      </span>
                      <span className="text-muted-foreground">(ARPU ${p.arpu})</span>
                    </div>
                  </div>
                ))}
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
                    <th className="text-right p-3 font-medium">Objectif</th>
                    <th className="text-right p-3 font-medium">Réalisé</th>
                    <th className="text-right p-3 font-medium">% Atteinte</th>
                    <th className="text-right p-3 font-medium">Écart</th>
                    <th className="text-center p-3 font-medium">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {posPerformance.map((pos, index) => (
                    <tr key={pos.pos} className={index % 2 === 0 ? "bg-background" : "bg-muted/50"}>
                      <td className="p-3 font-medium">{pos.pos}</td>
                      <td className="p-3 text-right">{formatNumber(pos.objectif)}</td>
                      <td className="p-3 text-right">{formatNumber(pos.total)}</td>
                      <td className="p-3 text-right">{(pos.pctAtteinte * 100).toFixed(1)}%</td>
                      <td className={`p-3 text-right ${pos.ecart >= 0 ? "text-green-600" : "text-red-600"}`}>
                        {pos.ecart >= 0 ? "+" : ""}{formatNumber(pos.ecart)}
                      </td>
                      <td className="p-3 text-center">
                        {getStatusIcon(pos.pctAtteinte)}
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

function Header({ onEntityChange, onRefresh }: { onEntityChange: (entity: string) => void; onRefresh?: () => void }) {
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
          </div>
        </div>
      </div>
    </header>
  );
}
