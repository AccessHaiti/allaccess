import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  DollarSign, Users, Activity, AlertTriangle, TrendingUp, TrendingDown, 
  BarChart3, Building, RefreshCw, MessageSquare, Target, FileSpreadsheet
} from "lucide-react";
import { formatNumber, formatCurrency } from "@/lib/utils";
import { Link } from "wouter";
import { 
  BarChart, Bar, 
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, PieChart, Pie, Cell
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

  const { data: summary, isLoading: summaryLoading, error: summaryError, refetch } = useQuery<CEOSummary>({
    queryKey: ["/api/analytics/ceo/summary"],
    refetchInterval: 60000,
  });

  const { data: arpuReport } = useQuery<ARPUReport>({
    queryKey: ["/api/analytics/ceo/arpu-report"],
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

  const COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b'];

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
          <div className="flex items-center gap-2 mt-2 md:mt-0 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            <FileSpreadsheet className="h-5 w-5 text-green-600" />
            <span className="text-sm text-green-700 font-medium">Data Source: Excel Report December 2025</span>
          </div>
        </div>

        {summary.aiInsight && (
          <Card className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white mb-6">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <BarChart3 className="h-8 w-8 flex-shrink-0 mt-1" />
                <div>
                  <h3 className="font-bold text-lg mb-1">Executive Summary</h3>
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
                  <p className="text-xs text-blue-600 mt-1">Monthly Recurring Revenue</p>
                </div>
                <DollarSign className="h-12 w-12 text-blue-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-600">Total Subscribers</p>
                  <p className="text-3xl font-bold text-green-800">{formatNumber(summary.totalCustomers)}</p>
                  <p className="text-xs text-green-600 mt-1">Active Customers</p>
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
                  <p className="text-xs text-purple-600 mt-1">Avg Revenue Per User</p>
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
                    {summary.averageChurn.toFixed(2)}%
                  </p>
                  <p className="text-xs text-orange-600 mt-1">Monthly Churn Rate</p>
                </div>
                <AlertTriangle className="h-12 w-12 text-orange-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        {arpuReport && (
          <>
            <h2 className="text-2xl font-bold mb-4 text-gray-800 flex items-center gap-2">
              <FileSpreadsheet className="h-6 w-6 text-green-600" />
              ARPU Report - December 2025 (Excel Data)
            </h2>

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
                        <Bar dataKey="subs" name="Subscribers" fill="#3b82f6" />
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
                        <Bar dataKey="revenue" name="Revenue" fill="#10b981" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <Card>
                <CardHeader>
                  <CardTitle>Subscriber Distribution by Entity</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: "Access Haiti", value: arpuReport.entities.accessHaiti.totalSubs },
                            { name: "Hainet", value: arpuReport.entities.hainet.totalSubs },
                            { name: "Tele Haiti", value: arpuReport.entities.teleHaiti.totalSubs }
                          ]}
                          cx="50%"
                          cy="50%"
                          labelLine={true}
                          label={({ name, value, percent }) => `${name}: ${formatNumber(value)} (${(percent * 100).toFixed(1)}%)`}
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {COLORS.map((color, index) => (
                            <Cell key={`cell-${index}`} fill={color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number) => formatNumber(value)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Revenue Distribution by Entity</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: "Access Haiti", value: arpuReport.entities.accessHaiti.totalRevenue },
                            { name: "Hainet", value: arpuReport.entities.hainet.totalRevenue },
                            { name: "Tele Haiti", value: arpuReport.entities.teleHaiti.totalRevenue }
                          ]}
                          cx="50%"
                          cy="50%"
                          labelLine={true}
                          label={({ name, value, percent }) => `${name}: ${formatCurrency(value)} (${(percent * 100).toFixed(1)}%)`}
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {COLORS.map((color, index) => (
                            <Cell key={`cell-${index}`} fill={color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number) => formatCurrency(value)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card className="mb-6">
              <CardHeader>
                <CardTitle>ARPU by Service and Entity</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Access Haiti */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-2">
                      <h3 className="font-bold text-blue-600">{arpuReport.entities.accessHaiti.name}</h3>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Overall ARPU</p>
                        <p className="font-bold text-lg">{formatCurrency(arpuReport.entities.accessHaiti.overallARPU)}</p>
                      </div>
                    </div>
                    <div className="text-sm space-y-1 mb-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Subscribers:</span>
                        <span className="font-medium">{formatNumber(arpuReport.entities.accessHaiti.totalSubs)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Revenue:</span>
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
                        <p className="text-sm text-muted-foreground">Overall ARPU</p>
                        <p className="font-bold text-lg">{formatCurrency(arpuReport.entities.hainet.overallARPU)}</p>
                      </div>
                    </div>
                    <div className="text-sm space-y-1 mb-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Subscribers:</span>
                        <span className="font-medium">{formatNumber(arpuReport.entities.hainet.totalSubs)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Revenue:</span>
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
                        <p className="text-sm text-muted-foreground">Overall ARPU</p>
                        <p className="font-bold text-lg">{formatCurrency(arpuReport.entities.teleHaiti.overallARPU)}</p>
                      </div>
                    </div>
                    <div className="text-sm space-y-1 mb-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Subscribers:</span>
                        <span className="font-medium">{formatNumber(arpuReport.entities.teleHaiti.totalSubs)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Revenue:</span>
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

        <h2 className="text-2xl font-bold mb-4 text-gray-800">Entity Performance (Excel Data)</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          {summary.entityPerformance.map((entity) => (
            <Card key={entity.entity} className="hover:shadow-lg transition-shadow">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2">
                  <Building className="h-5 w-5" />
                  {entity.entity}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">MRR</p>
                  <p className="text-2xl font-bold text-blue-600">{formatCurrency(entity.mrr)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Subscribers</p>
                  <p className="text-xl font-bold">{formatNumber(entity.customers)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">ARPU</p>
                  <p className="text-xl font-bold">{formatCurrency(entity.arpu)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Churn Rate</p>
                  <p className={`text-xl font-bold ${entity.churn > 5 ? "text-red-600" : "text-green-600"}`}>
                    {entity.churn.toFixed(2)}%
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="bg-amber-50 border-amber-200">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <AlertTriangle className="h-6 w-6 text-amber-600 flex-shrink-0" />
              <div>
                <h3 className="font-bold text-amber-800 mb-2">Historical Analysis Note</h3>
                <p className="text-amber-700">
                  Historical trend analysis (2020-2025) requires historical data that is not currently available in BigQuery. 
                  All data displayed above comes directly from the Excel report for December 2025. 
                  To enable historical analysis, please provide historical Excel reports or confirm BigQuery contains historical records.
                </p>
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
