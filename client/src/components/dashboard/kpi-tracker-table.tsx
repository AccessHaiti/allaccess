import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle2, TrendingUp, TrendingDown } from "lucide-react";

interface KPIIndicator {
  metric: string;
  target: number;
  actual: number;
  gap: number;
  percentAttained: number;
  status: string;
}

interface MixTracking {
  type: string;
  targetPercent: number;
  actual: number;
  actualPercent: number;
  gap: number;
  conforme: boolean;
}

interface WeeklyProgression {
  week: string;
  dates: string;
  target: number;
  actual: number;
  percentAttained: number;
  cumulativeTarget: number;
  cumulativeActual: number;
  cumulativePercent: number;
}

interface KPITrackerData {
  keyIndicators: KPIIndicator[];
  mixTracking: MixTracking[];
  weeklyProgression: WeeklyProgression[];
  metadata: {
    totalActivations: number;
    month: string;
    generatedAt: string;
  };
}

export function KPITrackerTable() {
  const [data, setData] = useState<KPITrackerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchKPIData();
  }, []);

  const fetchKPIData = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/analytics/kpi-tracker");
      if (!response.ok) throw new Error("Failed to fetch KPI data");
      const result = await response.json();
      setData(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      console.error("Error fetching KPI tracker data:", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Card className="w-full">
        <CardContent className="pt-6">
          <div className="text-center text-muted-foreground">Chargement des données KPI...</div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="w-full border-destructive">
        <CardContent className="pt-6">
          <div className="text-center text-destructive">
            Erreur: {error || "Données non disponibles"}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Defensive checks for data structure
  if (!data.keyIndicators || !data.mixTracking || !data.weeklyProgression) {
    return (
      <Card className="w-full border-destructive">
        <CardContent className="pt-6">
          <div className="text-center text-destructive">
            Erreur: Structure de données invalide. L'API ne retourne pas les champs attendus.
            <br />
            <small className="text-xs">
              Champs manquants: {!data.keyIndicators ? "keyIndicators " : ""}
              {!data.mixTracking ? "mixTracking " : ""}
              {!data.weeklyProgression ? "weeklyProgression" : ""}
            </small>
          </div>
        </CardContent>
      </Card>
    );
  }

  const formatNumber = (num: number) => num.toLocaleString("en-US");
  const formatPercent = (num: number) => `${num.toFixed(1)}%`;

  return (
    <Card className="w-full">
      <CardHeader className="bg-primary text-primary-foreground">
        <CardTitle className="text-lg font-bold">TABLEAU DE BORD KPI - HTV DÉCEMBRE 2025</CardTitle>
        <p className="text-sm text-blue-100">
          Objectif: 1 200 Activations | Ratio Client/Services: 1/2 | Période: Décembre 2025
        </p>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        {/* INDICATEURS CLÉS - Visual Cards */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-gray-800">📊 Indicateurs Clés - Mois en Cours</h3>
            <TrendingUp className="h-5 w-5 text-green-600" />
          </div>

          {/* Grid of KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
            {data.keyIndicators.map((indicator, idx) => {
              const percentage = Math.round(indicator.percentAttained);
              const isOnTrack = indicator.status === "On Track";
              const isAttention = indicator.status === "Attention";
              const strokeColor = isOnTrack ? "#16a34a" : isAttention ? "#f97316" : "#ef4444";

              return (
                <div
                  key={idx}
                  className="bg-white border rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow"
                >
                  {/* Metric Name */}
                  <div className="text-xs font-semibold text-gray-600 mb-2 text-center">
                    {indicator.metric}
                  </div>

                  {/* Target */}
                  <div className="text-xs text-gray-500 text-center mb-2">
                    Target: {formatNumber(indicator.target)}
                  </div>

                  {/* Circular Progress */}
                  <div className="flex justify-center mb-3">
                    <svg width="80" height="80" className="transform -rotate-90">
                      {/* Background circle */}
                      <circle cx="40" cy="40" r="32" fill="none" stroke="#e5e7eb" strokeWidth="8" />
                      {/* Progress circle */}
                      <circle
                        cx="40"
                        cy="40"
                        r="32"
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="8"
                        strokeDasharray={`${2 * Math.PI * 32}`}
                        strokeDashoffset={`${2 * Math.PI * 32 * (1 - percentage / 100)}`}
                        strokeLinecap="round"
                      />
                      {/* Percentage text */}
                      <text
                        x="40"
                        y="40"
                        textAnchor="middle"
                        dy=".3em"
                        className="text-lg font-bold"
                        fill={strokeColor}
                        transform="rotate(90 40 40)"
                      >
                        {percentage}%
                      </text>
                    </svg>
                  </div>

                  {/* Actual Value */}
                  <div className="text-center">
                    <div className="text-2xl font-bold text-gray-900">
                      {formatNumber(indicator.actual)}
                    </div>
                    <div className="text-xs text-gray-500">Réalisé</div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3">
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="h-2 rounded-full transition-all"
                        style={{
                          width: `${Math.min(percentage, 100)}%`,
                          backgroundColor: strokeColor,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-gray-400 mt-1">
                      <span>0</span>
                      <span>{formatNumber(indicator.target)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="text-3xl font-bold text-blue-900">
                {formatNumber(data.metadata.totalActivations)}
              </div>
              <div className="text-sm text-blue-700">Total Activations</div>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="text-3xl font-bold text-green-900">
                {formatNumber(
                  data.keyIndicators.find((k) => k.metric === "Clients Acquis")?.actual || 0
                )}
              </div>
              <div className="text-sm text-green-700">Total Clients</div>
            </div>
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
              <div className="text-3xl font-bold text-purple-900">
                {data.metadata.totalActivations > 0
                  ? (
                      data.metadata.totalActivations /
                      (data.keyIndicators.find((k) => k.metric === "Clients Acquis")?.actual || 1)
                    ).toFixed(2)
                  : "0.00"}
              </div>
              <div className="text-sm text-purple-700">Ratio Client/Service</div>
            </div>
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
              <div className="text-3xl font-bold text-orange-900">
                {Math.round(
                  (data.metadata.totalActivations / (data.keyIndicators[0]?.target || 1)) * 100
                )}
                %
              </div>
              <div className="text-sm text-orange-700">Overall Progress</div>
            </div>
          </div>
        </div>

        {/* SUIVI DU MIX */}
        <div>
          <h3 className="text-md font-bold mb-3 text-blue-900">SUIVI DU MIX</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-primary text-primary-foreground">
                  <th className="border border-blue-800 px-3 py-2 text-left">Type</th>
                  <th className="border border-blue-800 px-3 py-2 text-right">Cible %</th>
                  <th className="border border-blue-800 px-3 py-2 text-right">Réalisé</th>
                  <th className="border border-blue-800 px-3 py-2 text-right">Réalisé %</th>
                  <th className="border border-blue-800 px-3 py-2 text-right">Écart %</th>
                  <th className="border border-blue-800 px-3 py-2 text-center">Conforme</th>
                </tr>
              </thead>
              <tbody>
                {data.mixTracking.map((mix, idx) => (
                  <tr key={idx} className={idx % 2 === 0 ? "bg-muted/30" : "bg-background"}>
                    <td className="border border-gray-300 px-3 py-2 font-medium">{mix.type}</td>
                    <td className="border border-gray-300 px-3 py-2 text-right">
                      {formatPercent(mix.targetPercent)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-semibold">
                      {formatNumber(mix.actual)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-semibold">
                      {formatPercent(mix.actualPercent)}
                    </td>
                    <td
                      className={`border border-gray-300 px-3 py-2 text-right font-semibold ${mix.gap < 0 ? "text-red-600" : "text-green-600"}`}
                    >
                      {mix.gap > 0 ? "+" : ""}
                      {formatPercent(mix.gap)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-center">
                      {mix.conforme ? (
                        <span className="text-green-600 text-xl">✓</span>
                      ) : (
                        <span className="text-orange-500 text-xl">△</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* PROGRESSION HEBDOMADAIRE */}
        <div>
          <h3 className="text-md font-bold mb-3 text-blue-900">PROGRESSION HEBDOMADAIRE</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-primary text-primary-foreground">
                  <th className="border border-blue-800 px-3 py-2 text-left">Semaine</th>
                  <th className="border border-blue-800 px-3 py-2 text-left">Dates</th>
                  <th className="border border-blue-800 px-3 py-2 text-right">Objectif</th>
                  <th className="border border-blue-800 px-3 py-2 text-right">Réalisé</th>
                  <th className="border border-blue-800 px-3 py-2 text-right">% Atteinte</th>
                  <th className="border border-blue-800 px-3 py-2 text-right">Cumul Obj</th>
                  <th className="border border-blue-800 px-3 py-2 text-right">Cumul Réel</th>
                  <th className="border border-blue-800 px-3 py-2 text-right">% Cumul</th>
                </tr>
              </thead>
              <tbody>
                {data.weeklyProgression.map((week, idx) => (
                  <tr key={idx} className={idx % 2 === 0 ? "bg-muted/30" : "bg-background"}>
                    <td className="border border-gray-300 px-3 py-2 font-semibold">{week.week}</td>
                    <td className="border border-gray-300 px-3 py-2">{week.dates}</td>
                    <td className="border border-gray-300 px-3 py-2 text-right">
                      {formatNumber(week.target)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-semibold">
                      {formatNumber(week.actual)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-semibold">
                      {formatPercent(week.percentAttained)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right">
                      {formatNumber(week.cumulativeTarget)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-semibold">
                      {formatNumber(week.cumulativeActual)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-semibold">
                      {formatPercent(week.cumulativePercent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
