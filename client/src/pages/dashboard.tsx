import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import FiltersBar from "@/components/dashboard/filters-bar";
import AppSidebar from "@/components/app-sidebar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import KPIGrid from "@/components/dashboard/kpi-grid";
import WeeklyPerformance from "@/components/dashboard/weekly-performance";
import WeeklyChart from "@/components/dashboard/weekly-chart";
import FinancialKPIs from "@/components/dashboard/financial-kpis";
import RevenueGrowth from "@/components/dashboard/revenue-growth";
import AnnualComparison from "@/components/dashboard/annual-comparison";
import BigQueryStatus from "@/components/dashboard/bigquery-status";
import MonthlyTrendsChart from "@/components/dashboard/monthly-trends-chart";
import GeographicalChart from "@/components/dashboard/geographical-chart";
import RegionalPerformance from "@/components/dashboard/regional-performance";
import DepartmentComparisonChart from "@/components/dashboard/department-comparison-chart";
import RegionComparisonChart from "@/components/dashboard/region-comparison-chart";
import TopCitiesTable from "@/components/dashboard/top-cities-table";
import TopPlansTable from "@/components/dashboard/top-plans-table";
import QuickStatsSidebar from "@/components/dashboard/quick-stats-sidebar";
import NewSalesSection from "@/components/dashboard/new-sales-section";
import SalesTargets from "@/components/dashboard/sales-targets";
import SalesToDate from "@/components/dashboard/sales-to-date";
import { CurrentYearOverview } from "@/components/dashboard/current-year-overview";
import { RevenueOverview } from "@/components/dashboard/revenue-overview";
import { RevenueByEntity } from "@/components/dashboard/revenue-by-entity";
import { RevenueByService } from "@/components/dashboard/revenue-by-service";
import { YearOverYearComparison } from "@/components/dashboard/year-over-year-comparison";
import { ChurnAnalysis } from "@/components/dashboard/churn-analysis";
import { BillingTrendsChart } from "@/components/dashboard/billing-trends-chart";
import { PrepaidChurnAnalysis } from "@/components/dashboard/prepaid-churn-analysis";
import { Projections } from "@/components/dashboard/projections";
import { RetailsKPIDashboard } from "@/components/dashboard/retails-kpi-dashboard";
import { SalesByCity } from "@/components/dashboard/sales-by-city";
import type { Entity, Filters } from "@shared/schema";
import { formatActiveFilters } from "@/lib/utils";
import { generateBillingReport } from "@/lib/pdf-report";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export default function Dashboard() {
  const [location] = useLocation();
  const [selectedEntity, setSelectedEntity] = useState<Entity>("alez");
  
  useEffect(() => {
    const path = location.replace('/', '');
    if (path === 'billing') {
      setSelectedEntity('revenue');
    } else if (path === 'alez' || path === 'retails') {
      setSelectedEntity(path as Entity);
    } else if (path === '' || path === 'dashboard') {
      setSelectedEntity('alez');
    }
  }, [location]);
  const [dateRange, setDateRange] = useState("Last 30 Days");
  const [filters, setFilters] = useState<Filters>({});
  const [isExporting, setIsExporting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setFilters({});
  }, [selectedEntity]);
  
  const activeFiltersLabel = formatActiveFilters(filters);

  const entityLabels: Record<string, string> = {
    alez: "Alèz",
    retails: "Retails",
    revenue: "Billing",
  };

  const pageTitle = entityLabels[selectedEntity] || "Dashboard";

  const dashboardActions = (
    <>
      <Select value={selectedEntity} onValueChange={(v) => setSelectedEntity(v as Entity)}>
        <SelectTrigger className="border-border/60 bg-background/60 w-32 sm:w-40 text-sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="alez">Alèz</SelectItem>
          <SelectItem value="retails">Retails</SelectItem>
          <SelectItem value="revenue">Billing</SelectItem>
        </SelectContent>
      </Select>
      <select 
        value={dateRange}
        onChange={(e) => setDateRange(e.target.value)}
        className="border border-border rounded-md px-3 py-2 text-sm bg-card focus:outline-none focus:ring-2 focus:ring-ring w-auto min-w-[120px]"
        data-testid="select-date-range"
      >
        <option value="Last 30 Days">Last 30 Days</option>
        <option value="Last 90 Days">Last 90 Days</option>
        <option value="Last 6 Months">Last 6 Months</option>
        <option value="Last Year">Last Year</option>
        <option value="Custom Range">Custom Range</option>
      </select>
    </>
  );

  return (
    <AppSidebar pageTitle={pageTitle} pageActions={dashboardActions}>
      <div className="page-gradient">
        {/* Filters Bar */}
        <FiltersBar 
          selectedEntity={selectedEntity}
          onEntityChange={setSelectedEntity}
          filters={filters}
          onFiltersChange={setFilters}
        />
        
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Date Range Info */}
          <div className="mb-8 flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">Dashboard Overview</h2>
              <p className="text-muted-foreground mt-1 text-sm sm:text-base">Real-time analytics and business metrics</p>
            </div>
          </div>

        {/* BigQuery Status */}
        <BigQueryStatus />

        {/* Alèz Title */}
        {selectedEntity === "alez" && (
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-foreground">Alèz all time data</h2>
          </div>
        )}

        {/* Revenue Page Components - Only show for revenue */}
        {selectedEntity === "revenue" ? (
          <>
            <div className="mb-6 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                disabled={isExporting}
                onClick={async () => {
                  setIsExporting(true);
                  try {
                    await generateBillingReport();
                    toast({
                      title: "Report Downloaded",
                      description: "Your billing report PDF has been saved.",
                    });
                  } catch (err) {
                    toast({
                      title: "Export Failed",
                      description: "Could not generate the report. Please try again.",
                      variant: "destructive",
                    });
                  } finally {
                    setIsExporting(false);
                  }
                }}
              >
                <FileDown className="h-4 w-4 mr-2" />
                {isExporting ? "Generating..." : "Export PDF Report"}
              </Button>
            </div>
            <div className="mb-8">
              <RevenueOverview entity={selectedEntity} />
            </div>
            <div className="mb-8">
              <BillingTrendsChart />
            </div>
            <div className="mb-8">
              <RevenueByEntity entity={selectedEntity} />
            </div>
            <div className="mb-8">
              <RevenueByService entity={selectedEntity} />
            </div>
            <div className="mb-8">
              <YearOverYearComparison />
            </div>
            <div className="mb-8">
              <ChurnAnalysis />
            </div>
          </>
        ) : selectedEntity === "retails" ? (
          <>
            <div className="mb-8">
              <CurrentYearOverview entity={selectedEntity} />
            </div>
            <div className="mb-8">
              <RetailsKPIDashboard entity={selectedEntity} filters={filters} />
            </div>
          </>
        ) : (
          /* KPI Grid for other entities */
          <KPIGrid entity={selectedEntity} />
        )}

        {/* Projections - Only show for Alèz */}
        {selectedEntity === "alez" && (
          <div className="mb-8">
            <Projections />
          </div>
        )}

        {/* Sales Targets - Only show for retails */}
        {selectedEntity === "retails" && (
          <div className="mb-8">
            <SalesTargets entity={selectedEntity} />
          </div>
        )}

        {/* Sales to Date - Only show for retails */}
        {selectedEntity === "retails" && (
          <div className="mb-8">
            <SalesToDate entity={selectedEntity} />
          </div>
        )}

        {/* Only show these sections for non-revenue entities */}
        {selectedEntity !== "revenue" && (
          <>
            {/* Separator and Filtered Data Section Header */}
            <div className="my-8 border-t-2 border-border pt-8">
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-foreground">Filtered Analytics</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  The sections below are affected by the filters you select above
                </p>
              </div>
            </div>

            {/* Financial KPIs */}
            <FinancialKPIs entity={selectedEntity} filters={filters} activeFiltersLabel={activeFiltersLabel} />

            {/* New Sales Section */}
            <div className="mt-8 mb-8">
              <NewSalesSection entity={selectedEntity} filters={filters} activeFiltersLabel={activeFiltersLabel} />
            </div>

            {/* Revenue Growth Analysis */}
            <div className="mt-8 mb-8">
              <RevenueGrowth entity={selectedEntity} filters={filters} />
            </div>

            {/* Sales by City - Only for Retails */}
            {selectedEntity === "retails" && (
              <div className="mt-8 mb-8">
                <SalesByCity entity={selectedEntity} filters={filters} />
              </div>
            )}

            {/* Prepaid Churn Analysis - Only for Alèz */}
            {selectedEntity === "alez" && (
              <div className="mt-8 mb-8">
                <PrepaidChurnAnalysis filters={filters} />
              </div>
            )}

            {/* Annual Comparison - Hide for Retails */}
            {selectedEntity !== "retails" && (
              <div className="mb-8">
                <AnnualComparison entity={selectedEntity} filters={filters} />
              </div>
            )}

            {/* Performance Sections - Hide for Retails */}
            {selectedEntity !== "retails" && (
              <div className="space-y-8 mb-8">
                <WeeklyPerformance entity={selectedEntity} filters={filters} />
                <WeeklyChart entity={selectedEntity} filters={filters} />
              </div>
            )}

            {/* Charts Section - Hide for Retails */}
            {selectedEntity !== "retails" && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 lg:gap-8 mb-8">
                <MonthlyTrendsChart entity={selectedEntity} filters={filters} activeFiltersLabel={activeFiltersLabel} />
                <GeographicalChart entity={selectedEntity} filters={filters} />
              </div>
            )}

            {/* Regional Performance Section - Hide for Retails */}
            {selectedEntity !== "retails" && (
              <div className="mb-8">
                <RegionalPerformance entity={selectedEntity} filters={filters} />
              </div>
            )}

            {/* Comparison Charts Section - Hide for Retails */}
            {selectedEntity !== "retails" && (
              <div className="mb-8">
                <h2 className="text-xl font-bold text-foreground mb-6">Annual Comparisons</h2>
                <div className="space-y-8">
                  <DepartmentComparisonChart entity={selectedEntity} filters={filters} />
                  <RegionComparisonChart entity={selectedEntity} filters={filters} />
                </div>
              </div>
            )}

            {/* Detailed Analytics Section - Hide for Retails */}
            {selectedEntity !== "retails" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6 lg:gap-8">
                <TopCitiesTable entity={selectedEntity} filters={filters} />
                <TopPlansTable entity={selectedEntity} filters={filters} />
                <QuickStatsSidebar entity={selectedEntity} filters={filters} />
              </div>
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-card border-t border-border mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between">
            <div className="text-sm text-muted-foreground">
              © 2024 HTV Group. All rights reserved.
            </div>
            <div className="flex items-center space-x-4 mt-4 sm:mt-0">
              <span className="text-xs text-muted-foreground">
                Last updated: <span data-testid="text-last-update">Jan 31, 2024 14:35 UTC</span>
              </span>
              <div className="flex items-center space-x-1">
                <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                <span className="text-xs text-muted-foreground">Live</span>
              </div>
            </div>
          </div>
        </div>
      </footer>
      </div>
    </AppSidebar>
  );
}
