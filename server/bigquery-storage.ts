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

  async getCompleteMetrics(entity: Entity, filters?: any): Promise<AnalyticsMetrics> {
    try {
      const rawMetrics = await bigQueryService.getAnalyticsMetrics(entity, filters);
      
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

  async getMonthlyTrends(entity: Entity, filters?: any): Promise<MonthlyTrend[]> {
    try {
      const rawTrends = await bigQueryService.getAnalyticsTrends(entity, filters);
      
      // Transform raw BigQuery data to match the expected schema  
      // Calculate unique customers properly for each month
      const monthlyTrendsWithUniqueCustomers = await Promise.all(
        rawTrends.map(async (trend) => {
          const uniqueCustomers = await this.getUniqueCustomersForMonth(entity, trend.month);
          return {
            month: trend.month,
            transactions: trend.transactions,
            revenue: trend.revenue,
            uniqueCustomers,
            avgTransaction: trend.transactions > 0 ? trend.revenue / trend.transactions : 0,
          };
        })
      );
      return monthlyTrendsWithUniqueCustomers;
    } catch (error) {
      console.error(`Failed to get analytics trends for ${entity}:`, error);
      // Return empty array if BigQuery fails
      return [];
    }
  }

  async getGeographicalData(entity: Entity, filters?: any): Promise<GeographicalData[]> {
    try {
      const rawGeoData = await bigQueryService.getGeographicalData(entity, filters);
      
      // Transform raw BigQuery data with proper unique customer calculation
      const geoDataWithUniqueCustomers = await Promise.all(
        rawGeoData.map(async (data) => {
          const uniqueCustomers = await this.getUniqueCustomersForLocation(entity, data.city, data.department);
          return {
            city: data.city,
            department: data.department,
            transactions: data.transactions,
            revenue: data.revenue,
            uniqueCustomers,
            avgTransaction: data.transactions > 0 ? data.revenue / data.transactions : 0,
            vendorCount: Math.max(1, Math.round(data.transactions / 1000)), // Better estimate
          };
        })
      );
      return geoDataWithUniqueCustomers;
    } catch (error) {
      console.error(`Failed to get geographical data for ${entity}:`, error);
      // Return empty array if BigQuery fails
      return [];
    }
  }

  async getPlanData(entity: Entity, filters?: any): Promise<any[]> {
    try {
      const rawPlanData = await bigQueryService.getPlanData(entity, filters);
      
      return rawPlanData.map(data => ({
        plan: data.plan,
        revenue: data.revenue,
        transactions: data.transactions,
        customers: data.customers,
        arpu: data.arpu
      }));
    } catch (error) {
      console.error(`Failed to get plan data for ${entity}:`, error);
      // Return empty array if BigQuery fails
      return [];
    }
  }

  private async getVendorCount(entity: string): Promise<number> {
    try {
      let query: string;
      if (entity === 'alez') {
        query = `SELECT COUNT(DISTINCT vendor) as count FROM \`looker-studio-htv.prepaid_alez.prepaid_consolidated\` WHERE status = 'Active'`;
      } else if (entity === 'retails') {
        query = `SELECT COUNT(DISTINCT sales_agent) as count FROM \`looker-studio-htv.IH_HTV_JPC.vw_Billing_Consolidated\` WHERE trans_type = 'Subscription' AND sales_agent IS NOT NULL AND sales_agent != ''`;
      } else {
        return 0;
      }
      const [rows] = await bigQueryService.query({ query, params: {} });
      return parseInt(rows[0]?.count) || 0;
    } catch (error) {
      console.error('Failed to get vendor count:', error);
      return 0;
    }
  }

  private async getServicePlanCount(entity: string): Promise<number> {
    try {
      let query: string;
      if (entity === 'alez') {
        query = `SELECT COUNT(DISTINCT service_plan) as count FROM \`looker-studio-htv.prepaid_alez.prepaid_consolidated\` WHERE status = 'Active'`;
      } else if (entity === 'retails') {
        query = `SELECT COUNT(DISTINCT transaction_description) as count FROM \`looker-studio-htv.IH_HTV_JPC.vw_Billing_Consolidated\` WHERE trans_type = 'Subscription' AND transaction_description IS NOT NULL`;
      } else {
        return 0;
      }
      const [rows] = await bigQueryService.query({ query, params: {} });
      return parseInt(rows[0]?.count) || 0;
    } catch (error) {
      console.error('Failed to get service plan count:', error);
      return 0;
    }
  }

  private async getCityCount(entity: string): Promise<number> {
    try {
      let query: string;
      if (entity === 'alez') {
        query = `SELECT COUNT(DISTINCT city) as count FROM \`looker-studio-htv.prepaid_alez.prepaid_consolidated\` WHERE status = 'Active'`;
      } else if (entity === 'retails') {
        query = `SELECT COUNT(DISTINCT city) as count FROM \`looker-studio-htv.IH_HTV_JPC.vw_Billing_Consolidated\` WHERE trans_type = 'Subscription' AND city IS NOT NULL AND city != ''`;
      } else {
        return 0;
      }
      const [rows] = await bigQueryService.query({ query, params: {} });
      return parseInt(rows[0]?.count) || 0;
    } catch (error) {
      console.error('Failed to get city count:', error);
      return 0;
    }
  }

  private async getDepartmentCount(entity: string): Promise<number> {
    try {
      let query: string;
      if (entity === 'alez') {
        query = `SELECT COUNT(DISTINCT departement) as count FROM \`looker-studio-htv.prepaid_alez.prepaid_consolidated\` WHERE status = 'Active'`;
      } else if (entity === 'retails') {
        query = `SELECT COUNT(DISTINCT department) as count FROM \`looker-studio-htv.IH_HTV_JPC.vw_Billing_Consolidated\` WHERE trans_type = 'Subscription' AND department IS NOT NULL AND department != ''`;
      } else {
        return 0;
      }
      const [rows] = await bigQueryService.query({ query, params: {} });
      return parseInt(rows[0]?.count) || 0;
    } catch (error) {
      console.error('Failed to get department count:', error);
      return 0;
    }
  }

  private async getUniqueCustomersForMonth(entity: string, month: string): Promise<number> {
    try {
      let query: string;
      if (entity === 'alez') {
        query = `
          SELECT COUNT(DISTINCT account_id) as count
          FROM \`looker-studio-htv.prepaid_alez.prepaid_consolidated\`
          WHERE status = 'Active' 
            AND FORMAT_DATE('%Y-%m', DATE(sold_date)) = @month
        `;
      } else if (entity === 'retails') {
        query = `
          SELECT COUNT(DISTINCT account_id) as count
          FROM \`looker-studio-htv.IH_HTV_JPC.vw_Billing_Consolidated\`
          WHERE trans_type = 'Subscription'
            AND FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(CHARGED_TIME)) = @month
        `;
      } else {
        return 0;
      }
      const [rows] = await bigQueryService.query({ query, params: { month } });
      return parseInt(rows[0]?.count) || 0;
    } catch (error) {
      console.error('Failed to get unique customers for month:', error);
      return 0;
    }
  }

  private async getUniqueCustomersForLocation(entity: string, city: string, department: string): Promise<number> {
    if (!city && !department) return 0;
    try {
      let query: string;
      const params: Record<string, string> = {};
      if (entity === 'alez') {
        const conditions = ["status = 'Active'"];
        if (city) { conditions.push("city = @city"); params.city = city; }
        if (department) { conditions.push("departement = @department"); params.department = department; }
        query = `
          SELECT COUNT(DISTINCT account_id) as count
          FROM \`looker-studio-htv.prepaid_alez.prepaid_consolidated\`
          WHERE ${conditions.join(' AND ')}
        `;
      } else if (entity === 'retails') {
        const conditions = ["trans_type = 'Subscription'"];
        if (city) { conditions.push("city = @city"); params.city = city; }
        if (department) { conditions.push("department = @department"); params.department = department; }
        query = `
          SELECT COUNT(DISTINCT account_id) as count
          FROM \`looker-studio-htv.IH_HTV_JPC.vw_Billing_Consolidated\`
          WHERE ${conditions.join(' AND ')}
        `;
      } else {
        return 0;
      }
      const [rows] = await bigQueryService.query({ query, params });
      return parseInt(rows[0]?.count) || 0;
    } catch (error) {
      console.error('Failed to get unique customers for location:', error);
      return 0;
    }
  }

  async getCityTrends(entity: Entity): Promise<any[]> {
    try {
      const rawData = await bigQueryService.getCityTrends(entity);
      return rawData;
    } catch (error) {
      console.error(`Failed to get city trends for ${entity}:`, error);
      return [];
    }
  }

  async getDepartmentTrends(entity: Entity, filters?: any): Promise<any[]> {
    try {
      const rawData = await bigQueryService.getDepartmentTrends(entity, filters);
      return rawData;
    } catch (error) {
      console.error(`Failed to get department trends for ${entity}:`, error);
      return [];
    }
  }

  async getRegionTrends(entity: Entity, filters?: any): Promise<any[]> {
    try {
      const rawData = await bigQueryService.getRegionTrends(entity, filters);
      return rawData;
    } catch (error) {
      console.error(`Failed to get region trends for ${entity}:`, error);
      return [];
    }
  }

  async validateBigQueryAdmin(username: string, password: string): Promise<boolean> {
    const DASHBOARD_USERNAME = process.env.DASHBOARD_USERNAME;
    const DASHBOARD_PASSWORD = process.env.DASHBOARD_PASSWORD;
    
    if (!DASHBOARD_USERNAME || !DASHBOARD_PASSWORD) {
      console.error('DASHBOARD_USERNAME and DASHBOARD_PASSWORD must be set');
      return false;
    }
    
    return username === DASHBOARD_USERNAME && password === DASHBOARD_PASSWORD;
  }
}