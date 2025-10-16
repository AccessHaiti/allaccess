import { BigQuery } from '@google-cloud/bigquery';

export class BigQueryService {
  private bigquery: BigQuery | null = null;
  private projectId: string;
  
  constructor() {
    // Use the project ID from the credentials JSON, fallback to env var
    this.projectId = 'looker-studio-htv';
  }

  private initializeBigQuery() {
    if (this.bigquery) return;
    
    // Parse the service account credentials from environment (prioritize JSON version)
    const credentials = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (!credentials) {
      throw new Error('GOOGLE_APPLICATION_CREDENTIALS or GOOGLE_APPLICATION_CREDENTIALS_JSON environment variable is required');
    }
    
    let keyFile;
    
    // Credentials parsing (security: removed debug logs)
    
    try {
      // Try parsing as raw JSON first (Replit secrets should be valid JSON)
      keyFile = JSON.parse(credentials);
      console.log('✅ Debug - Raw JSON parsing successful!');
    } catch (error: any) {
      console.log('❌ Debug - Raw JSON parse failed:', error.message);
      try {
        // If that fails, try to decode base64 first
        const decoded = Buffer.from(credentials, 'base64').toString('utf-8');
        keyFile = JSON.parse(decoded);
        console.log('✅ Debug - Base64 decode + JSON parsing successful!');
      } catch (error2: any) {
        console.log('❌ Debug - Base64 decode failed:', error2.message);
        try {
          // Clean up the credentials string (remove extra whitespace formatting from Replit)
          const cleanedCredentials = credentials.trim().replace(/\s+/g, ' ');
          console.log('🔍 Debug - Cleaned credentials length:', cleanedCredentials.length);
          keyFile = JSON.parse(cleanedCredentials);
          console.log('✅ Debug - Cleaned JSON parsing successful!');
        } catch (error3: any) {
          console.error('❌ Debug - All parsing methods failed');
          console.error('Final error:', error3.message);
          throw new Error('Invalid GOOGLE_APPLICATION_CREDENTIALS JSON format - please provide complete service account key');
        }
      }
    }
    
    this.bigquery = new BigQuery({
      projectId: this.projectId,
      credentials: keyFile,
    });
  }

