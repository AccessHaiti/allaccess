import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  DollarSign, Users, Activity, AlertTriangle, TrendingUp, TrendingDown, 
  BarChart3, Building, RefreshCw, MessageSquare, Target
} from "lucide-react";
import { formatNumber, formatCurrency } from "@/lib/utils";
import { Link } from "wouter";
import { 
  LineChart, Line, AreaChart, Area, BarChart, Bar, 
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
  ReferenceLine, Cell
} from "recharts";

interface CEOSummary {
  totalMRR: number;
  mrrGrowth: number;
  totalCustomers: number;
  customerGrowth: number;
  averageARPU: number;
  averageChurn: number;
  trends: Array<{
    period: string;
    accessHaiti: number;
    hainet: number;
    teleHaiti: number;
    total: number;
  }>;
  customerTrends: Array<{
    period: string;
    accessHaiti: number;
    hainet: number;
    teleHaiti: number;
  }>;
  entityPerformance: Array<{
    entity: string;
    mrr: number;
    mrrGrowth: number;
    customers: number;
    arpu: number;
    churn: number;
  }>;
  topRegions: Array<{
    department: string;
    mrr: number;
    customers: number;
  }>;
  alerts: Array<{
    severity: "critical" | "warning" | "info";
    message: string;
    entity?: string;
  }>;
  aiInsight?: string;
}

interface ServiceARPU {
  name: string;
  subs: number;
  revenue: number;
  arpu: number;
}

interface EntityARPU {
  name: string;
  totalSubs: number;
  totalRevenue: number;
  churnRate: number;
  overallARPU: number;
  services: ServiceARPU[];
}

