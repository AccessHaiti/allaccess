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
    const credentials = process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
    if (!credentials) {
      throw new Error('GOOGLE_APPLICATION_CREDENTIALS or GOOGLE_APPLICATION_CREDENTIALS_JSON environment variable is required');
    }
    
    let keyFile;
    try {
      // Try to parse as JSON first
      keyFile = JSON.parse(credentials);
    } catch (error) {
      try {
        // If that fails, try to decode base64 first
        const decoded = Buffer.from(credentials, 'base64').toString('utf-8');
        keyFile = JSON.parse(decoded);
      } catch (error2) {
        try {
          // Try to clean up and parse again
          const cleaned = credentials.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
          keyFile = JSON.parse(cleaned);
        } catch (error3) {
          console.error('BigQuery credentials parsing failed:', error);
          console.error('Credentials length:', credentials.length);
          console.error('First 100 chars:', credentials.substring(0, 100));
          throw new Error('Invalid GOOGLE_APPLICATION_CREDENTIALS JSON format - please provide complete service account key');
        }
      }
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

  async listDatasets() {
    try {
      this.initializeBigQuery();
      const [datasets] = await this.bigquery!.getDatasets();
      return datasets.map(dataset => ({
        id: dataset.id,
        metadata: dataset.metadata
      }));
    } catch (error) {
      console.error('Failed to list datasets:', error);
      throw error;
    }
  }

  async listTables(datasetId: string) {
    try {
      this.initializeBigQuery();
      const dataset = this.bigquery!.dataset(datasetId);
      const [tables] = await dataset.getTables();
      return tables.map(table => ({
        id: table.id,
        metadata: table.metadata
      }));
    } catch (error) {
      console.error(`Failed to list tables in dataset ${datasetId}:`, error);
      throw error;
    }
  }

  async getTableSchema(datasetId: string, tableId: string) {
    try {
      this.initializeBigQuery();
      const table = this.bigquery!.dataset(datasetId).table(tableId);
      const [metadata] = await table.getMetadata();
      return {
        schema: metadata.schema,
        numRows: metadata.numRows,
        creationTime: metadata.creationTime,
        lastModifiedTime: metadata.lastModifiedTime
      };
    } catch (error) {
      console.error(`Failed to get schema for ${datasetId}.${tableId}:`, error);
      throw error;
    }
  }

  async previewTable(datasetId: string, tableId: string, limit = 10) {
    try {
      this.initializeBigQuery();
      const query = `SELECT * FROM \`${datasetId}.${tableId}\` LIMIT ${limit}`;
      const [rows] = await this.bigquery!.query(query);
      return rows;
    } catch (error) {
      console.error(`Failed to preview table ${datasetId}.${tableId}:`, error);
      throw error;
    }
  }
}

export const bigQueryService = new BigQueryService();