import { useQuery } from "@tanstack/react-query";
import { Calendar, TrendingUp, Users, DollarSign, Package, ShoppingCart } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import type { Entity } from "@shared/schema";

interface AnnualComparisonProps {
  entity: Entity;
  filters?: any;
}

interface YearlyData {
  year: number;
  revenue: number;
  transactions: number;
  customers: number;
  arpu: number;
  growth: number | null;
}

export default function AnnualComparison({ entity, filters }: AnnualComparisonProps) {
  const queryParams = new URLSearchParams();
  if (filters?.vendeur) queryParams.set('vendeur', filters.vendeur);
  if (filters?.plan) queryParams.set('plan', filters.plan);
  if (filters?.departement) queryParams.set('departement', filters.departement);
  if (filters?.ville) queryParams.set('ville', filters.ville);
  if (filters?.periode) queryParams.set('periode', filters.periode);
  if (filters?.startDate) queryParams.set('startDate', filters.startDate);
  if (filters?.endDate) queryParams.set('endDate', filters.endDate);
  
  const queryString = queryParams.toString();
  const trendsUrl = `/api/analytics/${entity}/trends${queryString ? '?' + queryString : ''}`;
  const metricsUrl = `/api/analytics/${entity}/metrics${queryString ? '?' + queryString : ''}`;
  const salesTrendsUrl = `/api/analytics/${entity}/sales-trends${queryString ? '?' + queryString : ''}`;

  const { data: trends, isLoading: trendsLoading } = useQuery({
    queryKey: [trendsUrl, filters],
    queryFn: () => fetch(trendsUrl).then(res => res.json()),
    enabled: entity !== 'retails',
  });

  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: [metricsUrl, filters],
    queryFn: () => fetch(metricsUrl).then(res => res.json()),
    enabled: entity !== 'retails',
  });

  // Sales trends for Retails
  const { data: salesTrends, isLoading: salesTrendsLoading } = useQuery({
    queryKey: [salesTrendsUrl, filters],
    queryFn: () => fetch(salesTrendsUrl).then(res => res.json()),
    enabled: entity === 'retails',
  });

  const isLoading = entity === 'retails' ? salesTrendsLoading : (trendsLoading || metricsLoading);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse">
            <div className="flex items-center justify-between mb-6">
              <div>
                <div className="h-6 bg-muted rounded w-48 mb-2"></div>
                <div className="h-4 bg-muted rounded w-64"></div>
              </div>
              <div className="h-8 bg-muted rounded w-24"></div>
            </div>
            <div className="h-64 bg-muted rounded mb-6"></div>
            <div className="grid grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-20 bg-muted rounded"></div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Special rendering for Retails with sales data (MRC/OTC)
  if (entity === 'retails') {
    if (!salesTrends || !Array.isArray(salesTrends) || salesTrends.length === 0) {
      return (
        <Card>
          <CardContent className="p-6">
            <div className="text-center py-8 text-muted-foreground">
              No annual comparison data available
            </div>
          </CardContent>
        </Card>
      );
    }

    // Group sales data by year
    const yearlyDataMap = new Map<number, {
      mrcRevenue: number;
      otcRevenue: number;
      mrcServices: number;
      otcServices: number;
      uniqueCustomers: number;
      months: number;
    }>();

    salesTrends.forEach((trend: any) => {
      const year = parseInt(trend.month.split('-')[0]);
      const existing = yearlyDataMap.get(year) || { 
        mrcRevenue: 0, otcRevenue: 0, mrcServices: 0, otcServices: 0, uniqueCustomers: 0, months: 0 
      };
      
      yearlyDataMap.set(year, {
        mrcRevenue: existing.mrcRevenue + (trend.mrcRevenue || 0),
        otcRevenue: existing.otcRevenue + (trend.otcRevenue || 0),
        mrcServices: existing.mrcServices + (trend.mrcServices || 0),
        otcServices: existing.otcServices + (trend.otcServices || 0),
        uniqueCustomers: existing.uniqueCustomers + (trend.uniqueCustomers || 0),
        months: existing.months + 1
      });
    });

    // Convert to array and calculate growth
    interface RetailsYearlyData {
      year: number;
      mrcRevenue: number;
      otcRevenue: number;
      totalRevenue: number;
      mrcServices: number;
      otcServices: number;
      uniqueCustomers: number;
      growth: number | null;
    }

    const retailsYearlyData: RetailsYearlyData[] = Array.from(yearlyDataMap.entries())
      .map(([year, data]) => ({
        year,
        mrcRevenue: data.mrcRevenue,
        otcRevenue: data.otcRevenue,
        totalRevenue: data.mrcRevenue + data.otcRevenue,
        mrcServices: data.mrcServices,
        otcServices: data.otcServices,
        uniqueCustomers: data.uniqueCustomers,
        growth: null as number | null
      }))
      .sort((a, b) => a.year - b.year);

    // Calculate YoY growth
    for (let i = 1; i < retailsYearlyData.length; i++) {
      const current = retailsYearlyData[i];
      const previous = retailsYearlyData[i - 1];
      if (previous.totalRevenue > 0) {
        current.growth = ((current.totalRevenue - previous.totalRevenue) / previous.totalRevenue) * 100;
      }
    }

    // Summary metrics
    const bestRevenueYear = retailsYearlyData.reduce((best, year) => 
      year.totalRevenue > best.totalRevenue ? year : best, retailsYearlyData[0]
    );

    const bestGrowthYear = retailsYearlyData.length > 1 
      ? retailsYearlyData.reduce((best, year) => 
          (year.growth || 0) > (best.growth || 0) ? year : best, retailsYearlyData[1])
      : retailsYearlyData[0];

    const totalMRC = retailsYearlyData.reduce((sum, y) => sum + y.mrcRevenue, 0);
    const totalOTC = retailsYearlyData.reduce((sum, y) => sum + y.otcRevenue, 0);

    return (
      <Card data-testid="card-annual-comparison">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <Calendar className="w-5 h-5 text-purple-600" />
              <div>
                <h3 className="text-lg font-semibold text-foreground">Annual Comparison</h3>
                <p className="text-sm text-muted-foreground">Evolution of key metrics by year (Sales Data)</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-xs bg-gray-100 px-2 py-1 rounded">{retailsYearlyData.length} années</span>
            </div>
          </div>

          <div className="mb-6">
            <h4 className="text-sm font-medium text-foreground mb-3">Annual Sales Comparison</h4>
            <p className="text-xs text-muted-foreground mb-4">
              $MRC et $OTC revenues aggregated by year
            </p>
            
            <div className="overflow-hidden rounded-lg border" data-testid="annual-table">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Année
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      $MRC
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      $OTC
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Total
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Services MRC
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Services OTC
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Croissance
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {retailsYearlyData.map((yearData) => (
                    <tr key={yearData.year} className="hover:bg-gray-50">
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="text-sm font-medium text-foreground">{yearData.year}</span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="text-sm font-semibold text-blue-600">
                          {formatCurrency(yearData.mrcRevenue)}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="text-sm font-semibold text-orange-600">
                          {formatCurrency(yearData.otcRevenue)}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="text-sm font-semibold text-green-600">
                          {formatCurrency(yearData.totalRevenue)}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="text-sm text-foreground">
                          {formatNumber(yearData.mrcServices)}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="text-sm text-foreground">
                          {formatNumber(yearData.otcServices)}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {yearData.growth !== null ? (
                          <span className={`text-sm font-medium ${yearData.growth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {yearData.growth >= 0 ? '↗' : '↘'} {yearData.growth >= 0 ? '+' : ''}{yearData.growth.toFixed(1)}%
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <Card className="border-l-4 border-l-green-400">
              <CardContent className="p-4">
                <div className="flex items-center space-x-2 mb-2">
                  <DollarSign className="w-4 h-4 text-green-600" />
                  <h4 className="text-sm font-medium text-foreground">Meilleure Année</h4>
                </div>
                <div className="text-2xl font-bold text-green-600 mb-1">{bestRevenueYear.year}</div>
                <div className="text-xs text-muted-foreground">
                  {formatCurrency(bestRevenueYear.totalRevenue)}
                </div>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-blue-400">
              <CardContent className="p-4">
                <div className="flex items-center space-x-2 mb-2">
                  <Package className="w-4 h-4 text-blue-600" />
                  <h4 className="text-sm font-medium text-foreground">Total $MRC</h4>
                </div>
                <div className="text-2xl font-bold text-blue-600 mb-1">
                  {formatCurrency(totalMRC)}
                </div>
                <div className="text-xs text-muted-foreground">
                  Tous les temps
                </div>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-orange-400">
              <CardContent className="p-4">
                <div className="flex items-center space-x-2 mb-2">
                  <ShoppingCart className="w-4 h-4 text-orange-600" />
                  <h4 className="text-sm font-medium text-foreground">Total $OTC</h4>
                </div>
                <div className="text-2xl font-bold text-orange-600 mb-1">
                  {formatCurrency(totalOTC)}
                </div>
                <div className="text-xs text-muted-foreground">
                  Tous les temps
                </div>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Original logic for non-Retails entities
  if (!trends || !metrics || !Array.isArray(trends) || trends.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-8 text-muted-foreground">
            No annual comparison data available
          </div>
        </CardContent>
      </Card>
    );
  }

  // Type guard and data extraction
  const trendsArray = Array.isArray(trends) ? trends : [];
  const metricsData = metrics as any;

  // Group data by year and calculate yearly totals
  const yearlyDataMap = new Map<number, {
    revenue: number;
    transactions: number;
    months: number;
  }>();

  trendsArray.forEach((trend) => {
    const year = parseInt(trend.month.split('-')[0]);
    const existing = yearlyDataMap.get(year) || { revenue: 0, transactions: 0, months: 0 };
    
    yearlyDataMap.set(year, {
      revenue: existing.revenue + trend.revenue,
      transactions: existing.transactions + trend.transactions,
      months: existing.months + 1
    });
  });

  // Convert to array and calculate derived metrics
  const yearlyData: YearlyData[] = Array.from(yearlyDataMap.entries()).map(([year, data]) => {
    const estimatedCustomers = Math.round(data.revenue / (metricsData?.averageRevenuePerUser || 152));
    const arpu = estimatedCustomers > 0 ? data.revenue / estimatedCustomers : 0;
    
    return {
      year,
      revenue: data.revenue,
      transactions: data.transactions,
      customers: estimatedCustomers,
      arpu,
      growth: null // Will be calculated below
    };
  }).sort((a, b) => a.year - b.year);

  // Calculate year-over-year growth
  for (let i = 1; i < yearlyData.length; i++) {
    const current = yearlyData[i];
    const previous = yearlyData[i - 1];
    if (previous.revenue > 0) {
      current.growth = ((current.revenue - previous.revenue) / previous.revenue) * 100;
    }
  }

  // Calculate summary metrics
  const bestRevenueYear = yearlyData.reduce((best, year) => 
    year.revenue > best.revenue ? year : best, yearlyData[0]
  );

  const bestGrowthYear = yearlyData.reduce((best, year) => 
    (year.growth || 0) > (best.growth || 0) ? year : best, yearlyData[1] || yearlyData[0]
  );

  const avgArpu = yearlyData.reduce((sum, year) => sum + year.arpu, 0) / yearlyData.length;

  return (
    <Card data-testid="card-annual-comparison">
      <CardContent className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <Calendar className="w-5 h-5 text-purple-600" />
            <div>
              <h3 className="text-lg font-semibold text-foreground">Annual Comparison</h3>
              <p className="text-sm text-muted-foreground">Evolution of key metrics by year</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-xs bg-gray-100 px-2 py-1 rounded">{yearlyData.length} années</span>
            <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded font-medium">
              2023-2025
            </span>
          </div>
        </div>

        {/* Annual Comparison Table */}
        <div className="mb-6">
          <h4 className="text-sm font-medium text-foreground mb-3">Annual Comparison Table</h4>
          <p className="text-xs text-muted-foreground mb-4">
            Data aggregated by year with YoY growth calculation
          </p>
          
          <div className="overflow-hidden rounded-lg border" data-testid="annual-table">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    <div className="flex items-center space-x-1">
                      <Calendar className="w-3 h-3" />
                      <span>Année</span>
                    </div>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Revenu USD
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Transactions
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Clients
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    ARPU
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Croissance
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {yearlyData.map((yearData) => (
                  <tr key={yearData.year} className="hover:bg-gray-50" data-testid={`row-${yearData.year}`}>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-purple-500 rounded"></div>
                        <span className="text-sm font-medium text-foreground">{yearData.year}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="text-sm font-semibold text-green-600">
                        {formatCurrency(yearData.revenue).replace('$', '$').replace(',', ',')}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="text-sm text-foreground">
                        {formatNumber(yearData.transactions).replace(',', ',')}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="text-sm text-foreground">
                        {formatNumber(yearData.customers).replace(',', ',')}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-blue-600">
                        {formatCurrency(yearData.arpu)}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      {yearData.growth !== null ? (
                        <span className={`text-sm font-medium ${yearData.growth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {yearData.growth >= 0 ? '↗' : '↘'} +{Math.abs(yearData.growth).toFixed(1)}%
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-4">
          <Card className="border-l-4 border-l-green-400" data-testid="card-best-revenue-year">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2 mb-2">
                <DollarSign className="w-4 h-4 text-green-600" />
                <h4 className="text-sm font-medium text-foreground">Meilleure Année (Revenus)</h4>
              </div>
              <div className="text-2xl font-bold text-green-600 mb-1">{bestRevenueYear.year}</div>
              <div className="text-xs text-muted-foreground">
                {formatCurrency(bestRevenueYear.revenue).replace('$', '$').replace(',', ',')}
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-blue-400" data-testid="card-best-growth-year">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2 mb-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                <h4 className="text-sm font-medium text-foreground">Meilleure Croissance</h4>
              </div>
              <div className="text-2xl font-bold text-blue-600 mb-1">{bestGrowthYear.year}</div>
              <div className="text-xs text-muted-foreground">
                +{(bestGrowthYear.growth || 0).toFixed(1)}%
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-purple-400" data-testid="card-avg-arpu">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2 mb-2">
                <Users className="w-4 h-4 text-purple-600" />
                <h4 className="text-sm font-medium text-foreground">ARPU Moyen</h4>
              </div>
              <div className="text-2xl font-bold text-purple-600 mb-1">
                {formatCurrency(avgArpu)}
              </div>
              <div className="text-xs text-muted-foreground">
                Sur {yearlyData.length} années
              </div>
            </CardContent>
          </Card>
        </div>
      </CardContent>
    </Card>
  );
}