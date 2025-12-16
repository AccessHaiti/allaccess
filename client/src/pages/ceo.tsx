import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  DollarSign, Users, Activity, AlertTriangle, TrendingUp, TrendingDown, 
  BarChart3, Building, RefreshCw, Download, MessageSquare, Target
} from "lucide-react";
import { formatNumber, formatCurrency } from "@/lib/utils";
import { Link } from "wouter";
import { 
  LineChart, Line, AreaChart, Area, BarChart, Bar, 
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend 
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

export default function CEODashboard() {
  const [, setLocation] = useLocation();
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const { data, isLoading, error, refetch } = useQuery<CEOSummary>({
    queryKey: ["/api/analytics/ceo/summary"],
    refetchInterval: 60000,
  });

  const { data: arpuReport } = useQuery<ARPUReport>({
    queryKey: ["/api/analytics/ceo/arpu-report"],
  });

  useEffect(() => {
    if (data) {
      setLastUpdated(new Date());
    }
  }, [data]);

  const handleEntityChange = (entity: string) => {
    if (entity === "ceo") return;
    setLocation(`/${entity}`);
  };

  const formatChartCurrency = (value: number) => {
    if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `$${(value / 1000).toFixed(0)}K`;
    return `$${value}`;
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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header onEntityChange={handleEntityChange} />
        <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">CEO Dashboard - Loading...</h1>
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

  if (error) {
    return (
      <div className="min-h-screen bg-background">
        <Header onEntityChange={handleEntityChange} />
        <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-red-700 mb-4">
                <AlertTriangle className="h-5 w-5" />
                <span className="font-medium">Error loading CEO Dashboard</span>
              </div>
              <p className="text-red-600 mb-4">Unable to fetch summary data. Please try again.</p>
              <Button onClick={() => refetch()} variant="outline">
                <RefreshCw className="h-4 w-4 mr-2" />
                Retry
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const summary = data || {
    totalMRR: 0,
    mrrGrowth: 0,
    totalCustomers: 0,
    customerGrowth: 0,
    averageARPU: 0,
    averageChurn: 0,
    trends: [],
    customerTrends: [],
    entityPerformance: [],
    topRegions: [],
    alerts: [],
  };

  return (
    <div className="min-h-screen bg-background">
      <Header onEntityChange={handleEntityChange} onRefresh={() => refetch()} />
      
      <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold text-foreground">CEO Dashboard</h1>
            <p className="text-muted-foreground mt-1">
              360° view of HTV Group performance • Last updated: {lastUpdated.toLocaleTimeString()}
            </p>
          </div>
        </div>

        {summary.totalMRR === 0 && summary.totalCustomers === 0 && (
          <Card className="bg-blue-50 border-blue-200 mb-6">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-blue-700 mb-4">
                <AlertTriangle className="h-5 w-5" />
                <span className="font-medium">No Data Available</span>
              </div>
              <p className="text-blue-600 mb-4">Possible causes:</p>
              <ul className="list-disc list-inside text-blue-600 space-y-1">
                <li>No data in BigQuery tables</li>
                <li>Filters too restrictive</li>
                <li>Schema mismatch</li>
                <li>Data needs importing</li>
              </ul>
            </CardContent>
          </Card>
        )}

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
          <Card className="border-l-4 border-l-blue-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-blue-600 mb-2">
                <DollarSign className="h-5 w-5" />
                <span className="text-sm font-medium">Total MRR</span>
              </div>
              <p className="text-3xl font-bold text-foreground">{formatCurrency(summary.totalMRR)}</p>
              <div className={`flex items-center gap-1 mt-2 ${getTrendColor(summary.mrrGrowth)}`}>
                {getTrendIcon(summary.mrrGrowth)}
                <span className="text-sm font-medium">{summary.mrrGrowth >= 0 ? "+" : ""}{summary.mrrGrowth.toFixed(1)}% MoM</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-green-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-green-600 mb-2">
                <Users className="h-5 w-5" />
                <span className="text-sm font-medium">Total Customers</span>
              </div>
              <p className="text-3xl font-bold text-foreground">{formatNumber(summary.totalCustomers)}</p>
              <div className={`flex items-center gap-1 mt-2 ${getTrendColor(summary.customerGrowth)}`}>
                {getTrendIcon(summary.customerGrowth)}
                <span className="text-sm font-medium">{summary.customerGrowth >= 0 ? "+" : ""}{summary.customerGrowth.toFixed(1)}% MoM</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-purple-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-purple-600 mb-2">
                <Activity className="h-5 w-5" />
                <span className="text-sm font-medium">Average ARPU</span>
              </div>
              <p className="text-3xl font-bold text-foreground">{formatCurrency(summary.averageARPU)}</p>
              <p className="text-sm text-muted-foreground mt-2">Per customer/month</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-orange-600">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-orange-600 mb-2">
                <AlertTriangle className="h-5 w-5" />
                <span className="text-sm font-medium">Average Churn Rate</span>
              </div>
              <p className="text-3xl font-bold text-foreground">{summary.averageChurn.toFixed(1)}%</p>
              <p className={`text-sm mt-2 ${summary.averageChurn > 5 ? "text-red-600" : "text-green-600"}`}>
                {summary.averageChurn > 5 ? "⚠️ Above target" : "✓ Within target"}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle>MRR Trend by Entity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={summary.trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={formatChartCurrency} tick={{ fontSize: 11 }} />
                    <Tooltip 
                      formatter={(value: number) => formatCurrency(value)}
                      labelFormatter={(label) => `Period: ${label}`}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="accessHaiti" name="Access Haiti" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="hainet" name="Hainet" stroke="#16a34a" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="teleHaiti" name="Tele Haiti" stroke="#9333ea" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="total" name="Total" stroke="#1f2937" strokeWidth={3} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Customer Growth by Entity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={summary.customerTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={(v) => formatNumber(v)} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value: number) => formatNumber(value)} />
                    <Legend />
                    <Area type="monotone" dataKey="accessHaiti" name="Access Haiti" stackId="1" fill="#3b82f6" stroke="#2563eb" fillOpacity={0.6} />
                    <Area type="monotone" dataKey="hainet" name="Hainet" stackId="1" fill="#10b981" stroke="#16a34a" fillOpacity={0.6} />
                    <Area type="monotone" dataKey="teleHaiti" name="Tele Haiti" stackId="1" fill="#a855f7" stroke="#9333ea" fillOpacity={0.6} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle>Entity MRR Comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.trends.slice(-6)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={formatChartCurrency} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    <Legend />
                    <Bar dataKey="accessHaiti" name="Access Haiti" fill="#3b82f6" />
                    <Bar dataKey="hainet" name="Hainet" fill="#10b981" />
                    <Bar dataKey="teleHaiti" name="Tele Haiti" fill="#a855f7" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Top 10 Regions by Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.topRegions.slice(0, 10)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tickFormatter={formatChartCurrency} tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="department" tick={{ fontSize: 10 }} width={100} />
                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    <Bar dataKey="mrr" name="MRR" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="mb-8">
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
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

        {/* ARPU Report Section */}
        {arpuReport && (
          <>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-foreground mb-2">ARPU Report - {arpuReport.latestMonth}</h2>
              <p className="text-muted-foreground">Detailed subscriber and ARPU analysis by entity and service</p>
            </div>

            {/* HTV Total Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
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

            {/* Service Breakdown Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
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

            {/* ARPU by Service per Entity */}
            <Card className="mb-8">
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

        {summary.alerts && summary.alerts.length > 0 && (
          <Card className="mb-8">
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
                      <span>
                        {alert.severity === "critical" ? "🔴" : alert.severity === "warning" ? "⚠️" : "ℹ️"}
                      </span>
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
