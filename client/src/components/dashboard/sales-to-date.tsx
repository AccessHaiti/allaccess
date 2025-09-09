import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CreditCard, Banknote, TrendingUp, Calendar } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import type { Entity } from "@shared/schema";

interface SalesToDateProps {
  entity: Entity;
}

interface SalesData {
  subscriptionSales: number;
  cashSales: number;
  totalSales: number;
  subscriptionCount: number;
  cashCount: number;
  totalCount: number;
  subscriptionGrowth: number;
  cashGrowth: number;
}

export default function SalesToDate({ entity }: SalesToDateProps) {
  const { data: salesData, isLoading } = useQuery({
    queryKey: ["/api/analytics", entity, "sales-to-date"],
  });

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Calendar className="w-5 h-5 text-blue-600" />
            <span>Sales to Date</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="h-32 bg-muted rounded"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Mock data for demonstration - replace with real data from API
  const data: SalesData = {
    subscriptionSales: 145670.85,
    cashSales: 89432.40,
    totalSales: 235103.25,
    subscriptionCount: 1847,
    cashCount: 892,
    totalCount: 2739,
    subscriptionGrowth: 12.4,
    cashGrowth: -3.2
  };

  const currentMonth = new Date().toLocaleDateString('en-US', { 
    month: 'long', 
    year: 'numeric' 
  });

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Calendar className="w-5 h-5 text-blue-600" />
            <span>Sales to Date - {currentMonth}</span>
          </div>
          <div className="text-sm text-muted-foreground">
            Month-to-date performance
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Subscription Sales Card */}
          <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 rounded-lg p-6 border border-blue-200 dark:border-blue-800">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="bg-blue-600 p-3 rounded-full">
                  <CreditCard className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-100">
                    Subscription Sales
                  </h3>
                  <p className="text-sm text-blue-600 dark:text-blue-300">
                    Recurring revenue
                  </p>
                </div>
              </div>
              <div className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${
                data.subscriptionGrowth >= 0 
                  ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' 
                  : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
              }`}>
                <TrendingUp className={`w-3 h-3 ${data.subscriptionGrowth < 0 ? 'rotate-180' : ''}`} />
                <span>{data.subscriptionGrowth > 0 ? '+' : ''}{data.subscriptionGrowth}%</span>
              </div>
            </div>
            
            <div className="space-y-4">
              <div>
                <div className="text-3xl font-bold text-blue-900 dark:text-blue-100" data-testid="subscription-sales-amount">
                  {formatCurrency(data.subscriptionSales)}
                </div>
                <div className="text-sm text-blue-600 dark:text-blue-300 mt-1">
                  Total subscription revenue
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-2xl font-bold text-blue-800 dark:text-blue-200" data-testid="subscription-sales-count">
                    {data.subscriptionCount.toLocaleString()}
                  </div>
                  <div className="text-xs text-blue-600 dark:text-blue-400">
                    Transactions
                  </div>
                </div>
                <div>
                  <div className="text-lg font-semibold text-blue-800 dark:text-blue-200">
                    {formatCurrency(data.subscriptionSales / data.subscriptionCount)}
                  </div>
                  <div className="text-xs text-blue-600 dark:text-blue-400">
                    Avg per transaction
                  </div>
                </div>
              </div>

              {/* Progress bar showing subscription vs total */}
              <div className="mt-4">
                <div className="flex justify-between text-xs text-blue-600 dark:text-blue-400 mb-1">
                  <span>Share of total sales</span>
                  <span>{Math.round((data.subscriptionSales / data.totalSales) * 100)}%</span>
                </div>
                <div className="w-full bg-blue-200 dark:bg-blue-800 rounded-full h-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(data.subscriptionSales / data.totalSales) * 100}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          {/* Cash Sales Card */}
          <div className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950 dark:to-green-900 rounded-lg p-6 border border-green-200 dark:border-green-800">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="bg-green-600 p-3 rounded-full">
                  <Banknote className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-green-900 dark:text-green-100">
                    Cash Sales
                  </h3>
                  <p className="text-sm text-green-600 dark:text-green-300">
                    One-time payments
                  </p>
                </div>
              </div>
              <div className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${
                data.cashGrowth >= 0 
                  ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' 
                  : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
              }`}>
                <TrendingUp className={`w-3 h-3 ${data.cashGrowth < 0 ? 'rotate-180' : ''}`} />
                <span>{data.cashGrowth > 0 ? '+' : ''}{data.cashGrowth}%</span>
              </div>
            </div>
            
            <div className="space-y-4">
              <div>
                <div className="text-3xl font-bold text-green-900 dark:text-green-100" data-testid="cash-sales-amount">
                  {formatCurrency(data.cashSales)}
                </div>
                <div className="text-sm text-green-600 dark:text-green-300 mt-1">
                  Total cash revenue
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-2xl font-bold text-green-800 dark:text-green-200" data-testid="cash-sales-count">
                    {data.cashCount.toLocaleString()}
                  </div>
                  <div className="text-xs text-green-600 dark:text-green-400">
                    Transactions
                  </div>
                </div>
                <div>
                  <div className="text-lg font-semibold text-green-800 dark:text-green-200">
                    {formatCurrency(data.cashSales / data.cashCount)}
                  </div>
                  <div className="text-xs text-green-600 dark:text-green-400">
                    Avg per transaction
                  </div>
                </div>
              </div>

              {/* Progress bar showing cash vs total */}
              <div className="mt-4">
                <div className="flex justify-between text-xs text-green-600 dark:text-green-400 mb-1">
                  <span>Share of total sales</span>
                  <span>{Math.round((data.cashSales / data.totalSales) * 100)}%</span>
                </div>
                <div className="w-full bg-green-200 dark:bg-green-800 rounded-full h-2">
                  <div 
                    className="bg-green-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(data.cashSales / data.totalSales) * 100}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Combined Summary */}
        <div className="mt-6 pt-6 border-t border-border">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div className="bg-muted/30 rounded-lg p-4">
              <div className="text-2xl font-bold text-foreground" data-testid="total-sales-amount">
                {formatCurrency(data.totalSales)}
              </div>
              <div className="text-sm text-muted-foreground">Total Sales</div>
            </div>
            <div className="bg-muted/30 rounded-lg p-4">
              <div className="text-2xl font-bold text-foreground" data-testid="total-sales-count">
                {data.totalCount.toLocaleString()}
              </div>
              <div className="text-sm text-muted-foreground">Total Transactions</div>
            </div>
            <div className="bg-muted/30 rounded-lg p-4">
              <div className="text-2xl font-bold text-foreground">
                {formatCurrency(data.totalSales / data.totalCount)}
              </div>
              <div className="text-sm text-muted-foreground">Average Transaction</div>
            </div>
            <div className="bg-muted/30 rounded-lg p-4">
              <div className="text-2xl font-bold text-blue-600">
                {Math.round((data.subscriptionSales / data.totalSales) * 100)}%
              </div>
              <div className="text-sm text-muted-foreground">Subscription Mix</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}