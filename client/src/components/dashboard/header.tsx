import { Download, RefreshCw, MessageSquare, LogOut, Users } from "lucide-react";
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
    <header className="bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-2 sm:space-x-4">
            <div className="flex-shrink-0">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">HTV Group Analytics</h1>
            </div>
            <div className="hidden lg:block">
              <span className="text-blue-100 text-sm">Business Intelligence Dashboard</span>
            </div>
          </div>
          
          <div className="flex items-center space-x-2 sm:space-x-4">
            {/* Entity Selector */}
            <Select value={selectedEntity} onValueChange={(value) => {
              if (value === "ceo") {
                window.location.href = "/ceo";
              } else {
                onEntityChange(value as any);
              }
            }}>
              <SelectTrigger 
                className="bg-white/10 text-white border-white/20 w-32 sm:w-40 text-sm" 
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
            
            {/* Query Center Link */}
            <Link href="/query-center">
              <Button 
                variant="ghost" 
                size="sm"
                className="bg-white/10 hover:bg-white/20 text-white"
                data-testid="button-query-center"
              >
                <MessageSquare className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Query Center</span>
              </Button>
            </Link>

            {/* Export Button */}
            <Button 
              variant="ghost" 
              size="sm"
              className="bg-white/10 hover:bg-white/20 text-white hidden sm:flex"
              onClick={handleExport}
              data-testid="button-export"
            >
              <Download className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">Export</span>
            </Button>
            
            {/* Refresh Button */}
            <Button 
              variant="ghost" 
              size="sm"
              className="bg-white/10 hover:bg-white/20 text-white p-2"
              onClick={handleRefresh}
              data-testid="button-refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </Button>

            {isAdmin && (
              <Link href="/admin">
                <Button variant="ghost" size="sm" className="bg-white/10 hover:bg-white/20 text-white">
                  <Users className="w-4 h-4 mr-1" />
                  <span className="hidden sm:inline">Admin</span>
                </Button>
              </Link>
            )}

            <span className="text-xs text-blue-200 hidden lg:inline">{authUser?.displayName}</span>

            <Button variant="ghost" size="sm" className="bg-red-500/20 hover:bg-red-500/40 text-red-300 hover:text-white p-2" onClick={() => logout().then(() => window.location.reload())} title="Sign Out">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
