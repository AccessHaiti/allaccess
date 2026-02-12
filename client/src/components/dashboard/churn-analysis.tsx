import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { AlertCircle, TrendingDown, Users, UserMinus, UserPlus } from "lucide-react";

interface ChurnData {
  overallChurnRate: number;
  newCustomers: number;
  lostCustomers: number;
  activeCustomers: number;
  previousMonthActive: number;
  churnByBrand: Array<{
    brand: string;
    previousActive: number;
    currentActive: number;
    churned: number;
    churnRate: number;
  }>;
  monthlyChurnTrend: Array<{
    month: string;
    currentActive: number;
    previousActive: number;
    lostCustomers: number;
    newCustomers: number;
    churnRate: number;
  }>;
}

export function ChurnAnalysis() {
  const { data: churnData, isLoading } = useQuery<ChurnData>({
    queryKey: ['/api/analytics/revenue/churn'],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Churn Analysis</CardTitle>
          <CardDescription>Loading churn data...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!churnData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Churn Analysis</CardTitle>
          <CardDescription>No data available</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const formatNumber = (value: number) => {
    return value.toLocaleString('en-US');
  };

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card data-testid="card-churn-rate">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-red-600" />
              Churn Rate (MoM)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-churn-rate">
              {churnData.overallChurnRate > 0 ? `${churnData.overallChurnRate.toFixed(2)}%` : 'N/A'}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {churnData.overallChurnRate > 0 
                ? 'Customers lost vs previous month' 
                : 'Current month incomplete'}
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-lost-customers">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <UserMinus className="h-4 w-4 text-red-600" />
              Lost Customers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600" data-testid="text-lost-customers">
              {formatNumber(churnData.lostCustomers)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">This month</p>
          </CardContent>
        </Card>

        <Card data-testid="card-new-customers">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-green-600" />
              New Customers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600" data-testid="text-new-customers">
              {formatNumber(churnData.newCustomers)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">This month</p>
          </CardContent>
        </Card>

        <Card data-testid="card-net-change">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Users className="h-4 w-4" />
              Net Change
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${churnData.newCustomers - churnData.lostCustomers > 0 ? 'text-green-600' : 'text-red-600'}`} data-testid="text-net-change">
              {churnData.newCustomers - churnData.lostCustomers > 0 ? '+' : ''}
              {formatNumber(churnData.newCustomers - churnData.lostCustomers)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">New minus lost</p>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Churn Trend */}
      {churnData.monthlyChurnTrend.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingDown className="h-5 w-5" />
              Monthly Churn Trend
            </CardTitle>
            <CardDescription>Customer retention over the last 12 months</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={churnData.monthlyChurnTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="month" 
                    tick={{ fontSize: 12 }}
                    angle={-45}
                    textAnchor="end"
                    height={80}
                  />
                  <YAxis 
                    yAxisId="left"
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis 
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 12 }}
                    tickFormatter={(val) => `${val.toFixed(1)}%`}
                  />
                  <Tooltip 
                    formatter={(value: number, name: string) => {
                      if (name === 'Churn Rate') return [`${value.toFixed(2)}%`, name];
                      return [formatNumber(value), name];
                    }}
                  />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="currentActive" stroke="#3b82f6" name="Active Customers" strokeWidth={2} />
                  <Line yAxisId="left" type="monotone" dataKey="newCustomers" stroke="#10b981" name="New Customers" strokeWidth={2} />
                  <Line yAxisId="left" type="monotone" dataKey="lostCustomers" stroke="#ef4444" name="Lost Customers" strokeWidth={2} />
                  <Line yAxisId="right" type="monotone" dataKey="churnRate" stroke="#f59e0b" name="Churn Rate" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Churn by Brand */}
      {churnData.churnByBrand.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Churn by Entity
            </CardTitle>
            <CardDescription>Customer retention comparison across AH, HN, and TH</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={churnData.churnByBrand}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="brand" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" tickFormatter={(val) => `${val.toFixed(1)}%`} />
                  <Tooltip 
                    formatter={(value: number, name: string) => {
                      if (name === 'Churn Rate') return [`${value.toFixed(2)}%`, name];
                      return [formatNumber(value), name];
                    }}
                  />
                  <Legend />
                  <Bar yAxisId="left" dataKey="previousActive" fill="#3b82f6" name="Previous Active" />
                  <Bar yAxisId="left" dataKey="currentActive" fill="#10b981" name="Current Active" />
                  <Bar yAxisId="left" dataKey="churned" fill="#ef4444" name="Churned" />
                  <Bar yAxisId="right" dataKey="churnRate" fill="#f59e0b" name="Churn Rate" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
