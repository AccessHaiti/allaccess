import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Wrench, AlertTriangle, Clock, TrendingUp, TrendingDown, MapPin, Activity, Users,
  BarChart3, RefreshCw, ArrowUpRight, ArrowDownRight, Minus, Download, Filter
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  Legend, PieChart, Pie, Cell, RadialBarChart, RadialBar,
  LineChart, Line, ReferenceLine
} from "recharts";
import { formatNumber } from "@/lib/utils";
import AppSidebar from "@/components/app-sidebar";

interface FieldOpsSummary {
  dataDate: string;
  totalOpenOrders: number;
  totalPastDue: number;
  totalAged: number;
  totalVolume30d: number;
  totalCannotComplete: number;
  cannotCompleteRate: number;
  avgPressureScore: number;
  workTypeCount: number;
  degradingCount: number;
  strainedCount: number;
  healthyCount: number;
  territoryCount: number;
  territoryOpenOrders: number;
  territoryPastDue: number;
  territoryAged: number;
}

interface WorkType {
  asOfDate: string;
  workTypeName: string;
  volume30d: number;
  cannotComplete30d: number;
  cannotCompleteRate30d: number;
  cannotCompleteRatePrev30d: number;
  cannotCompleteRateDelta: number;
  openQueue30d: number;
  pastDueOpen30d: number;
  pastDueShare30d: number;
  medianStartDelayHours30d: number;
  p90StartDelayHours30d: number;
  workOrderOpenQueue: number;
  workOrderPastDue: number;
  workOrderAgeGt30d: number;
  pressureScore: number;
  morpheusStatus: string;
}

interface Territory {
  asOfDate: string;
  territoryName: string;
  workTypeName: string;
  openWorkOrders: number;
  pastDueWorkOrders: number;
  agedOver30d: number;
  medianAgeDays: number;
  p90AgeDays: number;
}

interface MonthlyTrend {
  month: string;
  openQueue: number;
  pastDue: number;
  agedGt30: number;
  avgPressure: number;
  volume: number;
  cannotComplete: number;
  cannotCompleteRate: number;
}

