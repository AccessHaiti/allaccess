import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Target, TrendingUp } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import type { Entity } from "@shared/schema";

interface SalesTargetsProps {
  entity: Entity;
}

interface TargetData {
  category: string;
  actualSales: number;
  target: number; // Legacy field for backward compatibility
  percentage: number; // Legacy field for backward compatibility
  salesCount: number;
  // New dual targets structure
  revenueTarget: number;
  accountTarget: number;
  revenuePercentage: number;
  accountPercentage: number;
}

interface SalesTargetsResponse {
  services: TargetData[];
  totalRevenue: number;
  totalSalesCount: number;
  totalTarget: number; // Legacy field
  // New dual targets structure
  totalRevenueTarget: number;
  totalAccountTarget: number;
}

// Targets are now provided by the API response

export default function SalesTargets({ entity }: SalesTargetsProps) {
  const { data: salesData, isLoading } = useQuery<SalesTargetsResponse>({
    queryKey: ["/api/analytics", entity, "current-month-targets"],
  });

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Target className="w-5 h-5 text-blue-600" />
            <span>Sales Targets</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="h-32 bg-muted rounded"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Use real data from API
  const targetData: TargetData[] = salesData?.services || [];

  const CircularProgress = ({ percentage, size = 80 }: { percentage: number; size?: number }) => {
    const circumference = 2 * Math.PI * (size / 2 - 8);
    const strokeDasharray = circumference;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;
    
    const getColor = (pct: number) => {
      if (pct >= 100) return "#10B981"; // Green
      if (pct >= 75) return "#F59E0B"; // Orange  
      return "#EF4444"; // Red
    };

    return (
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={size / 2 - 8}
            stroke="#E5E7EB"
            strokeWidth="8"
            fill="none"
          />
          {/* Progress circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={size / 2 - 8}
            stroke={getColor(percentage)}
            strokeWidth="8"
            fill="none"
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-300"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-bold text-foreground">{Math.round(percentage)}%</span>
        </div>
      </div>
    );
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Target className="w-5 h-5 text-blue-600" />
          <span>Sales Targets - Current Month</span>
          <TrendingUp className="w-4 h-4 text-green-500" />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6">
          {targetData.map((item) => (
            <div 
              key={item.category} 
              className="flex flex-col items-center p-4 bg-muted/30 rounded-lg border border-border/50 hover:bg-muted/50 transition-colors"
              data-testid={`target-card-${item.category.toLowerCase().replace(' ', '-')}`}
            >
              {/* Category Name */}
              <div className="text-sm font-medium text-muted-foreground mb-2 text-center">
                {item.category}
              </div>
              
              {/* Sales Amount */}
              <div className="text-center mb-3">
                <div className="text-xs text-muted-foreground">Total Price</div>
                <div className="text-lg font-bold text-foreground" data-testid={`sales-amount-${item.category.toLowerCase().replace(' ', '-')}`}>
                  {formatCurrency(item.actualSales)}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Target: {formatCurrency(item.target)}
                </div>
              </div>

              {/* Circular Progress */}
              <div className="mb-3">
                <CircularProgress percentage={item.percentage} size={80} />
              </div>

              {/* Sales Count */}
              <div className="text-center">
                <div className="text-2xl font-bold text-foreground" data-testid={`sales-count-${item.category.toLowerCase().replace(' ', '-')}`}>
                  {item.salesCount}
                </div>
                <div className="text-xs text-muted-foreground">Sales</div>
              </div>

              {/* Progress Bar */}
              <div className="w-full mt-3">
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>0</span>
                  <span>{item.target > 1000 ? `${item.target/1000}K` : item.target}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className={`h-2 rounded-full transition-all duration-300 ${
                      item.percentage >= 100 ? 'bg-green-500' : 
                      item.percentage >= 75 ? 'bg-orange-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${Math.min(item.percentage, 100)}%` }}
                  ></div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary Stats */}
        <div className="mt-6 pt-4 border-t border-border">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-foreground">
                {formatCurrency(salesData?.totalRevenue || 0)}
              </div>
              <div className="text-sm text-muted-foreground">Total Sales</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-foreground">
                {formatCurrency(salesData?.totalTarget || 0)}
              </div>
              <div className="text-sm text-muted-foreground">Total Targets</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-foreground">
                {salesData?.totalSalesCount || 0}
              </div>
              <div className="text-sm text-muted-foreground">Total Transactions</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-green-600">
                {(salesData?.totalTarget && salesData?.totalRevenue) ? Math.round((salesData.totalRevenue / salesData.totalTarget) * 100) : 0}%
              </div>
              <div className="text-sm text-muted-foreground">Overall Progress</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}