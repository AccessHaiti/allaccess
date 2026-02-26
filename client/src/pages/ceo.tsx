import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { 
  DollarSign, Users, Activity, AlertTriangle, TrendingUp, TrendingDown, 
  BarChart3, Building, RefreshCw, FileSpreadsheet, WifiOff, Download, Fuel, Filter, Calendar, ChevronLeft, ChevronRight,
  Presentation, ArrowUpRight, ArrowDownRight, Minus, Clock, Target
} from "lucide-react";
import { useAuth } from "@/components/bigquery-protected";
import { formatNumber, formatCurrency } from "@/lib/utils";
import { exportMultipleSheets } from "@/lib/export-utils";
import { Link } from "wouter";
import AppSidebar from "@/components/app-sidebar";
import { 
  BarChart, Bar, LineChart, Line, AreaChart, Area,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, PieChart, Pie, Cell, ReferenceLine
} from "recharts";

interface CEOSummary {
  totalMRR: number;
  mrrGrowth: number;
  mrrGrowthMoM: number;
  mrrGrowthYoY: number | null;
  totalCustomers: number;
  customerGrowth: number;
  subsNetAddsMoM: number;
  subsGrowthYoY: number | null;
  subsGrowthYoYPct: number | null;
  averageARPU: number;
  arpuMoMDelta: number;
  arpuYoYDelta: number | null;
  averageChurn: number;
  churnMoMDelta: number;
  churnYoYDelta: number | null;
  htvLTV: number;
  lifetimeMonths: number;
  dataMonth?: string;
  priorPeriod?: string;
  yoyPeriod?: string;
  activeFreeAccounts?: number;
  activePayingSQL?: number;
  atRiskMRR?: number;
  onHoldAccounts?: number;
  onHoldPayingAccounts?: number;
  cancelledAccounts?: number;
  otherAccounts?: number;
  totalAccounts?: number;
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
    mrrGrowthYoY?: number | null;
    customers: number;
    freeAccounts?: number;
    totalAccounts?: number;
    arpu: number;
    churn: number;
    onHoldMRR?: number;
    churnedAccounts?: number;
    ltv?: number;
  }>;
  topRegions: Array<{
    department: string;
    mrr: number;
    customers: number;
    atRiskMRR?: number;
  }>;
  alerts: Array<{
    severity: "critical" | "warning" | "info";
    message: string;
    entity?: string;
  }>;
  narrative?: string;
  aiInsight?: string;
}

interface HistoricalData {
  subscriberTrends: Array<{ period: string; subscribers: number }>;
  peakSubscribers: { count: number; period: string };
  revenueTrends: Array<{ period: string; revenue: number }>;
  arpuTrends: Array<{ period: string; overall: number; internet: number; tv: number; voip: number }>;
  churnTrends: Array<{ period: string; churnRate: number; internet: number; tv: number; voip: number }>;
  annualRevenue: Array<{ year: number; revenue: number }>;
  annualSubsChange: Array<{ year: number; netChange: number }>;
  quarterlyHeatmap: Array<{ year: number; Q1: number; Q2: number; Q3: number; Q4: number }>;
  monthlyHeatmap: Array<{ year: number; m1: number; m2: number; m3: number; m4: number; m5: number; m6: number; m7: number; m8: number; m9: number; m10: number; m11: number; m12: number }>;
  revenueByService: Array<{ period: string; internet: number; tv: number; voip: number }>;
  subscribersByService: Array<{ period: string; internet: number; tv: number; voip: number; prepaid: number }>;
  entityRevenue: Array<{ period: string; accessHaiti: number; hainet: number; teleHaiti: number }>;
  entitySubscribers: Array<{ period: string; accessHaiti: number; hainet: number; teleHaiti: number }>;
  entityChurn: Array<{ period: string; accessHaiti: number; hainet: number; teleHaiti: number }>;
  entityARPU: Array<{ period: string; accessHaiti: number; hainet: number; teleHaiti: number }>;
  annualRevenueByService: Array<{ year: number; internet: number; tv: number; voip: number }>;
  annualSubsByService: Array<{ year: number; internet: number; tv: number; voip: number; prepaid: number }>;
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
  availablePeriods?: string[];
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
  serviceARPU?: {
    internet: { arpu: number; subs: number; revenue: number };
    tv: { arpu: number; subs: number; revenue: number };
    voip: { arpu: number; subs: number; revenue: number };
  };
  customerSegment?: {
    corporate: { subs: number };
    residential: { subs: number };
    prepaid: { subs: number };
  };
  churnByService?: {
    overall: number;
    internet: number;
    tv: number;
    voip: number;
  };
}

