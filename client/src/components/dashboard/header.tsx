import { Download, RefreshCw, MessageSquare, LogOut, Users, BarChart3 } from "lucide-react";
import { useBigQueryAuth } from "@/hooks/useBigQueryAuth";
import { useAuth } from "@/components/bigquery-protected";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Link, useLocation } from "wouter";
import type { Entity } from "@shared/schema";

interface DashboardHeaderProps {
  selectedEntity: Entity;
  onEntityChange: (entity: Entity) => void;
  dateRange: string;
  onDateRangeChange: (range: string) => void;
}

const entityLabels = {
  alez: "Alèz (Active)",
  retails: "Retails (Active)",
  telehaiti: "Tele Haiti (Test)",
  revenue: "Billing (Active)",
};

export default function DashboardHeader({ 
  selectedEntity, 
  onEntityChange,
  dateRange,
  onDateRangeChange 
}: DashboardHeaderProps) {
  const { toast } = useToast();
  const { logout } = useBigQueryAuth();
  const { isAdmin, user: authUser } = useAuth();

  const handleExport = () => {
    toast({
      title: "Export Started",
      description: "Your analytics report is being generated...",
    });
  };

  const handleRefresh = () => {
    toast({
      title: "Data Refreshed",
      description: "Dashboard data has been updated with the latest information.",
    });
  };

  return (
    <header className="glass-nav sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-3 sm:space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-sm">
                <BarChart3 className="w-4 h-4 text-white" />
              </div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">HTV Group</h1>
            </div>
            <div className="hidden lg:block">
              <span className="text-muted-foreground text-sm">Analytics Dashboard</span>
            </div>
          </div>
          
          <div className="flex items-center space-x-2 sm:space-x-3">
            <Select value={selectedEntity} onValueChange={(value) => {
              if (value === "ceo") {
                window.location.href = "/ceo";
              } else {
                onEntityChange(value as any);
              }
            }}>
              <SelectTrigger 
                className="w-32 sm:w-40 text-sm border-border/60 bg-background/60"
                data-testid="select-entity"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ceo">CEO Dashboard</SelectItem>
                <SelectItem value="alez">Alèz (Active)</SelectItem>
                <SelectItem value="retails">Retails (Active)</SelectItem>
                <SelectItem value="telehaiti">Tele Haiti (Test)</SelectItem>
                <SelectItem value="revenue">Billing (Active)</SelectItem>
              </SelectContent>
            </Select>
            
            <Link href="/query-center">
              <Button 
                variant="ghost" 
                size="sm"
                className="text-muted-foreground hover:text-foreground hover:bg-accent"
                data-testid="button-query-center"
              >
                <MessageSquare className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Query Center</span>
              </Button>
            </Link>

            <Button 
              variant="ghost" 
              size="sm"
              className="text-muted-foreground hover:text-foreground hover:bg-accent hidden sm:flex"
              onClick={handleExport}
              data-testid="button-export"
            >
              <Download className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">Export</span>
            </Button>
            
            <Button 
              variant="ghost" 
              size="sm"
              className="text-muted-foreground hover:text-foreground hover:bg-accent p-2"
              onClick={handleRefresh}
              data-testid="button-refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </Button>

            {isAdmin && (
              <Link href="/admin">
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground hover:bg-accent">
                  <Users className="w-4 h-4 mr-1" />
                  <span className="hidden sm:inline">Admin</span>
                </Button>
              </Link>
            )}

            <span className="text-xs text-muted-foreground hidden lg:inline font-medium">{authUser?.displayName}</span>

            <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 p-2" onClick={() => logout().then(() => window.location.reload())} title="Sign Out">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
