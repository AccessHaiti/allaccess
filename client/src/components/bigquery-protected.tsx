import { ReactNode } from "react";
import { useBigQueryAuth } from "@/hooks/useBigQueryAuth";
import BigQueryLogin from "@/components/bigquery-login";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

interface BigQueryProtectedProps {
  children: ReactNode;
}

export default function BigQueryProtected({ children }: BigQueryProtectedProps) {
  const { isAuthenticated, isLoading, login } = useBigQueryAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Card className="w-full max-w-md">
          <CardContent className="flex items-center justify-center p-8">
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
            <span>Checking authentication...</span>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <BigQueryLogin onLoginSuccess={() => window.location.reload()} />;
  }

  return <>{children}</>;
}