const STATUS_CONFIG: Record<string, { color: string; bg: string; border: string; label: string }> = {
  healthy: { color: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200", label: "Healthy" },
  strained: { color: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200", label: "Strained" },
  degrading: { color: "text-red-700", bg: "bg-red-50", border: "border-red-200", label: "Degrading" },
  critical: { color: "text-red-900", bg: "bg-red-100", border: "border-red-300", label: "Critical" },
  unknown: { color: "text-gray-600", bg: "bg-gray-50", border: "border-gray-200", label: "Unknown" },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.unknown;
  return (
    <Badge variant="outline" className={`${cfg.bg} ${cfg.color} ${cfg.border} font-semibold text-xs`}>
      {cfg.label}
    </Badge>
  );
}

function PressureGauge({ score, size = 60 }: { score: number; size?: number }) {
  const color = score >= 70 ? "#ef4444" : score >= 40 ? "#f59e0b" : "#10b981";
  const data = [{ value: score, fill: color }];
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <RadialBarChart
        width={size} height={size}
        cx={size / 2} cy={size / 2}
        innerRadius={size * 0.3} outerRadius={size * 0.45}
        barSize={6} data={data}
        startAngle={180} endAngle={0}
      >
        <RadialBar dataKey="value" cornerRadius={3} background={{ fill: "#f3f4f6" }} />
      </RadialBarChart>
      <div className="absolute inset-0 flex items-center justify-center" style={{ paddingTop: size * 0.15 }}>
        <span className="text-xs font-bold" style={{ color }}>{Math.round(score)}</span>
      </div>
    </div>
  );
}

function DeltaIndicator({ delta, suffix = "%" }: { delta: number; suffix?: string }) {
  if (Math.abs(delta) < 0.001) return <span className="text-gray-400 text-xs flex items-center gap-0.5"><Minus className="h-3 w-3" /> 0{suffix}</span>;
  const isPositive = delta > 0;
  return (
    <span className={`text-xs flex items-center gap-0.5 font-medium ${isPositive ? "text-red-600" : "text-emerald-600"}`}>
      {isPositive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {isPositive ? "+" : ""}{(delta * 100).toFixed(1)}{suffix}
    </span>
  );
}

export default function FieldOpsPage() {
  const [selectedWorkType, setSelectedWorkType] = useState<string>("all");

  const { data: summary, isLoading: summaryLoading } = useQuery<FieldOpsSummary>({
    queryKey: ["/api/analytics/field-ops/summary"],
  });

  const { data: workTypes, isLoading: workTypesLoading } = useQuery<WorkType[]>({
    queryKey: ["/api/analytics/field-ops/work-types"],
  });

  const { data: territories, isLoading: territoriesLoading } = useQuery<Territory[]>({
    queryKey: ["/api/analytics/field-ops/territories"],
  });

  const { data: monthlyTrends, isLoading: trendsLoading } = useQuery<MonthlyTrend[]>({
    queryKey: ["/api/analytics/field-ops/monthly-trends"],
  });

  const filteredTerritories = useMemo(() => {
    if (!territories) return [];
    if (selectedWorkType === "all") return territories;
    return territories.filter(t => t.workTypeName === selectedWorkType);
  }, [territories, selectedWorkType]);

  const territoryAggregated = useMemo(() => {
    const map = new Map<string, { name: string; open: number; pastDue: number; aged: number; medianAge: number; count: number }>();
    filteredTerritories.forEach(t => {
      const existing = map.get(t.territoryName);
      if (existing) {
        existing.open += t.openWorkOrders;
        existing.pastDue += t.pastDueWorkOrders;
        existing.aged += t.agedOver30d;
        existing.medianAge = Math.max(existing.medianAge, t.medianAgeDays);
        existing.count++;
      } else {
        map.set(t.territoryName, { name: t.territoryName, open: t.openWorkOrders, pastDue: t.pastDueWorkOrders, aged: t.agedOver30d, medianAge: t.medianAgeDays, count: 1 });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.pastDue - a.pastDue);
  }, [filteredTerritories]);

  const queueChartData = useMemo(() => {
    if (!workTypes) return [];
    return workTypes.map(w => ({
      name: w.workTypeName.length > 20 ? w.workTypeName.substring(0, 18) + "…" : w.workTypeName,
      fullName: w.workTypeName,
      open: w.workOrderOpenQueue,
      pastDue: w.workOrderPastDue,
      aged: w.workOrderAgeGt30d,
    }));
  }, [workTypes]);

  const delayChartData = useMemo(() => {
    if (!workTypes) return [];
    return workTypes.map(w => ({
      name: w.workTypeName.length > 20 ? w.workTypeName.substring(0, 18) + "…" : w.workTypeName,
      fullName: w.workTypeName,
      median: Math.round(w.medianStartDelayHours30d),
      p90: Math.round(w.p90StartDelayHours30d),
    }));
  }, [workTypes]);

  const statusPieData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Healthy", value: summary.healthyCount, fill: "#10b981" },
      { name: "Strained", value: summary.strainedCount, fill: "#f59e0b" },
      { name: "Degrading", value: summary.degradingCount, fill: "#ef4444" },
    ].filter(d => d.value > 0);
  }, [summary]);

  const pressureRankedData = useMemo(() => {
    if (!workTypes) return [];
    return [...workTypes]
      .sort((a, b) => b.pressureScore - a.pressureScore)
      .map(w => ({
        name: w.workTypeName.length > 25 ? w.workTypeName.substring(0, 23) + "…" : w.workTypeName,
        fullName: w.workTypeName,
        score: Math.round(w.pressureScore),
        status: w.morpheusStatus,
        fill: w.pressureScore >= 70 ? "#ef4444" : w.pressureScore >= 40 ? "#f59e0b" : "#10b981",
      }));
  }, [workTypes]);

  const pressureDistribution = useMemo(() => {
    if (!workTypes) return [];
    const buckets = [
      { range: "0-20", label: "Low (0-20)", min: 0, max: 20, count: 0, fill: "#10b981" },
      { range: "21-40", label: "Moderate (21-40)", min: 21, max: 40, count: 0, fill: "#34d399" },
      { range: "41-60", label: "Elevated (41-60)", min: 41, max: 60, count: 0, fill: "#f59e0b" },
      { range: "61-80", label: "High (61-80)", min: 61, max: 80, count: 0, fill: "#f97316" },
      { range: "81-100", label: "Critical (81-100)", min: 81, max: 100, count: 0, fill: "#ef4444" },
    ];
    workTypes.forEach(w => {
      const bucket = buckets.find(b => w.pressureScore >= b.min && w.pressureScore <= b.max);
      if (bucket) bucket.count++;
    });
    return buckets;
  }, [workTypes]);

  const pressureDrivers = useMemo(() => {
    if (!workTypes) return { topPastDue: [], topDelay: [], topCannotComplete: [] };
    const sorted = [...workTypes];
    return {
      topPastDue: sorted.sort((a, b) => b.workOrderPastDue - a.workOrderPastDue).slice(0, 3),
      topDelay: [...workTypes].sort((a, b) => b.medianStartDelayHours30d - a.medianStartDelayHours30d).slice(0, 3),
      topCannotComplete: [...workTypes].sort((a, b) => b.cannotCompleteRate30d - a.cannotCompleteRate30d).slice(0, 3),
    };
  }, [workTypes]);

  const uniqueWorkTypeNames = useMemo(() => {
    if (!territories) return [];
    return Array.from(new Set(territories.map(t => t.workTypeName))).sort();
  }, [territories]);

  if (summaryLoading || workTypesLoading) {
    return (
      <AppSidebar pageTitle="Field Operations">
        <div className="page-gradient">
          <div className="max-w-[1800px] mx-auto px-4 sm:px-6 py-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {[1,2,3,4].map(i => <Skeleton key={i} className="h-[120px]" />)}
            </div>
            <Skeleton className="h-[400px] mb-6" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Skeleton className="h-[350px]" />
              <Skeleton className="h-[350px]" />
            </div>
          </div>
        </div>
      </AppSidebar>
    );
  }

  if (!summary) return null;

  return (
    <AppSidebar pageTitle="Field Operations">
      <div className="page-gradient">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-6 pb-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
              <Wrench className="h-8 w-8 text-blue-600" />
              Field Operations
            </h1>
            <p className="text-muted-foreground mt-1">
              Morpheus work order analytics • Data as of {summary.dataDate || "today"} • {summary.workTypeCount} work types across {summary.territoryCount} territories
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card className="glass-card border-0 shadow-md">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Open Work Orders</p>
                  <p className="text-3xl font-bold text-blue-700">{formatNumber(summary.totalOpenOrders)}</p>
                  <p className="text-xs text-muted-foreground mt-1">{formatNumber(summary.totalVolume30d)} completed (30d)</p>
                </div>
                <div className="h-12 w-12 bg-blue-100 rounded-xl flex items-center justify-center">
                  <Wrench className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card border-0 shadow-md">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Past Due</p>
                  <p className="text-3xl font-bold text-red-600">{formatNumber(summary.totalPastDue)}</p>
                  <p className="text-xs text-muted-foreground mt-1">{formatNumber(summary.totalAged)} aged &gt;30 days</p>
                </div>
                <div className="h-12 w-12 bg-red-100 rounded-xl flex items-center justify-center">
                  <AlertTriangle className="h-6 w-6 text-red-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card border-0 shadow-md">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Avg Pressure Score</p>
                  <p className="text-3xl font-bold" style={{ color: summary.avgPressureScore >= 70 ? "#ef4444" : summary.avgPressureScore >= 40 ? "#f59e0b" : "#10b981" }}>
                    {summary.avgPressureScore.toFixed(1)}
                    <span className="text-sm font-normal text-muted-foreground ml-1">/ 100</span>
                  </p>
                  <div className="flex items-center gap-1 mt-1.5">
                    {summary.degradingCount > 0 && <span className="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded-full bg-red-50 text-red-700 font-medium">{summary.degradingCount} degrading</span>}
                    {summary.strainedCount > 0 && <span className="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-medium">{summary.strainedCount} strained</span>}
                    {summary.healthyCount > 0 && <span className="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">{summary.healthyCount} healthy</span>}
                  </div>
                  <div className="w-full h-1.5 bg-gray-100 rounded-full mt-2 flex overflow-hidden">
                    {summary.healthyCount > 0 && <div className="bg-emerald-500 h-full" style={{ width: `${(summary.healthyCount / summary.workTypeCount) * 100}%` }} />}
                    {summary.strainedCount > 0 && <div className="bg-amber-400 h-full" style={{ width: `${(summary.strainedCount / summary.workTypeCount) * 100}%` }} />}
                    {summary.degradingCount > 0 && <div className="bg-red-500 h-full" style={{ width: `${(summary.degradingCount / summary.workTypeCount) * 100}%` }} />}
                  </div>
                </div>
                <div className="h-12 w-12 bg-amber-100 rounded-xl flex items-center justify-center">
                  <Activity className="h-6 w-6 text-amber-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card border-0 shadow-md">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Cannot Complete Rate</p>
                  <p className="text-3xl font-bold text-orange-600">{(summary.cannotCompleteRate * 100).toFixed(1)}%</p>
                  <p className="text-xs text-muted-foreground mt-1">{formatNumber(summary.totalCannotComplete)} of {formatNumber(summary.totalVolume30d)} orders</p>
                </div>
                <div className="h-12 w-12 bg-orange-100 rounded-xl flex items-center justify-center">
                  <Clock className="h-6 w-6 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="glass-card border-0 shadow-md mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-5 w-5 text-amber-600" />
              Pressure Score Insights
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`rounded-lg border px-4 py-3 mb-5 ${
              summary.avgPressureScore >= 70 ? "bg-red-50 border-red-200" :
              summary.avgPressureScore >= 40 ? "bg-amber-50 border-amber-200" :
              "bg-emerald-50 border-emerald-200"
            }`}>
              <p className={`text-sm font-semibold mb-1 ${
                summary.avgPressureScore >= 70 ? "text-red-800" :
                summary.avgPressureScore >= 40 ? "text-amber-800" :
                "text-emerald-800"
              }`}>
                {summary.avgPressureScore >= 70
                  ? "Critical: Field operations are under heavy pressure"
                  : summary.avgPressureScore >= 40
                  ? "Elevated: Field operations need attention"
                  : "Healthy: Field operations are running smoothly"}
              </p>
              <p className={`text-xs leading-relaxed ${
                summary.avgPressureScore >= 70 ? "text-red-700" :
                summary.avgPressureScore >= 40 ? "text-amber-700" :
                "text-emerald-700"
              }`}>
                The average pressure score across all {summary.workTypeCount} work types is <strong>{summary.avgPressureScore.toFixed(1)}</strong> out of 100.
                {" "}This score is calculated by Morpheus based on open queue size, past-due orders, start delays, and cannot-complete rates for each work type.
                {" "}{summary.degradingCount > 0 && <><strong>{summary.degradingCount}</strong> work type{summary.degradingCount > 1 ? "s are" : " is"} in <span className="font-semibold text-red-700">degrading</span> status (score 60+). </>}
                {summary.strainedCount > 0 && <><strong>{summary.strainedCount}</strong> {summary.strainedCount > 1 ? "are" : "is"} <span className="font-semibold text-amber-700">strained</span> (score 40-59). </>}
                {summary.healthyCount > 0 && <><strong>{summary.healthyCount}</strong> {summary.healthyCount > 1 ? "are" : "is"} <span className="font-semibold text-emerald-700">healthy</span> (below 40). </>}
                {summary.totalPastDue > 0 && <>Currently <strong>{formatNumber(summary.totalPastDue)}</strong> work orders are past due, with <strong>{formatNumber(summary.totalAged)}</strong> aged over 30 days.</>}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div>
                <h4 className="text-sm font-semibold text-gray-700 mb-1 flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-indigo-500" />
                  Score Distribution
                </h4>
                <p className="text-[11px] text-muted-foreground mb-3">
                  How work types are spread across pressure levels. More on the right means more areas under stress.
                </p>
                <div className="space-y-2">
                  {pressureDistribution.map((bucket) => (
                    <div key={bucket.range} className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground w-24 shrink-0">{bucket.label}</span>
                      <div className="flex-1 h-5 bg-gray-50 rounded-full overflow-hidden relative">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${workTypes ? (bucket.count / workTypes.length) * 100 : 0}%`, backgroundColor: bucket.fill, minWidth: bucket.count > 0 ? '8px' : '0' }}
                        />
                      </div>
                      <span className="text-xs font-bold w-6 text-right" style={{ color: bucket.fill }}>{bucket.count}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground mt-3">
                  {workTypes ? `${workTypes.filter(w => w.pressureScore >= 41).length} of ${workTypes.length}` : "0"} work types above moderate threshold (40+)
                </p>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-gray-700 mb-1 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-red-500" />
                  Highest Pressure Work Types
                </h4>
                <p className="text-[11px] text-muted-foreground mb-3">
                  These work types have the highest scores and are pulling the average up. Bars show their score relative to 100.
                </p>
                <div className="space-y-2">
                  {pressureRankedData.slice(0, 6).map((item, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-xs font-bold w-5 text-muted-foreground">{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-xs font-medium truncate pr-2" title={item.fullName}>{item.name}</span>
                          <span className="text-xs font-bold shrink-0" style={{ color: item.fill }}>{item.score}</span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${item.score}%`, backgroundColor: item.fill }} />
                        </div>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                  ))}
                </div>
                {pressureRankedData.length > 0 && (
                  <p className="text-[11px] text-muted-foreground mt-3">
                    The top work type ({pressureRankedData[0]?.fullName}) has a score of {pressureRankedData[0]?.score}, {
                      pressureRankedData[0]?.score > summary.avgPressureScore
                        ? `${(pressureRankedData[0].score - summary.avgPressureScore).toFixed(0)} points above`
                        : `at`
                    } the average.
                  </p>
                )}
              </div>

              <div>
                <h4 className="text-sm font-semibold text-gray-700 mb-1 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-orange-500" />
                  Key Pressure Drivers
                </h4>
                <p className="text-[11px] text-muted-foreground mb-3">
                  The three factors that increase the pressure score: overdue orders, slow start times, and jobs that can't be finished.
                </p>
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-semibold text-red-600 uppercase tracking-wide mb-0.5">Most Past Due Orders</p>
                    <p className="text-[10px] text-muted-foreground mb-1.5">Work orders that missed their scheduled completion date.</p>
                    {pressureDrivers.topPastDue.map((w, i) => (
                      <div key={i} className="flex items-center justify-between text-xs py-0.5 gap-3">
                        <span className="text-gray-800 font-medium truncate" title={w.workTypeName}>{w.workTypeName}</span>
                        <span className="font-bold text-red-600 shrink-0">{formatNumber(w.workOrderPastDue)} orders</span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-purple-600 uppercase tracking-wide mb-0.5">Longest Start Delays</p>
                    <p className="text-[10px] text-muted-foreground mb-1.5">Median time between order creation and when a technician starts work.</p>
                    {pressureDrivers.topDelay.map((w, i) => (
                      <div key={i} className="flex items-center justify-between text-xs py-0.5 gap-3">
                        <span className="text-gray-800 font-medium truncate" title={w.workTypeName}>{w.workTypeName}</span>
                        <span className="font-bold text-purple-600 shrink-0">{Math.round(w.medianStartDelayHours30d)}h median</span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-orange-600 uppercase tracking-wide mb-0.5">Highest Cannot-Complete Rate</p>
                    <p className="text-[10px] text-muted-foreground mb-1.5">Percentage of orders where the technician couldn't finish the job on site.</p>
                    {pressureDrivers.topCannotComplete.map((w, i) => (
                      <div key={i} className="flex items-center justify-between text-xs py-0.5 gap-3">
                        <span className="text-gray-800 font-medium truncate" title={w.workTypeName}>{w.workTypeName}</span>
                        <span className="font-bold text-orange-600 shrink-0">{(w.cannotCompleteRate30d * 100).toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-border/40">
              <h4 className="text-sm font-semibold text-gray-700 mb-2">How to Read This</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="text-xs text-gray-600 bg-gray-50 rounded-lg p-3">
                  <span className="font-semibold text-gray-800 block mb-1">Pressure Score (0-100)</span>
                  A combined measure from Morpheus of how stressed each work type is. It factors in queue size, overdue orders, how long it takes to start, and how often jobs fail.
                </div>
                <div className="text-xs text-gray-600 bg-gray-50 rounded-lg p-3">
                  <span className="font-semibold text-gray-800 block mb-1">Status Labels</span>
                  <span className="text-emerald-700 font-medium">Healthy</span> = under control.
                  {" "}<span className="text-amber-700 font-medium">Strained</span> = building up, needs monitoring.
                  {" "}<span className="text-red-700 font-medium">Degrading</span> = falling behind, action needed.
                </div>
                <div className="text-xs text-gray-600 bg-gray-50 rounded-lg p-3">
                  <span className="font-semibold text-gray-800 block mb-1">Past Due vs Aged</span>
                  <strong>Past Due</strong> = missed its deadline but still open. <strong>Aged &gt;30d</strong> = has been open for over 30 days. Both push the pressure score higher.
                </div>
                <div className="text-xs text-gray-600 bg-gray-50 rounded-lg p-3">
                  <span className="font-semibold text-gray-800 block mb-1">Cannot-Complete Rate</span>
                  The percentage of work orders in the last 30 days where the technician could not finish the job (e.g., customer not home, missing equipment, access issues). The trend arrow shows if this rate is improving or worsening.
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
          <div className="xl:col-span-2">
            <Card className="glass-card border-0 shadow-md">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Activity className="h-5 w-5 text-blue-600" />
                  Work Type Pressure Overview
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="pb-2 pr-4 font-medium">Work Type</th>
                        <th className="pb-2 px-2 font-medium text-center">Status</th>
                        <th className="pb-2 px-2 font-medium text-center">Pressure</th>
                        <th className="pb-2 px-2 font-medium text-right">Volume (30d)</th>
                        <th className="pb-2 px-2 font-medium text-right">Can't Complete</th>
                        <th className="pb-2 px-2 font-medium text-center">Trend</th>
                        <th className="pb-2 px-2 font-medium text-right">Open</th>
                        <th className="pb-2 px-2 font-medium text-right">Past Due</th>
                        <th className="pb-2 pl-2 font-medium text-right">Aged &gt;30d</th>
                      </tr>
                    </thead>
                    <tbody>
                      {workTypes?.map((wt, i) => (
                        <tr key={i} className="border-b border-border/30 hover:bg-blue-50/30 transition-colors">
                          <td className="py-3 pr-4 font-medium text-gray-800 max-w-[200px] truncate" title={wt.workTypeName}>{wt.workTypeName}</td>
                          <td className="py-3 px-2 text-center"><StatusBadge status={wt.morpheusStatus} /></td>
                          <td className="py-3 px-2"><PressureGauge score={wt.pressureScore} size={50} /></td>
                          <td className="py-3 px-2 text-right font-mono">{formatNumber(wt.volume30d)}</td>
                          <td className="py-3 px-2 text-right font-mono">{(wt.cannotCompleteRate30d * 100).toFixed(1)}%</td>
                          <td className="py-3 px-2 text-center"><DeltaIndicator delta={wt.cannotCompleteRateDelta} /></td>
                          <td className="py-3 px-2 text-right font-mono">{wt.workOrderOpenQueue}</td>
                          <td className="py-3 px-2 text-right font-mono text-red-600 font-semibold">{wt.workOrderPastDue}</td>
                          <td className="py-3 pl-2 text-right font-mono">{wt.workOrderAgeGt30d}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          <div>
            <Card className="glass-card border-0 shadow-md h-full">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-indigo-600" />
                  Status Distribution
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statusPieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                        {statusPieData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-4 space-y-2">
                  {statusPieData.map((d, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.fill }} />
                        <span>{d.name}</span>
                      </div>
                      <span className="font-semibold">{d.value} work types</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <Card className="glass-card border-0 shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Wrench className="h-5 w-5 text-blue-600" />
                Queue Health by Work Type
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={queueChartData} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 9 }} />
                    <Tooltip content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0]?.payload;
                      return (
                        <div className="bg-white border rounded-lg shadow-lg p-3 text-sm">
                          <p className="font-semibold mb-1">{d?.fullName}</p>
                          {payload.map((p: any, i: number) => (
                            <p key={i} style={{ color: p.color }}>{p.name}: {p.value}</p>
                          ))}
                        </div>
                      );
                    }} />
                    <Legend />
                    <Bar dataKey="open" name="Open" fill="#3b82f6" stackId="a" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="pastDue" name="Past Due" fill="#ef4444" stackId="a" />
                    <Bar dataKey="aged" name="Aged >30d" fill="#6b7280" stackId="a" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card border-0 shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-5 w-5 text-purple-600" />
                Start Delay by Work Type (hours)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={delayChartData} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => `${v}h`} />
                    <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 9 }} />
                    <Tooltip content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0]?.payload;
                      return (
                        <div className="bg-white border rounded-lg shadow-lg p-3 text-sm">
                          <p className="font-semibold mb-1">{d?.fullName}</p>
                          {payload.map((p: any, i: number) => (
                            <p key={i} style={{ color: p.color }}>{p.name}: {p.value}h</p>
                          ))}
                        </div>
                      );
                    }} />
                    <Legend />
                    <Bar dataKey="median" name="Median Delay" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="p90" name="P90 Delay" fill="#c084fc" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="glass-card border-0 shadow-md mb-6">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <CardTitle className="text-base flex items-center gap-2">
                <MapPin className="h-5 w-5 text-teal-600" />
                Territory Backlog
              </CardTitle>
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <Select value={selectedWorkType} onValueChange={setSelectedWorkType}>
                  <SelectTrigger className="w-[220px] h-8 text-xs bg-white border-border/60">
                    <SelectValue placeholder="Filter by work type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Work Types</SelectItem>
                    {uniqueWorkTypeNames.map(wt => (
                      <SelectItem key={wt} value={wt}>{wt}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {territoriesLoading ? (
              <Skeleton className="h-[300px]" />
            ) : territoryAggregated.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No territory data available</p>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="h-[350px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={territoryAggregated.slice(0, 15)} layout="vertical" margin={{ left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis type="number" tick={{ fontSize: 10 }} />
                      <YAxis type="category" dataKey="name" width={180} tick={{ fontSize: 8 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="open" name="Open" fill="#3b82f6" stackId="a" />
                      <Bar dataKey="pastDue" name="Past Due" fill="#ef4444" stackId="a" />
                      <Bar dataKey="aged" name="Aged >30d" fill="#6b7280" stackId="a" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="pb-2 pr-3 font-medium">Territory</th>
                        <th className="pb-2 px-2 font-medium text-right">Open</th>
                        <th className="pb-2 px-2 font-medium text-right">Past Due</th>
                        <th className="pb-2 px-2 font-medium text-right">Aged &gt;30d</th>
                        <th className="pb-2 pl-2 font-medium text-right">Max Age (days)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {territoryAggregated.map((t, i) => (
                        <tr key={i} className="border-b border-border/30 hover:bg-teal-50/30 transition-colors">
                          <td className="py-2 pr-3 font-medium text-gray-800 max-w-[200px] truncate" title={t.name}>{t.name}</td>
                          <td className="py-2 px-2 text-right font-mono">{t.open}</td>
                          <td className="py-2 px-2 text-right font-mono text-red-600 font-semibold">{t.pastDue}</td>
                          <td className="py-2 px-2 text-right font-mono">{t.aged}</td>
                          <td className="py-2 pl-2 text-right font-mono">{t.medianAge}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        <Card className="glass-card border-0 shadow-md mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-blue-600" />
              Monthly Trends
            </CardTitle>
          </CardHeader>
          <CardContent>
            {trendsLoading ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Skeleton className="h-[280px]" />
                <Skeleton className="h-[280px]" />
              </div>
            ) : !monthlyTrends || monthlyTrends.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No historical monthly data available</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <p className="text-xs font-semibold text-gray-600 mb-3">Open Queue &amp; Past Due Over Time</p>
                  <div className="h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={monthlyTrends} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="month" tick={{ fontSize: 9 }} tickFormatter={(v) => {
                          const parts = v.split('-');
                          return parts.length === 2 ? `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(parts[1])-1]} ${parts[0].slice(2)}` : v;
                        }} />
                        <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => formatNumber(v)} width={55} />
                        <Tooltip
                          labelFormatter={(v) => {
                            const parts = String(v).split('-');
                            return parts.length === 2 ? `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(parts[1])-1]} ${parts[0]}` : v;
                          }}
                          formatter={(val: any, name: string) => [formatNumber(val), name]}
                        />
                        <Legend />
                        <Line type="monotone" dataKey="openQueue" name="Open Queue" stroke="#3b82f6" dot={false} strokeWidth={2} />
                        <Line type="monotone" dataKey="pastDue" name="Past Due" stroke="#ef4444" dot={false} strokeWidth={2} />
                        <Line type="monotone" dataKey="agedGt30" name="Aged >30d" stroke="#6b7280" dot={false} strokeWidth={1.5} strokeDasharray="4 2" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-gray-600 mb-3">Pressure Score &amp; Cannot-Complete Rate Over Time</p>
                  <div className="h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={monthlyTrends} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="month" tick={{ fontSize: 9 }} tickFormatter={(v) => {
                          const parts = v.split('-');
                          return parts.length === 2 ? `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(parts[1])-1]} ${parts[0].slice(2)}` : v;
                        }} />
                        <YAxis yAxisId="pressure" tick={{ fontSize: 10 }} domain={[0, 100]} width={35} label={{ value: 'Score', angle: -90, position: 'insideLeft', fontSize: 9, offset: 10 }} />
                        <YAxis yAxisId="rate" orientation="right" tick={{ fontSize: 10 }} tickFormatter={(v) => `${v}%`} width={40} />
                        <Tooltip
                          labelFormatter={(v) => {
                            const parts = String(v).split('-');
                            return parts.length === 2 ? `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(parts[1])-1]} ${parts[0]}` : v;
                          }}
                          formatter={(val: any, name: string) => [
                            name === "Cannot-Complete Rate" ? `${val}%` : val,
                            name
                          ]}
                        />
                        <Legend />
                        <ReferenceLine yAxisId="pressure" y={70} stroke="#ef4444" strokeDasharray="3 3" strokeOpacity={0.5} />
                        <ReferenceLine yAxisId="pressure" y={40} stroke="#f59e0b" strokeDasharray="3 3" strokeOpacity={0.5} />
                        <Line yAxisId="pressure" type="monotone" dataKey="avgPressure" name="Avg Pressure Score" stroke="#f59e0b" dot={false} strokeWidth={2} />
                        <Line yAxisId="rate" type="monotone" dataKey="cannotCompleteRate" name="Cannot-Complete Rate" stroke="#f97316" dot={false} strokeWidth={2} strokeDasharray="5 3" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-2">
                  <p className="text-xs font-semibold text-gray-600 mb-3">Monthly Completed Volume</p>
                  <div className="h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyTrends} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="month" tick={{ fontSize: 9 }} tickFormatter={(v) => {
                          const parts = v.split('-');
                          return parts.length === 2 ? `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(parts[1])-1]} ${parts[0].slice(2)}` : v;
                        }} />
                        <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => formatNumber(v)} width={55} />
                        <Tooltip
                          labelFormatter={(v) => {
                            const parts = String(v).split('-');
                            return parts.length === 2 ? `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(parts[1])-1]} ${parts[0]}` : v;
                          }}
                          formatter={(val: any) => [formatNumber(val), "Completed Orders"]}
                        />
                        <Bar dataKey="volume" name="Completed Orders" fill="#6366f1" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        </div>
      </div>
    </AppSidebar>
  );
}