interface ARPUReport {
  latestMonth: string;
  entities: {
    accessHaiti: EntityARPU;
    hainet: EntityARPU;
    teleHaiti: EntityARPU;
  };
  htvTotal: {
    totalSubs: number;
    totalRevenue: number;
    overallARPU: number;
  };
  serviceBreakdown: {
    contractInternet: { subs: number; revenue: number };
    prepaidInternet: { subs: number; revenue: number };
    voip: { subs: number; revenue: number };
    tv: { subs: number; revenue: number };
  };
}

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
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const { data: summary, isLoading: summaryLoading, error: summaryError, refetch } = useQuery<CEOSummary>({
    queryKey: ["/api/analytics/ceo/summary"],
    refetchInterval: 60000,
  });

  const { data: arpuReport } = useQuery<ARPUReport>({
    queryKey: ["/api/analytics/ceo/arpu-report"],
  });

  const { data: historical } = useQuery<HistoricalData>({
    queryKey: ["/api/analytics/ceo/historical"],
  });

  useEffect(() => {
    if (summary) {
      setLastUpdated(new Date());
    }
  }, [summary]);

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

  const getTrendIcon = (value: number) => {
    if (value > 0) return <TrendingUp className="h-4 w-4 text-green-600" />;
    if (value < 0) return <TrendingDown className="h-4 w-4 text-red-600" />;
    return <Activity className="h-4 w-4 text-gray-600" />;
  };

  const getTrendColor = (value: number) => {
    if (value > 0) return "text-green-600";
    if (value < 0) return "text-red-600";
    return "text-gray-600";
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

  const formatPeriodYear = (period: string) => {
    if (!period) return '';
    return period.substring(0, 4);
  };

  if (summaryLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header onEntityChange={handleEntityChange} />
        <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-[120px]" />
            ))}
          </div>
          <Skeleton className="h-[300px] mb-6" />
        </main>
      </div>
    );
  }

  if (summaryError || !summary) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header onEntityChange={handleEntityChange} />
        <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-red-500">Failed to load data. Please try again.</p>
              <Button onClick={() => refetch()} className="mt-4">Retry</Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const yearColors = ["#3b82f6", "#10b981", "#eab308", "#f97316", "#ef4444", "#8b5cf6"];
  
  const allQuarterlyValues = historical?.quarterlyHeatmap?.flatMap(h => [h.Q1, h.Q2, h.Q3, h.Q4]).filter(v => v > 0) || [];
  const minQuarterly = allQuarterlyValues.length > 0 ? Math.min(...allQuarterlyValues) : 0;
  const maxQuarterly = allQuarterlyValues.length > 0 ? Math.max(...allQuarterlyValues) : 1;

  return (
    <div className="min-h-screen bg-gray-50">
      <Header onEntityChange={handleEntityChange} onRefresh={() => refetch()} />
      
      <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">CEO Dashboard</h1>
            <p className="text-muted-foreground mt-1">
              360° view of HTV Group performance • Last updated: {lastUpdated.toLocaleTimeString()}
            </p>
          </div>
        </div>

        {summary.aiInsight && (
          <Card className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white mb-6">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <BarChart3 className="h-8 w-8 flex-shrink-0 mt-1" />
                <div>
                  <h3 className="font-bold text-lg mb-1">AI Business Insight</h3>
                  <p className="text-lg text-blue-100">{summary.aiInsight}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-blue-600">Total MRR</p>
                  <p className="text-3xl font-bold text-blue-800">{formatCurrency(summary.totalMRR)}</p>
                  <div className={`flex items-center gap-1 mt-1 ${getTrendColor(summary.mrrGrowth)}`}>
                    {getTrendIcon(summary.mrrGrowth)}
                    <span className="text-sm">{summary.mrrGrowth >= 0 ? "+" : ""}{summary.mrrGrowth.toFixed(1)}%</span>
                  </div>
                </div>
                <DollarSign className="h-12 w-12 text-blue-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-600">Total Customers</p>
                  <p className="text-3xl font-bold text-green-800">{formatNumber(summary.totalCustomers)}</p>
                  <div className={`flex items-center gap-1 mt-1 ${getTrendColor(summary.customerGrowth)}`}>
                    {getTrendIcon(summary.customerGrowth)}
                    <span className="text-sm">{summary.customerGrowth >= 0 ? "+" : ""}{summary.customerGrowth.toFixed(1)}%</span>
                  </div>
                </div>
                <Users className="h-12 w-12 text-green-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-purple-600">Average ARPU</p>
                  <p className="text-3xl font-bold text-purple-800">{formatCurrency(summary.averageARPU)}</p>
                </div>
                <Activity className="h-12 w-12 text-purple-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-orange-600">Average Churn</p>
                  <p className={`text-3xl font-bold ${summary.averageChurn > 5 ? "text-red-600" : "text-orange-800"}`}>
                    {summary.averageChurn.toFixed(1)}%
                  </p>
                </div>
                <AlertTriangle className="h-12 w-12 text-orange-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        <h2 className="text-2xl font-bold text-center mb-6 text-gray-800">
          HTV COMPLETE BUSINESS ANALYSIS: 2020-2025
        </h2>

        {historical && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              <Card className="lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Total Subscriber Base Evolution (2020-2025)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={historical.subscriberTrends} margin={{ top: 20, right: 30, left: 20, bottom: 30 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis 
                          dataKey="period" 
                          tick={{ fontSize: 10 }}
                          tickFormatter={(v, i) => {
                            const year = formatPeriodYear(v);
                            if (i === 0) return year;
                            const prevYear = formatPeriodYear(historical.subscriberTrends[i-1]?.period || '');
                            return year !== prevYear ? year : '';
                          }}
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
                          y={historical.peakSubscribers.count} 
                          stroke="#9ca3af" 
                          strokeDasharray="5 5"
                          label={{ value: `Peak: ${formatNumber(historical.peakSubscribers.count)}`, position: 'top', fontSize: 11 }}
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
                      <AreaChart data={historical.revenueTrends} margin={{ top: 10, right: 20, left: 10, bottom: 30 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis 
                          dataKey="period" 
                          tick={{ fontSize: 9 }}
                          tickFormatter={(v, i) => {
                            const year = formatPeriodYear(v);
                            if (i === 0) return year;
                            const prevYear = formatPeriodYear(historical.revenueTrends[i-1]?.period || '');
                            return year !== prevYear ? year : '';
                          }}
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
                    <LineChart data={historical.arpuTrends} margin={{ top: 10, right: 120, left: 20, bottom: 30 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis 
                        dataKey="period" 
                        tick={{ fontSize: 10 }}
                        tickFormatter={(v, i) => {
                          const year = formatPeriodYear(v);
                          if (i === 0) return year;
                          const prevYear = formatPeriodYear(historical.arpuTrends[i-1]?.period || '');
                          return year !== prevYear ? year : '';
                        }}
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
                      <AreaChart data={historical.churnTrends} margin={{ top: 10, right: 20, left: 10, bottom: 30 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis 
                          dataKey="period" 
                          tick={{ fontSize: 9 }}
                          tickFormatter={(v, i) => {
                            const year = formatPeriodYear(v);
                            if (i === 0) return year;
                            const prevYear = formatPeriodYear(historical.churnTrends[i-1]?.period || '');
                            return year !== prevYear ? year : '';
                          }}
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
                      <BarChart data={historical.annualRevenue} margin={{ top: 20, right: 20, left: 10, bottom: 20 }}>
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
                          {historical.annualRevenue.map((entry, index) => (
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
                      <BarChart data={historical.annualSubsChange} margin={{ top: 20, right: 20, left: 10, bottom: 20 }}>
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
                          {historical.annualSubsChange.map((entry, index) => (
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
                      {historical.quarterlyHeatmap.map((row) => (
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
          </>
        )}

        {arpuReport && (
          <>
            <h2 className="text-2xl font-bold mb-4 text-gray-800">
              ARPU Report - {arpuReport.latestMonth} (Excel Data)
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-2 text-blue-700 mb-2">
                    <Users className="h-5 w-5" />
                    <span className="text-sm font-medium">Total HTV Subscribers</span>
                  </div>
                  <p className="text-3xl font-bold text-blue-800">{formatNumber(arpuReport.htvTotal.totalSubs)}</p>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-2 text-green-700 mb-2">
                    <DollarSign className="h-5 w-5" />
                    <span className="text-sm font-medium">Total HTV Revenue</span>
                  </div>
                  <p className="text-3xl font-bold text-green-800">{formatCurrency(arpuReport.htvTotal.totalRevenue)}</p>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-2 text-purple-700 mb-2">
                    <Activity className="h-5 w-5" />
                    <span className="text-sm font-medium">Overall HTV ARPU</span>
                  </div>
                  <p className="text-3xl font-bold text-purple-800">{formatCurrency(arpuReport.htvTotal.overallARPU)}</p>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <Card>
                <CardHeader>
                  <CardTitle>Subscribers by Service Type</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={[
                        { name: "Internet Contrat", subs: arpuReport.serviceBreakdown.contractInternet.subs },
                        { name: "Internet Prepaid", subs: arpuReport.serviceBreakdown.prepaidInternet.subs },
                        { name: "VoIP", subs: arpuReport.serviceBreakdown.voip.subs },
                        { name: "TV", subs: arpuReport.serviceBreakdown.tv.subs }
                      ]}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tickFormatter={(v) => formatNumber(v)} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(value: number) => formatNumber(value)} />
                        <Bar dataKey="subs" name="Abonnés" fill="#3b82f6" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Revenue by Service Type</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={[
                        { name: "Internet Contrat", revenue: arpuReport.serviceBreakdown.contractInternet.revenue },
                        { name: "Internet Prepaid", revenue: arpuReport.serviceBreakdown.prepaidInternet.revenue },
                        { name: "VoIP", revenue: arpuReport.serviceBreakdown.voip.revenue },
                        { name: "TV", revenue: arpuReport.serviceBreakdown.tv.revenue }
                      ]}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tickFormatter={formatChartCurrency} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(value: number) => formatCurrency(value)} />
                        <Bar dataKey="revenue" name="Revenus" fill="#10b981" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card className="mb-6">
              <CardHeader>
                <CardTitle>ARPU par Service et Entité</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Access Haiti */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-2">
                      <h3 className="font-bold text-blue-600">{arpuReport.entities.accessHaiti.name}</h3>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">ARPU Global</p>
                        <p className="font-bold">{formatCurrency(arpuReport.entities.accessHaiti.overallARPU)}</p>
                      </div>
                    </div>
                    <div className="text-sm space-y-1 mb-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Abonnés:</span>
                        <span className="font-medium">{formatNumber(arpuReport.entities.accessHaiti.totalSubs)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Revenus:</span>
                        <span className="font-medium">{formatCurrency(arpuReport.entities.accessHaiti.totalRevenue)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Churn:</span>
                        <span className={`font-medium ${arpuReport.entities.accessHaiti.churnRate > 5 ? "text-red-600" : "text-green-600"}`}>
                          {arpuReport.entities.accessHaiti.churnRate.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-muted">
                            <th className="text-left p-2">Service</th>
                            <th className="text-right p-2">Subs</th>
                            <th className="text-right p-2">Revenue</th>
                            <th className="text-right p-2">ARPU</th>
                          </tr>
                        </thead>
                        <tbody>
                          {arpuReport.entities.accessHaiti.services.map((service, idx) => (
                            <tr key={service.name} className={idx % 2 === 0 ? "" : "bg-muted/30"}>
                              <td className="p-2 font-medium">{service.name}</td>
                              <td className="p-2 text-right">{formatNumber(service.subs)}</td>
                              <td className="p-2 text-right">{formatCurrency(service.revenue)}</td>
                              <td className="p-2 text-right font-medium text-blue-600">{formatCurrency(service.arpu)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Hainet */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-2">
                      <h3 className="font-bold text-green-600">{arpuReport.entities.hainet.name}</h3>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">ARPU Global</p>
                        <p className="font-bold">{formatCurrency(arpuReport.entities.hainet.overallARPU)}</p>
                      </div>
                    </div>
                    <div className="text-sm space-y-1 mb-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Abonnés:</span>
                        <span className="font-medium">{formatNumber(arpuReport.entities.hainet.totalSubs)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Revenus:</span>
                        <span className="font-medium">{formatCurrency(arpuReport.entities.hainet.totalRevenue)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Churn:</span>
                        <span className={`font-medium ${arpuReport.entities.hainet.churnRate > 5 ? "text-red-600" : "text-green-600"}`}>
                          {arpuReport.entities.hainet.churnRate.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-muted">
                            <th className="text-left p-2">Service</th>
                            <th className="text-right p-2">Subs</th>
                            <th className="text-right p-2">Revenue</th>
                            <th className="text-right p-2">ARPU</th>
                          </tr>
                        </thead>
                        <tbody>
                          {arpuReport.entities.hainet.services.map((service, idx) => (
                            <tr key={service.name} className={idx % 2 === 0 ? "" : "bg-muted/30"}>
                              <td className="p-2 font-medium">{service.name}</td>
                              <td className="p-2 text-right">{formatNumber(service.subs)}</td>
                              <td className="p-2 text-right">{formatCurrency(service.revenue)}</td>
                              <td className="p-2 text-right font-medium text-green-600">{formatCurrency(service.arpu)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Tele Haiti */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-2">
                      <h3 className="font-bold text-purple-600">{arpuReport.entities.teleHaiti.name}</h3>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">ARPU Global</p>
                        <p className="font-bold">{formatCurrency(arpuReport.entities.teleHaiti.overallARPU)}</p>
                      </div>
                    </div>
                    <div className="text-sm space-y-1 mb-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Abonnés:</span>
                        <span className="font-medium">{formatNumber(arpuReport.entities.teleHaiti.totalSubs)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Revenus:</span>
                        <span className="font-medium">{formatCurrency(arpuReport.entities.teleHaiti.totalRevenue)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Churn:</span>
                        <span className={`font-medium ${arpuReport.entities.teleHaiti.churnRate > 5 ? "text-red-600" : "text-green-600"}`}>
                          {arpuReport.entities.teleHaiti.churnRate.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-muted">
                            <th className="text-left p-2">Service</th>
                            <th className="text-right p-2">Subs</th>
                            <th className="text-right p-2">Revenue</th>
                            <th className="text-right p-2">ARPU</th>
                          </tr>
                        </thead>
                        <tbody>
                          {arpuReport.entities.teleHaiti.services.map((service, idx) => (
                            <tr key={service.name} className={idx % 2 === 0 ? "" : "bg-muted/30"}>
                              <td className="p-2 font-medium">{service.name}</td>
                              <td className="p-2 text-right">{formatNumber(service.subs)}</td>
                              <td className="p-2 text-right">{formatCurrency(service.revenue)}</td>
                              <td className="p-2 text-right font-medium text-purple-600">{formatCurrency(service.arpu)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          {summary.entityPerformance.map((entity) => (
            <Card key={entity.entity} className="hover:shadow-lg transition-shadow">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2">
                  <Building className="h-5 w-5" />
                  {entity.entity.toUpperCase()}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">MRR</p>
                  <p className="text-2xl font-bold text-blue-600">{formatCurrency(entity.mrr)}</p>
                  <div className={`flex items-center gap-1 ${getTrendColor(entity.mrrGrowth)}`}>
                    {getTrendIcon(entity.mrrGrowth)}
                    <span className="text-sm">{entity.mrrGrowth >= 0 ? "+" : ""}{entity.mrrGrowth.toFixed(1)}%</span>
                  </div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Customers</p>
                  <p className="text-xl font-bold">{formatNumber(entity.customers)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">ARPU</p>
                  <p className="text-xl font-bold">{formatCurrency(entity.arpu)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Churn Rate</p>
                  <p className={`text-xl font-bold ${entity.churn > 5 ? "text-red-600" : "text-green-600"}`}>
                    {entity.churn.toFixed(1)}%
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {summary.topRegions && summary.topRegions.length > 0 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Top Regions Detail</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted">
                      <th className="text-left p-3 font-medium">Rank</th>
                      <th className="text-left p-3 font-medium">Department</th>
                      <th className="text-right p-3 font-medium">Total MRR</th>
                      <th className="text-right p-3 font-medium">Customers</th>
                      <th className="text-right p-3 font-medium">ARPU</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.topRegions.slice(0, 10).map((region, index) => (
                      <tr key={region.department} className={index % 2 === 0 ? "bg-background" : "bg-muted/50"}>
                        <td className="p-3">{index + 1}</td>
                        <td className="p-3 font-medium">{region.department}</td>
                        <td className="p-3 text-right">{formatCurrency(region.mrr)}</td>
                        <td className="p-3 text-right">{formatNumber(region.customers)}</td>
                        <td className="p-3 text-right">{formatCurrency(region.customers > 0 ? region.mrr / region.customers : 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {summary.alerts && summary.alerts.length > 0 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-600">
                <AlertTriangle className="h-5 w-5" />
                Critical Alerts
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {summary.alerts.map((alert, index) => (
                  <div 
                    key={index}
                    className={`p-4 rounded-lg border ${
                      alert.severity === "critical" ? "bg-red-50 border-red-200" :
                      alert.severity === "warning" ? "bg-yellow-50 border-yellow-200" :
                      "bg-blue-50 border-blue-200"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`font-medium ${
                        alert.severity === "critical" ? "text-red-700" :
                        alert.severity === "warning" ? "text-yellow-700" :
                        "text-blue-700"
                      }`}>
                        {alert.message}
                      </span>
                      {alert.entity && (
                        <span className="text-sm text-muted-foreground">({alert.entity})</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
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
