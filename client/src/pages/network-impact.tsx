import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Wifi, WifiOff, AlertTriangle, TrendingUp, TrendingDown,
  Activity, MapPin, Clock, Zap, BarChart3, Target, DollarSign
} from "lucide-react";
import { formatNumber } from "@/lib/utils";
import {
  LineChart, Line, BarChart, Bar, ComposedChart,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, Cell,
  ScatterChart, Scatter, ZAxis, Area, AreaChart
} from "recharts";

const COLORS = {
  incidents: '#ef4444',
  downtime: '#f97316',
  churn: '#8b5cf6',
  churnLag1: '#06b6d4',
  churnLag2: '#10b981',
  energy: '#eab308',
  mw: '#3b82f6',
  fiber: '#10b981',
  lte: '#ef4444',
  other: '#6b7280',
  sites: '#8b5cf6',
  revenue: '#22c55e',
  revenueAH: '#3b82f6',
  revenueHN: '#f97316',
  revenueTH: '#8b5cf6',
};

const DEPT_COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f97316', '#8b5cf6', '#eab308', '#06b6d4', '#ec4899', '#6b7280'];

function formatMonth(m: string) {
  const [y, mo] = m.split('-');
  const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
  return `${months[parseInt(mo) - 1]} ${y.slice(2)}`;
}