function NetworkSummarySection() {
  const { data: networkData } = useQuery<any>({
    queryKey: ['/api/analytics/ceo/network-summary'],
  });

  if (!networkData) return null;

  const DEPT_COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f97316', '#8b5cf6'];

  return (
    <Card className="mb-6 border-l-4 border-l-red-500">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <WifiOff className="h-5 w-5 text-red-500" />
            Network Health Overview
          </span>
          <Link href="/network-impact">
            <Button variant="outline" size="sm" className="text-xs">
              Full Analysis
              <Activity className="w-3 h-3 ml-1" />
            </Button>
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
          <div className="bg-red-50 rounded-lg p-3">
            <div className="text-xs text-red-600 font-medium mb-1">Total Incidents</div>
            <div className="text-xl font-bold text-red-700">{formatNumber(networkData.totalEvents)}</div>
            <div className="text-xs text-red-500">{networkData.dateRange?.from?.slice(0, 4)}–{networkData.dateRange?.to?.slice(0, 4)}</div>
          </div>
          <div className="bg-orange-50 rounded-lg p-3">
            <div className="text-xs text-orange-600 font-medium mb-1">Total Downtime</div>
            <div className="text-xl font-bold text-orange-700">{formatNumber(networkData.totalDowntimeHours)}h</div>
            <div className="text-xs text-orange-500">Avg {networkData.avgDurationHours}h/incident</div>
          </div>
          <div className="bg-blue-50 rounded-lg p-3">
            <div className="text-xs text-blue-600 font-medium mb-1">Sites Affected</div>
            <div className="text-xl font-bold text-blue-700">{networkData.uniqueSitesAffected}</div>
            <div className="text-xs text-blue-500">of {networkData.totalSites} total</div>
          </div>
          <div className="bg-purple-50 rounded-lg p-3">
            <div className="text-xs text-purple-600 font-medium mb-1">Recent 6 Mo</div>
            <div className="text-xl font-bold text-purple-700">{formatNumber(networkData.recentIncidents)}</div>
            <div className="flex items-center gap-1 mt-0.5">
              {networkData.incidentTrend !== null && (
                <span className={`text-xs font-medium ${networkData.incidentTrend < 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {networkData.incidentTrend > 0 ? (
                    <span className="flex items-center gap-0.5"><TrendingUp className="w-3 h-3" />+{networkData.incidentTrend}%</span>
                  ) : (
                    <span className="flex items-center gap-0.5"><TrendingDown className="w-3 h-3" />{networkData.incidentTrend}%</span>
                  )}
                </span>
              )}
            </div>
          </div>
          <div className="bg-yellow-50 rounded-lg p-3">
            <div className="text-xs text-yellow-600 font-medium mb-1">Recent Downtime</div>
            <div className="text-xl font-bold text-yellow-700">{formatNumber(networkData.recentDowntimeHours)}h</div>
            <div className="flex items-center gap-1 mt-0.5">
              {networkData.downtimeTrend !== null && (
                <span className={`text-xs font-medium ${networkData.downtimeTrend < 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {networkData.downtimeTrend > 0 ? (
                    <span className="flex items-center gap-0.5"><TrendingUp className="w-3 h-3" />+{networkData.downtimeTrend}%</span>
                  ) : (
                    <span className="flex items-center gap-0.5"><TrendingDown className="w-3 h-3" />{networkData.downtimeTrend}%</span>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Monthly Trend Mini Chart */}
          {networkData.monthlyTrend && networkData.monthlyTrend.length > 0 && (
            <div className="h-[150px]">
              <div className="text-xs font-medium text-muted-foreground mb-2">Incidents (Last 6 Months)</div>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={networkData.monthlyTrend} margin={{ left: 0, right: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} tickFormatter={(m) => {
                    const [, mo] = m.split('-');
                    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                    return months[parseInt(mo) - 1];
                  }} />
                  <YAxis tick={{ fontSize: 10 }} width={30} />
                  <Tooltip formatter={(value: number) => [value, 'Incidents']} labelFormatter={(m) => {
                    const [y, mo] = m.split('-');
                    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                    return `${months[parseInt(mo) - 1]} ${y}`;
                  }} />
                  <Bar dataKey="totalIncidents" fill="#ef4444" opacity={0.8} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Top Problem Types */}
          {networkData.problemTypes && (
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2">Top Issue Types</div>
              <div className="space-y-2">
                {networkData.problemTypes.map((pt: any, i: number) => (
                  <div key={pt.type} className="flex items-center justify-between">
                    <span className="text-xs font-medium truncate max-w-[140px]" title={pt.type}>{pt.type || 'Unknown'}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${pt.pct}%`, backgroundColor: DEPT_COLORS[i] }}></div>
                      </div>
                      <span className="text-xs text-muted-foreground w-10 text-right">{pt.pct}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Most Affected Departments */}
          {networkData.topDepartments && (
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2">Most Affected Departments</div>
              <div className="space-y-2">
                {networkData.topDepartments.map((dept: any, i: number) => (
                  <div key={dept.department} className="flex items-center justify-between">
                    <span className="text-xs font-medium">{dept.department}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground">{dept.totalIncidents} incidents</span>
                      <span className="text-xs text-orange-600 font-medium">{dept.totalDowntimeHours}h</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function FuelSummarySection() {
  const { data: fuelSummary } = useQuery<any>({
    queryKey: ['/api/analytics/fuel/summary'],
  });
  const { data: fuelYearly } = useQuery<any[]>({
    queryKey: ['/api/analytics/fuel/yearly-comparison'],
  });

  if (!fuelSummary) return null;

  const currentYear = fuelYearly?.find((y: any) => y.year === 2025);
  const prevYear = fuelYearly?.find((y: any) => y.year === 2024);
  const yoyChange = currentYear && prevYear && prevYear.amountUSD > 0
    ? ((currentYear.amountUSD - prevYear.amountUSD) / prevYear.amountUSD) * 100
    : null;

  return (
    <Card className="mb-6 border-l-4 border-l-orange-500">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Fuel className="h-5 w-5 text-orange-500" />
            Fuel Consumption Overview
          </span>
          <Link href="/fuel-consumption">
            <Button variant="outline" size="sm" className="text-xs">
              View Details
              <TrendingUp className="w-3 h-3 ml-1" />
            </Button>
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-orange-50 rounded-lg p-3">
            <div className="text-xs text-orange-600 font-medium mb-1">Total Gallons</div>
            <div className="text-xl font-bold text-orange-700">{formatNumber(fuelSummary.totalGallons)}</div>
            <div className="text-xs text-orange-500">{formatNumber(fuelSummary.totalPurchases)} purchases</div>
          </div>
          <div className="bg-green-50 rounded-lg p-3">
            <div className="text-xs text-green-600 font-medium mb-1">Total Cost (USD)</div>
            <div className="text-xl font-bold text-green-700">{formatCurrency(fuelSummary.totalUSD)}</div>
            <div className="text-xs text-green-500">2021-2026</div>
          </div>
          <div className="bg-blue-50 rounded-lg p-3">
            <div className="text-xs text-blue-600 font-medium mb-1">Avg Price/Gallon</div>
            <div className="text-xl font-bold text-blue-700">${fuelSummary.avgPricePerGallonUSD?.toFixed(2)}</div>
            <div className="text-xs text-blue-500">HTG {fuelSummary.avgPricePerGallonHTG?.toFixed(0)}/gal</div>
          </div>
          <div className="bg-purple-50 rounded-lg p-3">
            <div className="text-xs text-purple-600 font-medium mb-1">Active Sites</div>
            <div className="text-xl font-bold text-purple-700">{fuelSummary.uniqueSites}</div>
            <div className="text-xs text-purple-500">with fuel data</div>
          </div>
          <div className="bg-yellow-50 rounded-lg p-3">
            <div className="text-xs text-yellow-600 font-medium mb-1">2025 vs 2024</div>
            <div className="text-xl font-bold text-yellow-700">
              {yoyChange !== null ? `${yoyChange > 0 ? '+' : ''}${yoyChange.toFixed(1)}%` : 'N/A'}
            </div>
            <div className="text-xs text-yellow-500">
              {currentYear ? formatCurrency(currentYear.amountUSD) : ''}
            </div>
          </div>
        </div>
        {fuelYearly && fuelYearly.length > 0 && (
          <div className="mt-4 h-[160px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fuelYearly} margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="year" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`} />
                <Tooltip formatter={(value: number) => [formatCurrency(value as number), 'Cost USD']} />
                <Bar dataKey="amountUSD" fill="#f97316" opacity={0.85} name="Cost USD">
                  {fuelYearly.map((_: any, i: number) => (
                    <Cell key={i} fill={i === fuelYearly.length - 1 ? '#ef4444' : '#f97316'} opacity={i === fuelYearly.length - 1 ? 0.6 : 0.85} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function CEODashboard() {
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [selectedEntity, setSelectedEntity] = useState<string>("all");
  const [selectedPeriod, setSelectedPeriod] = useState<string>("latest");
  const [periodPickerOpen, setPeriodPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(new Date().getFullYear());
  const [boardView, setBoardView] = useState(false);

  const { data: summary, isLoading: summaryLoading, error: summaryError, refetch } = useQuery<CEOSummary>({
    queryKey: ["/api/analytics/ceo/summary"],
    refetchInterval: 60000,
  });

  const { data: arpuReport } = useQuery<ARPUReport>({
    queryKey: ["/api/analytics/ceo/arpu-report", selectedPeriod],
    queryFn: async () => {
      const params = selectedPeriod !== "latest" ? `?period=${selectedPeriod}` : "";
      const res = await fetch(`/api/analytics/ceo/arpu-report${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch ARPU report");
      return res.json();
    },
  });

  const { data: historical, isLoading: historicalLoading } = useQuery<HistoricalData>({
    queryKey: ["/api/analytics/ceo/historical"],
  });

  useEffect(() => {
    if (summary) {
      setLastUpdated(new Date());
    }
  }, [summary]);

  const ENTITY_LABELS: Record<string, string> = {
    all: "HTV Group",
    ah: "Access Haiti",
    hn: "Hainet",
    th: "Tele Haiti",
  };

  const filteredEntityPerformance = summary?.entityPerformance?.filter((e) => {
    if (selectedEntity === "all") return true;
    if (selectedEntity === "ah") return e.entity === "Access Haiti";
    if (selectedEntity === "hn") return e.entity === "Hainet";
    if (selectedEntity === "th") return e.entity === "Tele Haiti";
    return true;
  }) || [];

  const filteredKPIs = (() => {
    if (!summary) return { mrr: 0, customers: 0, payingFromSQL: 0, arpu: 0, churn: 0, freeAccounts: 0, onHoldAccounts: 0, atRiskMRR: 0, cancelledAccounts: 0, otherAccounts: 0, totalAccounts: 0 };
    if (selectedEntity === "all") {
      return {
        mrr: summary.totalMRR,
        customers: summary.totalCustomers,
        payingFromSQL: summary.activePayingSQL || summary.totalCustomers,
        arpu: summary.averageARPU,
        churn: summary.averageChurn,
        freeAccounts: summary.activeFreeAccounts || 0,
        onHoldAccounts: summary.onHoldAccounts || 0,
        atRiskMRR: summary.atRiskMRR || 0,
        cancelledAccounts: summary.cancelledAccounts || 0,
        otherAccounts: summary.otherAccounts || 0,
        totalAccounts: summary.totalAccounts || 0,
      };
    }
    const ep = filteredEntityPerformance[0];
    if (!ep) return { mrr: 0, customers: 0, payingFromSQL: 0, arpu: 0, churn: 0, freeAccounts: 0, onHoldAccounts: 0, atRiskMRR: 0, cancelledAccounts: 0, otherAccounts: 0, totalAccounts: 0 };
    const epOther = Math.max(0, (ep.totalAccounts || 0) - (ep.customers || 0) - (ep.freeAccounts || 0) - (ep.churnedAccounts || 0));
    return {
      mrr: ep.mrr,
      customers: ep.customers,
      payingFromSQL: ep.customers,
      arpu: ep.arpu,
      churn: ep.churn,
      freeAccounts: ep.freeAccounts || 0,
      onHoldAccounts: 0,
      atRiskMRR: ep.onHoldMRR || 0,
      cancelledAccounts: ep.churnedAccounts || 0,
      otherAccounts: epOther,
      totalAccounts: ep.totalAccounts || 0,
    };
  })();

  const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const periodsByYear = useMemo(() => {
    const periods = arpuReport?.availablePeriods || [];
    const grouped: Record<number, string[]> = {};
    periods.forEach((p) => {
      const year = parseInt(p.split("-")[0]);
      if (!grouped[year]) grouped[year] = [];
      grouped[year].push(p);
    });
    return grouped;
  }, [arpuReport?.availablePeriods]);

  const availableYears = useMemo(() => {
    return Object.keys(periodsByYear).map(Number).sort((a, b) => b - a);
  }, [periodsByYear]);

  const selectedPeriodLabel = useMemo(() => {
    if (selectedPeriod === "latest") return "Latest";
    const d = new Date(selectedPeriod + "-15");
    return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  }, [selectedPeriod]);

  const handlePeriodSelect = (period: string) => {
    setSelectedPeriod(period);
    setPeriodPickerOpen(false);
  };

  const handleExport = () => {
    const sheets: { name: string; data: Record<string, any>[] }[] = [];

    if (summary?.entityPerformance?.length) {
      sheets.push({
        name: 'Entity Performance',
        data: summary.entityPerformance.map(e => ({
          'Entity': e.entity,
          'MRR ($)': e.mrr,
          'MRR Growth (%)': e.mrrGrowth,
          'Customers': e.customers,
          'Free Accounts': e.freeAccounts || 0,
          'ARPU ($)': e.arpu,
          'Churn (%)': e.churn,
        }))
      });
    }

    if (summary?.trends?.length) {
      sheets.push({
        name: 'Revenue Trends',
        data: summary.trends.map(t => ({
          'Period': t.period,
          'Access Haiti ($)': t.accessHaiti,
          'Hainet ($)': t.hainet,
          'Tele Haiti ($)': t.teleHaiti,
          'Total ($)': t.total,
        }))
      });
    }

    if (summary?.customerTrends?.length) {
      sheets.push({
        name: 'Customer Trends',
        data: summary.customerTrends.map(t => ({
          'Period': t.period,
          'Access Haiti': t.accessHaiti,
          'Hainet': t.hainet,
          'Tele Haiti': t.teleHaiti,
        }))
      });
    }

    if (summary?.topRegions?.length) {
      sheets.push({
        name: 'Top Regions',
        data: summary.topRegions.map(r => ({
          'Department': r.department,
          'MRR ($)': r.mrr,
          'Customers': r.customers,
        }))
      });
    }

    if (arpuReport?.entities) {
      const entities = [arpuReport.entities.accessHaiti, arpuReport.entities.hainet, arpuReport.entities.teleHaiti];
      const arpuData: Record<string, any>[] = [];
      for (const entity of entities) {
        arpuData.push({
          'Entity': entity.name,
          'Total Subscribers': entity.totalSubs,
          'Total Revenue ($)': entity.totalRevenue,
          'Overall ARPU ($)': entity.overallARPU,
          'Churn Rate (%)': entity.churnRate,
        });
        for (const svc of entity.services) {
          arpuData.push({
            'Entity': `  ${entity.name} - ${svc.name}`,
            'Total Subscribers': svc.subs,
            'Total Revenue ($)': svc.revenue,
            'Overall ARPU ($)': svc.arpu,
            'Churn Rate (%)': '',
          });
        }
      }
      sheets.push({ name: 'ARPU Report', data: arpuData });
    }

    if (historical?.subscriberTrends?.length) {
      sheets.push({
        name: 'Historical Subscribers',
        data: historical.subscriberTrends.map(t => ({
          'Period': t.period,
          'Subscribers': t.subscribers,
        }))
      });
    }

    if (historical?.revenueTrends?.length) {
      sheets.push({
        name: 'Historical Revenue',
        data: historical.revenueTrends.map(t => ({
          'Period': t.period,
          'Revenue ($)': t.revenue,
        }))
      });
    }

    if (historical?.arpuTrends?.length) {
      sheets.push({
        name: 'Historical ARPU',
        data: historical.arpuTrends.map(t => ({
          'Period': t.period,
          'Overall ($)': t.overall,
          'Internet ($)': t.internet,
          'TV ($)': t.tv,
          'VoIP ($)': t.voip,
        }))
      });
    }

    if (historical?.churnTrends?.length) {
      sheets.push({
        name: 'Historical Churn',
        data: historical.churnTrends.map(t => ({
          'Period': t.period,
          'Churn Rate (%)': t.churnRate,
          'Internet (%)': t.internet,
          'TV (%)': t.tv,
          'VoIP (%)': t.voip,
        }))
      });
    }

    exportMultipleSheets(sheets, 'HTV_CEO_Dashboard_Report');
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
      <AppSidebar pageTitle="CEO Dashboard" pageActions={
        <Select value={selectedEntity} onValueChange={setSelectedEntity}>
          <SelectTrigger className="border-border/60 bg-background/60 w-32 sm:w-40 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Entities</SelectItem>
            <SelectItem value="ah">Access Haiti</SelectItem>
            <SelectItem value="hn">Hainet</SelectItem>
            <SelectItem value="th">Tele Haiti</SelectItem>
          </SelectContent>
        </Select>
      }>
        <div className="page-gradient">
          <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-[120px]" />
              ))}
            </div>
            <Skeleton className="h-[300px] mb-6" />
          </main>
        </div>
      </AppSidebar>
    );
  }

  if (summaryError || !summary) {
    return (
      <AppSidebar pageTitle="CEO Dashboard" pageActions={
        <Select value={selectedEntity} onValueChange={setSelectedEntity}>
          <SelectTrigger className="border-border/60 bg-background/60 w-32 sm:w-40 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Entities</SelectItem>
            <SelectItem value="ah">Access Haiti</SelectItem>
            <SelectItem value="hn">Hainet</SelectItem>
            <SelectItem value="th">Tele Haiti</SelectItem>
          </SelectContent>
        </Select>
      }>
        <div className="page-gradient">
          <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-red-500">Failed to load data. Please try again.</p>
                <Button onClick={() => refetch()} className="mt-4">Retry</Button>
              </CardContent>
            </Card>
          </main>
        </div>
      </AppSidebar>
    );
  }

  const COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b'];

  return (
    <AppSidebar pageTitle="CEO Dashboard" pageActions={
      <>
        <Select value={selectedEntity} onValueChange={setSelectedEntity}>
          <SelectTrigger className="border-border/60 bg-background/60 w-32 sm:w-40 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Entities</SelectItem>
            <SelectItem value="ah">Access Haiti</SelectItem>
            <SelectItem value="hn">Hainet</SelectItem>
            <SelectItem value="th">Tele Haiti</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant={boardView ? "default" : "outline"}
          size="sm"
          className={boardView ? "bg-slate-800 text-white hover:bg-slate-700" : "border-slate-300 text-slate-600 hover:bg-slate-50"}
          onClick={() => setBoardView(!boardView)}
        >
          <Presentation className="w-4 h-4 mr-2" />
          <span className="hidden sm:inline">{boardView ? "Full View" : "Board View"}</span>
        </Button>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground hover:bg-accent" onClick={handleExport}>
          <Download className="w-4 h-4 mr-2" />
          <span className="hidden sm:inline">Export</span>
        </Button>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground hover:bg-accent p-2" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4" />
        </Button>
      </>
    }>
      <div className="page-gradient">
      <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">CEO Dashboard</h1>
            <p className="text-muted-foreground mt-1">
              360° view of {ENTITY_LABELS[selectedEntity]} performance • Last updated: {lastUpdated.toLocaleTimeString()}
            </p>
          </div>
          <div className="flex items-center gap-2 mt-2 md:mt-0 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
            <Users className="h-5 w-5 text-blue-600" />
            <span className="text-sm text-blue-700 font-medium">Source: Subscriber Database ({formatNumber(summary.totalAccounts || 0)} accounts)</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 mb-6 bg-white/70 backdrop-blur-sm rounded-xl border border-border/50 p-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">Filters:</span>
          </div>
          <Select value={selectedEntity} onValueChange={setSelectedEntity}>
            <SelectTrigger className="w-[160px] h-9 text-sm bg-white border-border/60">
              <Building className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
              <SelectValue placeholder="Entity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Entities</SelectItem>
              <SelectItem value="ah">Access Haiti</SelectItem>
              <SelectItem value="hn">Hainet</SelectItem>
              <SelectItem value="th">Tele Haiti</SelectItem>
            </SelectContent>
          </Select>
          <Popover open={periodPickerOpen} onOpenChange={setPeriodPickerOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={`h-9 px-3 text-sm bg-white border-border/60 gap-1.5 font-medium ${selectedPeriod !== "latest" ? "border-blue-400 bg-blue-50 text-blue-700" : ""}`}
              >
                <Calendar className="h-3.5 w-3.5" />
                {selectedPeriodLabel}
                <ChevronRight className="h-3 w-3 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[320px] p-0" align="start">
              <div className="p-3 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-gray-700">Select Period</h4>
                  {selectedPeriod !== "latest" && (
                    <Button variant="ghost" size="sm" className="h-6 text-xs text-blue-600 hover:text-blue-800 px-2" onClick={() => handlePeriodSelect("latest")}>
                      Reset to Latest
                    </Button>
                  )}
                </div>
              </div>
              <div className="p-3">
                <div className="flex items-center justify-between mb-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    disabled={!availableYears.includes(pickerYear + 1)}
                    onClick={() => setPickerYear(pickerYear + 1)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <div className="flex gap-1">
                    {availableYears.slice(0, 4).map((y) => (
                      <Button
                        key={y}
                        variant={pickerYear === y ? "default" : "ghost"}
                        size="sm"
                        className={`h-7 px-2.5 text-xs font-semibold ${pickerYear === y ? "bg-blue-600 text-white" : "text-gray-600"}`}
                        onClick={() => setPickerYear(y)}
                      >
                        {y}
                      </Button>
                    ))}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    disabled={!availableYears.includes(pickerYear - 1)}
                    onClick={() => setPickerYear(pickerYear - 1)}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {MONTH_NAMES.map((month, idx) => {
                    const periodKey = `${pickerYear}-${String(idx + 1).padStart(2, "0")}`;
                    const isAvailable = periodsByYear[pickerYear]?.includes(periodKey);
                    const isSelected = selectedPeriod === periodKey;
                    return (
                      <Button
                        key={month}
                        variant={isSelected ? "default" : "outline"}
                        size="sm"
                        disabled={!isAvailable}
                        className={`h-9 text-xs font-medium transition-all ${
                          isSelected
                            ? "bg-blue-600 text-white shadow-md shadow-blue-200 hover:bg-blue-700"
                            : isAvailable
                              ? "hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700"
                              : "opacity-30"
                        }`}
                        onClick={() => handlePeriodSelect(periodKey)}
                      >
                        {month}
                      </Button>
                    );
                  })}
                </div>
                {availableYears.length > 4 && (
                  <div className="mt-2 pt-2 border-t flex gap-1 flex-wrap">
                    {availableYears.slice(4).map((y) => (
                      <Button
                        key={y}
                        variant={pickerYear === y ? "default" : "ghost"}
                        size="sm"
                        className={`h-6 px-2 text-xs ${pickerYear === y ? "bg-blue-600 text-white" : "text-gray-500"}`}
                        onClick={() => setPickerYear(y)}
                      >
                        {y}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>
          {(selectedEntity !== "all" || selectedPeriod !== "latest") && (
            <Button variant="ghost" size="sm" className="h-9 text-xs text-muted-foreground hover:text-foreground" onClick={() => { setSelectedEntity("all"); setSelectedPeriod("latest"); }}>
              Clear Filters
            </Button>
          )}
        </div>

        {/* === BOARD-READY 5-KPI HERO STRIP === */}
        {(() => {
          const priorLabel = summary.priorPeriod
            ? new Date(summary.priorPeriod + '-15').toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
            : 'prior month';
          const yoyLabel = summary.yoyPeriod
            ? new Date(summary.yoyPeriod + '-15').toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
            : null;

          const getDeltaIcon = (val: number | null) => {
            if (val === null) return <Minus className="h-3.5 w-3.5 text-gray-400" />;
            if (val > 0.1) return <ArrowUpRight className="h-3.5 w-3.5 text-emerald-500" />;
            if (val < -0.1) return <ArrowDownRight className="h-3.5 w-3.5 text-red-500" />;
            return <Minus className="h-3.5 w-3.5 text-gray-400" />;
          };
          const fmtDeltaPct = (val: number | null) => val === null ? 'N/A' : `${val > 0 ? '+' : ''}${val.toFixed(1)}%`;
          const fmtDeltaUSD = (val: number | null) => val === null ? 'N/A' : `${val > 0 ? '+' : ''}$${Math.abs(val).toFixed(2)}`;
          const fmtDeltaPP = (val: number | null) => val === null ? 'N/A' : `${val > 0 ? '+' : ''}${val.toFixed(2)}pp`;

          const entityMrrGrowth = selectedEntity === 'all' ? summary.mrrGrowthMoM : (filteredEntityPerformance[0]?.mrrGrowth ?? 0);
          const entityMrrGrowthYoY = selectedEntity === 'all' ? summary.mrrGrowthYoY : (filteredEntityPerformance[0]?.mrrGrowthYoY ?? null);

          return (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
              {/* MRR */}
              <Card className="col-span-2 lg:col-span-1 bg-gradient-to-br from-blue-600 to-blue-700 text-white border-0 shadow-lg">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-semibold text-blue-200 uppercase tracking-wider">MRR</p>
                    <DollarSign className="h-4 w-4 text-blue-300" />
                  </div>
                  <p className="text-2xl font-black tracking-tight">{formatCurrency(filteredKPIs.mrr)}</p>
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center gap-1 text-xs">
                      {getDeltaIcon(entityMrrGrowth)}
                      <span className={entityMrrGrowth > 0 ? 'text-emerald-300' : entityMrrGrowth < 0 ? 'text-red-300' : 'text-blue-200'}>
                        {fmtDeltaPct(entityMrrGrowth)} vs {priorLabel}
                      </span>
                    </div>
                    {entityMrrGrowthYoY !== null && yoyLabel && (
                      <div className="flex items-center gap-1 text-xs">
                        {getDeltaIcon(entityMrrGrowthYoY)}
                        <span className={entityMrrGrowthYoY > 0 ? 'text-emerald-300' : 'text-red-300'}>
                          {fmtDeltaPct(entityMrrGrowthYoY)} vs {yoyLabel}
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* SUBSCRIBERS */}
              <Card className="bg-gradient-to-br from-violet-600 to-violet-700 text-white border-0 shadow-lg">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-semibold text-violet-200 uppercase tracking-wider">Subscribers</p>
                    <Users className="h-4 w-4 text-violet-300" />
                  </div>
                  <p className="text-2xl font-black tracking-tight">{formatNumber(filteredKPIs.customers)}</p>
                  <div className="mt-2 space-y-1">
                    {selectedEntity === 'all' && (
                      <div className="flex items-center gap-1 text-xs">
                        {getDeltaIcon(summary.subsNetAddsMoM)}
                        <span className={summary.subsNetAddsMoM >= 0 ? 'text-emerald-300' : 'text-red-300'}>
                          {summary.subsNetAddsMoM >= 0 ? '+' : ''}{formatNumber(summary.subsNetAddsMoM)} net adds
                        </span>
                      </div>
                    )}
                    {selectedEntity === 'all' && summary.subsGrowthYoY !== null && yoyLabel && (
                      <div className="flex items-center gap-1 text-xs">
                        {getDeltaIcon(summary.subsGrowthYoY)}
                        <span className={summary.subsGrowthYoY >= 0 ? 'text-emerald-300' : 'text-red-300'}>
                          {summary.subsGrowthYoY >= 0 ? '+' : ''}{formatNumber(summary.subsGrowthYoY)} vs {yoyLabel}
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* ARPU */}
              <Card className="bg-gradient-to-br from-emerald-600 to-emerald-700 text-white border-0 shadow-lg">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-semibold text-emerald-200 uppercase tracking-wider">ARPU</p>
                    <Activity className="h-4 w-4 text-emerald-300" />
                  </div>
                  <p className="text-2xl font-black tracking-tight">{formatCurrency(filteredKPIs.arpu)}</p>
                  <div className="mt-2 space-y-1">
                    {selectedEntity === 'all' && (
                      <div className="flex items-center gap-1 text-xs">
                        {getDeltaIcon(summary.arpuMoMDelta)}
                        <span className={summary.arpuMoMDelta > 0 ? 'text-emerald-300' : summary.arpuMoMDelta < 0 ? 'text-red-300' : 'text-emerald-200'}>
                          {fmtDeltaUSD(summary.arpuMoMDelta)} vs {priorLabel}
                        </span>
                      </div>
                    )}
                    {selectedEntity === 'all' && summary.arpuYoYDelta !== null && yoyLabel && (
                      <div className="flex items-center gap-1 text-xs">
                        {getDeltaIcon(summary.arpuYoYDelta)}
                        <span className={summary.arpuYoYDelta >= 0 ? 'text-emerald-300' : 'text-red-300'}>
                          {fmtDeltaUSD(summary.arpuYoYDelta)} vs {yoyLabel}
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* MONTHLY CHURN */}
              <Card className={`bg-gradient-to-br border-0 shadow-lg text-white ${filteredKPIs.churn > 5 ? 'from-red-600 to-red-700' : filteredKPIs.churn > 3 ? 'from-amber-500 to-orange-600' : 'from-teal-600 to-teal-700'}`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-semibold uppercase tracking-wider opacity-80">Churn Rate</p>
                    <TrendingDown className="h-4 w-4 opacity-70" />
                  </div>
                  <p className="text-2xl font-black tracking-tight">{filteredKPIs.churn.toFixed(2)}%</p>
                  <div className="mt-2 space-y-1">
                    {selectedEntity === 'all' && (
                      <div className="flex items-center gap-1 text-xs">
                        {getDeltaIcon(summary.churnMoMDelta * -1)}
                        <span className={summary.churnMoMDelta < 0 ? 'text-emerald-300' : summary.churnMoMDelta > 0 ? 'text-red-200' : 'opacity-70'}>
                          {fmtDeltaPP(summary.churnMoMDelta)} vs {priorLabel}
                        </span>
                      </div>
                    )}
                    {selectedEntity === 'all' && summary.churnYoYDelta !== null && yoyLabel && (
                      <div className="flex items-center gap-1 text-xs">
                        {getDeltaIcon(summary.churnYoYDelta * -1)}
                        <span className={summary.churnYoYDelta <= 0 ? 'text-emerald-300' : 'text-red-200'}>
                          {fmtDeltaPP(summary.churnYoYDelta)} vs {yoyLabel}
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* LTV */}
              <Card className="bg-gradient-to-br from-slate-700 to-slate-800 text-white border-0 shadow-lg">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Customer LTV</p>
                    <Target className="h-4 w-4 text-slate-400" />
                  </div>
                  {(() => {
                    const entityLTV = selectedEntity === 'all'
                      ? summary.htvLTV
                      : (filteredEntityPerformance[0]?.ltv ?? summary.htvLTV);
                    const entityChurn = filteredKPIs.churn;
                    const months = entityChurn > 0 ? Math.round(100 / entityChurn) : (summary.lifetimeMonths || 0);
                    return (
                      <>
                        <p className="text-2xl font-black tracking-tight">{formatCurrency(entityLTV)}</p>
                        <div className="mt-2 space-y-1">
                          <div className="flex items-center gap-1 text-xs text-slate-300">
                            <Clock className="h-3 w-3" />
                            <span>~{months} mo avg lifetime</span>
                          </div>
                          <div className="text-xs text-slate-400">= ARPU ÷ Churn Rate</div>
                        </div>
                      </>
                    );
                  })()}
                </CardContent>
              </Card>
            </div>
          );
        })()}

        {/* === EXECUTIVE NARRATIVE === */}
        {summary.narrative && (
          <Card className="mb-6 border-l-4 border-l-blue-500 bg-gradient-to-r from-blue-50 to-indigo-50">
            <CardContent className="p-5">
              <div className="flex items-start gap-4">
                <div className="rounded-full bg-blue-100 p-2 flex-shrink-0">
                  <BarChart3 className="h-5 w-5 text-blue-700" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-bold text-base text-gray-900">Executive Summary</h3>
                    <span className="text-xs bg-blue-100 text-blue-700 font-medium px-2 py-0.5 rounded-full">
                      {summary.dataMonth ? new Date(summary.dataMonth + '-15').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Latest'}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-gray-700">{summary.narrative}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {!boardView && <Card className="mb-8">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="h-5 w-5 text-blue-600" />
              Subscriber Breakdown — {ENTITY_LABELS[selectedEntity]} — {summary.dataMonth ? new Date(summary.dataMonth + '-15').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Current'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="bg-green-50 rounded-lg p-4 text-center border border-green-200">
                <p className="text-sm text-green-600">Paying Subscribers</p>
                <p className="text-2xl font-bold text-green-700">{formatNumber(filteredKPIs.payingFromSQL)}</p>
                <p className="text-xs text-green-500 mt-1">
                  {formatCurrency(filteredKPIs.mrr)} MRR
                </p>
              </div>
              <div className="bg-blue-50 rounded-lg p-4 text-center border border-blue-200">
                <p className="text-sm text-blue-600">Free Accounts</p>
                <p className="text-2xl font-bold text-blue-700">{formatNumber(filteredKPIs.freeAccounts)}</p>
                <p className="text-xs text-blue-500 mt-1">
                  Active, no charge
                </p>
              </div>
              <div className="bg-amber-50 rounded-lg p-4 text-center border border-amber-200">
                <p className="text-sm text-amber-600">On-Hold</p>
                <p className="text-2xl font-bold text-amber-700">{formatNumber(filteredKPIs.onHoldAccounts)}</p>
                <p className="text-xs text-amber-500 mt-1">{formatCurrency(filteredKPIs.atRiskMRR)} at risk</p>
              </div>
              <div className="bg-red-50 rounded-lg p-4 text-center border border-red-200">
                <p className="text-sm text-red-600">Cancelled</p>
                <p className="text-2xl font-bold text-red-700">{formatNumber(filteredKPIs.cancelledAccounts)}</p>
                <p className="text-xs text-red-500 mt-1">
                  {((filteredKPIs.cancelledAccounts / (filteredKPIs.totalAccounts || 1)) * 100).toFixed(1)}% of total
                </p>
              </div>
              {filteredKPIs.otherAccounts > 0 && (
                <div className="bg-slate-50 rounded-lg p-4 text-center border border-slate-200">
                  <p className="text-sm text-slate-600">Other Status</p>
                  <p className="text-2xl font-bold text-slate-700">{formatNumber(filteredKPIs.otherAccounts)}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {((filteredKPIs.otherAccounts / (filteredKPIs.totalAccounts || 1)) * 100).toFixed(1)}% of total
                  </p>
                </div>
              )}
              <div className="bg-muted/50 rounded-lg p-4 text-center border border-border/50">
                <p className="text-sm text-muted-foreground">Total Accounts</p>
                <p className="text-2xl font-bold text-gray-800">{formatNumber(filteredKPIs.totalAccounts)}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {formatNumber(filteredKPIs.payingFromSQL + filteredKPIs.freeAccounts + filteredKPIs.onHoldAccounts + filteredKPIs.cancelledAccounts + filteredKPIs.otherAccounts)} accounted
                </p>
              </div>
            </div>
          </CardContent>
        </Card>}

        {!boardView && arpuReport && (
          <>
            <h2 className="text-2xl font-bold mb-4 text-gray-800 flex items-center gap-2">
              <FileSpreadsheet className="h-6 w-6 text-green-600" />
              ARPU Report - {arpuReport.latestMonth ? new Date(arpuReport.latestMonth + '-15').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : ''}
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

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              {arpuReport.serviceARPU && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <DollarSign className="h-5 w-5 text-blue-500" />
                      ARPU by Service Type
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[280px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={[
                          { name: "Internet", arpu: arpuReport.serviceARPU.internet.arpu, fill: "#3b82f6" },
                          { name: "VoIP", arpu: arpuReport.serviceARPU.voip.arpu, fill: "#8b5cf6" },
                          { name: "TV", arpu: arpuReport.serviceARPU.tv.arpu, fill: "#f59e0b" }
                        ]} layout="vertical" margin={{ left: 10, right: 30 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis type="number" tickFormatter={(v) => `$${v}`} tick={{ fontSize: 11 }} />
                          <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fontWeight: 600 }} width={70} />
                          <Tooltip formatter={(value: number) => formatCurrency(value)} />
                          <Bar dataKey="arpu" name="ARPU">
                            {[
                              { fill: "#3b82f6" },
                              { fill: "#8b5cf6" },
                              { fill: "#f59e0b" }
                            ].map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.fill} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-4 space-y-2">
                      <div className="flex justify-between items-center py-1 border-b">
                        <span className="text-sm font-medium text-blue-600">Internet</span>
                        <span className="font-bold">{formatCurrency(arpuReport.serviceARPU.internet.arpu)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b">
                        <span className="text-sm font-medium text-purple-600">VoIP</span>
                        <span className="font-bold">{formatCurrency(arpuReport.serviceARPU.voip.arpu)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-sm font-medium text-amber-600">TV</span>
                        <span className="font-bold">{formatCurrency(arpuReport.serviceARPU.tv.arpu)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {arpuReport.customerSegment && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-green-500" />
                      Customer Segments
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[280px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[
                              { name: "Residential", value: arpuReport.customerSegment.residential.subs },
                              { name: "Prepaid", value: arpuReport.customerSegment.prepaid.subs },
                              { name: "Corporate", value: arpuReport.customerSegment.corporate.subs }
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={90}
                            fill="#8884d8"
                            dataKey="value"
                            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(1)}%`}
                          >
                            <Cell fill="#10b981" />
                            <Cell fill="#f59e0b" />
                            <Cell fill="#6366f1" />
                          </Pie>
                          <Tooltip formatter={(value: number) => formatNumber(value)} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-4 space-y-2">
                      <div className="flex justify-between items-center py-1 border-b">
                        <span className="text-sm font-medium flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block"></span>
                          Residential
                        </span>
                        <span className="font-bold">{formatNumber(arpuReport.customerSegment.residential.subs)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b">
                        <span className="text-sm font-medium flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full bg-amber-500 inline-block"></span>
                          Prepaid
                        </span>
                        <span className="font-bold">{formatNumber(arpuReport.customerSegment.prepaid.subs)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-sm font-medium flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full bg-indigo-500 inline-block"></span>
                          Corporate
                        </span>
                        <span className="font-bold">{formatNumber(arpuReport.customerSegment.corporate.subs)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {arpuReport.churnByService && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-red-500" />
                      Churn by Service Type
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[280px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={[
                          { name: "Overall", churn: arpuReport.churnByService.overall },
                          { name: "Internet", churn: arpuReport.churnByService.internet },
                          { name: "TV", churn: arpuReport.churnByService.tv },
                          { name: "VoIP", churn: arpuReport.churnByService.voip }
                        ]} layout="vertical" margin={{ left: 10, right: 30 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis type="number" tickFormatter={(v) => `${v.toFixed(1)}%`} tick={{ fontSize: 11 }} />
                          <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fontWeight: 600 }} width={70} />
                          <Tooltip formatter={(value: number) => `${Number(value).toFixed(2)}%`} />
                          <Bar dataKey="churn" name="Churn Rate">
                            <Cell fill="#ef4444" />
                            <Cell fill="#3b82f6" />
                            <Cell fill="#f59e0b" />
                            <Cell fill="#8b5cf6" />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-4 space-y-2">
                      <div className="flex justify-between items-center py-1 border-b">
                        <span className="text-sm font-medium text-red-600">Overall</span>
                        <span className="font-bold">{arpuReport.churnByService.overall.toFixed(2)}%</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b">
                        <span className="text-sm font-medium text-blue-600">Internet</span>
                        <span className="font-bold">{arpuReport.churnByService.internet.toFixed(2)}%</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b">
                        <span className="text-sm font-medium text-amber-600">TV</span>
                        <span className="font-bold">{arpuReport.churnByService.tv.toFixed(2)}%</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-sm font-medium text-purple-600">VoIP</span>
                        <span className="font-bold">{arpuReport.churnByService.voip.toFixed(2)}%</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Network Health Summary */}
            <NetworkSummarySection />

            {/* Fuel Consumption Summary */}
            <FuelSummarySection />

            <Card className="mb-6">
              <CardHeader>
                <CardTitle>ARPU by Service and Entity{selectedEntity !== "all" ? ` — ${ENTITY_LABELS[selectedEntity]}` : ""}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className={`grid grid-cols-1 ${selectedEntity !== "all" ? "lg:grid-cols-1 max-w-lg" : "lg:grid-cols-3"} gap-6`}>
                  {(selectedEntity === "all" || selectedEntity === "ah") && <div className="space-y-4">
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
                  </div>}

                  {(selectedEntity === "all" || selectedEntity === "hn") && <div className="space-y-4">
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
                  </div>}

                  {(selectedEntity === "all" || selectedEntity === "th") && <div className="space-y-4">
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
                  </div>}
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {summary.alerts && summary.alerts.filter(a => {
          if (selectedEntity === "all") return true;
          if (!a.entity) return true;
          const entityMap: Record<string, string[]> = { ah: ["Access Haiti"], hn: ["Hainet"], th: ["Tele Haiti"] };
          return entityMap[selectedEntity]?.includes(a.entity) || a.entity === "HTV Group";
        }).length > 0 && (
          <div className="grid grid-cols-1 gap-3 mb-6">
            {summary.alerts.filter(a => {
              if (selectedEntity === "all") return true;
              if (!a.entity) return true;
              const entityMap: Record<string, string[]> = { ah: ["Access Haiti"], hn: ["Hainet"], th: ["Tele Haiti"] };
              return entityMap[selectedEntity]?.includes(a.entity) || a.entity === "HTV Group";
            }).map((alert, idx) => (
              <Card key={idx} className={`border-l-4 ${
                alert.severity === 'critical' ? 'border-l-red-500 bg-red-50' :
                alert.severity === 'warning' ? 'border-l-orange-500 bg-orange-50' :
                'border-l-blue-500 bg-blue-50'
              }`}>
                <CardContent className="p-4 flex items-center gap-3">
                  <AlertTriangle className={`h-5 w-5 flex-shrink-0 ${
                    alert.severity === 'critical' ? 'text-red-600' :
                    alert.severity === 'warning' ? 'text-orange-600' : 'text-blue-600'
                  }`} />
                  <div>
                    <span className={`text-sm font-medium ${
                      alert.severity === 'critical' ? 'text-red-800' :
                      alert.severity === 'warning' ? 'text-orange-800' : 'text-blue-800'
                    }`}>{alert.message}</span>
                    {alert.entity && <span className="text-xs text-gray-500 ml-2">({alert.entity})</span>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {!boardView && <h2 className="text-xl font-bold mb-3 text-gray-800 flex items-center gap-2">
          <Building className="h-5 w-5 text-gray-600" />
          Entity Scorecards{selectedEntity !== "all" ? ` — ${ENTITY_LABELS[selectedEntity]}` : ""}
        </h2>}

        <div className={`grid grid-cols-1 ${filteredEntityPerformance.length === 1 ? 'md:grid-cols-1 max-w-lg' : 'md:grid-cols-3'} gap-4 mb-6`}>
          {filteredEntityPerformance.map((entity) => {
            const isAH = entity.entity === 'Access Haiti';
            const isHN = entity.entity === 'Hainet';
            const churnRag = entity.churn > 5 ? 'critical' : entity.churn > 3 ? 'warning' : 'healthy';
            const ragBorder = churnRag === 'critical' ? 'border-l-red-500' : churnRag === 'warning' ? 'border-l-amber-500' : 'border-l-emerald-500';
            const ragBadge = churnRag === 'critical'
              ? 'bg-red-100 text-red-700 border border-red-200'
              : churnRag === 'warning'
              ? 'bg-amber-100 text-amber-700 border border-amber-200'
              : 'bg-emerald-100 text-emerald-700 border border-emerald-200';
            const ragLabel = churnRag === 'critical' ? 'Critical' : churnRag === 'warning' ? 'Watch' : 'Healthy';

            const mrrGrowthVal = entity.mrrGrowth ?? 0;
            const mrrColor = isAH ? 'text-blue-600' : isHN ? 'text-green-600' : 'text-purple-600';
            const mrrBg = isAH ? 'bg-blue-50' : isHN ? 'bg-green-50' : 'bg-purple-50';

            return (
              <Card key={entity.entity} className={`border-l-4 ${ragBorder} hover:shadow-xl transition-all`}>
                <CardContent className="p-5">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className={`font-bold text-base ${mrrColor}`}>{entity.entity}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatNumber(entity.totalAccounts || 0)} total accounts
                      </p>
                    </div>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ragBadge}`}>{ragLabel}</span>
                  </div>

                  {/* MRR with growth */}
                  <div className={`rounded-lg ${mrrBg} p-3 mb-3`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-muted-foreground">Monthly Revenue</p>
                        <p className={`text-xl font-black ${mrrColor}`}>{formatCurrency(entity.mrr)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">MoM</p>
                        <p className={`text-sm font-bold flex items-center gap-0.5 ${mrrGrowthVal > 0 ? 'text-emerald-600' : mrrGrowthVal < 0 ? 'text-red-600' : 'text-gray-500'}`}>
                          {mrrGrowthVal > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : mrrGrowthVal < 0 ? <ArrowDownRight className="h-3.5 w-3.5" /> : <Minus className="h-3 w-3" />}
                          {mrrGrowthVal > 0 ? '+' : ''}{mrrGrowthVal.toFixed(1)}%
                        </p>
                        {entity.mrrGrowthYoY !== null && entity.mrrGrowthYoY !== undefined && (
                          <p className={`text-xs ${entity.mrrGrowthYoY > 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                            {entity.mrrGrowthYoY > 0 ? '+' : ''}{entity.mrrGrowthYoY.toFixed(1)}% YoY
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Key Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div className="bg-gray-50 rounded p-2">
                      <p className="text-xs text-muted-foreground">Paying Subs</p>
                      <p className="text-base font-bold text-gray-800">{formatNumber(entity.customers)}</p>
                      {(entity.freeAccounts || 0) > 0 && (
                        <p className="text-xs text-blue-500">+{formatNumber(entity.freeAccounts || 0)} free</p>
                      )}
                    </div>
                    <div className="bg-gray-50 rounded p-2">
                      <p className="text-xs text-muted-foreground">ARPU</p>
                      <p className="text-base font-bold text-gray-800">{formatCurrency(entity.arpu)}</p>
                    </div>
                  </div>

                  {/* Churn + LTV row */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className={`rounded p-2 ${churnRag === 'critical' ? 'bg-red-50' : churnRag === 'warning' ? 'bg-amber-50' : 'bg-emerald-50'}`}>
                      <p className="text-xs text-muted-foreground">Monthly Churn</p>
                      <p className={`text-base font-bold ${entity.churn > 5 ? 'text-red-600' : entity.churn > 3 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {entity.churn.toFixed(2)}%
                      </p>
                      {entity.churn > 0 && (
                        <p className="text-xs text-muted-foreground">~{Math.round(100 / entity.churn)} mo life</p>
                      )}
                    </div>
                    <div className="bg-slate-50 rounded p-2">
                      <p className="text-xs text-muted-foreground">Customer LTV</p>
                      <p className="text-base font-bold text-slate-700">{entity.ltv ? formatCurrency(entity.ltv) : '—'}</p>
                      <p className="text-xs text-muted-foreground">ARPU ÷ Churn</p>
                    </div>
                  </div>

                  {/* On-Hold MRR warning */}
                  {(entity.onHoldMRR || 0) > 0 && (
                    <div className="mt-3 flex items-center justify-between bg-red-50 border border-red-100 rounded p-2">
                      <p className="text-xs text-red-600 font-medium">On-Hold MRR</p>
                      <p className="text-sm font-bold text-red-700">{formatCurrency(entity.onHoldMRR || 0)}</p>
                    </div>
                  )}

                  {/* Cancelled */}
                  <div className="mt-2 flex items-center justify-between text-xs text-gray-400">
                    <span>Cancelled: {formatNumber(entity.churnedAccounts || 0)}</span>
                    <span>{entity.totalAccounts ? ((entity.churnedAccounts || 0) / entity.totalAccounts * 100).toFixed(1) : 0}% of total</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {!boardView && summary.topRegions && summary.topRegions.length > 0 && (
          <Card className="mb-6">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-indigo-600" />
                Revenue by Department
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.topRegions} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis type="number" tickFormatter={formatChartCurrency} tick={{ fontSize: 10 }} />
                      <YAxis type="category" dataKey="department" tick={{ fontSize: 11 }} width={90} />
                      <Tooltip formatter={(value: number) => formatCurrency(value)} />
                      <Bar dataKey="mrr" name="Active MRR" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                      <Bar dataKey="atRiskMRR" name="At-Risk MRR" fill="#ef4444" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-gray-500 text-xs">
                        <th className="pb-2 pr-3">Department</th>
                        <th className="pb-2 pr-3 text-right">Active MRR</th>
                        <th className="pb-2 pr-3 text-right">At-Risk</th>
                        <th className="pb-2 text-right">Subscribers</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.topRegions.map((region) => (
                        <tr key={region.department} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-2 pr-3 font-medium">{region.department}</td>
                          <td className="py-2 pr-3 text-right text-blue-600 font-medium">{formatCurrency(region.mrr)}</td>
                          <td className="py-2 pr-3 text-right text-red-500">{formatCurrency(region.atRiskMRR || 0)}</td>
                          <td className="py-2 text-right">{formatNumber(region.customers)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {!boardView && <>
        <h2 className="text-2xl font-bold mb-4 text-gray-800 flex items-center gap-2 mt-8">
          <BarChart3 className="h-6 w-6 text-indigo-600" />
          {selectedEntity !== "all" ? `${ENTITY_LABELS[selectedEntity]} — ` : "HTV "}Complete Business Analysis: 2020-2025
        </h2>

        {historicalLoading ? (
          <div className="space-y-6">
            <Skeleton className="h-[350px]" />
            <Skeleton className="h-[350px]" />
          </div>
        ) : historical ? (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              <Card className="lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Total Subscriber Base Evolution (2020-2025)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[320px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={historical.subscriberTrends}>
                        <defs>
                          <linearGradient id="subGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="period" tick={{ fontSize: 10 }} tickFormatter={(v) => { const [y, m] = v.split('-'); return m === '01' ? y : ''; }} interval={2} />
                        <YAxis tickFormatter={(v) => formatNumber(v)} tick={{ fontSize: 10 }} domain={['auto', 'auto']} />
                        <Tooltip formatter={(value: number) => [formatNumber(value), "Subscribers"]} labelFormatter={(l) => `Period: ${l}`} />
                        {historical.peakSubscribers.count > 0 && (
                          <ReferenceLine y={historical.peakSubscribers.count} stroke="#9ca3af" strokeDasharray="5 5" label={{ value: `Peak: ${formatNumber(historical.peakSubscribers.count)}`, position: 'top', fontSize: 11, fill: '#6b7280' }} />
                        )}
                        <Area type="monotone" dataKey="subscribers" stroke="#3b82f6" strokeWidth={2} fill="url(#subGradient)" name="Subscribers" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Monthly Revenue Trend</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[320px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={historical.revenueTrends}>
                        <defs>
                          <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4}/>
                            <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.05}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="period" tick={{ fontSize: 9 }} tickFormatter={(v) => { const [y, m] = v.split('-'); return m === '01' ? y : ''; }} interval={5} />
                        <YAxis tickFormatter={(v) => formatChartCurrency(v)} tick={{ fontSize: 9 }} />
                        <Tooltip formatter={(value: number) => [formatCurrency(value), "Revenue"]} labelFormatter={(l) => `Period: ${l}`} />
                        <Area type="monotone" dataKey="revenue" stroke="#f59e0b" strokeWidth={2} fill="url(#revGradient)" name="Revenue" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card className="mb-6">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">ARPU Evolution by Service Type (2020-2025)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={historical.arpuTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="period" tick={{ fontSize: 10 }} tickFormatter={(v) => { const [y, m] = v.split('-'); return m === '01' ? y : ''; }} interval={5} />
                      <YAxis tickFormatter={(v) => `$${v}`} tick={{ fontSize: 10 }} />
                      <Tooltip formatter={(value: number) => [`$${Number(value).toFixed(2)}`, ""]} labelFormatter={(l) => `Period: ${l}`} />
                      <Legend />
                      <Line type="monotone" dataKey="overall" stroke="#3b82f6" strokeWidth={2} dot={false} name="Overall ARPU" />
                      <Line type="monotone" dataKey="internet" stroke="#8b5cf6" strokeWidth={2} dot={false} name="Internet ARPU" />
                      <Line type="monotone" dataKey="tv" stroke="#f59e0b" strokeWidth={1.5} dot={false} name="TV ARPU" />
                      <Line type="monotone" dataKey="voip" stroke="#ef4444" strokeWidth={1.5} dot={false} name="VoIP ARPU" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="mb-6">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Monthly Churn Rate by Service Type (2020-2026)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={historical.churnTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="period" tick={{ fontSize: 10 }} tickFormatter={(v) => { const [y, m] = v.split('-'); return m === '01' ? y : ''; }} interval={5} />
                      <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} domain={[0, 'auto']} />
                      <Tooltip formatter={(value: number) => [`${Number(value).toFixed(2)}%`, ""]} labelFormatter={(l) => `Period: ${l}`} />
                      <Legend />
                      <Line type="monotone" dataKey="churnRate" stroke="#3b82f6" strokeWidth={2} dot={false} name="Overall Churn" />
                      <Line type="monotone" dataKey="internet" stroke="#8b5cf6" strokeWidth={2} dot={false} name="Internet Churn" />
                      <Line type="monotone" dataKey="tv" stroke="#f59e0b" strokeWidth={1.5} dot={false} name="TV Churn" />
                      <Line type="monotone" dataKey="voip" stroke="#ef4444" strokeWidth={1.5} dot={false} name="VoIP Churn" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {historical.revenueByService?.length > 0 && (
              <Card className="mb-6">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Revenue by Service Type (2020-2026)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={historical.revenueByService}>
                        <defs>
                          <linearGradient id="internetRevGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4}/>
                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.05}/>
                          </linearGradient>
                          <linearGradient id="tvRevGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4}/>
                            <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.05}/>
                          </linearGradient>
                          <linearGradient id="voipRevGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4}/>
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0.05}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="period" tick={{ fontSize: 10 }} tickFormatter={(v) => { const [y, m] = v.split('-'); return m === '01' ? y : ''; }} interval={5} />
                        <YAxis tickFormatter={(v) => formatChartCurrency(v)} tick={{ fontSize: 10 }} />
                        <Tooltip formatter={(value: number) => [formatCurrency(value), ""]} labelFormatter={(l) => `Period: ${l}`} />
                        <Legend />
                        <Area type="monotone" dataKey="internet" stroke="#8b5cf6" strokeWidth={2} fill="url(#internetRevGrad)" name="Internet" stackId="1" />
                        <Area type="monotone" dataKey="tv" stroke="#f59e0b" strokeWidth={1.5} fill="url(#tvRevGrad)" name="TV" stackId="1" />
                        <Area type="monotone" dataKey="voip" stroke="#ef4444" strokeWidth={1.5} fill="url(#voipRevGrad)" name="VoIP" stackId="1" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}

            {historical.subscribersByService?.length > 0 && (
              <Card className="mb-6">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Subscriber Base by Service Type (2020-2026)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={historical.subscribersByService}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="period" tick={{ fontSize: 10 }} tickFormatter={(v) => { const [y, m] = v.split('-'); return m === '01' ? y : ''; }} interval={5} />
                        <YAxis tickFormatter={(v) => formatNumber(v)} tick={{ fontSize: 10 }} />
                        <Tooltip formatter={(value: number) => [formatNumber(value), ""]} labelFormatter={(l) => `Period: ${l}`} />
                        <Legend />
                        <Line type="monotone" dataKey="internet" stroke="#8b5cf6" strokeWidth={2} dot={false} name="Internet" />
                        <Line type="monotone" dataKey="tv" stroke="#f59e0b" strokeWidth={2} dot={false} name="TV" />
                        <Line type="monotone" dataKey="voip" stroke="#ef4444" strokeWidth={1.5} dot={false} name="VoIP" />
                        <Line type="monotone" dataKey="prepaid" stroke="#10b981" strokeWidth={1.5} dot={false} name="Prepaid" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}

            {historical.annualSubsByService?.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Annual Subscribers by Service (Avg)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[320px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={historical.annualSubsByService}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                          <YAxis tickFormatter={(v) => formatNumber(v)} tick={{ fontSize: 10 }} />
                          <Tooltip formatter={(value: number) => [formatNumber(value), ""]} />
                          <Legend />
                          <Bar dataKey="internet" name="Internet" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="tv" name="TV" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="voip" name="VoIP" fill="#ef4444" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="prepaid" name="Prepaid" fill="#10b981" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Annual Revenue by Service</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[320px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={historical.annualRevenueByService}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                          <YAxis tickFormatter={(v) => formatChartCurrency(v)} tick={{ fontSize: 10 }} />
                          <Tooltip formatter={(value: number) => [formatCurrency(value), ""]} />
                          <Legend />
                          <Bar dataKey="internet" name="Internet" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="tv" name="TV" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="voip" name="VoIP" fill="#ef4444" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {historical.entityRevenue?.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Revenue by Entity (2020-2026)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={historical.entityRevenue}>
                          <defs>
                            <linearGradient id="ahRevGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05}/>
                            </linearGradient>
                            <linearGradient id="hnRevGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0.05}/>
                            </linearGradient>
                            <linearGradient id="thRevGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.05}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="period" tick={{ fontSize: 9 }} tickFormatter={(v) => { const [y, m] = v.split('-'); return m === '01' ? y : ''; }} interval={5} />
                          <YAxis tickFormatter={(v) => formatChartCurrency(v)} tick={{ fontSize: 9 }} />
                          <Tooltip formatter={(value: number) => [formatCurrency(value), ""]} labelFormatter={(l) => `Period: ${l}`} />
                          <Legend />
                          {(selectedEntity === "all" || selectedEntity === "ah") && <Area type="monotone" dataKey="accessHaiti" stroke="#3b82f6" strokeWidth={2} fill="url(#ahRevGrad)" name="Access Haiti" stackId="1" />}
                          {(selectedEntity === "all" || selectedEntity === "hn") && <Area type="monotone" dataKey="hainet" stroke="#10b981" strokeWidth={2} fill="url(#hnRevGrad)" name="Hainet" stackId="1" />}
                          {(selectedEntity === "all" || selectedEntity === "th") && <Area type="monotone" dataKey="teleHaiti" stroke="#f59e0b" strokeWidth={1.5} fill="url(#thRevGrad)" name="Tele Haiti" stackId="1" />}
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Subscribers by Entity (2020-2026)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={historical.entitySubscribers}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="period" tick={{ fontSize: 9 }} tickFormatter={(v) => { const [y, m] = v.split('-'); return m === '01' ? y : ''; }} interval={5} />
                          <YAxis tickFormatter={(v) => formatNumber(v)} tick={{ fontSize: 9 }} />
                          <Tooltip formatter={(value: number) => [formatNumber(value), ""]} labelFormatter={(l) => `Period: ${l}`} />
                          <Legend />
                          {(selectedEntity === "all" || selectedEntity === "ah") && <Line type="monotone" dataKey="accessHaiti" stroke="#3b82f6" strokeWidth={2} dot={false} name="Access Haiti" />}
                          {(selectedEntity === "all" || selectedEntity === "hn") && <Line type="monotone" dataKey="hainet" stroke="#10b981" strokeWidth={2} dot={false} name="Hainet" />}
                          {(selectedEntity === "all" || selectedEntity === "th") && <Line type="monotone" dataKey="teleHaiti" stroke="#f59e0b" strokeWidth={1.5} dot={false} name="Tele Haiti" />}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {historical.entityChurn?.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Churn Rate by Entity (2020-2026)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={historical.entityChurn}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="period" tick={{ fontSize: 9 }} tickFormatter={(v) => { const [y, m] = v.split('-'); return m === '01' ? y : ''; }} interval={5} />
                          <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 9 }} domain={[0, 'auto']} />
                          <Tooltip formatter={(value: number) => [`${Number(value).toFixed(2)}%`, ""]} labelFormatter={(l) => `Period: ${l}`} />
                          <Legend />
                          {(selectedEntity === "all" || selectedEntity === "ah") && <Line type="monotone" dataKey="accessHaiti" stroke="#3b82f6" strokeWidth={2} dot={false} name="Access Haiti" />}
                          {(selectedEntity === "all" || selectedEntity === "hn") && <Line type="monotone" dataKey="hainet" stroke="#10b981" strokeWidth={2} dot={false} name="Hainet" />}
                          {(selectedEntity === "all" || selectedEntity === "th") && <Line type="monotone" dataKey="teleHaiti" stroke="#f59e0b" strokeWidth={1.5} dot={false} name="Tele Haiti" />}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">ARPU by Entity (2020-2026)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={historical.entityARPU}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="period" tick={{ fontSize: 9 }} tickFormatter={(v) => { const [y, m] = v.split('-'); return m === '01' ? y : ''; }} interval={5} />
                          <YAxis tickFormatter={(v) => `$${v}`} tick={{ fontSize: 9 }} />
                          <Tooltip formatter={(value: number) => [`$${Number(value).toFixed(2)}`, ""]} labelFormatter={(l) => `Period: ${l}`} />
                          <Legend />
                          {(selectedEntity === "all" || selectedEntity === "ah") && <Line type="monotone" dataKey="accessHaiti" stroke="#3b82f6" strokeWidth={2} dot={false} name="Access Haiti" />}
                          {(selectedEntity === "all" || selectedEntity === "hn") && <Line type="monotone" dataKey="hainet" stroke="#10b981" strokeWidth={2} dot={false} name="Hainet" />}
                          {(selectedEntity === "all" || selectedEntity === "th") && <Line type="monotone" dataKey="teleHaiti" stroke="#f59e0b" strokeWidth={1.5} dot={false} name="Tele Haiti" />}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Annual Revenue Comparison</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={historical.annualRevenue}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                        <YAxis tickFormatter={(v) => formatChartCurrency(v)} tick={{ fontSize: 10 }} />
                        <Tooltip formatter={(value: number) => [formatCurrency(value), "Revenue"]} />
                        <Bar dataKey="revenue" name="Revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} label={{ position: 'top', fontSize: 10, formatter: (v: number) => formatChartCurrency(v) }}>
                          {historical.annualRevenue.map((entry, index) => {
                            const colors = ['#3b82f6', '#3b82f6', '#10b981', '#f59e0b', '#f97316', '#ef4444'];
                            return <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />;
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Annual Net Subscriber Change</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={historical.annualSubsChange}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => v >= 0 ? `+${formatNumber(v)}` : formatNumber(v)} />
                        <Tooltip formatter={(value: number) => [value >= 0 ? `+${formatNumber(value)}` : formatNumber(value), "Net Change"]} />
                        <ReferenceLine y={0} stroke="#9ca3af" />
                        <Bar dataKey="netChange" name="Net Change" radius={[4, 4, 0, 0]} label={{ position: 'top', fontSize: 10, formatter: (v: number) => v >= 0 ? `+${formatNumber(v)}` : formatNumber(v) }}>
                          {historical.annualSubsChange.map((entry) => (
                            <Cell key={`cell-${entry.year}`} fill={entry.netChange >= 0 ? '#22c55e' : '#ef4444'} />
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
                <CardTitle className="text-base">Monthly Revenue Performance Heatmap ($K)</CardTitle>
              </CardHeader>
              <CardContent>
                {(() => {
                  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
                  const MONTH_KEYS = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m10','m11','m12'] as const;
                  const allValues = (historical.monthlyHeatmap || []).flatMap(r => MONTH_KEYS.map(k => r[k])).filter(v => v > 0);
                  const minVal = allValues.length ? Math.min(...allValues) : 0;
                  const maxVal = allValues.length ? Math.max(...allValues) : 1;
                  const getHeatColor = (val: number) => {
                    if (val === 0) return 'bg-gray-100 text-gray-400';
                    const ratio = (val - minVal) / (maxVal - minVal || 1);
                    if (ratio > 0.8) return 'bg-green-500 text-white';
                    if (ratio > 0.6) return 'bg-green-400 text-white';
                    if (ratio > 0.4) return 'bg-yellow-300 text-gray-900';
                    if (ratio > 0.2) return 'bg-orange-300 text-gray-900';
                    return 'bg-red-400 text-white';
                  };
                  return (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm" style={{ minWidth: '900px' }}>
                        <thead>
                          <tr>
                            <th className="text-left p-2 font-bold text-gray-700 w-14 sticky left-0 bg-white z-10">Year</th>
                            {MONTHS.map(m => (
                              <th key={m} className="text-center p-2 font-bold text-gray-700">{m}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {(historical.monthlyHeatmap || []).map((row) => (
                            <tr key={row.year}>
                              <td className="p-2 font-bold text-gray-800 sticky left-0 bg-white z-10">{row.year}</td>
                              {MONTH_KEYS.map((k) => (
                                <td key={k} className={`p-2 text-center font-medium text-xs ${getHeatColor(row[k])}`}>
                                  {row[k] > 0 ? `$${(row[k] / 1000).toFixed(0)}K` : '-'}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          </>
        ) : (
          <Card className="bg-amber-50 border-amber-200">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <AlertTriangle className="h-6 w-6 text-amber-600 flex-shrink-0" />
                <div>
                  <h3 className="font-bold text-amber-800 mb-2">Historical Data Unavailable</h3>
                  <p className="text-amber-700">Could not load historical analysis data. Please try refreshing the page.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
        </>}
      </main>
      </div>
    </AppSidebar>
  );
}
