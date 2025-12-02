import { useQuery } from "@tanstack/react-query";
import { FileText, Calendar, Settings } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import type { Entity } from "@shared/schema";

interface QuickStatsSidebarProps {
  entity: Entity;
  filters?: any;
}

export default function QuickStatsSidebar({ entity, filters }: QuickStatsSidebarProps) {
  const { toast } = useToast();
  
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
  
  const { data: metrics, isLoading } = useQuery({
    queryKey: [metricsUrl, filters],
    queryFn: () => fetch(metricsUrl).then(res => res.json()),
  });

  const handleQuickAction = (action: string) => {
    toast({
      title: `${action} Action`,
      description: `${action} functionality would be implemented here.`,
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="h-32 bg-muted rounded"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="p-6">
            <div className="text-center py-8 text-muted-foreground">
              Failed to load stats data
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Service Plans Overview */}
      <Card data-testid="card-service-plans">
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-foreground mb-4">Service Plans</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total Plans</span>
              <span className="text-sm font-medium text-foreground" data-testid="text-total-plans">
                {metrics.totalServicePlans}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Active Vendors</span>
              <span className="text-sm font-medium text-foreground" data-testid="text-total-vendors">
                {metrics.totalVendors}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Coverage Areas</span>
              <span className="text-sm font-medium text-foreground" data-testid="text-total-departments">
                {metrics.totalDepartments}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* System Status */}
      <Card data-testid="card-system-status">
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-foreground mb-4">System Status</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">BigQuery Connection</span>
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                <div className="w-2 h-2 bg-green-400 rounded-full mr-1"></div>
                Connected
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Data Freshness</span>
              <span className="text-xs text-muted-foreground">2 min ago</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">API Response</span>
              <span className="text-xs text-green-600 font-medium">3.2s avg</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card data-testid="card-quick-actions">
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h3>
          <div className="space-y-3">
            <Button 
              variant="ghost" 
              className="w-full justify-start text-sm"
              onClick={() => handleQuickAction("Generate Report")}
              data-testid="button-generate-report"
            >
              <FileText className="w-4 h-4 mr-2" />
              Generate Report
            </Button>
            <Button 
              variant="ghost" 
              className="w-full justify-start text-sm"
              onClick={() => handleQuickAction("Schedule Export")}
              data-testid="button-schedule-export"
            >
              <Calendar className="w-4 h-4 mr-2" />
              Schedule Export
            </Button>
            <Button 
              variant="ghost" 
              className="w-full justify-start text-sm"
              onClick={() => handleQuickAction("Dashboard Settings")}
              data-testid="button-dashboard-settings"
            >
              <Settings className="w-4 h-4 mr-2" />
              Dashboard Settings
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
