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
  target: number;
  percentage: number;
  salesCount: number;
}

// Mock targets for now - these would come from your targets configuration
const CATEGORY_TARGETS = {
  "Air Filter": 5000,
  "Fiber": 8000,
  "LTE": 4500,
  "TV": 6000,
  "Young Line": 3000,
  "Xiaomi": 2000,
  "Mobile": 7000,
  "Internet": 9000,
  "Equipment": 4000,
  "Accessories": 1500
};

export default function SalesTargets({ entity }: SalesTargetsProps) {
  const { data: salesData, isLoading } = useQuery({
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

  // Mock data for demonstration - replace with real data from API
  const targetData: TargetData[] = [
    { category: "Air Filter", actualSales: 2446.53, target: 5000, percentage: 48.9, salesCount: 44 },
    { category: "Fiber", actualSales: 1786.11, target: 4000, percentage: 44.7, salesCount: 39 },
    { category: "LTE", actualSales: 4551.06, target: 4500, percentage: 101.1, salesCount: 125 },
    { category: "TV", actualSales: 1079.50, target: 5000, percentage: 21.6, salesCount: 256 },
    { category: "Young Line", actualSales: 0, target: 3000, percentage: 0, salesCount: 0 },
    { category: "Xiaomi", actualSales: 15.00, target: 2000, percentage: 0.8, salesCount: 1 }
  ];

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
                {formatCurrency(targetData.reduce((sum, item) => sum + item.actualSales, 0))}
              </div>
              <div className="text-sm text-muted-foreground">Total Sales</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-foreground">
                {formatCurrency(Object.values(CATEGORY_TARGETS).reduce((sum, target) => sum + target, 0))}
              </div>
              <div className="text-sm text-muted-foreground">Total Targets</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-foreground">
                {targetData.reduce((sum, item) => sum + item.salesCount, 0)}
              </div>
              <div className="text-sm text-muted-foreground">Total Transactions</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-green-600">
                {Math.round(
                  (targetData.reduce((sum, item) => sum + item.actualSales, 0) / 
                   Object.values(CATEGORY_TARGETS).reduce((sum, target) => sum + target, 0)) * 100
                )}%
              </div>
              <div className="text-sm text-muted-foreground">Overall Progress</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}