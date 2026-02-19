import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Fuel, DollarSign, TrendingUp, TrendingDown, BarChart3, MapPin,
  Filter, X, LogOut, ChevronLeft, ChevronRight, Truck, Gauge, Droplets,
  Calendar, Building2, AlertTriangle, ArrowUpDown, Thermometer, Zap, Activity
} from "lucide-react";
import { useBigQueryAuth } from "@/hooks/useBigQueryAuth";
import { formatNumber } from "@/lib/utils";
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, Cell,
  PieChart, Pie, Area, AreaChart, ComposedChart, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, ScatterChart, Scatter, ZAxis
} from "recharts";

const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899', '#f97316', '#6b7280', '#14b8a6'];

function formatMonth(m: string) {
  const [y, mo] = m.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[parseInt(mo) - 1]} ${y.slice(2)}`;
}

function formatCurrency(value: number, currency = 'USD') {
  if (currency === 'HTG') {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value).replace('$', 'HTG ');
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
}

function formatGallons(value: number) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value) + ' gal';
}

function ChangeIndicator({ value, suffix = '%' }: { value: number | null; suffix?: string }) {
  if (value === null || value === undefined) return <span className="text-xs text-muted-foreground">-</span>;
  const isPositive = value > 0;
  return (
    <span className={`text-xs font-medium inline-flex items-center gap-0.5 ${isPositive ? 'text-red-500' : 'text-green-500'}`}>
      {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {isPositive ? '+' : ''}{value.toFixed(1)}{suffix}
    </span>
  );
}

export default function FuelConsumptionPage() {
  const { logout } = useBigQueryAuth();
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [siteFilter, setSiteFilter] = useState<string>('all');
  const [supplierFilter, setSupplierFilter] = useState<string>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [recordsPage, setRecordsPage] = useState(1);
  const [activeTab, setActiveTab] = useState<'overview' | 'deep-dive' | 'alerts'>('overview');

  const filterParams = useMemo(() => {
    const params = new URLSearchParams();
    if (yearFilter !== 'all') params.set('year', yearFilter);
    if (siteFilter !== 'all') params.set('site', siteFilter);
    if (supplierFilter !== 'all') params.set('supplier', supplierFilter);
    return params.toString();
  }, [yearFilter, siteFilter, supplierFilter]);

  const { data: filterOptions } = useQuery<any>({
    queryKey: ['/api/analytics/fuel/filter-options'],
  });

  const { data: summary, isLoading: summaryLoading } = useQuery<any>({
    queryKey: ['/api/analytics/fuel/summary', filterParams],
    queryFn: () => fetch(`/api/analytics/fuel/summary?${filterParams}`, { credentials: 'include' }).then(r => r.json()),
  });

  const { data: monthlyTrend, isLoading: trendLoading } = useQuery<any[]>({
    queryKey: ['/api/analytics/fuel/monthly-trend', filterParams],
    queryFn: () => fetch(`/api/analytics/fuel/monthly-trend?${filterParams}`, { credentials: 'include' }).then(r => r.json()),
  });

  const { data: yearlyComparison } = useQuery<any[]>({
    queryKey: ['/api/analytics/fuel/yearly-comparison'],
  });

  const { data: topSites } = useQuery<any[]>({
    queryKey: ['/api/analytics/fuel/top-sites', filterParams],
    queryFn: () => fetch(`/api/analytics/fuel/top-sites?${filterParams}`, { credentials: 'include' }).then(r => r.json()),
  });

  const { data: supplierBreakdown } = useQuery<any[]>({
    queryKey: ['/api/analytics/fuel/supplier-breakdown', filterParams],
    queryFn: () => fetch(`/api/analytics/fuel/supplier-breakdown?${filterParams}`, { credentials: 'include' }).then(r => r.json()),
  });

  const { data: priceTrend } = useQuery<any[]>({
    queryKey: ['/api/analytics/fuel/price-trend', siteFilter !== 'all' ? `site=${siteFilter}` : ''],
    queryFn: () => {
      const p = new URLSearchParams();
      if (siteFilter !== 'all') p.set('site', siteFilter);
      return fetch(`/api/analytics/fuel/price-trend?${p.toString()}`, { credentials: 'include' }).then(r => r.json());
    },
  });

  const { data: seasonalPatterns } = useQuery<any[]>({
    queryKey: ['/api/analytics/fuel/seasonal-patterns'],
    enabled: activeTab !== 'overview',
  });

  const { data: costAnomalies } = useQuery<any>({
    queryKey: ['/api/analytics/fuel/cost-anomalies', filterParams],
    queryFn: () => fetch(`/api/analytics/fuel/cost-anomalies?${filterParams}`, { credentials: 'include' }).then(r => r.json()),
    enabled: activeTab === 'alerts',
  });

  const { data: siteEfficiency } = useQuery<any>({
    queryKey: ['/api/analytics/fuel/site-efficiency', yearFilter !== 'all' ? `year=${yearFilter}` : ''],
    queryFn: () => {
      const p = new URLSearchParams();
      if (yearFilter !== 'all') p.set('year', yearFilter);
      return fetch(`/api/analytics/fuel/site-efficiency?${p.toString()}`, { credentials: 'include' }).then(r => r.json());
    },
    enabled: activeTab === 'deep-dive',
  });

  const { data: monthOverMonth } = useQuery<any[]>({
    queryKey: ['/api/analytics/fuel/month-over-month'],
    enabled: activeTab === 'deep-dive',
  });

  const { data: exchangeRateImpact } = useQuery<any[]>({
    queryKey: ['/api/analytics/fuel/exchange-rate-impact'],
    enabled: activeTab === 'deep-dive',
  });

  const { data: costHeatmap } = useQuery<any>({
    queryKey: ['/api/analytics/fuel/cost-heatmap'],
    enabled: activeTab === 'deep-dive',
  });

  const recordsParams = useMemo(() => {
    const params = new URLSearchParams();
    if (yearFilter !== 'all') params.set('year', yearFilter);
    if (siteFilter !== 'all') params.set('site', siteFilter);
    if (supplierFilter !== 'all') params.set('supplier', supplierFilter);
    params.set('page', String(recordsPage));
    params.set('pageSize', '25');
    return params.toString();
  }, [yearFilter, siteFilter, supplierFilter, recordsPage]);

  const { data: records } = useQuery<any>({
    queryKey: ['/api/analytics/fuel/records', recordsParams],
    queryFn: () => fetch(`/api/analytics/fuel/records?${recordsParams}`, { credentials: 'include' }).then(r => r.json()),
  });

  const activeFilters = [yearFilter, siteFilter, supplierFilter].filter(f => f !== 'all').length;

  const clearFilters = () => {
    setYearFilter('all');
    setSiteFilter('all');
    setSupplierFilter('all');
    setRecordsPage(1);
  };

  const recentMoM = useMemo(() => {
    if (!monthOverMonth || monthOverMonth.length < 2) return null;
    const last = monthOverMonth[monthOverMonth.length - 1];
    return last;
  }, [monthOverMonth]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
      <header className="glass-nav sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <Link href="/ceo">
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  CEO
                </Button>
              </Link>
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center shadow-sm">
                  <Fuel className="w-4 h-4 text-white" />
                </div>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">Fuel Consumption</h1>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Button
                variant={filtersOpen ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltersOpen(!filtersOpen)}
                className="relative"
              >
                <Filter className="w-4 h-4 mr-1" />
                Filters
                {activeFilters > 0 && (
                  <Badge className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs bg-orange-500">{activeFilters}</Badge>
                )}
              </Button>

              {activeFilters > 0 && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X className="w-4 h-4 mr-1" />
                  Clear
                </Button>
              )}

              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 p-2" onClick={() => logout().then(() => window.location.reload())} title="Sign Out">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {filtersOpen && (
        <div className="bg-white/80 backdrop-blur-sm border-b shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Year</label>
                <Select value={yearFilter} onValueChange={(v) => { setYearFilter(v); setRecordsPage(1); }}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Years</SelectItem>
                    {filterOptions?.years?.map((y: number) => (
                      <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Site</label>
                <Select value={siteFilter} onValueChange={(v) => { setSiteFilter(v); setRecordsPage(1); }}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sites</SelectItem>
                    {filterOptions?.sites?.map((s: string) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Supplier</label>
                <Select value={supplierFilter} onValueChange={(v) => { setSupplierFilter(v); setRecordsPage(1); }}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Suppliers</SelectItem>
                    {filterOptions?.suppliers?.map((s: string) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {summaryLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="glass-card"><CardContent className="p-4"><Skeleton className="h-20 w-full" /></CardContent></Card>
            ))
          ) : (
            <>
              <Card className="glass-card border-l-4 border-l-orange-500">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Droplets className="w-4 h-4 text-orange-500" />
                    <span className="text-xs font-medium text-muted-foreground">Total Gallons</span>
                  </div>
                  <div className="text-2xl font-bold text-foreground">{formatNumber(summary?.totalGallons || 0)}</div>
                  <div className="text-xs text-muted-foreground mt-1">{formatNumber(summary?.totalPurchases || 0)} purchases</div>
                </CardContent>
              </Card>

              <Card className="glass-card border-l-4 border-l-green-500">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <DollarSign className="w-4 h-4 text-green-500" />
                    <span className="text-xs font-medium text-muted-foreground">Total Cost (USD)</span>
                  </div>
                  <div className="text-2xl font-bold text-foreground">{formatCurrency(summary?.totalUSD || 0)}</div>
                  <div className="text-xs text-muted-foreground mt-1">Avg ${summary?.avgPricePerGallonUSD?.toFixed(2) || '0'}/gal</div>
                </CardContent>
              </Card>

              <Card className="glass-card border-l-4 border-l-blue-500">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <DollarSign className="w-4 h-4 text-blue-500" />
                    <span className="text-xs font-medium text-muted-foreground">Total Cost (HTG)</span>
                  </div>
                  <div className="text-2xl font-bold text-foreground">{formatCurrency(summary?.totalHTG || 0, 'HTG')}</div>
                  <div className="text-xs text-muted-foreground mt-1">Avg HTG {summary?.avgPricePerGallonHTG?.toFixed(0) || '0'}/gal</div>
                </CardContent>
              </Card>

              <Card className="glass-card border-l-4 border-l-purple-500">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <MapPin className="w-4 h-4 text-purple-500" />
                    <span className="text-xs font-medium text-muted-foreground">Active Sites</span>
                  </div>
                  <div className="text-2xl font-bold text-foreground">{formatNumber(summary?.uniqueSites || 0)}</div>
                  <div className="text-xs text-muted-foreground mt-1">sites with fuel data</div>
                </CardContent>
              </Card>
            </>
          )}
        </div>

        {/* Tab Navigation */}
        <div className="flex space-x-1 bg-white/60 backdrop-blur-sm rounded-lg p-1 border">
          {[
            { key: 'overview' as const, label: 'Overview', icon: BarChart3 },
            { key: 'deep-dive' as const, label: 'Deep Dive', icon: Activity },
            { key: 'alerts' as const, label: 'Cost Alerts', icon: AlertTriangle },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                activeTab === tab.key
                  ? 'bg-white shadow-sm text-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-white/50'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <TrendingUp className="w-5 h-5 text-orange-500" />
                    Monthly Consumption Trend
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {trendLoading ? (
                    <Skeleton className="h-[300px] w-full" />
                  ) : (
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={monthlyTrend || []} margin={{ left: 10, right: 10, bottom: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={50} />
                          <YAxis yAxisId="gallons" tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
                          <YAxis yAxisId="cost" orientation="right" tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`} />
                          <Tooltip
                            formatter={(value: number, name: string) => {
                              if (name === 'gallons') return [formatGallons(value), 'Gallons'];
                              return [formatCurrency(value), 'Cost USD'];
                            }}
                            labelFormatter={formatMonth}
                          />
                          <Legend />
                          <Bar yAxisId="gallons" dataKey="gallons" name="gallons" fill="#f97316" opacity={0.7} />
                          <Line yAxisId="cost" type="monotone" dataKey="amountUSD" name="cost" stroke="#3b82f6" strokeWidth={2} dot={false} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Gauge className="w-5 h-5 text-red-500" />
                    Price per Gallon Trend (USD)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={priceTrend || []} margin={{ left: 10, right: 10, bottom: 20 }}>
                        <defs>
                          <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0.05} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={50} />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v.toFixed(1)}`} />
                        <Tooltip
                          formatter={(value: number) => [`$${value.toFixed(2)}`, 'Avg Price/Gallon']}
                          labelFormatter={formatMonth}
                        />
                        <Area type="monotone" dataKey="avgPriceUSD" stroke="#ef4444" fill="url(#priceFill)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Calendar className="w-5 h-5 text-blue-500" />
                    Year-over-Year Comparison
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={yearlyComparison || []} margin={{ left: 10, right: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="year" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`} />
                        <Tooltip
                          formatter={(value: number, name: string) => {
                            if (name === 'amountUSD') return [formatCurrency(value), 'Cost USD'];
                            return [formatGallons(value), 'Gallons'];
                          }}
                        />
                        <Legend />
                        <Bar dataKey="amountUSD" name="amountUSD" fill="#3b82f6" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  {yearlyComparison && (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-2 px-2 font-medium text-muted-foreground">Year</th>
                            <th className="text-right py-2 px-2 font-medium text-muted-foreground">Gallons</th>
                            <th className="text-right py-2 px-2 font-medium text-muted-foreground">Cost USD</th>
                            <th className="text-right py-2 px-2 font-medium text-muted-foreground">Avg $/Gal</th>
                            <th className="text-right py-2 px-2 font-medium text-muted-foreground">YoY Change</th>
                          </tr>
                        </thead>
                        <tbody>
                          {yearlyComparison.map((y: any, i: number) => {
                            const prev = i > 0 ? yearlyComparison[i - 1] : null;
                            const yoyChange = prev ? ((y.amountUSD - prev.amountUSD) / prev.amountUSD) * 100 : null;
                            return (
                              <tr key={y.year} className="border-b last:border-0">
                                <td className="py-2 px-2 font-semibold">{y.year}</td>
                                <td className="py-2 px-2 text-right">{formatNumber(y.gallons)}</td>
                                <td className="py-2 px-2 text-right">{formatCurrency(y.amountUSD)}</td>
                                <td className="py-2 px-2 text-right">${y.avgPriceUSD?.toFixed(2)}</td>
                                <td className="py-2 px-2 text-right">
                                  <ChangeIndicator value={yoyChange} />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Truck className="w-5 h-5 text-green-500" />
                    Supplier Breakdown
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={(supplierBreakdown || []).slice(0, 8)}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="gallons"
                          nameKey="supplier"
                          label={({ supplier, pctGallons }: any) => `${supplier} ${pctGallons}%`}
                        >
                          {(supplierBreakdown || []).slice(0, 8).map((_: any, index: number) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number) => formatGallons(value)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  {supplierBreakdown && (
                    <div className="mt-2 space-y-1">
                      {supplierBreakdown.slice(0, 6).map((s: any, i: number) => (
                        <div key={s.supplier} className="flex justify-between items-center py-1 border-b last:border-0">
                          <span className="text-sm flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: COLORS[i % COLORS.length] }}></span>
                            {s.supplier}
                          </span>
                          <span className="text-sm font-medium">{formatGallons(s.gallons)} ({s.pctGallons}%)</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Building2 className="w-5 h-5 text-purple-500" />
                  Top Sites by Consumption
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[400px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topSites || []} layout="vertical" margin={{ left: 100, right: 30 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tickFormatter={(v) => formatGallons(v)} tick={{ fontSize: 10 }} />
                      <YAxis type="category" dataKey="site" tick={{ fontSize: 11 }} width={100} />
                      <Tooltip
                        formatter={(value: number, name: string) => {
                          if (name === 'gallons') return [formatGallons(value), 'Gallons'];
                          return [formatCurrency(value), 'Cost USD'];
                        }}
                      />
                      <Bar dataKey="gallons" fill="#f97316" name="gallons">
                        {(topSites || []).map((_: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {/* DEEP DIVE TAB */}
        {activeTab === 'deep-dive' && (
          <>
            {/* Seasonal Patterns */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Thermometer className="w-5 h-5 text-orange-500" />
                    Seasonal Consumption Patterns
                    <Badge variant="outline" className="text-xs ml-auto">Avg across all years</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {seasonalPatterns ? (
                    <>
                      <div className="h-[280px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart data={seasonalPatterns} margin={{ left: 10, right: 10 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                            <YAxis yAxisId="gallons" tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
                            <YAxis yAxisId="cost" orientation="right" tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`} />
                            <Tooltip
                              formatter={(value: number, name: string) => {
                                if (name === 'avgGallons') return [formatGallons(value), 'Avg Monthly Gallons'];
                                return [formatCurrency(value), 'Avg Monthly Cost'];
                              }}
                            />
                            <Legend />
                            <Bar yAxisId="gallons" dataKey="avgGallons" name="avgGallons" fill="#f97316" opacity={0.8} />
                            <Line yAxisId="cost" type="monotone" dataKey="avgCostUSD" name="avgCostUSD" stroke="#10b981" strokeWidth={2} dot />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-3">
                        {(() => {
                          const sorted = [...seasonalPatterns].sort((a, b) => b.avgGallons - a.avgGallons);
                          return (
                            <>
                              <div className="bg-red-50 rounded-lg p-3 text-center">
                                <div className="text-xs text-red-600 font-medium">Peak Month</div>
                                <div className="text-lg font-bold text-red-700">{sorted[0]?.month}</div>
                                <div className="text-xs text-red-500">{formatGallons(sorted[0]?.avgGallons || 0)}</div>
                              </div>
                              <div className="bg-green-50 rounded-lg p-3 text-center">
                                <div className="text-xs text-green-600 font-medium">Lowest Month</div>
                                <div className="text-lg font-bold text-green-700">{sorted[sorted.length - 1]?.month}</div>
                                <div className="text-xs text-green-500">{formatGallons(sorted[sorted.length - 1]?.avgGallons || 0)}</div>
                              </div>
                              <div className="bg-blue-50 rounded-lg p-3 text-center">
                                <div className="text-xs text-blue-600 font-medium">Spread</div>
                                <div className="text-lg font-bold text-blue-700">
                                  {sorted[0] && sorted[sorted.length - 1]
                                    ? `${Math.round(((sorted[0].avgGallons - sorted[sorted.length - 1].avgGallons) / sorted[sorted.length - 1].avgGallons) * 100)}%`
                                    : '0%'}
                                </div>
                                <div className="text-xs text-blue-500">peak vs low</div>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </>
                  ) : (
                    <Skeleton className="h-[300px] w-full" />
                  )}
                </CardContent>
              </Card>

              {/* Month-over-Month Changes */}
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ArrowUpDown className="w-5 h-5 text-blue-500" />
                    Month-over-Month Changes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {monthOverMonth ? (
                    <>
                      <div className="h-[280px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={monthOverMonth.slice(-18)} margin={{ left: 10, right: 10, bottom: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={50} />
                            <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v > 0 ? '+' : ''}${v.toFixed(0)}%`} />
                            <Tooltip
                              formatter={(value: number) => [`${value > 0 ? '+' : ''}${value.toFixed(1)}%`, 'Cost Change']}
                              labelFormatter={formatMonth}
                            />
                            <Bar dataKey="costChange" name="costChange">
                              {monthOverMonth.slice(-18).map((entry: any, index: number) => (
                                <Cell key={`cell-${index}`} fill={entry.costChange !== null && entry.costChange > 0 ? '#ef4444' : '#10b981'} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-3 overflow-x-auto max-h-[150px] overflow-y-auto">
                        <table className="w-full text-xs">
                          <thead className="sticky top-0 bg-white">
                            <tr className="border-b">
                              <th className="text-left py-1 px-2 font-medium">Month</th>
                              <th className="text-right py-1 px-2 font-medium">Cost</th>
                              <th className="text-right py-1 px-2 font-medium">Change</th>
                              <th className="text-right py-1 px-2 font-medium">Gallons</th>
                              <th className="text-right py-1 px-2 font-medium">Change</th>
                            </tr>
                          </thead>
                          <tbody>
                            {monthOverMonth.slice(-12).reverse().map((m: any) => (
                              <tr key={m.month} className="border-b last:border-0">
                                <td className="py-1 px-2 font-medium">{formatMonth(m.month)}</td>
                                <td className="py-1 px-2 text-right">{formatCurrency(m.costUSD)}</td>
                                <td className="py-1 px-2 text-right"><ChangeIndicator value={m.costChange} /></td>
                                <td className="py-1 px-2 text-right">{formatNumber(m.gallons)}</td>
                                <td className="py-1 px-2 text-right"><ChangeIndicator value={m.gallonsChange} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <Skeleton className="h-[300px] w-full" />
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Exchange Rate Impact */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <DollarSign className="w-5 h-5 text-yellow-500" />
                  Exchange Rate Impact on Fuel Costs (HTG/USD)
                </CardTitle>
              </CardHeader>
              <CardContent>
                {exchangeRateImpact ? (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={exchangeRateImpact} margin={{ left: 10, right: 40 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="year" tick={{ fontSize: 12 }} />
                          <YAxis yAxisId="cost" tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v.toFixed(1)}`} label={{ value: '$/Gal', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                          <YAxis yAxisId="rate" orientation="right" tick={{ fontSize: 11 }} label={{ value: 'HTG/USD', angle: 90, position: 'insideRight', fontSize: 11 }} />
                          <Tooltip
                            formatter={(value: number, name: string) => {
                              if (name === 'avgExchangeRate') return [`${value.toFixed(1)} HTG/USD`, 'Exchange Rate'];
                              if (name === 'costPerGallonUSD') return [`$${value.toFixed(2)}`, 'Cost/Gal USD'];
                              return [`HTG ${value.toFixed(0)}`, 'Cost/Gal HTG'];
                            }}
                          />
                          <Legend />
                          <Bar yAxisId="cost" dataKey="costPerGallonUSD" name="costPerGallonUSD" fill="#3b82f6" opacity={0.8} />
                          <Line yAxisId="rate" type="monotone" dataKey="avgExchangeRate" name="avgExchangeRate" stroke="#f59e0b" strokeWidth={3} dot={{ fill: '#f59e0b', r: 5 }} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-3">
                      {exchangeRateImpact.map((yr: any, i: number) => {
                        const prev = i > 0 ? exchangeRateImpact[i - 1] : null;
                        const rateChange = prev ? ((yr.avgExchangeRate - prev.avgExchangeRate) / prev.avgExchangeRate) * 100 : null;
                        const costChange = prev ? ((yr.costPerGallonUSD - prev.costPerGallonUSD) / prev.costPerGallonUSD) * 100 : null;
                        return (
                          <div key={yr.year} className="bg-white/60 rounded-lg p-3 border">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-bold text-sm">{yr.year}</span>
                              <Badge variant="outline" className="text-xs">{yr.avgExchangeRate.toFixed(1)} HTG/$</Badge>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div>
                                <span className="text-muted-foreground">USD/Gal:</span>
                                <span className="ml-1 font-medium">${yr.costPerGallonUSD.toFixed(2)}</span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">HTG/Gal:</span>
                                <span className="ml-1 font-medium">{yr.costPerGallonHTG.toFixed(0)}</span>
                              </div>
                              {rateChange !== null && (
                                <>
                                  <div className="text-muted-foreground">
                                    Rate: <ChangeIndicator value={rateChange} />
                                  </div>
                                  <div className="text-muted-foreground">
                                    Cost: <ChangeIndicator value={costChange} />
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <Skeleton className="h-[300px] w-full" />
                )}
              </CardContent>
            </Card>

            {/* Site Efficiency Ranking */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Zap className="w-5 h-5 text-purple-500" />
                  Site Efficiency Ranking
                  {siteEfficiency && (
                    <Badge variant="outline" className="text-xs ml-auto">
                      Avg ${siteEfficiency.overallAvgCostPerGallon?.toFixed(2)}/gal across {siteEfficiency.totalSites} sites
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {siteEfficiency ? (
                  <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-white/90 backdrop-blur-sm z-10">
                        <tr className="border-b">
                          <th className="text-left py-2 px-3 font-medium text-muted-foreground">#</th>
                          <th className="text-left py-2 px-3 font-medium text-muted-foreground">Site</th>
                          <th className="text-right py-2 px-3 font-medium text-muted-foreground">Total Gal</th>
                          <th className="text-right py-2 px-3 font-medium text-muted-foreground">Total Cost</th>
                          <th className="text-right py-2 px-3 font-medium text-muted-foreground">$/Gal</th>
                          <th className="text-right py-2 px-3 font-medium text-muted-foreground">Avg/Month Gal</th>
                          <th className="text-right py-2 px-3 font-medium text-muted-foreground">Avg/Month $</th>
                          <th className="text-right py-2 px-3 font-medium text-muted-foreground">Active Mo</th>
                          <th className="text-center py-2 px-3 font-medium text-muted-foreground">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {siteEfficiency.sites.slice(0, 30).map((s: any, i: number) => {
                          const isAboveAvg = s.avgCostPerGallon > siteEfficiency.overallAvgCostPerGallon;
                          const pctDiff = ((s.avgCostPerGallon - siteEfficiency.overallAvgCostPerGallon) / siteEfficiency.overallAvgCostPerGallon) * 100;
                          return (
                            <tr key={s.site} className="border-b last:border-0 hover:bg-muted/20">
                              <td className="py-2 px-3 text-muted-foreground">{i + 1}</td>
                              <td className="py-2 px-3 font-medium">{s.site}</td>
                              <td className="py-2 px-3 text-right">{formatNumber(s.totalGallons)}</td>
                              <td className="py-2 px-3 text-right font-medium">{formatCurrency(s.totalCostUSD)}</td>
                              <td className="py-2 px-3 text-right">
                                <span className={isAboveAvg ? 'text-red-600 font-medium' : 'text-green-600'}>
                                  ${s.avgCostPerGallon.toFixed(2)}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right">{formatNumber(s.avgMonthlyGallons)}</td>
                              <td className="py-2 px-3 text-right">{formatCurrency(s.avgMonthlyCost)}</td>
                              <td className="py-2 px-3 text-right">{s.activeMonths}</td>
                              <td className="py-2 px-3 text-center">
                                <Badge
                                  variant="outline"
                                  className={`text-xs ${Math.abs(pctDiff) > 20 ? (isAboveAvg ? 'bg-red-50 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200') : ''}`}
                                >
                                  {isAboveAvg ? '+' : ''}{pctDiff.toFixed(0)}%
                                </Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Skeleton className="h-[300px] w-full" />
                )}
              </CardContent>
            </Card>

            {/* Cost Heatmap */}
            {costHeatmap && (
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <BarChart3 className="w-5 h-5 text-red-500" />
                    Consumption Heatmap (Top 20 Sites x Month)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-2 px-2 font-medium text-muted-foreground sticky left-0 bg-white/90 min-w-[120px]">Site</th>
                          {costHeatmap.months.map((m: string) => (
                            <th key={m} className="text-center py-2 px-1 font-medium text-muted-foreground min-w-[50px]">{m}</th>
                          ))}
                          <th className="text-right py-2 px-2 font-medium text-muted-foreground min-w-[70px]">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {costHeatmap.sites.map((site: string) => {
                          const siteData = costHeatmap.data.filter((d: any) => d.site === site);
                          const maxVal = Math.max(...costHeatmap.data.map((d: any) => d.gallons));
                          const siteTotal = siteData.reduce((s: number, d: any) => s + d.gallons, 0);
                          return (
                            <tr key={site} className="border-b last:border-0">
                              <td className="py-1.5 px-2 font-medium sticky left-0 bg-white/90 whitespace-nowrap">{site}</td>
                              {costHeatmap.months.map((month: string) => {
                                const cell = siteData.find((d: any) => d.month === month);
                                const val = cell?.gallons || 0;
                                const intensity = maxVal > 0 ? val / maxVal : 0;
                                const bg = val === 0 ? 'bg-gray-50' :
                                  intensity > 0.7 ? 'bg-red-400 text-white' :
                                  intensity > 0.4 ? 'bg-orange-300' :
                                  intensity > 0.2 ? 'bg-yellow-200' :
                                  intensity > 0.05 ? 'bg-green-100' : 'bg-green-50';
                                return (
                                  <td key={month} className={`py-1.5 px-1 text-center ${bg} text-[10px]`} title={`${site} - ${month}: ${formatGallons(val)}`}>
                                    {val > 0 ? (val >= 1000 ? `${(val / 1000).toFixed(0)}K` : val) : ''}
                                  </td>
                                );
                              })}
                              <td className="py-1.5 px-2 text-right font-medium">{formatNumber(siteTotal)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {/* ALERTS TAB */}
        {activeTab === 'alerts' && (
          <>
            {costAnomalies && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card className="glass-card border-l-4 border-l-red-500">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertTriangle className="w-4 h-4 text-red-500" />
                        <span className="text-xs font-medium text-muted-foreground">Anomalous Purchases</span>
                      </div>
                      <div className="text-2xl font-bold text-red-600">{costAnomalies.totalAnomalies || 0}</div>
                      <div className="text-xs text-muted-foreground mt-1">{costAnomalies.pctAnomalous?.toFixed(1)}% of all purchases</div>
                    </CardContent>
                  </Card>

                  <Card className="glass-card border-l-4 border-l-yellow-500">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Gauge className="w-4 h-4 text-yellow-500" />
                        <span className="text-xs font-medium text-muted-foreground">Avg Price/Gal</span>
                      </div>
                      <div className="text-2xl font-bold text-foreground">${costAnomalies.avgPriceUSD?.toFixed(2)}</div>
                      <div className="text-xs text-muted-foreground mt-1">across all records</div>
                    </CardContent>
                  </Card>

                  <Card className="glass-card border-l-4 border-l-orange-500">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <TrendingUp className="w-4 h-4 text-orange-500" />
                        <span className="text-xs font-medium text-muted-foreground">Anomaly Threshold</span>
                      </div>
                      <div className="text-2xl font-bold text-foreground">${costAnomalies.threshold?.toFixed(2)}</div>
                      <div className="text-xs text-muted-foreground mt-1">avg + 1.5x std dev</div>
                    </CardContent>
                  </Card>

                  <Card className="glass-card border-l-4 border-l-blue-500">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Activity className="w-4 h-4 text-blue-500" />
                        <span className="text-xs font-medium text-muted-foreground">Std Deviation</span>
                      </div>
                      <div className="text-2xl font-bold text-foreground">${costAnomalies.stdDev?.toFixed(2)}</div>
                      <div className="text-xs text-muted-foreground mt-1">price volatility</div>
                    </CardContent>
                  </Card>
                </div>

                <Card className="glass-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <AlertTriangle className="w-5 h-5 text-red-500" />
                      High-Cost Purchase Alerts
                      <Badge variant="destructive" className="text-xs ml-auto">{costAnomalies.totalAnomalies || 0} flagged</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {costAnomalies.anomalies && costAnomalies.anomalies.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b bg-red-50/50">
                              <th className="text-left py-2 px-3 font-medium text-muted-foreground">Site</th>
                              <th className="text-left py-2 px-3 font-medium text-muted-foreground">Date</th>
                              <th className="text-right py-2 px-3 font-medium text-muted-foreground">Qty (gal)</th>
                              <th className="text-right py-2 px-3 font-medium text-muted-foreground">$/Gal</th>
                              <th className="text-right py-2 px-3 font-medium text-muted-foreground">Total USD</th>
                              <th className="text-left py-2 px-3 font-medium text-muted-foreground">Supplier</th>
                              <th className="text-right py-2 px-3 font-medium text-muted-foreground">Above Avg</th>
                              <th className="text-right py-2 px-3 font-medium text-muted-foreground">Std Dev</th>
                            </tr>
                          </thead>
                          <tbody>
                            {costAnomalies.anomalies.map((a: any, i: number) => (
                              <tr key={i} className="border-b last:border-0 hover:bg-red-50/30">
                                <td className="py-2 px-3 font-medium">{a.site}</td>
                                <td className="py-2 px-3 text-muted-foreground">{a.date || `${a.month} ${a.year}`}</td>
                                <td className="py-2 px-3 text-right">{formatNumber(a.quantity)}</td>
                                <td className="py-2 px-3 text-right font-bold text-red-600">${a.pricePerGallonUSD.toFixed(2)}</td>
                                <td className="py-2 px-3 text-right font-medium">{formatCurrency(a.amountUSD)}</td>
                                <td className="py-2 px-3">
                                  <Badge variant="outline" className="text-xs">{a.supplier}</Badge>
                                </td>
                                <td className="py-2 px-3 text-right">
                                  <Badge className="bg-red-100 text-red-700 text-xs">+{a.pctAboveAvg.toFixed(0)}%</Badge>
                                </td>
                                <td className="py-2 px-3 text-right text-muted-foreground">{a.deviation.toFixed(1)}σ</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-center py-12 text-muted-foreground">
                        <AlertTriangle className="w-12 h-12 mx-auto mb-3 text-green-500" />
                        <p className="font-medium text-green-600">No pricing anomalies detected</p>
                        <p className="text-sm">All purchases fall within normal pricing range</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Supplier Price Comparison */}
                <Card className="glass-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Truck className="w-5 h-5 text-green-500" />
                      Supplier Price Comparison
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {supplierBreakdown && supplierBreakdown.length > 0 ? (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="h-[300px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={supplierBreakdown.map((s: any) => ({
                              ...s,
                              avgPriceUSD: s.gallons > 0 ? Math.round((s.amountUSD / s.gallons) * 100) / 100 : 0,
                            })).sort((a: any, b: any) => a.avgPriceUSD - b.avgPriceUSD)} layout="vertical" margin={{ left: 80, right: 20 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                              <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v.toFixed(2)}`} />
                              <YAxis type="category" dataKey="supplier" tick={{ fontSize: 11 }} width={80} />
                              <Tooltip formatter={(value: number) => [`$${value.toFixed(2)}`, 'Avg $/Gal']} />
                              <Bar dataKey="avgPriceUSD" name="avgPriceUSD">
                                {supplierBreakdown.map((_: any, index: number) => (
                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="space-y-2">
                          {supplierBreakdown.map((s: any, i: number) => {
                            const avgPrice = s.gallons > 0 ? s.amountUSD / s.gallons : 0;
                            return (
                              <div key={s.supplier} className="flex items-center justify-between p-2 bg-white/60 rounded-lg border">
                                <div className="flex items-center gap-2">
                                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }}></span>
                                  <span className="text-sm font-medium">{s.supplier}</span>
                                </div>
                                <div className="text-right">
                                  <div className="text-sm font-bold">${avgPrice.toFixed(2)}/gal</div>
                                  <div className="text-xs text-muted-foreground">{formatGallons(s.gallons)}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <Skeleton className="h-[300px] w-full" />
                    )}
                  </CardContent>
                </Card>
              </>
            )}
            {!costAnomalies && <Skeleton className="h-[400px] w-full" />}
          </>
        )}

        {/* Detailed Records - always visible at bottom */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-base">
                <BarChart3 className="w-5 h-5 text-blue-500" />
                Detailed Records
              </span>
              {records && (
                <span className="text-sm font-normal text-muted-foreground">
                  {formatNumber(records.total)} records | Page {records.page} of {records.totalPages}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left py-2 px-3 font-medium text-muted-foreground">Site</th>
                    <th className="text-left py-2 px-3 font-medium text-muted-foreground">Date</th>
                    <th className="text-right py-2 px-3 font-medium text-muted-foreground">Qty (gal)</th>
                    <th className="text-right py-2 px-3 font-medium text-muted-foreground">$/Gal</th>
                    <th className="text-right py-2 px-3 font-medium text-muted-foreground">Amount USD</th>
                    <th className="text-right py-2 px-3 font-medium text-muted-foreground">Amount HTG</th>
                    <th className="text-left py-2 px-3 font-medium text-muted-foreground">Supplier</th>
                  </tr>
                </thead>
                <tbody>
                  {records?.data?.map((r: any, i: number) => (
                    <tr key={i} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="py-2 px-3 font-medium">{r.site}</td>
                      <td className="py-2 px-3 text-muted-foreground">{r.date}</td>
                      <td className="py-2 px-3 text-right">{formatNumber(r.quantity)}</td>
                      <td className="py-2 px-3 text-right">${r.pricePerGallonUSD?.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-medium">{formatCurrency(r.amountUSD)}</td>
                      <td className="py-2 px-3 text-right">{formatCurrency(r.amountHTG, 'HTG')}</td>
                      <td className="py-2 px-3">
                        <Badge variant="outline" className="text-xs">{r.supplier}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {records && records.totalPages > 1 && (
              <div className="flex items-center justify-between mt-4 pt-4 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={recordsPage <= 1}
                  onClick={() => setRecordsPage(p => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Previous
                </Button>
                <div className="flex items-center gap-2">
                  {Array.from({ length: Math.min(5, records.totalPages) }, (_, i) => {
                    let pageNum: number;
                    if (records.totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (recordsPage <= 3) {
                      pageNum = i + 1;
                    } else if (recordsPage >= records.totalPages - 2) {
                      pageNum = records.totalPages - 4 + i;
                    } else {
                      pageNum = recordsPage - 2 + i;
                    }
                    return (
                      <Button
                        key={pageNum}
                        variant={recordsPage === pageNum ? "default" : "outline"}
                        size="sm"
                        className="w-8 h-8 p-0"
                        onClick={() => setRecordsPage(pageNum)}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={recordsPage >= (records?.totalPages || 1)}
                  onClick={() => setRecordsPage(p => p + 1)}
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}