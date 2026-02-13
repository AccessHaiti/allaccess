import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import BigQueryProtected from "@/components/bigquery-protected";
import CEODashboard from "@/pages/ceo";
import Dashboard from "@/pages/dashboard";
import BigQueryExplorerPage from "@/pages/bigquery-explorer";
import QueryCenter from "@/pages/query-center";
import KPITrackerDashboard from "@/pages/kpi-tracker";
import NetworkImpactPage from "@/pages/network-impact";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={CEODashboard} />
      <Route path="/ceo" component={CEODashboard} />
      <Route path="/kpi-tracker" component={KPITrackerDashboard} />
      <Route path="/network-impact" component={NetworkImpactPage} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/alez" component={Dashboard} />
      <Route path="/billing" component={Dashboard} />
      <Route path="/retails" component={Dashboard} />
      <Route path="/bigquery" component={BigQueryExplorerPage} />
      <Route path="/query-center" component={QueryCenter} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <BigQueryProtected>
          <Router />
        </BigQueryProtected>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
