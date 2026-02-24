import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ErrorBoundary } from "@/components/error-boundary";
import BigQueryProtected, { useAuth } from "@/components/bigquery-protected";
import CEODashboard from "@/pages/ceo";
import Dashboard from "@/pages/dashboard";
import BigQueryExplorerPage from "@/pages/bigquery-explorer";
import QueryCenter from "@/pages/query-center";
import KPITrackerDashboard from "@/pages/kpi-tracker";
import NetworkImpactPage from "@/pages/network-impact";
import FuelConsumptionPage from "@/pages/fuel-consumption";
import FieldOpsPage from "@/pages/field-ops";
import AdminPage from "@/pages/admin";
import ConfirmPage from "@/pages/confirm";
import NotFound from "@/pages/not-found";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

function AccessDenied({ page }: { page: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center page-gradient px-4">
      <Card className="w-full max-w-md text-center glass-card border-0 shadow-lg">
        <CardContent className="p-8 space-y-4">
          <ShieldAlert className="w-12 h-12 text-destructive mx-auto" />
          <h2 className="text-xl font-bold text-foreground">Access Denied</h2>
          <p className="text-muted-foreground">You do not have permission to access this page. Contact your administrator to request access.</p>
          <Link href="/">
            <Button>Go to Home</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

function ProtectedRoute({ page, children }: { page: string; children: React.ReactNode }) {
  const { canAccess } = useAuth();
  if (!canAccess(page)) {
    return <AccessDenied page={page} />;
  }
  return <>{children}</>;
}

function DefaultRedirect() {
  const { canAccess } = useAuth();

  const target = canAccess("ceo") ? null :
    canAccess("kpi-tracker") ? "/kpi-tracker" :
    canAccess("billing") ? "/billing" :
    canAccess("retails") ? "/retails" :
    canAccess("alez") ? "/alez" :
    canAccess("network-impact") ? "/network-impact" :
    canAccess("field-ops") ? "/field-ops" :
    canAccess("fuel-consumption") ? "/fuel-consumption" :
    canAccess("admin") ? "/admin" : null;

  if (target) {
    return <Redirect to={target} />;
  }

  if (canAccess("ceo")) {
    return <CEODashboard />;
  }

  return <AccessDenied page="ceo" />;
}

function Router() {
  return (
    <Switch>
      <Route path="/">
        <DefaultRedirect />
      </Route>
      <Route path="/ceo">
        <ProtectedRoute page="ceo"><CEODashboard /></ProtectedRoute>
      </Route>
      <Route path="/kpi-tracker">
        <ProtectedRoute page="kpi-tracker"><KPITrackerDashboard /></ProtectedRoute>
      </Route>
      <Route path="/network-impact">
        <ProtectedRoute page="network-impact"><NetworkImpactPage /></ProtectedRoute>
      </Route>
      <Route path="/dashboard">
        <ProtectedRoute page="retails"><Dashboard /></ProtectedRoute>
      </Route>
      <Route path="/alez">
        <ProtectedRoute page="alez"><Dashboard /></ProtectedRoute>
      </Route>
      <Route path="/billing">
        <ProtectedRoute page="billing"><Dashboard /></ProtectedRoute>
      </Route>
      <Route path="/retails">
        <ProtectedRoute page="retails"><Dashboard /></ProtectedRoute>
      </Route>
      <Route path="/bigquery">
        <ProtectedRoute page="bigquery"><BigQueryExplorerPage /></ProtectedRoute>
      </Route>
      <Route path="/query-center">
        <ProtectedRoute page="query-center"><QueryCenter /></ProtectedRoute>
      </Route>
      <Route path="/field-ops">
        <ProtectedRoute page="field-ops"><FieldOpsPage /></ProtectedRoute>
      </Route>
      <Route path="/fuel-consumption">
        <ProtectedRoute page="fuel-consumption"><FuelConsumptionPage /></ProtectedRoute>
      </Route>
      <Route path="/admin">
        <ProtectedRoute page="admin"><AdminPage /></ProtectedRoute>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ErrorBoundary>
          <Toaster />
          <Switch>
            <Route path="/confirm">
              <ConfirmPage />
            </Route>
            <Route>
              <BigQueryProtected>
                <Router />
              </BigQueryProtected>
            </Route>
          </Switch>
        </ErrorBoundary>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
