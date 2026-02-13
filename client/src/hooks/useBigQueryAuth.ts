import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface UserInfo {
  id: number;
  username: string;
  displayName: string;
  role: string;
  allowedPages: string[];
}

interface AuthSession {
  authenticated: boolean;
  user?: UserInfo;
  expiresAt?: string;
}

export function useBigQueryAuth() {
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: session, isLoading, refetch } = useQuery<AuthSession>({
    queryKey: ['/api/auth/session'],
    retry: false,
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials: { username: string; password: string }) => {
      const response = await apiRequest("POST", "/api/auth/login", credentials);
      return response.json();
    },
    onSuccess: (data) => {
      setSessionToken(data.sessionToken);
      queryClient.invalidateQueries({ queryKey: ['/api/auth/session'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bigquery/session'] });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/auth/logout");
      return response.json();
    },
    onSuccess: () => {
      setSessionToken(null);
      queryClient.invalidateQueries({ queryKey: ['/api/auth/session'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bigquery/session'] });
      queryClient.removeQueries();
    },
  });

  const login = (credentials: { username: string; password: string }) => {
    return loginMutation.mutateAsync(credentials);
  };

  const logout = () => {
    return logoutMutation.mutateAsync();
  };

  return {
    isAuthenticated: session?.authenticated || false,
    isLoading,
    sessionToken,
    user: session?.user || null,
    expiresAt: session?.expiresAt,
    login,
    logout,
    loginError: loginMutation.error,
    isLoggingIn: loginMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
    refetchSession: refetch,
  };
}