  async getAnalyticsMetrics(entity: string, filters: any = {}) {
    this.initializeBigQuery();
    
    let query: string;
    let params: any = {};
    
    // Use real data based on entity
    if (entity === 'alez') {
      let whereConditions = ["status = 'Active'"];
      
      // Add filter conditions
      if (filters.vendeur) {
        whereConditions.push(`sold_by = '${filters.vendeur}'`);
      }
      if (filters.plan) {
        whereConditions.push(`service_plan = '${filters.plan}'`);
      }
      if (filters.departement) {
        whereConditions.push(`department = '${filters.departement}'`);
      }
      if (filters.ville) {
        whereConditions.push(`city = '${filters.ville}'`);
      }
      
      query = `
        SELECT 
          COUNT(*) as totalTransactions,
          SUM(total) as totalRevenue,
          COUNT(DISTINCT account_id) as totalCustomers,
          AVG(total) as averageRevenuePerUser
        FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
        WHERE ${whereConditions.join(' AND ')}
      `;
    } else if (entity === 'retails') {
      let whereConditions = ["TRUE"]; // Base condition for retails
      
      // Add filter conditions for retails
      if (filters.vendeur) {
        whereConditions.push(`salesperson = '${filters.vendeur}'`);
      }
      if (filters.departement) {
        whereConditions.push(`department = '${filters.departement}'`);
      }
      if (filters.ville) {
        whereConditions.push(`city = '${filters.ville}'`);
      }
      
      query = `
        SELECT 
          COUNT(*) as totalTransactions,
          SUM(amount) as totalRevenue,
          COUNT(DISTINCT name) as totalCustomers,
          AVG(amount) as averageRevenuePerUser
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE ${whereConditions.join(' AND ')}
      `;
    } else {
      // For other entities, return empty query for now
      return {
        totalTransactions: 0,
        totalRevenue: 0,
        totalCustomers: 0,
        averageRevenuePerUser: 0
      };
    }

    const options = {
      query,
      params,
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

  async getAnalyticsTrends(entity: string, filters: any = {}) {
    this.initializeBigQuery();
    
    let query: string;
    
    if (entity === 'alez') {
      let whereConditions = ["status = 'Active'"];
      
      // Add filter conditions
      if (filters.vendeur) {
        whereConditions.push(`sold_by = '${filters.vendeur}'`);
      }
      if (filters.plan) {
        whereConditions.push(`service_plan = '${filters.plan}'`);
      }
      if (filters.departement) {
        whereConditions.push(`department = '${filters.departement}'`);
      }
      if (filters.ville) {
        whereConditions.push(`city = '${filters.ville}'`);
      }
      
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', DATE(sold_date)) as month,
          SUM(total) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_id) as customers
        FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY month
        ORDER BY month ASC
      `;
    } else if (entity === 'retails') {
      let whereConditions = ["TRUE"];
      
      // Add filter conditions for retails
      if (filters.vendeur) {
        whereConditions.push(`salesperson = '${filters.vendeur}'`);
      }
      if (filters.departement) {
        whereConditions.push(`department = '${filters.departement}'`);
      }
      if (filters.ville) {
        whereConditions.push(`city = '${filters.ville}'`);
      }
      
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', DATE(close_date.value)) as month,
          SUM(amount) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_name) as customers
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY month
        ORDER BY month ASC
      `;
    } else {
      return [];
    }

    const options = {
      query,
      params: { entity },
    };

    try {
      const [rows] = await this.bigquery!.query(options);
      return rows.map(row => ({
        month: row.month,
        revenue: parseFloat(row.revenue),
        transactions: parseInt(row.transactions),
        customers: parseInt(row.customers)
      }));
    } catch (error) {
      console.error('BigQuery trends query failed:', error);
      throw error;
    }
  }

  async getNewCustomerTrends(entity: string, filters: any = {}) {
    this.initializeBigQuery();
    
    let query: string;
    
    if (entity === 'alez') {
      let whereConditions = ["status = 'Active'"];
      
      // Add filter conditions for sales_alez table  
      if (filters.vendeur) {
        whereConditions.push(`sold_by = '${filters.vendeur}'`);
      }
      if (filters.plan) {
        whereConditions.push(`service_plan = '${filters.plan}'`);
      }
      if (filters.departement) {
        whereConditions.push(`department = '${filters.departement}'`);
      }
      if (filters.ville) {
        whereConditions.push(`city = '${filters.ville}'`);
      }
      
      // Use sales_alez table for new sales data
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', DATE(sold_date)) as month,
          COUNT(DISTINCT account_id) as newCustomers,
          COUNT(*) as newTransactions,
          SUM(plan_value) as newCustomerRevenue,
          ROUND(COUNT(DISTINCT account_id) * 100.0 / (
            SELECT COUNT(DISTINCT account_id) 
            FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\` 
            WHERE status = 'Active'
          ), 1) as percentageOfTotal
        FROM \`${this.projectId}.prepaid_alez.sales_alez\`
        WHERE 1=1
        ${whereConditions.length > 0 ? 'AND ' + whereConditions.join(' AND ') : ''}
        GROUP BY month
        ORDER BY month ASC
      `;
    } else if (entity === 'retails') {
      let whereConditions = ["TRUE"];
      
      // Add filter conditions for retails
      if (filters.vendeur) {
        whereConditions.push(`salesperson = '${filters.vendeur}'`);
      }
      if (filters.departement) {
        whereConditions.push(`department = '${filters.departement}'`);
      }
      if (filters.ville) {
        whereConditions.push(`city = '${filters.ville}'`);
      }
      
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', DATE(close_date.value)) as month,
          COUNT(DISTINCT account_name) as newCustomers,
          COUNT(*) as newTransactions,
          SUM(amount) as newCustomerRevenue,
          ROUND(COUNT(DISTINCT account_name) * 100.0 / (
            SELECT COUNT(DISTINCT account_name) 
            FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
          ), 1) as percentageOfTotal
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY month
        ORDER BY month ASC
      `;
    } else {
      return [];
    }

    const options = {
      query,
      params: {},
    };

    try {
      const [rows] = await this.bigquery!.query(options);
      return rows.map(row => ({
        month: row.month,
        newCustomers: parseInt(row.newCustomers),
        newTransactions: parseInt(row.newTransactions),
        newCustomerRevenue: parseFloat(row.newCustomerRevenue),
        percentageOfTotal: parseFloat(row.percentageOfTotal)
      }));
    } catch (error) {
      console.error('BigQuery new customer trends query failed:', error);
      throw error;
    }
  }

  async getGeographicalData(entity: string) {
    this.initializeBigQuery();
    
    let query: string;
    
    if (entity === 'alez') {
      query = `
        SELECT 
          city,
          departement as department,
          SUM(total) as revenue,
          COUNT(*) as transactions
        FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
        WHERE status = 'Active'
        GROUP BY city, departement
        ORDER BY revenue DESC
      `;
    } else if (entity === 'retails') {
      query = `
        SELECT 
          city,
          department,
          SUM(amount) as revenue,
          COUNT(*) as transactions
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        GROUP BY city, department
        ORDER BY revenue DESC
      `;
    } else {
      return [];
    }

    const options = {
      query,
      params: {},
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

  async getPlanData(entity: string) {
    this.initializeBigQuery();
    
    let query: string;
    
    if (entity === 'alez') {
      query = `
        SELECT 
          service_plan as plan,
          SUM(total) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_id) as customers,
          AVG(total) as arpu
        FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
        WHERE status = 'Active'
          AND service_plan IS NOT NULL 
          AND service_plan != ''
        GROUP BY service_plan
        ORDER BY revenue DESC
      `;
    } else if (entity === 'retails') {
      query = `
        SELECT 
          product_category as plan,
          SUM(amount) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_name) as customers,
          AVG(amount) as arpu
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE product_category IS NOT NULL 
          AND product_category != ''
        GROUP BY product_category
        ORDER BY revenue DESC
      `;
    } else {
      return [];
    }

    const options = {
      query,
      params: {},
    };

    try {
      const [rows] = await this.bigquery!.query(options);
      return rows.map(row => ({
        plan: row.plan,
        revenue: parseFloat(row.revenue),
        transactions: parseInt(row.transactions),
        customers: parseInt(row.customers),
        arpu: parseFloat(row.arpu)
      }));
    } catch (error) {
      console.error('BigQuery plan data query failed:', error);
      throw error;
    }
  }

  async getCityTrends(entity: string) {
    this.initializeBigQuery();
    
    let query: string;
    
    if (entity === 'alez') {
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', DATE(sold_date)) as month,
          city,
          departement as department,
          SUM(total) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_id) as customers
        FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
        WHERE status = 'Active'
        GROUP BY month, city, departement
        ORDER BY month ASC, revenue DESC
      `;
    } else if (entity === 'retails') {
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', DATE(close_date.value)) as month,
          city,
          department,
          SUM(amount) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_name) as customers
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        GROUP BY month, city, department
        ORDER BY month ASC, revenue DESC
      `;
    } else {
      return [];
    }

    const options = {
      query,
      params: {},
    };

    try {
      const [rows] = await this.bigquery!.query(options);
      return rows.map(row => ({
        month: row.month,
        city: row.city,
        department: row.department,
        revenue: parseFloat(row.revenue),
        transactions: parseInt(row.transactions),
        customers: parseInt(row.customers)
      }));
    } catch (error) {
      console.error('BigQuery city trends query failed:', error);
      throw error;
    }
  }

  async getDepartmentTrends(entity: string) {
    this.initializeBigQuery();
    
    let query: string;
    
    if (entity === 'alez') {
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', DATE(sold_date)) as month,
          departement as department,
          SUM(total) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_id) as customers
        FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
        WHERE status = 'Active'
        GROUP BY month, departement
        ORDER BY month ASC, revenue DESC
      `;
    } else if (entity === 'retails') {
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', DATE(close_date.value)) as month,
          department,
          SUM(amount) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_name) as customers
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        GROUP BY month, department
        ORDER BY month ASC, revenue DESC
      `;
    } else {
      return [];
    }

    const options = {
      query,
      params: {},
    };

    try {
      const [rows] = await this.bigquery!.query(options);
      return rows.map(row => ({
        month: row.month,
        department: row.department,
        revenue: parseFloat(row.revenue),
        transactions: parseInt(row.transactions),
        customers: parseInt(row.customers)
      }));
    } catch (error) {
      console.error('BigQuery department trends query failed:', error);
      throw error;
    }
  }

  async getRegionTrends(entity: string) {
    this.initializeBigQuery();
    
    let query: string;
    
    if (entity === 'alez') {
      // First get city trends then we'll group them by region in the frontend
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', DATE(sold_date)) as month,
          city,
          departement as department,
          SUM(total) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_id) as customers
        FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
        WHERE status = 'Active'
        GROUP BY month, city, departement
        ORDER BY month ASC, revenue DESC
      `;
    } else if (entity === 'retails') {
      // First get city trends then we'll group them by region in the frontend
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', DATE(close_date.value)) as month,
          city,
          department,
          SUM(amount) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_name) as customers
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        GROUP BY month, city, department
        ORDER BY month ASC, revenue DESC
      `;
    } else {
      return [];
    }

    const options = {
      query,
      params: {},
    };

    try {
      const [rows] = await this.bigquery!.query(options);
      return rows.map(row => ({
        month: row.month,
        city: row.city,
        department: row.department,
        revenue: parseFloat(row.revenue),
        transactions: parseInt(row.transactions),
        customers: parseInt(row.customers)
      }));
    } catch (error) {
      console.error('BigQuery region trends query failed:', error);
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

  async query(options: { query: string; params: any }) {
    this.initializeBigQuery();
    return await this.bigquery!.query(options);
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

  async getNewSalesMetrics(entity: string, filters: any = {}) {
    this.initializeBigQuery();
    
    if (entity !== 'alez') {
      return {
        totalNewCustomers: 0,
        totalNewSalesRevenue: 0,
        percentageOfTotalCustomers: 0,
        avgRevenuePerNewCustomer: 0
      };
    }

    try {
      let whereConditions = ["status = 'Active'"];
      
      // Add filter conditions for sales_alez table
      if (filters.vendeur) {
        whereConditions.push(`sold_by = '${filters.vendeur}'`);
      }
      if (filters.plan) {
        whereConditions.push(`service_plan = '${filters.plan}'`);
      }
      if (filters.departement) {
        whereConditions.push(`department = '${filters.departement}'`);
      }
      if (filters.ville) {
        whereConditions.push(`city = '${filters.ville}'`);
      }

      const query = `
        WITH new_sales_summary AS (
          SELECT 
            COUNT(DISTINCT account_id) as totalNewCustomers,
            SUM(plan_value) as totalNewSalesRevenue,
            COUNT(*) as totalNewTransactions
          FROM \`${this.projectId}.prepaid_alez.sales_alez\`
          WHERE 1=1
          ${whereConditions.length > 0 ? 'AND ' + whereConditions.join(' AND ') : ''}
        ),
        total_customers AS (
          SELECT COUNT(DISTINCT account_id) as totalCustomers
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE status = 'Active'
        )
        SELECT 
          nss.totalNewCustomers,
          nss.totalNewSalesRevenue,
          nss.totalNewTransactions,
          ROUND(nss.totalNewCustomers * 100.0 / tc.totalCustomers, 1) as percentageOfTotalCustomers,
          CASE 
            WHEN nss.totalNewCustomers > 0 THEN nss.totalNewSalesRevenue / nss.totalNewCustomers
            ELSE 0
          END as avgRevenuePerNewCustomer
        FROM new_sales_summary nss
        CROSS JOIN total_customers tc
      `;

      const [rows] = await this.bigquery!.query({ query });
      
      if (rows.length === 0) {
        return {
          totalNewCustomers: 0,
          totalNewSalesRevenue: 0,
          percentageOfTotalCustomers: 0,
          avgRevenuePerNewCustomer: 0
        };
      }

      const row = rows[0];
      return {
        totalNewCustomers: parseInt(row.totalNewCustomers) || 0,
        totalNewSalesRevenue: parseFloat(row.totalNewSalesRevenue) || 0,
        percentageOfTotalCustomers: parseFloat(row.percentageOfTotalCustomers) || 0,
        avgRevenuePerNewCustomer: parseFloat(row.avgRevenuePerNewCustomer) || 0
      };
    } catch (error) {
      console.error('BigQuery new sales metrics query failed:', error);
      throw error;
    }
  }

  async getFilterOptions(entity: string) {
    this.initializeBigQuery();
    
    if (entity !== 'alez') {
      return {
        vendors: [],
        plans: []
      };
    }

    try {
      // Get vendors and plans from both tables for complete filter options
      const consolidatedQuery = `
        SELECT vendor, service_plan
        FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
        WHERE status = 'Active' 
          AND vendor IS NOT NULL 
        LIMIT 3000
      `;
      
      const salesQuery = `
        SELECT sold_by as vendor, service_plan
        FROM \`${this.projectId}.prepaid_alez.sales_alez\`
        WHERE status = 'Active' 
          AND sold_by IS NOT NULL 
        LIMIT 2000
      `;
      
      // Execute both queries in parallel
      const [consolidatedRows] = await this.bigquery!.query({ query: consolidatedQuery });
      const [salesRows] = await this.bigquery!.query({ query: salesQuery });
      
      // Combine results and extract unique values
      const allRows = [...consolidatedRows, ...salesRows];
      const vendors = Array.from(new Set(allRows.map((row: any) => row.vendor))).sort();
      const plans = Array.from(new Set(allRows.map((row: any) => row.service_plan || 'Plan Inconnu'))).filter(plan => plan && plan.trim()).sort();

      return {
        vendors,
        plans
      };
    } catch (error) {
      console.error('BigQuery filter options query failed:', error);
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

  async getMTDPerformance(entity: string, filters: any = {}) {
    this.initializeBigQuery();
    
    if (entity !== 'alez') {
      return {
        currentMTD: { transactions: 0, revenue: 0, customers: 0 },
        previousMTD: { transactions: 0, revenue: 0, customers: 0 }
      };
    }

    // Get current date info
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-based
    const currentDay = now.getDate();
    
    // Calculate previous month
    const previousDate = new Date(currentYear, currentMonth - 2, 1); // Go back 1 month
    const previousYear = previousDate.getFullYear();
    const previousMonth = previousDate.getMonth() + 1;
    
    let whereConditions = ["status = 'Active'"];
    
    // Add filter conditions
    if (filters.vendeur) {
      whereConditions.push(`sold_by = '${filters.vendeur}'`);
    }
    if (filters.plan) {
      whereConditions.push(`service_plan = '${filters.plan}'`);
    }
    if (filters.departement) {
      whereConditions.push(`department = '${filters.departement}'`);
    }
    if (filters.ville) {
      whereConditions.push(`city = '${filters.ville}'`);
    }

    // Query for current month MTD (1st to current day)
    const currentMTDQuery = `
      SELECT 
        COUNT(*) as transactions,
        SUM(total) as revenue,
        COUNT(DISTINCT account_id) as customers
      FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
      WHERE ${whereConditions.join(' AND ')}
        AND EXTRACT(YEAR FROM DATE(sold_date)) = ${currentYear}
        AND EXTRACT(MONTH FROM DATE(sold_date)) = ${currentMonth}
        AND EXTRACT(DAY FROM DATE(sold_date)) <= ${currentDay}
    `;

    // Query for previous month MTD (1st to same day of previous month)
    const previousMTDQuery = `
      SELECT 
        COUNT(*) as transactions,
        SUM(total) as revenue,
        COUNT(DISTINCT account_id) as customers
      FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
      WHERE ${whereConditions.join(' AND ')}
        AND EXTRACT(YEAR FROM DATE(sold_date)) = ${previousYear}
        AND EXTRACT(MONTH FROM DATE(sold_date)) = ${previousMonth}
        AND EXTRACT(DAY FROM DATE(sold_date)) <= ${currentDay}
    `;

    try {
      const [currentRows] = await this.bigquery!.query({ query: currentMTDQuery });
      const [previousRows] = await this.bigquery!.query({ query: previousMTDQuery });
      
      const currentMTD = currentRows[0] || { transactions: 0, revenue: 0, customers: 0 };
      const previousMTD = previousRows[0] || { transactions: 0, revenue: 0, customers: 0 };
      
      return {
        currentMTD: {
          transactions: parseInt(currentMTD.transactions) || 0,
          revenue: parseFloat(currentMTD.revenue) || 0,
          customers: parseInt(currentMTD.customers) || 0
        },
        previousMTD: {
          transactions: parseInt(previousMTD.transactions) || 0,
          revenue: parseFloat(previousMTD.revenue) || 0,
          customers: parseInt(previousMTD.customers) || 0
        },
        period: {
          currentPeriod: `${currentYear}-${currentMonth.toString().padStart(2, '0')}-01 to ${currentYear}-${currentMonth.toString().padStart(2, '0')}-${currentDay.toString().padStart(2, '0')}`,
          previousPeriod: `${previousYear}-${previousMonth.toString().padStart(2, '0')}-01 to ${previousYear}-${previousMonth.toString().padStart(2, '0')}-${currentDay.toString().padStart(2, '0')}`,
          dayOfMonth: currentDay
        }
      };
    } catch (error) {
      console.error('BigQuery MTD query failed:', error);
      throw error;
    }
  }

  // Sales To Date method for retails entity - MTD comparison
  async getSalesToDate(entity: string, filters: any = {}) {
    this.initializeBigQuery();
    
    if (entity !== 'retails') {
      return {
        services: [],
        totalRevenue: 0,
        totalSubscriptions: 0,
        totalRevenueTarget: 0,
        totalSubscriptionsTarget: 0
      };
    }

    // Get current date info for MTD comparison - limit to 10 days for consistent comparison
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-based
    const currentDay = Math.min(10, now.getDate()); // Limit to 10 days for consistent period comparison
    
    // Calculate previous month for comparison
    const previousDate = new Date(currentYear, currentMonth - 2, 1); // Go back 1 month
    const previousYear = previousDate.getFullYear();
    const previousMonth = previousDate.getMonth() + 1;

    // For MTD comparison, we'll use September 2025 vs August 2025 (real telecom data)
    // This compares current month against previous month using reliable service data  
    const targetCurrentYear = 2025;
    const targetCurrentMonth = 9; // September (current month)
    const targetPreviousYear = 2025;
    const targetPreviousMonth = 8; // August (previous month for comparison)

    try {
      // Query for current month MTD (1st September to current day) - using same logic as getSalesTargets
      const currentMTDQuery = `
        SELECT 
          product,
          SUM(total_price) as revenue,
          COUNT(DISTINCT account_name) as account_count,
          COUNT(*) as total_transactions
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE EXTRACT(YEAR FROM close_date) = ${targetCurrentYear}
          AND EXTRACT(MONTH FROM close_date) = ${targetCurrentMonth}
          AND EXTRACT(DAY FROM close_date) <= ${currentDay}
          AND product IS NOT NULL
          AND LOWER(product_category) = 'mrc'
        GROUP BY product
        ORDER BY revenue DESC
      `;

      // Query for previous month MTD (1st August to same day) - using same logic as getSalesTargets
      const previousMTDQuery = `
        SELECT 
          product,
          SUM(total_price) as revenue,
          COUNT(DISTINCT account_name) as account_count,
          COUNT(*) as total_transactions
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE EXTRACT(YEAR FROM close_date) = ${targetPreviousYear}
          AND EXTRACT(MONTH FROM close_date) = ${targetPreviousMonth}
          AND EXTRACT(DAY FROM close_date) <= ${currentDay}
          AND product IS NOT NULL
          AND LOWER(product_category) = 'mrc'
        GROUP BY product
        ORDER BY revenue DESC
      `;

      console.log(`Fetching Sales To Date MTD: Sept 1-${currentDay} vs Aug 1-${currentDay}`);
      const [currentRows] = await this.bigquery!.query({ query: currentMTDQuery });
      const [previousRows] = await this.bigquery!.query({ query: previousMTDQuery });

      // Service targets - including all services even if they have 0 sales
      const serviceTargets = {
        'LTE': { revenueTarget: 12000, accountTarget: 450 },
        'TV': { revenueTarget: 9000, accountTarget: 520 },
        'Air Fiber': { revenueTarget: 8000, accountTarget: 150 },
        'Fiber': { revenueTarget: 10000, accountTarget: 150 },
        'IP Fixe': { revenueTarget: 5000, accountTarget: 40 },
        'Voice Line': { revenueTarget: 6000, accountTarget: 40 }
      };

      console.log('September MTD raw data:', currentRows.slice(0, 5));
      console.log('August MTD raw data:', previousRows.slice(0, 5));

      // Process current month data - using raw product name for now
      const currentData = new Map();
      currentRows.forEach(row => {
        const product = row.product || 'Unknown';
        currentData.set(product, {
          revenue: parseFloat(row.revenue) || 0,
          accounts: parseInt(row.account_count) || 0,
          transactions: parseInt(row.total_transactions) || 0
        });
      });

      // Process previous month data - using raw product name for now
      const previousData = new Map();
      previousRows.forEach(row => {
        const product = row.product || 'Unknown';
        previousData.set(product, {
          revenue: parseFloat(row.revenue) || 0,
          accounts: parseInt(row.account_count) || 0,
          transactions: parseInt(row.total_transactions) || 0
        });
      });

      // Build services array with MTD comparison
      const services: any[] = [];
      let totalRevenue = 0;
      let totalSubscriptions = 0;

      Object.entries(serviceTargets).forEach(([product, targets]) => {
        const current = currentData.get(product) || { revenue: 0, accounts: 0, transactions: 0 };
        const previous = previousData.get(product) || { revenue: 0, accounts: 0, transactions: 0 };
        
        // Calculate growth percentage
        let growth = 0;
        if (previous.revenue > 0) {
          growth = Math.round(((current.revenue - previous.revenue) / previous.revenue) * 100);
        } else if (current.revenue > 0) {
          growth = 100; // New revenue this period
        }

        // Use previous month's actual results as "targets" for comparison instead of fictional targets
        const mtdRevenueTarget = previous.revenue;
        const mtdAccountTarget = previous.accounts;

        const service = {
          service: product,
          revenueActual: current.revenue,
          revenueTarget: mtdRevenueTarget,
          subscriptionsActual: current.accounts,
          subscriptionsTarget: mtdAccountTarget,
          revenuePercentage: mtdRevenueTarget > 0 ? (current.revenue / mtdRevenueTarget) * 100 : 0,
          subscriptionsPercentage: mtdAccountTarget > 0 ? (current.accounts / mtdAccountTarget) * 100 : 0,
          growth: growth
        };

        services.push(service);
        totalRevenue += current.revenue;
        totalSubscriptions += current.accounts;
      });

      // Calculate total targets from previous month actual results
      const totalRevenueTarget = previousRows.reduce((sum, row) => sum + (parseFloat(row.revenue) || 0), 0);
      const totalSubscriptionsTarget = previousRows.reduce((sum, row) => sum + (parseInt(row.account_count) || 0), 0);

      return {
        services,
        totalRevenue,
        totalSubscriptions,
        totalRevenueTarget,
        totalSubscriptionsTarget,
        period: {
          currentPeriod: `${targetCurrentYear}-${targetCurrentMonth.toString().padStart(2, '0')}-01 to ${targetCurrentYear}-${targetCurrentMonth.toString().padStart(2, '0')}-${currentDay.toString().padStart(2, '0')}`,
          previousPeriod: `${targetPreviousYear}-${targetPreviousMonth.toString().padStart(2, '0')}-01 to ${targetPreviousYear}-${targetPreviousMonth.toString().padStart(2, '0')}-${currentDay.toString().padStart(2, '0')}`,
          dayOfMonth: currentDay
        }
      };

    } catch (error) {
      console.error('BigQuery Sales To Date query failed:', error);
      throw error;
    }
  }

  // New method for Current Year Overview (2025)
  async getCurrentYearOverview(entity: string) {
    this.initializeBigQuery();
    
    if (entity !== 'retails') {
      return {
        totalServices: 0,
        totalSales: 0,
        totalAccounts: 0,
        arpu: 0,
        totalMRC: 0,
        totalOTC: 0
      };
    }

    try {
      const query = `
        SELECT 
          COUNT(*) as total_services,
          SUM(amount) as total_sales,
          COUNT(DISTINCT account_name) as total_accounts,
          SUM(CASE WHEN product_category = 'MRC' THEN amount ELSE 0 END) as total_mrc,
          SUM(CASE WHEN product_category = 'OTC' THEN amount ELSE 0 END) as total_otc
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE EXTRACT(YEAR FROM close_date) = 2025
      `;

      console.log('Fetching Current Year Overview (2025)...');
      const [rows] = await this.bigquery!.query({ query });
      
      if (rows.length === 0) {
        return {
          totalServices: 0,
          totalSales: 0,
          totalAccounts: 0,
          arpu: 0,
          totalMRC: 0,
          totalOTC: 0
        };
      }

      const data = rows[0];
      const totalSales = parseFloat(data.total_sales) || 0;
      const totalAccounts = parseInt(data.total_accounts) || 0;
      const arpu = totalAccounts > 0 ? totalSales / totalAccounts : 0;

      return {
        totalServices: parseInt(data.total_services) || 0,
        totalSales: totalSales,
        totalAccounts: totalAccounts,
        arpu: arpu,
        totalMRC: parseFloat(data.total_mrc) || 0,
        totalOTC: parseFloat(data.total_otc) || 0
      };
    } catch (error) {
      console.error('BigQuery Current Year Overview query failed:', error);
      return {
        totalServices: 0,
        totalSales: 0,
        totalAccounts: 0,
        arpu: 0,
        totalMRC: 0,
        totalOTC: 0
      };
    }
  }

  // New method for sales targets data
  async getSalesTargets(entity: string, filters: any = {}) {
    this.initializeBigQuery();
    
    if (entity !== 'retails') {
      return {
        services: [],
        totalRevenue: 0,
        totalSubscriptions: 0,
        totalRevenueTarget: 0,
        totalSubscriptionsTarget: 0
      };
    }

    try {
      // First, let's find the most recent month with data
      const dateRangeQuery = `
        SELECT 
          EXTRACT(YEAR FROM close_date) as year,
          EXTRACT(MONTH FROM close_date) as month,
          COUNT(*) as record_count
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE close_date IS NOT NULL
        GROUP BY year, month
        ORDER BY year DESC, month DESC
        LIMIT 5
      `;

      console.log('Finding most recent month with data...');
      const [dateRows] = await this.bigquery!.query({ query: dateRangeQuery });
      console.log('Recent months with data:', dateRows);

      // For Sales Targets, we specifically want August 2025 data to match user's requirements
      // TODO: Make this dynamic based on user selection or business logic
      let targetYear = 2025;
      let targetMonth = 8; // August 2025
      
      // Validate that August 2025 has data, otherwise use fallback logic
      const augustData = dateRows.find(row => row.year === 2025 && row.month === 8);
      if (!augustData || augustData.record_count < 100) {
        // Fallback: use month with most data if August not available
        if (dateRows.length > 0) {
          const validMonths = dateRows.filter(row => row.record_count >= 100);
          if (validMonths.length > 0) {
            const monthWithMostData = validMonths.reduce((max, current) => 
              current.record_count > max.record_count ? current : max
            );
            targetYear = monthWithMostData.year;
            targetMonth = monthWithMostData.month;
          }
        }
      }

      // First, let's investigate the data structure with a sample query
      const investigateQuery = `
        SELECT 
          product,
          product_category,
          type,
          amount,
          sales_price,
          total_price,
          account_name,
          close_date
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE EXTRACT(MONTH FROM close_date) = ${targetMonth}
          AND EXTRACT(YEAR FROM close_date) = ${targetYear}
          AND product IS NOT NULL
        LIMIT 20
      `;

      console.log('Investigating data structure...');
      const [sampleRows] = await this.bigquery!.query({ query: investigateQuery });
      console.log('Sample data rows:', JSON.stringify(sampleRows.slice(0, 3), null, 2));

      // Check what values exist in the type column
      const typeQuery = `
        SELECT 
          type,
          COUNT(*) as count
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE EXTRACT(MONTH FROM close_date) = ${targetMonth}
          AND EXTRACT(YEAR FROM close_date) = ${targetYear}
          AND type IS NOT NULL
        GROUP BY type
        ORDER BY count DESC
      `;

      console.log('Checking type column values...');
      const [typeRows] = await this.bigquery!.query({ query: typeQuery });
      console.log('Type column values:', typeRows);

      // Use dynamic date logic based on most recent month with data
      // All types, MRC category only, safe date range calculation
      
      // Build safe date range for the target month
      const startDate = `${targetYear}-${targetMonth.toString().padStart(2, '0')}-01`;
      // Calculate end date using DATE_ADD to avoid invalid dates like 2025-09-31
      const endDateQuery = `DATE_ADD('${startDate}', INTERVAL 1 MONTH)`;
      
      const query = `
        SELECT 
          product,
          SUM(total_price) as revenue,
          COUNT(DISTINCT account_name) as account_count,
          COUNT(*) as total_transactions
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE DATE(close_date) >= '${startDate}'
          AND DATE(close_date) < ${endDateQuery}
          AND product IS NOT NULL
          AND LOWER(product_category) = 'mrc'
        GROUP BY product
        ORDER BY revenue DESC
      `;

      console.log(`Fetching Sales Targets for month (${targetYear}-${targetMonth.toString().padStart(2, '0')})...`);
      const [rows] = await this.bigquery!.query({ query });
      
      // Define CORRECT business targets for each product service
      const categoryTargets: Record<string, { revenueTarget: number; accountTarget: number }> = {
        'TV': { revenueTarget: 9000, accountTarget: 520 },
        'LTE': { revenueTarget: 12000, accountTarget: 450 },
        'Air Fiber': { revenueTarget: 8000, accountTarget: 150 },
        'Fiber': { revenueTarget: 10000, accountTarget: 150 },
        'IP Fixe': { revenueTarget: 5000, accountTarget: 40 },
        'Voice Line': { revenueTarget: 6000, accountTarget: 40 }
      };

      // Create a map of actual data from BigQuery (ALL sales data)
      const dataMap = new Map();
      rows.forEach((row: any) => {
        const category = row.product;
        if (category) {
          dataMap.set(category, {
            revenue: parseFloat(row.revenue) || 0,
            accountCount: parseInt(row.account_count) || 0
          });
        }
      });

      console.log('All sales data by product:', rows);

      // Generate services array including all target categories with dual targets
      const services = Object.keys(categoryTargets).map(category => {
        const targets = categoryTargets[category];
        const data = dataMap.get(category) || { revenue: 0, accountCount: 0 };
        
        return {
          category,
          actualSales: data.revenue,
          revenueTarget: targets.revenueTarget,
          accountTarget: targets.accountTarget,
          revenuePercentage: targets.revenueTarget > 0 ? (data.revenue / targets.revenueTarget) * 100 : 0,
          accountPercentage: targets.accountTarget > 0 ? (data.accountCount / targets.accountTarget) * 100 : 0,
          salesCount: data.accountCount,
          // Legacy fields for backward compatibility
          target: targets.revenueTarget,
          percentage: targets.revenueTarget > 0 ? (data.revenue / targets.revenueTarget) * 100 : 0
        };
      }).sort((a, b) => b.actualSales - a.actualSales); // Sort by revenue descending

      return {
        services,
        totalRevenue: services.reduce((sum, s) => sum + s.actualSales, 0),
        totalSalesCount: services.reduce((sum, s) => sum + s.salesCount, 0),
        totalRevenueTarget: Object.values(categoryTargets).reduce((sum, t) => sum + t.revenueTarget, 0),
        totalAccountTarget: Object.values(categoryTargets).reduce((sum, t) => sum + t.accountTarget, 0),
        // Legacy field for backward compatibility
        totalTarget: Object.values(categoryTargets).reduce((sum, t) => sum + t.revenueTarget, 0)
      };
    } catch (error) {
      console.error('BigQuery sales targets query failed:', error);
      return {
        services: [],
        totalRevenue: 0,
        totalSalesCount: 0,
        totalTarget: 0
      };
    }
  }

  // REMOVED: Duplicate getSalesToDate method that was grouping by 'name' instead of 'product'
  // This caused person names to appear instead of telecom services
  // The correct implementation is at line 906

  // Revenue Analytics Methods for billing_consolidated table
  async getRevenueOverview(entity: string) {
    this.initializeBigQuery();
    
    if (entity !== 'revenue') {
      return {
        totalMRR: 0,
        totalSubscribers: 0,
        overallARPU: 0,
        totalChurnRate: 0,
        activeSubscriptions: 0,
        totalRevenue: 0
      };
    }

    try {
      const query = `
        WITH billing_with_fx AS (
          SELECT 
            bc.account_id,
            bc.status,
            CASE 
              WHEN bc.Brand = 'TH' THEN bc.subscriptions / fx.htg_per_usd
              ELSE bc.subscriptions
            END as subscriptions_usd
          FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\` bc
          LEFT JOIN \`${this.projectId}.billing_data_dataset.fx_rates_annual\` fx 
            ON EXTRACT(YEAR FROM bc.trans_date) = fx.year
          WHERE bc.trans_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 12 MONTH)
        ),
        monthly_metrics AS (
          SELECT 
            COUNT(DISTINCT account_id) as total_subscribers,
            SUM(subscriptions_usd) as total_billing,
            COUNT(DISTINCT CASE WHEN status = 'Active' THEN account_id END) as active_accounts
          FROM billing_with_fx
        )
        SELECT 
          total_subscribers,
          total_billing as total_revenue,
          active_accounts,
          CASE WHEN total_subscribers > 0 THEN total_billing / total_subscribers ELSE 0 END as arpu
        FROM monthly_metrics
      `;

      console.log('Fetching Revenue Overview...');
      const [rows] = await this.bigquery!.query({ query });
      
      if (rows.length === 0) {
        return {
          totalMRR: 0,
          totalSubscribers: 0,
          overallARPU: 0,
          totalChurnRate: 0,
          activeSubscriptions: 0,
          totalRevenue: 0
        };
      }

      const data = rows[0];
      return {
        totalMRR: parseFloat(data.total_revenue) || 0,
        totalSubscribers: parseInt(data.total_subscribers) || 0,
        overallARPU: parseFloat(data.arpu) || 0,
        totalChurnRate: 0, // Will be calculated in churn analysis
        activeSubscriptions: parseInt(data.active_accounts) || 0,
        totalRevenue: parseFloat(data.total_revenue) || 0
      };
    } catch (error) {
      console.error('BigQuery Revenue Overview query failed:', error);
      return {
        totalMRR: 0,
        totalSubscribers: 0,
        overallARPU: 0,
        totalChurnRate: 0,
        activeSubscriptions: 0,
        totalRevenue: 0
      };
    }
  }

  async getRevenueTrends(entity: string) {
    this.initializeBigQuery();
    
    if (entity !== 'revenue') {
      return [];
    }

    try {
      const query = `
        SELECT 
          FORMAT_DATE('%Y-%m', bc.trans_date) as month,
          bc.Brand,
          SUM(
            CASE 
              WHEN bc.Brand = 'TH' THEN bc.subscriptions / fx.htg_per_usd
              ELSE bc.subscriptions
            END
          ) as revenue,
          COUNT(DISTINCT bc.account_id) as subscribers,
          COUNT(*) as transactions
        FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\` bc
        LEFT JOIN \`${this.projectId}.billing_data_dataset.fx_rates_annual\` fx 
          ON EXTRACT(YEAR FROM bc.trans_date) = fx.year
        WHERE bc.trans_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 12 MONTH)
        GROUP BY month, bc.Brand
        ORDER BY month ASC, bc.Brand
      `;

      console.log('Fetching Revenue Trends...');
      const [rows] = await this.bigquery!.query({ query });
      
      return rows.map(row => ({
        month: row.month,
        brand: row.Brand,
        revenue: parseFloat(row.revenue) || 0,
        subscribers: parseInt(row.subscribers) || 0,
        transactions: parseInt(row.transactions) || 0
      }));
    } catch (error) {
      console.error('BigQuery Revenue Trends query failed:', error);
      return [];
    }
  }

  async getRevenueByEntity(entity: string) {
    this.initializeBigQuery();
    
    if (entity !== 'revenue') {
      return [];
    }

    try {
      const query = `
        SELECT 
          bc.Brand,
          bc.payment_type,
          bc.tariff,
          COUNT(DISTINCT bc.account_id) as subscribers,
          SUM(
            CASE 
              WHEN bc.Brand = 'TH' THEN bc.subscriptions / fx.htg_per_usd
              ELSE bc.subscriptions
            END
          ) as revenue,
          AVG(
            CASE 
              WHEN bc.Brand = 'TH' THEN bc.subscriptions / fx.htg_per_usd
              ELSE bc.subscriptions
            END
          ) as arpu
        FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\` bc
        LEFT JOIN \`${this.projectId}.billing_data_dataset.fx_rates_annual\` fx 
          ON EXTRACT(YEAR FROM bc.trans_date) = fx.year
        WHERE bc.trans_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 MONTH)
          AND bc.status = 'Active'
        GROUP BY bc.Brand, bc.payment_type, bc.tariff
        ORDER BY revenue DESC
      `;

      console.log('Fetching Revenue by Entity...');
      const [rows] = await this.bigquery!.query({ query });
      
      return rows.map(row => ({
        brand: row.Brand || 'Unknown',
        paymentType: row.payment_type || 'Unknown',
        tariff: row.tariff || 'Unknown',
        subscribers: parseInt(row.subscribers) || 0,
        revenue: parseFloat(row.revenue) || 0,
        arpu: parseFloat(row.arpu) || 0
      }));
    } catch (error) {
      console.error('BigQuery Revenue by Entity query failed:', error);
      return [];
    }
  }

  async getRevenueByService(entity: string) {
    this.initializeBigQuery();
    
    if (entity !== 'revenue') {
      return [];
    }

    try {
      const query = `
        SELECT 
          bc.trans_description as service,
          bc.Brand,
          COUNT(DISTINCT bc.account_id) as subscribers,
          SUM(
            CASE 
              WHEN bc.Brand = 'TH' THEN bc.subscriptions / fx.htg_per_usd
              ELSE bc.subscriptions
            END
          ) as revenue,
          AVG(
            CASE 
              WHEN bc.Brand = 'TH' THEN bc.subscriptions / fx.htg_per_usd
              ELSE bc.subscriptions
            END
          ) as arpu,
          COUNT(*) as transactions
        FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\` bc
        LEFT JOIN \`${this.projectId}.billing_data_dataset.fx_rates_annual\` fx 
          ON EXTRACT(YEAR FROM bc.trans_date) = fx.year
        WHERE bc.trans_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 MONTH)
          AND bc.status = 'Active'
        GROUP BY service, bc.Brand
        ORDER BY revenue DESC
        LIMIT 50
      `;

      console.log('Fetching Revenue by Service...');
      const [rows] = await this.bigquery!.query({ query });
      
      return rows.map(row => ({
        service: row.service || 'Unknown',
        brand: row.Brand || 'Unknown',
        subscribers: parseInt(row.subscribers) || 0,
        revenue: parseFloat(row.revenue) || 0,
        arpu: parseFloat(row.arpu) || 0,
        transactions: parseInt(row.transactions) || 0
      }));
    } catch (error) {
      console.error('BigQuery Revenue by Service query failed:', error);
      return [];
    }
  }

  async getYearOverYearComparison(entity: string) {
    this.initializeBigQuery();
    
    if (entity !== 'revenue') {
      return [];
    }

    try {
      const query = `
        WITH yearly_data AS (
          SELECT 
            EXTRACT(YEAR FROM bc.trans_date) as year,
            bc.Brand,
            COUNT(DISTINCT bc.account_id) as total_subscribers,
            COUNT(DISTINCT CASE WHEN bc.status = 'Active' THEN bc.account_id END) as active_subscribers,
            SUM(
              CASE 
                WHEN bc.Brand = 'TH' THEN bc.subscriptions / fx.htg_per_usd
                ELSE bc.subscriptions
              END
            ) as total_billing
          FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\` bc
          LEFT JOIN \`${this.projectId}.billing_data_dataset.fx_rates_annual\` fx 
            ON EXTRACT(YEAR FROM bc.trans_date) = fx.year
          WHERE EXTRACT(YEAR FROM bc.trans_date) >= 2020
          GROUP BY year, bc.Brand
        )
        SELECT 
          year,
          Brand,
          total_subscribers,
          active_subscribers,
          total_billing,
          CASE WHEN total_subscribers > 0 
            THEN total_billing / total_subscribers 
            ELSE 0 
          END as arpu
        FROM yearly_data
        ORDER BY year ASC, Brand
      `;

      console.log('Fetching Year-over-Year Comparison...');
      const [rows] = await this.bigquery!.query({ query });
      
      return rows.map(row => ({
        year: parseInt(row.year) || 0,
        brand: row.Brand || 'Unknown',
        totalSubscribers: parseInt(row.total_subscribers) || 0,
        activeSubscribers: parseInt(row.active_subscribers) || 0,
        totalBilling: parseFloat(row.total_billing) || 0,
        arpu: parseFloat(row.arpu) || 0
      }));
    } catch (error) {
      console.error('BigQuery Year-over-Year Comparison query failed:', error);
      return [];
    }
  }

  async exploreTransactionTypes(entity: string) {
    this.initializeBigQuery();
    
    if (entity !== 'revenue') {
      return [];
    }

    try {
      const query = `
        SELECT 
          trans_type,
          trans_description,
          payment_type,
          COUNT(*) as count,
          COUNT(DISTINCT account_id) as unique_accounts,
          SUM(subscriptions) as total_subscriptions,
          AVG(subscriptions) as avg_subscriptions
        FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\`
        WHERE trans_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 MONTH)
        GROUP BY trans_type, trans_description, payment_type
        ORDER BY total_subscriptions DESC
        LIMIT 100
      `;

      console.log('Exploring transaction types in billing_consolidated...');
      const [rows] = await this.bigquery!.query({ query });
      
      return rows.map(row => ({
        transType: row.trans_type || 'Unknown',
        transDescription: row.trans_description || 'Unknown',
        paymentType: row.payment_type || 'Unknown',
        count: parseInt(row.count) || 0,
        uniqueAccounts: parseInt(row.unique_accounts) || 0,
        totalSubscriptions: parseFloat(row.total_subscriptions) || 0,
        avgSubscriptions: parseFloat(row.avg_subscriptions) || 0
      }));
    } catch (error) {
      console.error('BigQuery Explore Transaction Types query failed:', error);
      return [];
    }
  }

  async getChurnAnalysis(entity: string) {
    this.initializeBigQuery();
    
    if (entity !== 'revenue') {
      return {
        overallChurnRate: 0,
        newCustomers: 0,
        lostCustomers: 0,
        activeCustomers: 0,
        previousMonthActive: 0,
        churnByBrand: [],
        monthlyChurnTrend: []
      };
    }

    try {
      // Calculate churn: customers who were active last month but not this month
      const churnQuery = `
        WITH previous_month AS (
          SELECT DISTINCT account_id
          FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\`
          WHERE DATE_TRUNC(trans_date, MONTH) = DATE_TRUNC(DATE_SUB(CURRENT_DATE(), INTERVAL 1 MONTH), MONTH)
            AND status = 'Active'
        ),
        current_month AS (
          SELECT DISTINCT account_id
          FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\`
          WHERE DATE_TRUNC(trans_date, MONTH) = DATE_TRUNC(CURRENT_DATE(), MONTH)
            AND status = 'Active'
        ),
        churned_customers AS (
          SELECT pm.account_id
          FROM previous_month pm
          LEFT JOIN current_month cm ON pm.account_id = cm.account_id
          WHERE cm.account_id IS NULL
        ),
        new_customers AS (
          SELECT cm.account_id
          FROM current_month cm
          LEFT JOIN previous_month pm ON cm.account_id = pm.account_id
          WHERE pm.account_id IS NULL
        )
        SELECT 
          (SELECT COUNT(*) FROM previous_month) as prev_month_active,
          (SELECT COUNT(*) FROM current_month) as curr_month_active,
          (SELECT COUNT(*) FROM churned_customers) as lost_customers,
          (SELECT COUNT(*) FROM new_customers) as new_customers,
          CASE 
            WHEN (SELECT COUNT(*) FROM previous_month) > 0 
            THEN ((SELECT COUNT(*) FROM churned_customers) * 100.0 / (SELECT COUNT(*) FROM previous_month))
            ELSE 0 
          END as churn_rate
      `;

      const [churnRows] = await this.bigquery!.query({ query: churnQuery });
      const churnData = churnRows.length > 0 ? churnRows[0] : null;

      // Churn by brand
      const brandChurnQuery = `
        WITH previous_month AS (
          SELECT DISTINCT Brand, account_id
          FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\`
          WHERE DATE_TRUNC(trans_date, MONTH) = DATE_TRUNC(DATE_SUB(CURRENT_DATE(), INTERVAL 1 MONTH), MONTH)
            AND status = 'Active'
        ),
        current_month AS (
          SELECT DISTINCT Brand, account_id
          FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\`
          WHERE DATE_TRUNC(trans_date, MONTH) = DATE_TRUNC(CURRENT_DATE(), MONTH)
            AND status = 'Active'
        ),
        brand_metrics AS (
          SELECT 
            pm.Brand,
            COUNT(DISTINCT pm.account_id) as prev_active,
            COUNT(DISTINCT cm.account_id) as curr_active,
            COUNT(DISTINCT CASE WHEN cm.account_id IS NULL THEN pm.account_id END) as churned
          FROM previous_month pm
          LEFT JOIN current_month cm ON pm.account_id = cm.account_id AND pm.Brand = cm.Brand
          GROUP BY pm.Brand
        )
        SELECT 
          Brand,
          prev_active,
          curr_active,
          churned,
          CASE WHEN prev_active > 0 
            THEN (churned * 100.0 / prev_active) 
            ELSE 0 
          END as churn_rate
        FROM brand_metrics
        ORDER BY churn_rate DESC
      `;

      const [brandRows] = await this.bigquery!.query({ query: brandChurnQuery });

      // Monthly churn trend (last 12 months)
      const trendQuery = `
        WITH monthly_data AS (
          SELECT 
            FORMAT_DATE('%Y-%m', trans_date) as month,
            DATE_TRUNC(trans_date, MONTH) as month_date,
            account_id,
            status
          FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\`
          WHERE trans_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 13 MONTH)
        ),
        monthly_active AS (
          SELECT 
            month,
            month_date,
            COUNT(DISTINCT account_id) as active_count
          FROM monthly_data
          WHERE status = 'Active'
          GROUP BY month, month_date
        ),
        churn_calc AS (
          SELECT 
            curr.month,
            curr.active_count as current_active,
            LAG(curr.active_count) OVER (ORDER BY curr.month_date) as prev_active,
            (LAG(curr.active_count) OVER (ORDER BY curr.month_date) - curr.active_count) as lost_customers,
            CASE 
              WHEN LAG(curr.active_count) OVER (ORDER BY curr.month_date) > 0
              THEN ((LAG(curr.active_count) OVER (ORDER BY curr.month_date) - curr.active_count) * 100.0 / LAG(curr.active_count) OVER (ORDER BY curr.month_date))
              ELSE 0
            END as churn_rate
          FROM monthly_active curr
        )
        SELECT * 
        FROM churn_calc
        WHERE prev_active IS NOT NULL
        ORDER BY month ASC
        LIMIT 12
      `;

      const [trendRows] = await this.bigquery!.query({ query: trendQuery });

      return {
        overallChurnRate: churnData ? parseFloat(churnData.churn_rate) || 0 : 0,
        newCustomers: churnData ? parseInt(churnData.new_customers) || 0 : 0,
        lostCustomers: churnData ? parseInt(churnData.lost_customers) || 0 : 0,
        activeCustomers: churnData ? parseInt(churnData.curr_month_active) || 0 : 0,
        previousMonthActive: churnData ? parseInt(churnData.prev_month_active) || 0 : 0,
        churnByBrand: brandRows.map(row => ({
          brand: row.Brand || 'Unknown',
          previousActive: parseInt(row.prev_active) || 0,
          currentActive: parseInt(row.curr_active) || 0,
          churned: parseInt(row.churned) || 0,
          churnRate: parseFloat(row.churn_rate) || 0
        })),
        monthlyChurnTrend: trendRows.map(row => ({
          month: row.month,
          currentActive: parseInt(row.current_active) || 0,
          previousActive: parseInt(row.prev_active) || 0,
          lostCustomers: parseInt(row.lost_customers) || 0,
          churnRate: parseFloat(row.churn_rate) || 0
        }))
      };
    } catch (error) {
      console.error('BigQuery Churn Analysis query failed:', error);
      return {
        overallChurnRate: 0,
        newCustomers: 0,
        lostCustomers: 0,
        activeCustomers: 0,
        previousMonthActive: 0,
        churnByBrand: [],
        monthlyChurnTrend: []
      };
    }
  }
}

export const bigQueryService = new BigQueryService();