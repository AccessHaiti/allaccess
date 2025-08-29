import { useQuery } from "@tanstack/react-query";
import type { Entity, AnalyticsMetrics, MonthlyTrend, GeographicalData } from "@shared/schema";

export function useCompleteMetrics(entity: Entity) {
  return useQuery<AnalyticsMetrics>({
    queryKey: ["/api/analytics", entity, "metrics"],
  });
}

export function useMonthlyTrends(entity: Entity) {
  return useQuery<MonthlyTrend[]>({
    queryKey: ["/api/analytics", entity, "trends"],
  });
}

export function useGeographicalData(entity: Entity) {
  return useQuery<GeographicalData[]>({
    queryKey: ["/api/analytics", entity, "geographical"],
  });
}
