import { IStorage } from './storage';
import { bigQueryService } from './bigquery-service';
import type { AnalyticsMetrics, MonthlyTrend, GeographicalData, Entity, User, InsertUser } from '@shared/schema';

export class BigQueryStorage implements IStorage {
  // User methods (fallback to empty implementations since we're not using authentication)
  async getUser(id: string): Promise<User | undefined> {
    return undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return undefined;
  }

  async createUser(user: InsertUser): Promise<User> {
    throw new Error('User creation not supported in BigQuery mode');
  }

  async getCompleteMetrics(entity: Entity): Promise<AnalyticsMetrics> {
    try {
      const rawMetrics = await bigQueryService.getAnalyticsMetrics(entity);
      
      // Transform raw BigQuery data to match the expected schema
      return {
        totalTransactions: rawMetrics.totalTransactions,
        totalRevenue: rawMetrics.totalRevenue,
        uniqueCustomers: rawMetrics.totalCustomers,
        arpu: rawMetrics.averageRevenuePerUser,
        totalVendors: await this.getVendorCount(entity),
        totalServicePlans: await this.getServicePlanCount(entity),
        totalCities: await this.getCityCount(entity),
        totalDepartments: await this.getDepartmentCount(entity),
      };
    } catch (error) {
      console.error(`Failed to get analytics metrics for ${entity}:`, error);
      // Fallback to default values if BigQuery fails
      return {
        totalTransactions: 0,
        totalRevenue: 0,
        uniqueCustomers: 0,
        arpu: 0,
        totalVendors: 0,
        totalServicePlans: 0,
        totalCities: 0,
        totalDepartments: 0,
      };
    }
  }

  async getMonthlyTrends(entity: Entity): Promise<MonthlyTrend[]> {
    try {
      const rawTrends = await bigQueryService.getAnalyticsTrends(entity);
      
      // Transform raw BigQuery data to match the expected schema
      return rawTrends.map(trend => ({
        month: trend.month,
        transactions: trend.transactions,
        revenue: trend.revenue,
        uniqueCustomers: Math.round(trend.revenue / 50), // Estimate customers from revenue
        avgTransaction: trend.transactions > 0 ? trend.revenue / trend.transactions : 0,
      }));
    } catch (error) {
      console.error(`Failed to get analytics trends for ${entity}:`, error);
      // Return empty array if BigQuery fails
      return [];
    }
  }

  async getGeographicalData(entity: Entity): Promise<GeographicalData[]> {
    try {
      const rawGeoData = await bigQueryService.getGeographicalData(entity);
      
      // Transform raw BigQuery data to match the expected schema
      return rawGeoData.map(data => ({
        city: data.city,
        department: data.department,
        transactions: data.transactions,
        revenue: data.revenue,
        uniqueCustomers: Math.round(data.revenue / 50), // Estimate customers from revenue
        avgTransaction: data.transactions > 0 ? data.revenue / data.transactions : 0,
        vendorCount: Math.max(1, Math.round(data.transactions / 5000)), // Estimate vendors
      }));
    } catch (error) {
      console.error(`Failed to get geographical data for ${entity}:`, error);
      // Return empty array if BigQuery fails
      return [];
    }
  }

  private async getVendorCount(entity: string): Promise<number> {
    if (entity === 'alez') {
      try {
        const query = `SELECT COUNT(DISTINCT vendor) as count FROM \`looker-studio-htv.prepaid_alez.prepaid_consolidated\` WHERE status = 'Active'`;
        const [rows] = await bigQueryService.query({ query, params: {} });
        return parseInt(rows[0]?.count) || 0;
      } catch (error) {
        console.error('Failed to get vendor count:', error);
        return 0;
      }
    }
    return 0;
  }

  private async getServicePlanCount(entity: string): Promise<number> {
    if (entity === 'alez') {
      try {
        const query = `SELECT COUNT(DISTINCT service_plan) as count FROM \`looker-studio-htv.prepaid_alez.prepaid_consolidated\` WHERE status = 'Active'`;
        const [rows] = await bigQueryService.query({ query, params: {} });
        return parseInt(rows[0]?.count) || 0;
      } catch (error) {
        console.error('Failed to get service plan count:', error);
        return 0;
      }
    }
    return 0;
  }

  private async getCityCount(entity: string): Promise<number> {
    if (entity === 'alez') {
      try {
        const query = `SELECT COUNT(DISTINCT city) as count FROM \`looker-studio-htv.prepaid_alez.prepaid_consolidated\` WHERE status = 'Active'`;
        const [rows] = await bigQueryService.query({ query, params: {} });
        return parseInt(rows[0]?.count) || 0;
      } catch (error) {
        console.error('Failed to get city count:', error);
        return 0;
      }
    }
    return 0;
  }

  private async getDepartmentCount(entity: string): Promise<number> {
    if (entity === 'alez') {
      try {
        const query = `SELECT COUNT(DISTINCT departement) as count FROM \`looker-studio-htv.prepaid_alez.prepaid_consolidated\` WHERE status = 'Active'`;
        const [rows] = await bigQueryService.query({ query, params: {} });
        return parseInt(rows[0]?.count) || 0;
      } catch (error) {
        console.error('Failed to get department count:', error);
        return 0;
      }
    }
    return 0;
  }
}