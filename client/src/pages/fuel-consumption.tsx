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
  Calendar, Building2
} from "lucide-react";
import { useBigQueryAuth } from "@/hooks/useBigQueryAuth";
import { formatNumber } from "@/lib/utils";
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, Cell,
  PieChart, Pie, Area, AreaChart, ComposedChart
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

export default function FuelConsumptionPage() {
  const { logout } = useBigQueryAuth();
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [siteFilter, setSiteFilter] = useState<string>('all');
  const [supplierFilter, setSupplierFilter] = useState<string>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [recordsPage, setRecordsPage] = useState(1);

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
                        <th className="text-right py-2 px-2 font-medium text-muted-foreground">Sites</th>
                      </tr>
                    </thead>
                    <tbody>
                      {yearlyComparison.map((y: any) => (
                        <tr key={y.year} className="border-b last:border-0">
                          <td className="py-2 px-2 font-semibold">{y.year}</td>
                          <td className="py-2 px-2 text-right">{formatNumber(y.gallons)}</td>
                          <td className="py-2 px-2 text-right">{formatCurrency(y.amountUSD)}</td>
                          <td className="py-2 px-2 text-right">${y.avgPriceUSD?.toFixed(2)}</td>
                          <td className="py-2 px-2 text-right">{y.sites}</td>
                        </tr>
                      ))}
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
                <span className="text-sm text-muted-foreground">
                  Page {records.page} of {records.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={recordsPage >= records.totalPages}
                  onClick={() => setRecordsPage(p => p + 1)}
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-center gap-3 pb-8">
          <Link href="/ceo">
            <Button variant="outline" size="sm">
              <BarChart3 className="w-4 h-4 mr-2" />
              CEO Dashboard
            </Button>
          </Link>
          <Link href="/network-impact">
            <Button variant="outline" size="sm">
              <Fuel className="w-4 h-4 mr-2" />
              Network Impact
            </Button>
          </Link>
        </div>
      </main>
    </div>
  );
}
