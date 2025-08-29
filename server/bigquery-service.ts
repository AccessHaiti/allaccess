import { BigQuery } from '@google-cloud/bigquery';

export class BigQueryService {
  private bigquery: BigQuery | null = null;
  private projectId: string;
  
  constructor() {
    this.projectId = process.env.GOOGLE_CLOUD_PROJECT_ID || 'looker-studio-htv';
  }

  private initializeBigQuery() {
    if (this.bigquery) return;
    
    // Parse the service account credentials from environment
    const credentials = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (!credentials) {
      throw new Error('GOOGLE_APPLICATION_CREDENTIALS environment variable is required');
    }
    
    let keyFile;
    try {
      keyFile = JSON.parse(credentials);
    } catch (error) {
      throw new Error('Invalid GOOGLE_APPLICATION_CREDENTIALS JSON format');
    }
    
    this.bigquery = new BigQuery({
      projectId: this.projectId,
      credentials: keyFile,
    });
  }

  async getAnalyticsMetrics(entity: string) {
    this.initializeBigQuery();
    
    const query = `
      SELECT 
        COUNT(*) as totalTransactions,
        SUM(amount_usd) as totalRevenue,
        COUNT(DISTINCT customer_id) as totalCustomers,
        AVG(amount_usd) as averageRevenuePerUser
      FROM \`${this.projectId}.htv_analytics.transactions\`
      WHERE entity = @entity
    `;

    const options = {
      query,
      params: { entity },
    };

    try {
      const [rows] = await this.bigquery!.query(options);
      if (rows.length === 0) {
        return {
          totalTransactions: 0,
          totalRevenue: 0,
          totalCustomers: 0,
          averageRevenuePerUser: 0
        };
      }
      
      const row = rows[0];
      return {
        totalTransactions: parseInt(row.totalTransactions),
        totalRevenue: parseFloat(row.totalRevenue),
        totalCustomers: parseInt(row.totalCustomers),
        averageRevenuePerUser: parseFloat(row.averageRevenuePerUser)
      };
    } catch (error) {
      console.error('BigQuery metrics query failed:', error);
      throw error;
    }
  }

  async getAnalyticsTrends(entity: string) {
    this.initializeBigQuery();
    
    const query = `
      SELECT 
        FORMAT_DATE('%Y-%m', transaction_date) as month,
        SUM(amount_usd) as revenue,
        COUNT(*) as transactions
      FROM \`${this.projectId}.htv_analytics.transactions\`
      WHERE entity = @entity
      GROUP BY month
      ORDER BY month ASC
    `;

    const options = {
      query,
      params: { entity },
    };

    try {
      const [rows] = await this.bigquery!.query(options);
      return rows.map(row => ({
        month: row.month,
        revenue: parseFloat(row.revenue),
        transactions: parseInt(row.transactions)
      }));
    } catch (error) {
      console.error('BigQuery trends query failed:', error);
      throw error;
    }
  }

  async getGeographicalData(entity: string) {
    this.initializeBigQuery();
    
    const query = `
      SELECT 
        city,
        department,
        SUM(amount_usd) as revenue,
        COUNT(*) as transactions
      FROM \`${this.projectId}.htv_analytics.transactions\`
      WHERE entity = @entity
      GROUP BY city, department
      ORDER BY revenue DESC
    `;

    const options = {
      query,
      params: { entity },
    };

    try {
      const [rows] = await this.bigquery!.query(options);
      return rows.map(row => ({
        city: row.city,
        department: row.department,
        revenue: parseFloat(row.revenue),
        transactions: parseInt(row.transactions)
      }));
    } catch (error) {
      console.error('BigQuery geographical query failed:', error);
      throw error;
    }
  }

  async testConnection() {
    try {
      this.initializeBigQuery();
      const query = `SELECT 1 as test_value`;
      const [rows] = await this.bigquery!.query(query);
      return rows.length > 0;
    } catch (error) {
      console.error('BigQuery connection test failed:', error);
      return false;
    }
  }
}

export const bigQueryService = new BigQueryService();