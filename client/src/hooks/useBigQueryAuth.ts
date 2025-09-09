import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface BigQuerySession {
  authenticated: boolean;
  expiresAt?: string;
}

export function useBigQueryAuth() {
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const queryClient = useQueryClient();

  // Check session status
  const { data: session, isLoading, refetch } = useQuery<BigQuerySession>({
    queryKey: ['/api/bigquery/session'],
    retry: false,
  });

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async (credentials: { username: string; password: string }) => {
      const response = await apiRequest("/api/bigquery/login", {
        method: "POST",
        body: JSON.stringify(credentials),
      });
      return response;
    },
    onSuccess: (data) => {
      setSessionToken(data.sessionToken);
      queryClient.invalidateQueries({ queryKey: ['/api/bigquery/session'] });
    },
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("/api/bigquery/logout", {
        method: "POST",
      });
      return response;
    },
    onSuccess: () => {
      setSessionToken(null);
      queryClient.invalidateQueries({ queryKey: ['/api/bigquery/session'] });
      // Clear all BigQuery related cache
      queryClient.removeQueries({ queryKey: ['/api/bigquery'] });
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
    expiresAt: session?.expiresAt,
    login,
    logout,
    loginError: loginMutation.error,
    isLoggingIn: loginMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
    refetchSession: refetch,
  };
}