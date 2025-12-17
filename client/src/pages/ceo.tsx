import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  RefreshCw, MessageSquare, Target
} from "lucide-react";
import { formatNumber, formatCurrency } from "@/lib/utils";
import { Link } from "wouter";
import { 
  LineChart, Line, AreaChart, Area, BarChart, Bar, 
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
  ReferenceLine, Cell
} from "recharts";

interface HistoricalData {
  subscriberTrends: Array<{ period: string; subscribers: number }>;
  peakSubscribers: { count: number; period: string };
  revenueTrends: Array<{ period: string; revenue: number }>;
  arpuTrends: Array<{ period: string; overall: number; internet: number; tv: number; voip: number }>;
  churnTrends: Array<{ period: string; churnRate: number }>;
  annualRevenue: Array<{ year: number; revenue: number }>;
  annualSubsChange: Array<{ year: number; netChange: number }>;
  quarterlyHeatmap: Array<{ year: number; Q1: number; Q2: number; Q3: number; Q4: number }>;
}

export default function CEODashboard() {
  const [, setLocation] = useLocation();

  const { data, isLoading, error, refetch } = useQuery<HistoricalData>({
    queryKey: ["/api/analytics/ceo/historical"],
    refetchInterval: 60000,
  });

  const handleEntityChange = (entity: string) => {
    if (entity === "ceo") return;
    setLocation(`/${entity}`);
  };

  const formatChartCurrency = (value: number) => {
    if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `$${(value / 1000).toFixed(0)}K`;
    return `$${value.toFixed(0)}`;
  };

  const formatK = (value: number) => {
    if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
    return value.toString();
  };

  const getHeatmapColor = (value: number, min: number, max: number) => {
    if (value <= 0) return "#d1d5db";
    if (max === min || max - min === 0 || !isFinite(min) || !isFinite(max)) {
      return "#84cc16";
    }
    const ratio = (value - min) / (max - min);
    if (isNaN(ratio)) return "#84cc16";
    if (ratio > 0.8) return "#22c55e";
    if (ratio > 0.6) return "#84cc16";
    if (ratio > 0.4) return "#eab308";
    if (ratio > 0.2) return "#f97316";
    return "#ef4444";
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header onEntityChange={handleEntityChange} onRefresh={() => refetch()} />
        <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <Skeleton className="h-[300px]" />
            <Skeleton className="h-[300px]" />
          </div>
          <Skeleton className="h-[300px] mb-6" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
            <Skeleton className="h-[250px]" />
            <Skeleton className="h-[250px]" />
            <Skeleton className="h-[250px]" />
          </div>
          <Skeleton className="h-[200px]" />
        </main>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header onEntityChange={handleEntityChange} />
        <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-red-500">Failed to load historical analysis data. Please try again.</p>
              <Button onClick={() => refetch()} className="mt-4">Retry</Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const { subscriberTrends, peakSubscribers, revenueTrends, arpuTrends, churnTrends, annualRevenue, annualSubsChange, quarterlyHeatmap } = data;

  const allQuarterlyValues = quarterlyHeatmap.flatMap(h => [h.Q1, h.Q2, h.Q3, h.Q4]).filter(v => v > 0);
  const minQuarterly = allQuarterlyValues.length > 0 ? Math.min(...allQuarterlyValues) : 0;
  const maxQuarterly = allQuarterlyValues.length > 0 ? Math.max(...allQuarterlyValues) : 1;

  const yearColors = ["#3b82f6", "#10b981", "#eab308", "#f97316", "#ef4444", "#8b5cf6"];

  return (
    <div className="min-h-screen bg-gray-50">
      <Header onEntityChange={handleEntityChange} onRefresh={() => refetch()} />
      
      <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <h1 className="text-2xl font-bold text-center mb-8 text-gray-800">
          HTV COMPLETE BUSINESS ANALYSIS: 2020-2025
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Total Subscriber Base Evolution (2020-2025)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={subscriberTrends} margin={{ top: 20, right: 30, left: 20, bottom: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis 
                      dataKey="period" 
                      tick={{ fontSize: 10 }}
                      interval={11}
                      tickFormatter={(v) => v.substring(0, 4)}
                    />
                    <YAxis 
                      tickFormatter={formatK}
                      tick={{ fontSize: 10 }}
                      domain={[0, 'auto']}
                    />
                    <Tooltip 
                      formatter={(value: number) => [formatNumber(value), "Subscribers"]}
                      labelFormatter={(label) => `Period: ${label}`}
                    />
                    <ReferenceLine 
                      y={peakSubscribers.count} 
                      stroke="#9ca3af" 
                      strokeDasharray="5 5"
                      label={{ value: `Peak: ${formatNumber(peakSubscribers.count)}`, position: 'top', fontSize: 11 }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="subscribers" 
                      stroke="#3b82f6" 
                      fill="#93c5fd"
                      fillOpacity={0.7}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Monthly Revenue Trend</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueTrends} margin={{ top: 10, right: 20, left: 10, bottom: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis 
                      dataKey="period" 
                      tick={{ fontSize: 9 }}
                      interval={11}
                      tickFormatter={(v) => v.substring(0, 4)}
                    />
                    <YAxis 
                      tickFormatter={formatChartCurrency}
                      tick={{ fontSize: 9 }}
                    />
                    <Tooltip 
                      formatter={(value: number) => [formatCurrency(value), "Revenue"]}
                      labelFormatter={(label) => `Period: ${label}`}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="revenue" 
                      stroke="#f97316" 
                      fill="#fed7aa"
                      fillOpacity={0.8}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">ARPU Evolution by Service Type (2020-2025)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={arpuTrends} margin={{ top: 10, right: 120, left: 20, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis 
                    dataKey="period" 
                    tick={{ fontSize: 10 }}
                    interval={11}
                    tickFormatter={(v) => v.substring(0, 4)}
                  />
                  <YAxis 
                    tickFormatter={(v) => `$${v}`}
                    tick={{ fontSize: 10 }}
                    label={{ value: 'ARPU ($)', angle: -90, position: 'insideLeft', fontSize: 11 }}
                  />
                  <Tooltip 
                    formatter={(value: number) => [formatCurrency(value)]}
                    labelFormatter={(label) => `Period: ${label}`}
                  />
                  <Legend 
                    verticalAlign="middle" 
                    align="right" 
                    layout="vertical"
                    wrapperStyle={{ paddingLeft: 20 }}
                  />
                  <Line type="monotone" dataKey="overall" name="Overall ARPU" stroke="#3b82f6" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="internet" name="Internet ARPU" stroke="#a855f7" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="tv" name="TV ARPU" stroke="#eab308" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="voip" name="VoIP ARPU" stroke="#f97316" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Monthly Churn Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={churnTrends} margin={{ top: 10, right: 20, left: 10, bottom: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis 
                      dataKey="period" 
                      tick={{ fontSize: 9 }}
                      interval={11}
                      tickFormatter={(v) => v.substring(0, 4)}
                    />
                    <YAxis 
                      tickFormatter={(v) => `${v.toFixed(1)}%`}
                      tick={{ fontSize: 9 }}
                      label={{ value: 'Churn Rate (%)', angle: -90, position: 'insideLeft', fontSize: 10 }}
                    />
                    <Tooltip 
                      formatter={(value: number) => [`${value.toFixed(2)}%`, "Churn Rate"]}
                      labelFormatter={(label) => `Period: ${label}`}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="churnRate" 
                      stroke="#ef4444" 
                      fill="#fecaca"
                      fillOpacity={0.6}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Annual Revenue Comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={annualRevenue} margin={{ top: 20, right: 20, left: 10, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                    <YAxis 
                      tickFormatter={formatChartCurrency}
                      tick={{ fontSize: 10 }}
                      label={{ value: 'Revenue ($M)', angle: -90, position: 'insideLeft', fontSize: 10 }}
                    />
                    <Tooltip 
                      formatter={(value: number) => [formatCurrency(value), "Revenue"]}
                    />
                    <Bar dataKey="revenue" radius={[4, 4, 0, 0]}>
                      {annualRevenue.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={yearColors[index % yearColors.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Annual Net Subscriber Change</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={annualSubsChange} margin={{ top: 20, right: 20, left: 10, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                    <YAxis 
                      tickFormatter={(v) => v >= 0 ? `+${formatK(v)}` : formatK(v)}
                      tick={{ fontSize: 10 }}
                      label={{ value: 'Net Change', angle: -90, position: 'insideLeft', fontSize: 10 }}
                    />
                    <Tooltip 
                      formatter={(value: number) => [
                        value >= 0 ? `+${formatNumber(value)}` : formatNumber(value), 
                        "Net Change"
                      ]}
                    />
                    <ReferenceLine y={0} stroke="#9ca3af" />
                    <Bar dataKey="netChange" radius={[4, 4, 0, 0]}>
                      {annualSubsChange.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.netChange >= 0 ? "#22c55e" : "#ef4444"} 
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Quarterly Revenue Performance Heatmap ($K)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="text-left p-3 bg-gray-100 font-medium border">Year</th>
                    <th className="text-center p-3 bg-gray-100 font-medium border">Q1</th>
                    <th className="text-center p-3 bg-gray-100 font-medium border">Q2</th>
                    <th className="text-center p-3 bg-gray-100 font-medium border">Q3</th>
                    <th className="text-center p-3 bg-gray-100 font-medium border">Q4</th>
                  </tr>
                </thead>
                <tbody>
                  {quarterlyHeatmap.map((row) => (
                    <tr key={row.year}>
                      <td className="p-3 font-medium border bg-gray-50">{row.year}</td>
                      <td 
                        className="p-3 text-center border font-medium text-white"
                        style={{ backgroundColor: getHeatmapColor(row.Q1, minQuarterly, maxQuarterly) }}
                      >
                        {formatChartCurrency(row.Q1)}
                      </td>
                      <td 
                        className="p-3 text-center border font-medium text-white"
                        style={{ backgroundColor: getHeatmapColor(row.Q2, minQuarterly, maxQuarterly) }}
                      >
                        {formatChartCurrency(row.Q2)}
                      </td>
                      <td 
                        className="p-3 text-center border font-medium text-white"
                        style={{ backgroundColor: getHeatmapColor(row.Q3, minQuarterly, maxQuarterly) }}
                      >
                        {formatChartCurrency(row.Q3)}
                      </td>
                      <td 
                        className="p-3 text-center border font-medium text-white"
                        style={{ backgroundColor: getHeatmapColor(row.Q4, minQuarterly, maxQuarterly) }}
                      >
                        {formatChartCurrency(row.Q4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-end mt-4 gap-2 text-xs">
                <span className="flex items-center gap-1">
                  <div className="w-4 h-4 rounded" style={{ backgroundColor: "#ef4444" }}></div>
                  Low
                </span>
                <span className="flex items-center gap-1">
                  <div className="w-4 h-4 rounded" style={{ backgroundColor: "#f97316" }}></div>
                </span>
                <span className="flex items-center gap-1">
                  <div className="w-4 h-4 rounded" style={{ backgroundColor: "#eab308" }}></div>
                </span>
                <span className="flex items-center gap-1">
                  <div className="w-4 h-4 rounded" style={{ backgroundColor: "#84cc16" }}></div>
                </span>
                <span className="flex items-center gap-1">
                  <div className="w-4 h-4 rounded" style={{ backgroundColor: "#22c55e" }}></div>
                  High
                </span>
              </div>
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
            <span className="text-slate-400 text-sm hidden md:inline">/ CEO Dashboard</span>
          </div>
          
          <div className="flex items-center space-x-2 sm:space-x-4">
            <Select defaultValue="ceo" onValueChange={onEntityChange}>
              <SelectTrigger className="bg-white/10 text-white border-white/20 w-32 sm:w-40 text-sm" data-testid="select-entity-ceo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ceo">CEO Dashboard</SelectItem>
                <SelectItem value="alez">Alèz</SelectItem>
                <SelectItem value="retails">Retails</SelectItem>
                <SelectItem value="billing">Billing</SelectItem>
              </SelectContent>
            </Select>

            <Link href="/kpi-tracker">
              <Button variant="ghost" size="sm" className="bg-white/10 hover:bg-white/20 text-white" data-testid="button-kpi-tracker-ceo">
                <Target className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">KPI Tracker</span>
              </Button>
            </Link>

            <Link href="/query-center">
              <Button variant="ghost" size="sm" className="bg-white/10 hover:bg-white/20 text-white" data-testid="button-query-center-ceo">
                <MessageSquare className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Query Center</span>
              </Button>
            </Link>
            
            {onRefresh && (
              <Button variant="ghost" size="sm" className="bg-white/10 hover:bg-white/20 text-white p-2" onClick={onRefresh} data-testid="button-refresh-ceo">
                <RefreshCw className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
