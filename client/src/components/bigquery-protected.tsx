import { ReactNode, createContext, useContext } from "react";
import { useBigQueryAuth } from "@/hooks/useBigQueryAuth";
import BigQueryLogin from "@/components/bigquery-login";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

interface UserInfo {
  id: number;
  username: string;
  displayName: string;
  role: string;
  allowedPages: string[];
}

interface AuthContextValue {
  user: UserInfo | null;
  logout: () => Promise<any>;
  isAdmin: boolean;
  canAccess: (page: string) => boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  logout: async () => {},
  isAdmin: false,
  canAccess: () => false,
});

export function useAuth() {
  return useContext(AuthContext);
}

interface BigQueryProtectedProps {
  children: ReactNode;
}

export default function BigQueryProtected({ children }: BigQueryProtectedProps) {
  const { isAuthenticated, isLoading, user, logout } = useBigQueryAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center page-gradient">
        <Card className="w-full max-w-md">
          <CardContent className="flex items-center justify-center p-8">
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
            <span>Checking authentication...</span>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <BigQueryLogin onLoginSuccess={() => window.location.reload()} />;
  }

  const authValue: AuthContextValue = {
    user,
    logout,
    isAdmin: user.role === "admin",
    canAccess: (page: string) => user.allowedPages.includes(page),
  };

  return (
    <AuthContext.Provider value={authValue}>
      {children}
    </AuthContext.Provider>
  );
}
