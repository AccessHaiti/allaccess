import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/components/bigquery-protected";
import { useBigQueryAuth } from "@/hooks/useBigQueryAuth";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  BarChart3, Target, WifiOff, Wrench, Fuel, TrendingUp,
  ShoppingCart, Receipt, MessageSquare, Database, Users,
  LogOut, Menu, ChevronLeft, ChevronRight
} from "lucide-react";

const NAV_GROUPS = [
  {
    label: "Executive",
    items: [
      { id: "ceo", label: "CEO Dashboard", path: "/", icon: BarChart3 },
    ],
  },
  {
    label: "Operations",
    items: [
      { id: "field-ops", label: "Field Operations", path: "/field-ops", icon: Wrench },
      { id: "network-impact", label: "Network Impact", path: "/network-impact", icon: WifiOff },
      { id: "fuel-consumption", label: "Fuel Consumption", path: "/fuel-consumption", icon: Fuel },
    ],
  },
  {
    label: "Commercial",
    items: [
      { id: "kpi-tracker", label: "KPI Tracker", path: "/kpi-tracker", icon: Target },
      { id: "billing", label: "Billing", path: "/billing", icon: Receipt },
      { id: "retails", label: "Retails", path: "/retails", icon: ShoppingCart },
      { id: "alez", label: "Alèz", path: "/alez", icon: TrendingUp },
    ],
  },
  {
    label: "Data & Tools",
    items: [
      { id: "query-center", label: "Query Center", path: "/query-center", icon: MessageSquare },
      { id: "bigquery", label: "BigQuery Explorer", path: "/bigquery", icon: Database },
    ],
  },
  {
    label: "Administration",
    items: [
      { id: "admin", label: "User Management", path: "/admin", icon: Users },
    ],
  },
];

function getActivePath(location: string) {
  if (location === "/") return "/";
  return "/" + location.split("/").filter(Boolean)[0];
}

interface SidebarContentProps {
  collapsed: boolean;
  onNavigate?: () => void;
}

function SidebarNav({ collapsed, onNavigate }: SidebarContentProps) {
  const [location] = useLocation();
  const { canAccess, isAdmin } = useAuth();
  const activePath = getActivePath(location);

  return (
    <ScrollArea className="flex-1 py-2">
      <nav className="px-2 space-y-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => {
            if (item.id === "admin") return isAdmin;
            return canAccess(item.id);
          });
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.label}>
              {!collapsed && (
                <p className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePath === item.path;
                  return (
                    <Link key={item.id} href={item.path}>
                      <button
                        onClick={onNavigate}
                        className={`w-full flex items-center gap-3 rounded-lg text-sm font-medium transition-all duration-150 ${
                          collapsed ? "justify-center px-2 py-2.5" : "px-3 py-2"
                        } ${
                          isActive
                            ? "bg-blue-50 text-blue-700 shadow-sm border border-blue-100"
                            : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                        }`}
                        title={collapsed ? item.label : undefined}
                      >
                        <Icon className={`shrink-0 ${collapsed ? "w-5 h-5" : "w-4 h-4"} ${isActive ? "text-blue-600" : ""}`} />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </ScrollArea>
  );
}

interface AppSidebarProps {
  pageTitle: string;
  pageActions?: React.ReactNode;
  children: React.ReactNode;
}

export default function AppSidebar({ pageTitle, pageActions, children }: AppSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  const { logout } = useBigQueryAuth();

  const handleLogout = () => {
    logout().then(() => window.location.reload());
  };

  return (
    <div className="min-h-screen flex">
      <aside
        className={`hidden md:flex flex-col fixed top-0 left-0 h-screen z-40 border-r border-border/40 bg-white/80 backdrop-blur-xl transition-all duration-200 ${
          collapsed ? "w-[60px]" : "w-[220px]"
        }`}
      >
        <div className={`flex items-center h-14 border-b border-border/30 shrink-0 ${collapsed ? "justify-center px-1" : "px-4 justify-between"}`}>
          {!collapsed && (
            <span className="text-sm font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent truncate">
              HTV Analytics
            </span>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1 rounded-md text-muted-foreground hover:bg-gray-100 hover:text-gray-700 transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <SidebarNav collapsed={collapsed} />

        <div className={`border-t border-border/30 p-2 shrink-0 ${collapsed ? "flex justify-center" : ""}`}>
          {!collapsed && user && (
            <p className="px-3 mb-1 text-[11px] text-muted-foreground truncate" title={user.displayName}>
              {user.displayName}
            </p>
          )}
          <button
            onClick={handleLogout}
            className={`flex items-center gap-2 rounded-lg text-sm font-medium text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors ${
              collapsed ? "p-2 justify-center" : "w-full px-3 py-1.5"
            }`}
            title="Sign Out"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      <div className={`flex-1 flex flex-col transition-all duration-200 ${collapsed ? "md:ml-[60px]" : "md:ml-[220px]"}`}>
        <header className="sticky top-0 z-30 h-14 border-b border-border/40 bg-white/80 backdrop-blur-xl flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="sm" className="md:hidden p-1.5">
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[260px] p-0">
                <div className="flex items-center h-14 px-4 border-b border-border/30">
                  <span className="text-sm font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                    HTV Analytics
                  </span>
                </div>
                <SidebarNav collapsed={false} onNavigate={() => setMobileOpen(false)} />
                <div className="border-t border-border/30 p-3">
                  {user && (
                    <p className="px-1 mb-2 text-[11px] text-muted-foreground truncate">{user.displayName}</p>
                  )}
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 w-full px-3 py-1.5 rounded-lg text-sm font-medium text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </SheetContent>
            </Sheet>
            <h1 className="text-base font-semibold text-gray-800 truncate">{pageTitle}</h1>
          </div>
          <div className="flex items-center gap-2">
            {pageActions}
          </div>
        </header>

        <main className="flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
