import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { formatNumber, formatCurrency } from "@/lib/utils";
import { Users, UserPlus, TrendingUp, Target, Package, ShoppingCart } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, BarChart, Bar } from "recharts";
import type { Entity } from "@shared/schema";

interface NewSalesSectionProps {
  entity: Entity;
  filters?: any;
  activeFiltersLabel?: string;
}

export default function NewSalesSection({ entity, filters, activeFiltersLabel }: NewSalesSectionProps) {
  // Build query parameters for filters
  const queryParams = new URLSearchParams();
  if (filters?.vendeur) queryParams.set('vendeur', filters.vendeur);
  if (filters?.plan) queryParams.set('plan', filters.plan);
  if (filters?.departement) queryParams.set('departement', filters.departement);
  if (filters?.ville) queryParams.set('ville', filters.ville);
  if (filters?.periode) queryParams.set('periode', filters.periode);
  if (filters?.startDate) queryParams.set('startDate', filters.startDate);
  if (filters?.endDate) queryParams.set('endDate', filters.endDate);
  
  const queryString = queryParams.toString();
  const metricsUrl = `/api/analytics/${entity}/metrics${queryString ? '?' + queryString : ''}`;
  const trendsUrl = `/api/analytics/${entity}/trends${queryString ? '?' + queryString : ''}`;
  const newCustomersUrl = `/api/analytics/${entity}/new-customers${queryString ? '?' + queryString : ''}`;
  const newSalesUrl = `/api/analytics/${entity}/new-sales${queryString ? '?' + queryString : ''}`;
  const salesTrendsUrl = `/api/analytics/${entity}/sales-trends${queryString ? '?' + queryString : ''}`;

  const { data: newCustomersData, isLoading: newCustomersLoading } = useQuery({
    queryKey: [newCustomersUrl, filters],
    queryFn: () => fetch(newCustomersUrl).then(res => res.json()),
    enabled: entity !== 'retails',
  });

  const { data: trendsData, isLoading: trendsLoading } = useQuery({
    queryKey: [trendsUrl, filters],
    queryFn: () => fetch(trendsUrl).then(res => res.json()),
    enabled: entity !== 'retails',
  });

  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: [metricsUrl, filters],
    queryFn: () => fetch(metricsUrl).then(res => res.json()),
    enabled: entity !== 'retails',
  });

  // New API call to get specific new sales metrics from sales_alez table
  const { data: newSalesMetrics, isLoading: newSalesLoading } = useQuery({
    queryKey: [newSalesUrl, filters],
    queryFn: () => fetch(newSalesUrl).then(res => res.json()),
    enabled: entity !== 'retails',
  });

  // Sales trends for Retails (MRC/OTC/Customers)
  const { data: salesTrendsData, isLoading: salesTrendsLoading } = useQuery({
    queryKey: [salesTrendsUrl, filters],
    queryFn: () => fetch(salesTrendsUrl).then(res => res.json()),
    enabled: entity === 'retails',
  });

  const isLoading = entity === 'retails' 
    ? salesTrendsLoading 
    : (newCustomersLoading || metricsLoading || trendsLoading || newSalesLoading);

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
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-24 bg-muted rounded"></div>
              ))}
            </div>
            <div className="h-64 sm:h-80 bg-muted rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Special rendering for Retails entity with MRC/OTC/Customers chart
  if (entity === 'retails') {
    if (!salesTrendsData || !Array.isArray(salesTrendsData) || salesTrendsData.length === 0) {
      return (
        <Card>
          <CardContent className="p-6">
            <div className="text-center py-8 text-muted-foreground">
              Aucune donnée de tendances disponible
            </div>
          </CardContent>
        </Card>
      );
    }

    // Prepare chart data for Retails (filter from 2024 onwards)
    const retailsChartData = salesTrendsData
      .filter((data: any) => {
        const year = parseInt(data.month.split('-')[0]);
        return year >= 2024;
      })
      .map((data: any) => {
        const [year, month] = data.month.split('-');
        const monthNames = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Aoû", "Sep", "Oct", "Nov", "Déc"];
        const monthIndex = parseInt(month) - 1;
        const monthName = `${monthNames[monthIndex]} ${year}`;
        
        return {
          month: monthName,
          monthCode: data.month,
          mrcServices: data.mrcServices,
          otcServices: data.otcServices,
          uniqueCustomers: data.uniqueCustomers
        };
      });

    // Calculate current month totals
    const currentMonthData = retailsChartData[retailsChartData.length - 1] || { mrcServices: 0, otcServices: 0, uniqueCustomers: 0 };
    const previousMonthData = retailsChartData[retailsChartData.length - 2] || { mrcServices: 0, otcServices: 0, uniqueCustomers: 0 };
    
    const mrcGrowth = previousMonthData.mrcServices > 0 
      ? ((currentMonthData.mrcServices - previousMonthData.mrcServices) / previousMonthData.mrcServices * 100)
      : 0;
    const otcGrowth = previousMonthData.otcServices > 0 
      ? ((currentMonthData.otcServices - previousMonthData.otcServices) / previousMonthData.otcServices * 100)
      : 0;
    const customersGrowth = previousMonthData.uniqueCustomers > 0 
      ? ((currentMonthData.uniqueCustomers - previousMonthData.uniqueCustomers) / previousMonthData.uniqueCustomers * 100)
      : 0;

    const retailsKPIs = [
      {
        title: "MRC Services (Ce Mois)",
        value: formatNumber(currentMonthData.mrcServices),
        change: `${mrcGrowth > 0 ? '+' : ''}${mrcGrowth.toFixed(1)}% vs mois précédent`,
        changeType: mrcGrowth >= 0 ? "positive" as const : "negative" as const,
        icon: Package,
        iconBg: "bg-blue-100",
        iconColor: "text-blue-600",
      },
      {
        title: "OTC Services (Ce Mois)",
        value: formatNumber(currentMonthData.otcServices),
        change: `${otcGrowth > 0 ? '+' : ''}${otcGrowth.toFixed(1)}% vs mois précédent`,
        changeType: otcGrowth >= 0 ? "positive" as const : "negative" as const,
        icon: ShoppingCart,
        iconBg: "bg-orange-100",
        iconColor: "text-orange-600",
      },
      {
        title: "Clients Uniques (Ce Mois)",
        value: formatNumber(currentMonthData.uniqueCustomers),
        change: `${customersGrowth > 0 ? '+' : ''}${customersGrowth.toFixed(1)}% vs mois précédent`,
        changeType: customersGrowth >= 0 ? "positive" as const : "negative" as const,
        icon: Users,
        iconBg: "bg-emerald-100",
        iconColor: "text-emerald-600",
      },
    ];

    return (
      <Card data-testid="card-new-sales-section">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-xl font-bold text-foreground">New Sales & Unique Customers{activeFiltersLabel ? ` - ${activeFiltersLabel}` : ''}</h3>
              <p className="text-sm text-muted-foreground">
                Services MRC, OTC et clients uniques par mois
              </p>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            {retailsKPIs.map((card) => {
              const Icon = card.icon;
              return (
                <Card key={card.title} className="transition-all duration-200 hover:shadow-md">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                          {card.title}
                        </p>
                        <p className="text-xl font-bold text-foreground mt-1">
                          {card.value}
                        </p>
                        <p className={`text-xs mt-1 ${
                          card.changeType === 'positive' ? 'text-green-600' : 
                          card.changeType === 'negative' ? 'text-red-600' : 
                          'text-muted-foreground'
                        }`}>
                          {card.change}
                        </p>
                      </div>
                      <div className={`${card.iconBg} p-2 rounded-lg`}>
                        <Icon className={`w-5 h-5 ${card.iconColor}`} />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* MRC/OTC/Customers Chart */}
          <div className="mt-6">
            <h4 className="text-lg font-semibold text-foreground mb-4">
              Évolution: Services MRC, Services OTC & Clients Uniques
            </h4>
            <div className="mb-4 p-3 bg-muted/50 rounded-lg">
              <p className="text-sm text-muted-foreground">
                <strong>Services MRC</strong>: Nombre total de services récurrents (abonnements)<br/>
                <strong>Services OTC</strong>: Nombre total de services ponctuels (one-time charges)<br/>
                <strong>Clients Uniques</strong>: Nombre de clients distincts ayant effectué un achat
              </p>
            </div>
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={retailsChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(214.3 31.8% 91.4%)" />
                  <XAxis 
                    dataKey="month" 
                    stroke="hsl(215.4 16.3% 46.9%)"
                    fontSize={10}
                    angle={-45}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis 
                    stroke="hsl(215.4 16.3% 46.9%)"
                    fontSize={11}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: "hsl(0 0% 100%)",
                      border: "1px solid hsl(214.3 31.8% 91.4%)",
                      borderRadius: "6px",
                    }}
                    formatter={(value: any, name: string) => {
                      const labels: Record<string, string> = {
                        'mrcServices': 'Services MRC',
                        'otcServices': 'Services OTC',
                        'uniqueCustomers': 'Clients Uniques'
                      };
                      return [formatNumber(value), labels[name] || name];
                    }}
                  />
                  <Legend 
                    formatter={(value) => {
                      const labels: Record<string, string> = {
                        'mrcServices': 'Services MRC',
                        'otcServices': 'Services OTC',
                        'uniqueCustomers': 'Clients Uniques'
                      };
                      return labels[value] || value;
                    }}
                  />
                  <Line 
                    type="monotone"
                    dataKey="mrcServices" 
                    stroke="hsl(221.2 83.2% 53.3%)" 
                    strokeWidth={2}
                    dot={{ fill: "hsl(221.2 83.2% 53.3%)", strokeWidth: 2, r: 3 }}
                    name="mrcServices"
                  />
                  <Line 
                    type="monotone"
                    dataKey="otcServices" 
                    stroke="hsl(24.6 95% 53.1%)" 
                    strokeWidth={2}
                    dot={{ fill: "hsl(24.6 95% 53.1%)", strokeWidth: 2, r: 3 }}
                    name="otcServices"
                  />
                  <Line 
                    type="monotone"
                    dataKey="uniqueCustomers" 
                    stroke="hsl(142.1 76.2% 36.3%)" 
                    strokeWidth={2}
                    dot={{ fill: "hsl(142.1 76.2% 36.3%)", strokeWidth: 2, r: 3 }}
                    name="uniqueCustomers"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Original logic for non-Retails entities (Alez)
  if (!newCustomersData || !trendsData || !metrics || !newSalesMetrics || !Array.isArray(newCustomersData) || newCustomersData.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-8 text-muted-foreground">
            Aucune donnée de nouvelles ventes disponible
          </div>
        </CardContent>
      </Card>
    );
  }

  // Type guard and data extraction
  const newCustomersArray = Array.isArray(newCustomersData) ? newCustomersData : [];
  const metricsData = metrics as any;
  const salesData = newSalesMetrics as any;

  // Use real new sales metrics from sales_alez table
  const totalNewCustomers = salesData?.totalNewCustomers || 0;
  const totalNewSalesRevenue = salesData?.totalNewSalesRevenue || 0;
  const percentageOfTotalCustomers = salesData?.percentageOfTotalCustomers || 0;

  // Calculate monthly trends from newCustomersData
  const currentMonth = newCustomersArray[newCustomersArray.length - 1];
  const previousMonth = newCustomersArray[newCustomersArray.length - 2];
  
  const currentNewCustomers = currentMonth?.newCustomers || 0;
  const previousNewCustomers = previousMonth?.newCustomers || 0;
  const newCustomersGrowth = previousNewCustomers > 0 
    ? ((currentNewCustomers - previousNewCustomers) / previousNewCustomers * 100) 
    : 0;

  // Calculate new customer revenue (assuming new customers have similar ARPU)
  const avgArpu = metricsData?.arpu || 0;
  const newCustomerRevenue = currentNewCustomers * avgArpu;

  // Calculate yearly totals from monthly data
  const currentYear = new Date().getFullYear();
  const currentYearData = newCustomersArray.filter(data => 
    data.month.startsWith(currentYear.toString())
  );
  const totalNewCustomersThisYear = currentYearData.reduce((sum, data) => sum + data.newCustomers, 0);
  const avgNewCustomersPerMonth = currentYearData.length > 0 
    ? totalNewCustomersThisYear / currentYearData.length 
    : 0;

  // Calculate conversion metrics (total customers vs new customers)
  const totalCustomers = metricsData?.uniqueCustomers || 0;
  const conversionRate = totalCustomers > 0 ? (percentageOfTotalCustomers) : 0;

  // Create a map of revenue by month from trends data
  const revenueByMonth = new Map();
  if (Array.isArray(trendsData)) {
    trendsData.forEach(trend => {
      revenueByMonth.set(trend.month, trend.revenue);
    });
  }

  // Prepare chart data (keep only 2023 to present)
  const chartData = newCustomersArray
    .filter(data => {
      const year = parseInt(data.month.split('-')[0]);
      return year >= 2023;
    })
    .map((data: any) => {
      // Parse year and month directly to avoid date shifting issues
      const [year, month] = data.month.split('-');
      const monthNames = ["jan", "fév", "mar", "avr", "mai", "juin", "juil", "aoû", "sep", "oct", "nov", "déc"];
      const monthIndex = parseInt(month) - 1; // Convert to 0-indexed
      const monthName = `${monthNames[monthIndex]} ${year}`;
      
      return {
        month: monthName,
        monthCode: data.month,
        newCustomers: data.newCustomers, // Exact figures
        totalPercentage: data.percentageOfTotal, // Exact percentage
        newSales: data.newCustomerRevenue, // Exact revenue from new customers
      };
    });

  const salesKPICards = [
    {
      title: "New Customers This Month",
      value: formatNumber(currentNewCustomers),
      change: `${newCustomersGrowth > 0 ? '+' : ''}${newCustomersGrowth.toFixed(1)}% vs previous month`,
      changeType: newCustomersGrowth >= 0 ? "positive" as const : "negative" as const,
      icon: UserPlus,
      iconBg: "bg-emerald-100",
      iconColor: "text-emerald-600",
      testId: "metric-new-customers",
    },
    {
      title: "Total New Customers 2025",
      value: formatNumber(totalNewCustomersThisYear),
      change: `Average: ${formatNumber(avgNewCustomersPerMonth)}/month`,
      changeType: "neutral" as const,
      icon: Users,
      iconBg: "bg-blue-100",
      iconColor: "text-blue-600",
      testId: "metric-total-new-customers",
    },
    {
      title: "New Sales Revenue",
      value: formatCurrency(totalNewSalesRevenue),
      change: `Total from sales_alez`,
      changeType: "neutral" as const,
      icon: TrendingUp,
      iconBg: "bg-green-100",
      iconColor: "text-green-600",
      testId: "metric-new-customer-revenue",
    },
    {
      title: "New Customer Share",
      value: `${conversionRate.toFixed(1)}%`,
      change: "New sales customers / Total",
      changeType: "neutral" as const,
      icon: Target,
      iconBg: "bg-purple-100",
      iconColor: "text-purple-600",
      testId: "metric-conversion-rate",
    },
  ];

  return (
    <Card data-testid="card-new-sales-section">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold text-foreground">New Sales & Unique Customers{activeFiltersLabel ? ` - ${activeFiltersLabel}` : ''}</h3>
            <p className="text-sm text-muted-foreground">
              New customer analysis and sales performance
            </p>
          </div>
          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
            <UserPlus className="w-4 h-4" />
            <span>Real-time data</span>
          </div>
        </div>

        {/* KPI Cards for New Sales */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {salesKPICards.map((card) => {
            const Icon = card.icon;
            return (
              <Card 
                key={card.title} 
                className="transition-all duration-200 hover:shadow-md"
                data-testid={card.testId}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        {card.title}
                      </p>
                      <p className="text-xl font-bold text-foreground mt-1">
                        {card.value}
                      </p>
                      <p className={`text-xs mt-1 ${
                        card.changeType === 'positive' ? 'text-green-600' : 
                        card.changeType === 'negative' ? 'text-red-600' : 
                        'text-muted-foreground'
                      }`}>
                        {card.change}
                      </p>
                    </div>
                    <div className={`${card.iconBg} p-2 rounded-lg`}>
                      <Icon className={`w-5 h-5 ${card.iconColor}`} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* New Customers and Revenue Chart */}
        <div className="mt-6">
          <h4 className="text-lg font-semibold text-foreground mb-4">
            Evolution: New Customers, Percentage & New Sales (2023 to present)
          </h4>
          <div className="mb-4 p-3 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground">
              <strong>New Customers</strong>: Exact number of new customers making their first transaction this month<br/>
              <strong>Total Percentage</strong>: Share of new customers compared to total active customers for the month<br/>
              <strong>New Sales</strong>: Exact revenue generated by new customers during their first transaction
            </p>
          </div>
          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(214.3 31.8% 91.4%)" />
                <XAxis 
                  dataKey="month" 
                  stroke="hsl(215.4 16.3% 46.9%)"
                  fontSize={10}
                  angle={-45}
                  textAnchor="end"
                  height={60}
                />
                <YAxis 
                  yAxisId="clients"
                  orientation="left"
                  stroke="hsl(142.1 76.2% 36.3%)"
                  fontSize={11}
                />
                <YAxis 
                  yAxisId="montant"
                  orientation="right"
                  stroke="hsl(221.2 83.2% 53.3%)"
                  fontSize={11}
                  label={{ value: '% & Revenue ($)', angle: 90, position: 'insideRight' }}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: "hsl(0 0% 100%)",
                    border: "1px solid hsl(214.3 31.8% 91.4%)",
                    borderRadius: "6px",
                  }}
                  formatter={(value: any, name: string) => {
                    if (name === 'New Customers') {
                      return [formatNumber(value), 'New Customers'];
                    } else if (name === 'Total Percentage') {
                      return [`${value}%`, 'Percentage of Total Customers'];
                    } else if (name === 'New Sales') {
                      return [formatCurrency(value), 'New Customer Revenue'];
                    }
                    return [value, name];
                  }}
                />
                <Legend />
                <Line 
                  yAxisId="clients"
                  type="monotone" 
                  dataKey="newCustomers" 
                  stroke="hsl(142.1 76.2% 36.3%)" 
                  strokeWidth={3}
                  dot={{ fill: "hsl(142.1 76.2% 36.3%)", strokeWidth: 2, r: 4 }}
                  name="New Customers"
                />
                <Line 
                  yAxisId="montant"
                  type="monotone" 
                  dataKey="totalPercentage" 
                  stroke="hsl(45 93% 47%)" 
                  strokeWidth={2}
                  dot={{ fill: "hsl(45 93% 47%)", strokeWidth: 2, r: 3 }}
                  name="Total Percentage"
                />
                <Line 
                  yAxisId="montant"
                  type="monotone" 
                  dataKey="newSales" 
                  stroke="hsl(16 100% 66%)" 
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ fill: "hsl(16 100% 66%)", strokeWidth: 2, r: 2 }}
                  name="New Sales"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}