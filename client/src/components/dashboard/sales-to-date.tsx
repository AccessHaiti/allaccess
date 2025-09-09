import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CreditCard, Banknote, TrendingUp, Calendar } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import type { Entity } from "@shared/schema";

interface SalesToDateProps {
  entity: Entity;
}

interface ServiceSalesData {
  service: string;
  revenueActual: number;
  revenueTarget: number;
  subscriptionsActual: number;
  subscriptionsTarget: number;
  revenuePercentage: number;
  subscriptionsPercentage: number;
  growth: number;
}

interface SalesData {
  services: ServiceSalesData[];
  totalRevenue: number;
  totalSubscriptions: number;
  totalRevenueTarget: number;
  totalSubscriptionsTarget: number;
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
    services: [
      {
        service: "Air Filter",
        revenueActual: 2446.53,
        revenueTarget: 5000,
        subscriptionsActual: 44,
        subscriptionsTarget: 100,
        revenuePercentage: 48.9,
        subscriptionsPercentage: 44.0,
        growth: 12.5
      },
      {
        service: "Fiber",
        revenueActual: 1786.11,
        revenueTarget: 4000,
        subscriptionsActual: 39,
        subscriptionsTarget: 80,
        revenuePercentage: 44.7,
        subscriptionsPercentage: 48.8,
        growth: -5.2
      },
      {
        service: "LTE",
        revenueActual: 4551.06,
        revenueTarget: 4500,
        subscriptionsActual: 125,
        subscriptionsTarget: 120,
        revenuePercentage: 101.1,
        subscriptionsPercentage: 104.2,
        growth: 18.7
      },
      {
        service: "TV",
        revenueActual: 1079.50,
        revenueTarget: 5000,
        subscriptionsActual: 256,
        subscriptionsTarget: 400,
        revenuePercentage: 21.6,
        subscriptionsPercentage: 64.0,
        growth: -8.3
      },
      {
        service: "Young Line",
        revenueActual: 0,
        revenueTarget: 3000,
        subscriptionsActual: 0,
        subscriptionsTarget: 50,
        revenuePercentage: 0,
        subscriptionsPercentage: 0,
        growth: 0
      },
      {
        service: "Xiaomi",
        revenueActual: 15.00,
        revenueTarget: 2000,
        subscriptionsActual: 1,
        subscriptionsTarget: 30,
        revenuePercentage: 0.8,
        subscriptionsPercentage: 3.3,
        growth: -45.6
      }
    ],
    totalRevenue: 9878.20,
    totalSubscriptions: 465,
    totalRevenueTarget: 23500,
    totalSubscriptionsTarget: 780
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
        {/* Services Performance Table */}
        <div className="space-y-6">
          {/* Header Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-blue-50 dark:bg-blue-950 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-blue-600" data-testid="total-revenue">
                {formatCurrency(data.totalRevenue)}
              </div>
              <div className="text-sm text-blue-600">Total Revenue</div>
              <div className="text-xs text-muted-foreground mt-1">
                Target: {formatCurrency(data.totalRevenueTarget)}
              </div>
            </div>
            <div className="bg-green-50 dark:bg-green-950 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-green-600" data-testid="total-subscriptions">
                {data.totalSubscriptions}
              </div>
              <div className="text-sm text-green-600">Total Subscriptions</div>
              <div className="text-xs text-muted-foreground mt-1">
                Target: {data.totalSubscriptionsTarget}
              </div>
            </div>
            <div className="bg-orange-50 dark:bg-orange-950 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-orange-600">
                {Math.round((data.totalRevenue / data.totalRevenueTarget) * 100)}%
              </div>
              <div className="text-sm text-orange-600">Revenue Progress</div>
            </div>
            <div className="bg-purple-50 dark:bg-purple-950 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-purple-600">
                {Math.round((data.totalSubscriptions / data.totalSubscriptionsTarget) * 100)}%
              </div>
              <div className="text-sm text-purple-600">Subscription Progress</div>
            </div>
          </div>

          {/* Services Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {data.services.map((service) => (
              <div 
                key={service.service}
                className="bg-muted/30 rounded-lg p-6 border border-border hover:bg-muted/50 transition-colors"
                data-testid={`service-card-${service.service.toLowerCase().replace(' ', '-')}`}
              >
                {/* Service Header */}
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-foreground">
                    {service.service}
                  </h3>
                  <div className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${
                    service.growth >= 0 
                      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' 
                      : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                  }`}>
                    <TrendingUp className={`w-3 h-3 ${service.growth < 0 ? 'rotate-180' : ''}`} />
                    <span>{service.growth > 0 ? '+' : ''}{service.growth}%</span>
                  </div>
                </div>

                {/* Revenue Section */}
                <div className="mb-4">
                  <div className="flex items-center space-x-2 mb-2">
                    <CreditCard className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-medium text-foreground">Revenue</span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-lg font-bold text-foreground" data-testid={`revenue-actual-${service.service.toLowerCase().replace(' ', '-')}`}>
                        {formatCurrency(service.revenueActual)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        / {formatCurrency(service.revenueTarget)}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full transition-all duration-300 ${
                          service.revenuePercentage >= 100 ? 'bg-green-500' : 
                          service.revenuePercentage >= 75 ? 'bg-orange-500' : 'bg-red-500'
                        }`}
                        style={{ width: `${Math.min(service.revenuePercentage, 100)}%` }}
                      ></div>
                    </div>
                    <div className="text-right text-sm text-muted-foreground">
                      {Math.round(service.revenuePercentage)}%
                    </div>
                  </div>
                </div>

                {/* Subscriptions Section */}
                <div>
                  <div className="flex items-center space-x-2 mb-2">
                    <Banknote className="w-4 h-4 text-green-600" />
                    <span className="text-sm font-medium text-foreground">Subscriptions</span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-lg font-bold text-foreground" data-testid={`subscriptions-actual-${service.service.toLowerCase().replace(' ', '-')}`}>
                        {service.subscriptionsActual}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        / {service.subscriptionsTarget}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full transition-all duration-300 ${
                          service.subscriptionsPercentage >= 100 ? 'bg-green-500' : 
                          service.subscriptionsPercentage >= 75 ? 'bg-orange-500' : 'bg-red-500'
                        }`}
                        style={{ width: `${Math.min(service.subscriptionsPercentage, 100)}%` }}
                      ></div>
                    </div>
                    <div className="text-right text-sm text-muted-foreground">
                      {Math.round(service.subscriptionsPercentage)}%
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Performance Summary */}
        <div className="mt-6 pt-6 border-t border-border">
          <h4 className="text-lg font-semibold text-foreground mb-4">Service Performance Summary</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-green-50 dark:bg-green-950 rounded-lg p-4 text-center">
              <div className="text-xl font-bold text-green-600">
                {data.services.filter(s => s.revenuePercentage >= 100).length}
              </div>
              <div className="text-sm text-green-600">Services Above Revenue Target</div>
            </div>
            <div className="bg-blue-50 dark:bg-blue-950 rounded-lg p-4 text-center">
              <div className="text-xl font-bold text-blue-600">
                {data.services.filter(s => s.subscriptionsPercentage >= 100).length}
              </div>
              <div className="text-sm text-blue-600">Services Above Subscription Target</div>
            </div>
            <div className="bg-orange-50 dark:bg-orange-950 rounded-lg p-4 text-center">
              <div className="text-xl font-bold text-orange-600">
                {formatCurrency(data.totalRevenue / data.totalSubscriptions)}
              </div>
              <div className="text-sm text-orange-600">Average Revenue per Subscription</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}