export default function NetworkImpactPage() {
  const { data: summary, isLoading: loadingSummary } = useQuery<any>({
    queryKey: ['/api/analytics/network/outage-summary'],
  });

  const { data: monthlyOutages, isLoading: loadingMonthly } = useQuery<any[]>({
    queryKey: ['/api/analytics/network/monthly-outages'],
  });

  const { data: deptOutages, isLoading: loadingDept } = useQuery<any[]>({
    queryKey: ['/api/analytics/network/department-outages'],
  });

  const { data: topSites, isLoading: loadingTopSites } = useQuery<any[]>({
    queryKey: ['/api/analytics/network/top-sites'],
  });

  const { data: correlation, isLoading: loadingCorrelation } = useQuery<any>({
    queryKey: ['/api/analytics/network/churn-correlation'],
  });

  const { data: subRevenue, isLoading: loadingSubRevenue } = useQuery<any>({
    queryKey: ['/api/analytics/network/subscriber-revenue'],
  });

  const isLoading = loadingSummary || loadingMonthly || loadingDept || loadingTopSites || loadingCorrelation || loadingSubRevenue;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-gradient-to-r from-red-600 to-orange-600 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <WifiOff className="w-6 h-6" />
              <div>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight">Network Impact Analysis</h1>
                <p className="text-red-100 text-xs hidden sm:block">Outage vs Churn Correlation</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Link href="/">
                <Button variant="ghost" size="sm" className="bg-white/10 hover:bg-white/20 text-white">
                  <BarChart3 className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">CEO</span>
                </Button>
              </Link>
              <Link href="/kpi-tracker">
                <Button variant="ghost" size="sm" className="bg-white/10 hover:bg-white/20 text-white">
                  <Target className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">KPI</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {loadingSummary ? (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-28" />)}
          </div>
        ) : summary && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <Card className="border-red-200 bg-red-50">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 text-red-600 mb-1">
                    <AlertTriangle className="w-4 h-4" />
                    <span className="text-xs font-medium">Total Incidents</span>
                  </div>
                  <p className="text-2xl font-bold text-red-700">{formatNumber(summary.totalEvents)}</p>
                  <p className="text-xs text-red-500 mt-1">{summary.dateRange.from} to {summary.dateRange.to}</p>
                </CardContent>
              </Card>

              <Card className="border-orange-200 bg-orange-50">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 text-orange-600 mb-1">
                    <Clock className="w-4 h-4" />
                    <span className="text-xs font-medium">Total Downtime</span>
                  </div>
                  <p className="text-2xl font-bold text-orange-700">{formatNumber(summary.totalDowntimeHours)}h</p>
                  <p className="text-xs text-orange-500 mt-1">Avg: {summary.avgDurationHours}h per incident</p>
                </CardContent>
              </Card>

              <Card className="border-purple-200 bg-purple-50">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 text-purple-600 mb-1">
                    <Wifi className="w-4 h-4" />
                    <span className="text-xs font-medium">Sites Affected</span>
                  </div>
                  <p className="text-2xl font-bold text-purple-700">{summary.uniqueSitesAffected}</p>
                  <p className="text-xs text-purple-500 mt-1">of {summary.totalSites} total sites</p>
                </CardContent>
              </Card>

              <Card className="border-yellow-200 bg-yellow-50">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 text-yellow-600 mb-1">
                    <Zap className="w-4 h-4" />
                    <span className="text-xs font-medium">Top Cause</span>
                  </div>
                  <p className="text-lg font-bold text-yellow-700">{summary.problemTypes?.[0]?.type || '-'}</p>
                  <p className="text-xs text-yellow-500 mt-1">{summary.problemTypes?.[0]?.pct}% of incidents</p>
                </CardContent>
              </Card>

              <Card className="border-blue-200 bg-blue-50">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 text-blue-600 mb-1">
                    <Activity className="w-4 h-4" />
                    <span className="text-xs font-medium">Avg/Month</span>
                  </div>
                  <p className="text-2xl font-bold text-blue-700">
                    {monthlyOutages ? Math.round(monthlyOutages.reduce((s: number, m: any) => s + m.totalIncidents, 0) / monthlyOutages.length) : '-'}
                  </p>
                  <p className="text-xs text-blue-500 mt-1">incidents per month</p>
                </CardContent>
              </Card>
            </div>

            {summary.problemTypes && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">Breakdown by Problem Type</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {summary.problemTypes.map((pt: any) => (
                      <Badge key={pt.type} variant="outline" className="text-xs py-1 px-3">
                        {pt.type}: {formatNumber(pt.count)} ({pt.pct}%)
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500" />
                Monthly Outage Trend
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingMonthly ? <Skeleton className="h-72" /> : monthlyOutages && (
                <ResponsiveContainer width="100%" height={300}>
                  <ComposedChart data={monthlyOutages}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={50} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} />
                    <Tooltip
                      formatter={(val: number, name: string) => [formatNumber(val), name]}
                      labelFormatter={formatMonth}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="totalIncidents" name="Incidents" fill={COLORS.incidents} opacity={0.8} />
                    <Line yAxisId="right" type="monotone" dataKey="totalDowntimeHours" name="Downtime (hrs)" stroke={COLORS.downtime} strokeWidth={2} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-500" />
                Outages by Department
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingDept ? <Skeleton className="h-72" /> : deptOutages && (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={deptOutages} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="department" tick={{ fontSize: 10 }} width={80} />
                    <Tooltip formatter={(val: number) => [formatNumber(val)]} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="totalIncidents" name="Incidents" fill={COLORS.incidents} opacity={0.8}>
                      {deptOutages.map((_: any, i: number) => (
                        <Cell key={i} fill={DEPT_COLORS[i % DEPT_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        {correlation && (
          <>
            <Card className="border-purple-200">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-purple-500" />
                    Outage Incidents vs Churn Rate (Monthly Correlation)
                  </CardTitle>
                  <div className="flex gap-2">
                    <Badge variant="outline" className="text-xs bg-red-50 text-red-700">Incidents</Badge>
                    <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700">Churn %</Badge>
                    <Badge variant="outline" className="text-xs bg-cyan-50 text-cyan-700">Churn +1M</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={350}>
                  <ComposedChart data={correlation.monthlyCorrelation.filter((d: any) => d.churnRate !== null || d.churnRateLag1 !== null)}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={50} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} label={{ value: 'Incidents', angle: -90, position: 'insideLeft', style: { fontSize: 10 } }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} label={{ value: 'Churn %', angle: 90, position: 'insideRight', style: { fontSize: 10 } }} />
                    <Tooltip
                      formatter={(val: any, name: string) => {
                        if (typeof val !== 'number' || val === null) return ['-', name];
                        if (name.includes('Churn')) return [`${val.toFixed(2)}%`, name];
                        return [formatNumber(val), name];
                      }}
                      labelFormatter={formatMonth}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="incidents" name="Outage Incidents" fill={COLORS.incidents} opacity={0.6} />
                    <Line yAxisId="right" type="monotone" dataKey="churnRate" name="Churn % (same month)" stroke={COLORS.churn} strokeWidth={2} dot={{ r: 3 }} connectNulls />
                    <Line yAxisId="right" type="monotone" dataKey="churnRateLag1" name="Churn % (+1 month lag)" stroke={COLORS.churnLag1} strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} connectNulls />
                  </ComposedChart>
                </ResponsiveContainer>
                <p className="text-xs text-gray-500 mt-2 italic">
                  The "+1 month lag" line shows churn one month after the outages occurred, helping identify delayed customer loss due to network issues.
                </p>
              </CardContent>
            </Card>

            <Card className="border-orange-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-orange-500" />
                  Downtime Hours vs Customer Losses
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <ComposedChart data={correlation.monthlyCorrelation.filter((d: any) => d.lostCustomers !== null)}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={50} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} label={{ value: 'Downtime (hrs)', angle: -90, position: 'insideLeft', style: { fontSize: 10 } }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} label={{ value: 'Lost Customers', angle: 90, position: 'insideRight', style: { fontSize: 10 } }} />
                    <Tooltip
                      formatter={(val: any, name: string) => {
                        if (typeof val !== 'number') return ['-', name];
                        return [formatNumber(val), name];
                      }}
                      labelFormatter={formatMonth}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area yAxisId="left" type="monotone" dataKey="downtimeHours" name="Downtime Hours" fill={COLORS.downtime} stroke={COLORS.downtime} fillOpacity={0.3} />
                    <Line yAxisId="right" type="monotone" dataKey="lostCustomers" name="Lost Customers" stroke={COLORS.churn} strokeWidth={2} dot={{ r: 4 }} connectNulls />
                  </ComposedChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="border-green-200">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-green-500" />
                    Outage Incidents vs Monthly Revenue (MRR)
                  </CardTitle>
                  <div className="flex gap-2">
                    <Badge variant="outline" className="text-xs bg-red-50 text-red-700">Incidents</Badge>
                    <Badge variant="outline" className="text-xs bg-green-50 text-green-700">Revenue</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={350}>
                  <ComposedChart data={correlation.monthlyCorrelation.filter((d: any) => d.totalMRR !== null)}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={50} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} label={{ value: 'Incidents', angle: -90, position: 'insideLeft', style: { fontSize: 10 } }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} tickFormatter={(v: number) => `$${(v / 1000000).toFixed(1)}M`} label={{ value: 'MRR (USD)', angle: 90, position: 'insideRight', style: { fontSize: 10 } }} />
                    <Tooltip
                      formatter={(val: any, name: string) => {
                        if (typeof val !== 'number' || val === null) return ['-', name];
                        if (name.includes('Revenue') || name.includes('MRR')) return [`$${formatNumber(Math.round(val))}`, name];
                        return [formatNumber(val), name];
                      }}
                      labelFormatter={formatMonth}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="incidents" name="Outage Incidents" fill={COLORS.incidents} opacity={0.5} />
                    <Line yAxisId="right" type="monotone" dataKey="totalMRR" name="Total MRR (USD)" stroke={COLORS.revenue} strokeWidth={3} dot={{ r: 4 }} connectNulls />
                  </ComposedChart>
                </ResponsiveContainer>
                <p className="text-xs text-gray-500 mt-2 italic">
                  Shows relationship between network outage frequency and monthly recurring revenue. Revenue drops may follow high-outage months as customers churn.
                </p>
              </CardContent>
            </Card>

            <Card className="border-blue-200">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-blue-500" />
                    Revenue by Entity vs Downtime Hours
                  </CardTitle>
                  <div className="flex gap-2">
                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700">Access Haiti</Badge>
                    <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700">Hainet</Badge>
                    <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700">Tele Haiti</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={350}>
                  <ComposedChart data={correlation.monthlyCorrelation.filter((d: any) => d.revenueAH !== null)}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={50} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} tickFormatter={(v: number) => `$${(v / 1000000).toFixed(1)}M`} label={{ value: 'Revenue (USD)', angle: -90, position: 'insideLeft', style: { fontSize: 10 } }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} label={{ value: 'Downtime (hrs)', angle: 90, position: 'insideRight', style: { fontSize: 10 } }} />
                    <Tooltip
                      formatter={(val: any, name: string) => {
                        if (typeof val !== 'number' || val === null) return ['-', name];
                        if (name.includes('Downtime')) return [`${formatNumber(Math.round(val))} hrs`, name];
                        return [`$${formatNumber(Math.round(val))}`, name];
                      }}
                      labelFormatter={formatMonth}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="revenueAH" name="Access Haiti" fill={COLORS.revenueAH} stackId="rev" opacity={0.8} />
                    <Bar yAxisId="left" dataKey="revenueHN" name="Hainet" fill={COLORS.revenueHN} stackId="rev" opacity={0.8} />
                    <Bar yAxisId="left" dataKey="revenueTH" name="Tele Haiti" fill={COLORS.revenueTH} stackId="rev" opacity={0.8} />
                    <Line yAxisId="right" type="monotone" dataKey="downtimeHours" name="Downtime Hours" stroke={COLORS.downtime} strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} connectNulls />
                  </ComposedChart>
                </ResponsiveContainer>
                <p className="text-xs text-gray-500 mt-2 italic">
                  Stacked revenue by entity alongside total downtime hours. High downtime months tend to coincide with or precede revenue declines.
                </p>
              </CardContent>
            </Card>
          </>
        )}

        {loadingSubRevenue ? <Skeleton className="h-96" /> : subRevenue && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="border-green-200 bg-green-50">
                <CardContent className="pt-4 pb-3">
                  <p className="text-xs text-green-600 font-medium">Active MRR</p>
                  <p className="text-xl font-bold text-green-700">${formatNumber(Math.round(subRevenue.summary.totalMRR))}</p>
                  <p className="text-xs text-green-500">{formatNumber(subRevenue.summary.activeAccounts)} active accounts</p>
                </CardContent>
              </Card>
              <Card className="border-orange-200 bg-orange-50">
                <CardContent className="pt-4 pb-3">
                  <p className="text-xs text-orange-600 font-medium">Revenue At Risk (On-Hold)</p>
                  <p className="text-xl font-bold text-orange-700">${formatNumber(Math.round(subRevenue.summary.atRiskMRR))}</p>
                  <p className="text-xs text-orange-500">{formatNumber(subRevenue.summary.onHoldAccounts)} on-hold accounts</p>
                </CardContent>
              </Card>
              <Card className="border-red-200 bg-red-50">
                <CardContent className="pt-4 pb-3">
                  <p className="text-xs text-red-600 font-medium">Cancelled Accounts</p>
                  <p className="text-xl font-bold text-red-700">{formatNumber(subRevenue.summary.cancelledAccounts)}</p>
                  <p className="text-xs text-red-500">of {formatNumber(subRevenue.summary.totalAccounts)} total</p>
                </CardContent>
              </Card>
              <Card className="border-blue-200 bg-blue-50">
                <CardContent className="pt-4 pb-3">
                  <p className="text-xs text-blue-600 font-medium">Entity Breakdown</p>
                  <div className="space-y-1 mt-1">
                    {subRevenue.byEntity.map((e: any) => (
                      <div key={e.entity} className="flex justify-between text-xs">
                        <span className="text-blue-700">{e.entity}</span>
                        <span className="font-medium">${formatNumber(Math.round(e.activeMRR))}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card className="border-green-300">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-green-600" />
                  Revenue at Risk by Department (Subscriber Data - 129K accounts)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={400}>
                  <ComposedChart data={subRevenue.departmentCorrelation} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}K`} />
                    <YAxis type="category" dataKey="department" tick={{ fontSize: 11 }} width={90} />
                    <Tooltip
                      formatter={(val: any, name: string) => {
                        if (typeof val !== 'number') return ['-', name];
                        if (name.includes('$') || name.includes('MRR') || name.includes('Revenue')) return [`$${formatNumber(Math.round(val))}`, name];
                        if (name.includes('%')) return [`${val.toFixed(1)}%`, name];
                        return [formatNumber(val), name];
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="activeMRR" name="Active MRR ($)" fill="#22c55e" opacity={0.8} stackId="rev" />
                    <Bar dataKey="atRiskMRR" name="At-Risk MRR ($)" fill="#f97316" opacity={0.8} stackId="rev" />
                  </ComposedChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="border-red-300">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  Department Revenue Impact: Outages vs Revenue at Risk
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-gray-500 text-xs">
                        <th className="pb-2 pr-3">Department</th>
                        <th className="pb-2 pr-3 text-right">Active MRR</th>
                        <th className="pb-2 pr-3 text-right">At-Risk MRR</th>
                        <th className="pb-2 pr-3 text-right">Active / Total</th>
                        <th className="pb-2 pr-3 text-right">Lost %</th>
                        <th className="pb-2 pr-3 text-right">Outage Incidents</th>
                        <th className="pb-2 pr-3 text-right">Downtime (hrs)</th>
                        <th className="pb-2 text-right">$/Incident</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subRevenue.departmentCorrelation.map((row: any) => (
                        <tr key={row.department} className="border-b border-gray-50 hover:bg-gray-50">
                          <td className="py-2 pr-3 font-medium">{row.department}</td>
                          <td className="py-2 pr-3 text-right text-green-600 font-medium">${formatNumber(Math.round(row.activeMRR))}</td>
                          <td className="py-2 pr-3 text-right text-orange-600">${formatNumber(Math.round(row.atRiskMRR))}</td>
                          <td className="py-2 pr-3 text-right">{formatNumber(row.activeAccounts)} / {formatNumber(row.totalAccounts)}</td>
                          <td className="py-2 pr-3 text-right">
                            <Badge variant={row.lostRevenuePct > 40 ? "destructive" : row.lostRevenuePct > 25 ? "default" : "secondary"} className="text-xs">
                              {row.lostRevenuePct}%
                            </Badge>
                          </td>
                          <td className="py-2 pr-3 text-right font-medium">{formatNumber(row.outageIncidents)}</td>
                          <td className="py-2 pr-3 text-right text-orange-600">{formatNumber(row.outageHours)}</td>
                          <td className="py-2 text-right text-red-600 font-medium">{row.revenuePerIncident > 0 ? `$${formatNumber(row.revenuePerIncident)}` : '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-gray-500 mt-3 italic">
                  Based on 129,642 subscriber records. "At-Risk MRR" = revenue from On-Hold accounts. "Lost %" = (On-Hold + Cancelled) / Total accounts.
                  "$/Incident" shows how much at-risk revenue corresponds to each outage incident in that department.
                </p>
              </CardContent>
            </Card>
          </>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <MapPin className="w-4 h-4 text-red-500" />
                Department Outage Severity
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingDept ? <Skeleton className="h-80" /> : deptOutages && (
                <div className="space-y-3">
                  {deptOutages.map((dept: any, i: number) => {
                    const maxIncidents = Math.max(...deptOutages.map((d: any) => d.totalIncidents));
                    const pct = (dept.totalIncidents / maxIncidents) * 100;
                    return (
                      <div key={dept.department} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium">{dept.department}</span>
                          <span className="text-gray-500">
                            {formatNumber(dept.totalIncidents)} incidents | {formatNumber(dept.totalDowntimeHours)}h downtime | {dept.uniqueSites}/{dept.sitesCount} sites
                          </span>
                        </div>
                        <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: DEPT_COLORS[i % DEPT_COLORS.length] }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <WifiOff className="w-4 h-4 text-red-500" />
                Top 15 Most Affected Sites
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingTopSites ? <Skeleton className="h-80" /> : topSites && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-gray-500">
                        <th className="pb-2 pr-2">#</th>
                        <th className="pb-2 pr-2">Site</th>
                        <th className="pb-2 pr-2">Dept</th>
                        <th className="pb-2 pr-2 text-right">Incidents</th>
                        <th className="pb-2 pr-2 text-right">Total (h)</th>
                        <th className="pb-2 text-right">Avg (h)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topSites.slice(0, 15).map((site: any, i: number) => (
                        <tr key={site.site} className="border-b border-gray-50 hover:bg-gray-50">
                          <td className="py-1.5 pr-2 text-gray-400">{i + 1}</td>
                          <td className="py-1.5 pr-2 font-medium">{site.site.replace(/_/g, ' ')}</td>
                          <td className="py-1.5 pr-2">
                            <Badge variant="outline" className="text-[10px] py-0">{site.department}</Badge>
                          </td>
                          <td className="py-1.5 pr-2 text-right font-medium text-red-600">{site.incidents}</td>
                          <td className="py-1.5 pr-2 text-right text-orange-600">{formatNumber(site.totalHours)}</td>
                          <td className="py-1.5 text-right text-gray-500">{site.avgHours}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {correlation?.departmentCorrelation && correlation.departmentCorrelation.length > 0 && (
          <Card className="border-green-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <MapPin className="w-4 h-4 text-green-500" />
                Department Correlation: Outages vs Churn Rate
              </CardTitle>
              <p className="text-xs text-gray-500">Churn: last 6 months (90-day inactivity) | Outages: Aug 2024 – Feb 2026</p>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500 text-xs">
                      <th className="pb-2 pr-4">Department</th>
                      <th className="pb-2 pr-4 text-right">Churn Rate</th>
                      <th className="pb-2 pr-4 text-right">Churned</th>
                      <th className="pb-2 pr-4 text-right">Outage Incidents</th>
                      <th className="pb-2 pr-4 text-right">Outage Hours</th>
                      <th className="pb-2 text-right">Avg Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {correlation.departmentCorrelation.map((row: any) => (
                      <tr key={row.department} className="border-b border-gray-50 hover:bg-gray-50">
                        <td className="py-2 pr-4 font-medium">{row.department}</td>
                        <td className="py-2 pr-4 text-right">
                          <Badge variant={row.churnRate > 30 ? "destructive" : row.churnRate > 20 ? "default" : "secondary"} className="text-xs">
                            {row.churnRate.toFixed(1)}%
                          </Badge>
                        </td>
                        <td className="py-2 pr-4 text-right text-red-600">{formatNumber(row.churnedCustomers)}</td>
                        <td className="py-2 pr-4 text-right font-medium">{formatNumber(row.outageIncidents)}</td>
                        <td className="py-2 pr-4 text-right text-orange-600">{formatNumber(row.outageHours)}</td>
                        <td className="py-2 text-right text-gray-500">{row.outageAvgHours}h</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-500 mt-3 italic">
                Departments with higher outage frequency and duration tend to show elevated churn rates, particularly in areas with limited network redundancy.
              </p>
            </CardContent>
          </Card>
        )}

        {monthlyOutages && (() => {
          const typeColors: Record<string, string> = {
            'Energy': COLORS.energy,
            'MW Transmission': COLORS.mw,
            'Fiber transmission': COLORS.fiber,
            'LTE': COLORS.lte,
            'Other': COLORS.other,
            'N/A': '#94a3b8',
          };
          const allTypes = new Set<string>();
          monthlyOutages.forEach((m: any) => {
            Object.keys(m.byProblemType || {}).forEach(t => allTypes.add(t));
          });
          const topTypes = ['Energy', 'MW Transmission', 'N/A', 'Other', 'Fiber transmission', 'LTE'].filter(t => allTypes.has(t));
          const chartData = monthlyOutages.map((m: any) => {
            const row: any = { month: m.month };
            topTypes.forEach(t => { row[t] = m.byProblemType?.[t] || 0; });
            return row;
          });
          return (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Zap className="w-4 h-4 text-yellow-500" />
                  Incidents by Problem Type (Monthly Stacked)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip labelFormatter={formatMonth} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {topTypes.map((type, i) => (
                      <Bar key={type} dataKey={type} stackId="a" fill={typeColors[type] || DEPT_COLORS[i]} name={type} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          );
        })()}

      </main>
    </div>
  );
}
