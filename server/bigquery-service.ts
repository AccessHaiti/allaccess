import { BigQuery } from '@google-cloud/bigquery';

export class BigQueryService {
  private bigquery: BigQuery | null = null;
  private projectId: string;

  private static readonly HAITI_DEPT_CITY_MAP: Record<string, string[]> = {
    'Ouest': ['Carrefour', 'Champs-de-mars', 'Delmas 2000', 'Delmas 30', 'Fermathe 54', 'Lamentin 52 ( Carrefour )', 'Leogane', 'Petit-Goave', 'Route de Freres', 'Tabarre', 'Eagle Market', 'Krezi Cut', 'Mail and more', 'Mister Kleen', 'Obonprix83', 'Olympic Market', 'One Stop M arket', 'Panamericaine', 'Roi Des Rois Market\u00a0', 'Sky Super Market', 'Smart Tech Haiti', 'Star 2000', 'Stop N Go Market', 'HQ ( Base PV )', 'Bureau Central Hainet', 'Mobile Sales AH', 'Mobile Sales HN', 'Sales Events', 'PETACELL', 'TH PRICEBOOK USD', 'Télé Haiti HQ', 'Bonjean Market (Delmas)', 'Bonjean Market (Tabarre)', 'Belmart', 'Big Star Market', 'BESTDEAL', 'AH PRICEBOOK'],
    'Nord': ['Cap-Haitien AH', 'Cap-Haitien HN'],
    'Sud': ['Cayes'],
    'Artibonite': ['Gonaives', 'Saint-Marc', 'Bonjean Market (Saint Marc )'],
    'Centre': ['Hinche', 'Mirebalais'],
    'Sud-Est': ['Jacmel', 'Star Plus Market (Jacmel)'],
    'Grand\'Anse': ['Jeremie'],
    'Nippes': ['Miragoane'],
    'Nord-Ouest': ['Port-de-Paix AH'],
  };

  private getCitiesForDepartment(department: string): string[] {
    return BigQueryService.HAITI_DEPT_CITY_MAP[department] || [];
  }

  private getDepartmentForCity(city: string): string {
    for (const [dept, cities] of Object.entries(BigQueryService.HAITI_DEPT_CITY_MAP)) {
      if (cities.includes(city)) return dept;
    }
    return 'Autre';
  }

  private sanitize(value: string): string {
    return value.replace(/'/g, "\\'").replace(/;/g, '').replace(/--/g, '');
  }

  private static readonly RETAILS_REVENUE_COL = 'COALESCE(NULLIF(total_price, 0), amount)';

  private buildRetailsFilterConditions(filters: any, baseConditions: string[] = ["TRUE"]): string[] {
    const conditions = [...baseConditions];
    if (filters.vendeur) conditions.push(`opportunity_owner = '${this.sanitize(filters.vendeur)}'`);
    if (filters.plan) conditions.push(`product = '${this.sanitize(filters.plan)}'`);
    if (filters.departement) {
      const cities = this.getCitiesForDepartment(filters.departement);
      if (cities.length > 0) {
        const cityList = cities.map(c => `'${this.sanitize(c)}'`).join(', ');
        conditions.push(`pos IN (${cityList})`);
      } else {
        conditions.push(`pos = '${this.sanitize(filters.departement)}'`);
      }
    }
    if (filters.ville) conditions.push(`pos = '${this.sanitize(filters.ville)}'`);
    return conditions;
  }
  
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
      
      // Add date filter
      const dateFilter = this.getDateFilterCondition(filters.periode, 'DATE(sold_date)', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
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
      let whereConditions = this.buildRetailsFilterConditions(filters);
      
      const dateFilter = this.getDateFilterCondition(filters.periode, 'close_date', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }
      
      query = `
        SELECT 
          COUNT(*) as totalTransactions,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as totalRevenue,
          COUNT(DISTINCT account_name) as totalCustomers,
          AVG(${BigQueryService.RETAILS_REVENUE_COL}) as averageRevenuePerUser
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

  // Helper function to get date filter condition
  private getDateFilterCondition(periode: string, dateColumn: string, startDate?: string, endDate?: string): string {
    if (!periode || periode === 'All time') {
      return '';
    }
    
    const now = new Date();
    let condition = '';
    
    switch (periode) {
      case 'Today':
        condition = `${dateColumn} = CURRENT_DATE()`;
        break;
      case 'This week':
        condition = `${dateColumn} >= DATE_SUB(CURRENT_DATE(), INTERVAL EXTRACT(DAYOFWEEK FROM CURRENT_DATE()) - 1 DAY) AND ${dateColumn} <= CURRENT_DATE()`;
        break;
      case 'This month':
        condition = `${dateColumn} >= DATE_TRUNC(CURRENT_DATE(), MONTH) AND ${dateColumn} <= CURRENT_DATE()`;
        break;
      case 'This quarter':
        condition = `${dateColumn} >= DATE_TRUNC(CURRENT_DATE(), QUARTER) AND ${dateColumn} <= CURRENT_DATE()`;
        break;
      case 'This year':
        condition = `${dateColumn} >= DATE_TRUNC(CURRENT_DATE(), YEAR) AND ${dateColumn} <= CURRENT_DATE()`;
        break;
      case 'Custom':
        if (startDate && endDate) {
          condition = `${dateColumn} >= '${startDate}' AND ${dateColumn} <= '${endDate}'`;
        }
        break;
      default:
        condition = '';
    }
    
    return condition;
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
      
      // Add date filter
      const dateFilter = this.getDateFilterCondition(filters.periode, 'DATE(sold_date)', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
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
      let whereConditions = this.buildRetailsFilterConditions(filters);
      const dateFilter = this.getDateFilterCondition(filters.periode, 'close_date', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }
      
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', close_date) as month,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as revenue,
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
      
      // Add date filter
      const dateFilter = this.getDateFilterCondition(filters.periode, 'DATE(sold_date)', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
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
      let whereConditions = this.buildRetailsFilterConditions(filters);
      const dateFilter = this.getDateFilterCondition(filters.periode, 'close_date', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }
      
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', close_date) as month,
          COUNT(DISTINCT account_name) as newCustomers,
          COUNT(*) as newTransactions,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as newCustomerRevenue,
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

  async getGeographicalData(entity: string, filters: any = {}) {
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
        whereConditions.push(`departement = '${filters.departement}'`);
      }
      if (filters.ville) {
        whereConditions.push(`city = '${filters.ville}'`);
      }
      
      // Add date filter
      const dateFilter = this.getDateFilterCondition(filters.periode, 'DATE(sold_date)', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }
      
      query = `
        SELECT 
          city,
          departement as department,
          SUM(total) as revenue,
          COUNT(*) as transactions
        FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY city, departement
        ORDER BY revenue DESC
      `;
    } else if (entity === 'retails') {
      let whereConditions = this.buildRetailsFilterConditions(filters);
      const dateFilter = this.getDateFilterCondition(filters.periode, 'close_date', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }
      
      query = `
        SELECT 
          pos as city,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as revenue,
          COUNT(*) as transactions
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY pos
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
        department: this.getDepartmentForCity(row.city || ''),
        revenue: parseFloat(row.revenue),
        transactions: parseInt(row.transactions)
      }));
    } catch (error) {
      console.error('BigQuery geographical query failed:', error);
      throw error;
    }
  }

  async getPlanData(entity: string, filters: any = {}) {
    this.initializeBigQuery();
    
    let query: string;
    
    if (entity === 'alez') {
      let whereConditions = [
        "status = 'Active'",
        "service_plan IS NOT NULL",
        "service_plan != ''"
      ];
      
      // Add filter conditions
      if (filters.vendeur) {
        whereConditions.push(`sold_by = '${filters.vendeur}'`);
      }
      if (filters.plan) {
        whereConditions.push(`service_plan = '${filters.plan}'`);
      }
      if (filters.departement) {
        whereConditions.push(`departement = '${filters.departement}'`);
      }
      if (filters.ville) {
        whereConditions.push(`city = '${filters.ville}'`);
      }
      
      // Add date filter
      const dateFilter = this.getDateFilterCondition(filters.periode, 'DATE(sold_date)', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }
      
      query = `
        SELECT 
          service_plan as plan,
          SUM(total) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_id) as customers,
          AVG(total) as arpu
        FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY service_plan
        ORDER BY revenue DESC
      `;
    } else if (entity === 'retails') {
      let whereConditions = this.buildRetailsFilterConditions(filters, [
        "product_category IS NOT NULL",
        "product_category != ''"
      ]);
      const dateFilter = this.getDateFilterCondition(filters.periode, 'close_date', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }
      
      query = `
        SELECT 
          product_category as plan,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_name) as customers,
          AVG(${BigQueryService.RETAILS_REVENUE_COL}) as arpu
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE ${whereConditions.join(' AND ')}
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
          FORMAT_DATE('%Y-%m', close_date) as month,
          pos as city,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_name) as customers
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        GROUP BY month, pos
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
        department: entity === 'retails' ? this.getDepartmentForCity(row.city || '') : row.department,
        revenue: parseFloat(row.revenue),
        transactions: parseInt(row.transactions),
        customers: parseInt(row.customers)
      }));
    } catch (error) {
      console.error('BigQuery city trends query failed:', error);
      throw error;
    }
  }

  async getDepartmentTrends(entity: string, filters: any = {}) {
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
        whereConditions.push(`departement = '${filters.departement}'`);
      }
      if (filters.ville) {
        whereConditions.push(`city = '${filters.ville}'`);
      }
      
      // Add date filter
      const dateFilter = this.getDateFilterCondition(filters.periode, 'DATE(sold_date)', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }
      
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', DATE(sold_date)) as month,
          departement as department,
          SUM(total) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_id) as customers
        FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY month, departement
        ORDER BY month ASC, revenue DESC
      `;
    } else if (entity === 'retails') {
      let whereConditions = this.buildRetailsFilterConditions(filters);
      const dateFilter = this.getDateFilterCondition(filters.periode, 'close_date', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }
      
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', close_date) as month,
          pos as city,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_name) as customers
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY month, pos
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
        department: this.getDepartmentForCity(row.city || ''),
        revenue: parseFloat(row.revenue),
        transactions: parseInt(row.transactions),
        customers: parseInt(row.customers)
      }));
    } catch (error) {
      console.error('BigQuery department trends query failed:', error);
      throw error;
    }
  }

  async getRegionTrends(entity: string, filters: any = {}) {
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
        whereConditions.push(`departement = '${filters.departement}'`);
      }
      if (filters.ville) {
        whereConditions.push(`city = '${filters.ville}'`);
      }
      
      // Add date filter
      const dateFilter = this.getDateFilterCondition(filters.periode, 'DATE(sold_date)', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }
      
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
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY month, city, departement
        ORDER BY month ASC, revenue DESC
      `;
    } else if (entity === 'retails') {
      let whereConditions = this.buildRetailsFilterConditions(filters);
      const dateFilter = this.getDateFilterCondition(filters.periode, 'close_date', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }
      
      query = `
        SELECT 
          FORMAT_DATE('%Y-%m', close_date) as month,
          pos as city,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as revenue,
          COUNT(*) as transactions,
          COUNT(DISTINCT account_name) as customers
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY month, pos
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
        department: this.getDepartmentForCity(row.city || ''),
        revenue: parseFloat(row.revenue),
        transactions: parseInt(row.transactions),
        customers: parseInt(row.customers)
      }));
    } catch (error) {
      console.error('BigQuery region trends query failed:', error);
      throw error;
    }
  }

  async runRawQuery(query: string) {
    this.initializeBigQuery();
    return this.bigquery!.query({ query });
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
    
    if (entity === 'retails') {
      try {
        // Get filter options from sales_htv table for Retails
        const query = `
          SELECT DISTINCT 
            pos,
            brand,
            product,
            opportunity_owner
          FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
          WHERE close_date IS NOT NULL
          LIMIT 5000
        `;
        
        const [rows] = await this.bigquery!.query({ query });
        
        const cities = Array.from(new Set(rows.map((row: any) => row.pos).filter((v: any) => v && v.trim()))).sort();
        const departments = Object.keys(BigQueryService.HAITI_DEPT_CITY_MAP).sort();
        const products = Array.from(new Set(rows.map((row: any) => row.product).filter((v: any) => v && v.trim()))).sort();
        const salespeople = Array.from(new Set(rows.map((row: any) => row.opportunity_owner).filter((v: any) => v && v.trim()))).sort();
        
        return {
          vendors: salespeople,
          plans: products,
          cities,
          departments
        };
      } catch (error) {
        console.error('BigQuery filter options query failed for retails:', error);
        return {
          vendors: [],
          plans: [],
          cities: [],
          departments: []
        };
      }
    }
    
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

    // Get current date info for YoY MTD comparison
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-based
    const currentDay = now.getDate(); // Use actual current day for accurate YTD
    
    // Compare with same month last year (YoY comparison)
    const previousYear = currentYear - 1;
    const previousMonth = currentMonth; // Same month last year

    try {
      // Query for current month MTD (Jan 1 to current day this year)
      const currentMTDQuery = `
        SELECT 
          product,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as revenue,
          COUNT(DISTINCT account_name) as account_count,
          COUNT(*) as total_transactions
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE EXTRACT(YEAR FROM close_date) = ${currentYear}
          AND EXTRACT(MONTH FROM close_date) = ${currentMonth}
          AND EXTRACT(DAY FROM close_date) <= ${currentDay}
          AND product IS NOT NULL
          AND LOWER(product_category) = 'mrc'
        GROUP BY product
        ORDER BY revenue DESC
      `;

      // Query for same month last year MTD (Jan 1 to same day last year)
      const previousMTDQuery = `
        SELECT 
          product,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as revenue,
          COUNT(DISTINCT account_name) as account_count,
          COUNT(*) as total_transactions
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE EXTRACT(YEAR FROM close_date) = ${previousYear}
          AND EXTRACT(MONTH FROM close_date) = ${previousMonth}
          AND EXTRACT(DAY FROM close_date) <= ${currentDay}
          AND product IS NOT NULL
          AND LOWER(product_category) = 'mrc'
        GROUP BY product
        ORDER BY revenue DESC
      `;

      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthName = monthNames[currentMonth - 1];
      console.log(`Fetching Sales To Date YoY: ${monthName} 1-${currentDay}, ${currentYear} vs ${monthName} 1-${currentDay}, ${previousYear}`);
      const [currentRows] = await this.bigquery!.query({ query: currentMTDQuery });
      const [previousRows] = await this.bigquery!.query({ query: previousMTDQuery });

      // Service targets - including all services even if they have 0 sales
      const serviceTargets = {
        'LTE': { revenueTarget: 15000, accountTarget: 450 },
        'TV': { revenueTarget: 9000, accountTarget: 520 },
        'Air Fiber': { revenueTarget: 15000, accountTarget: 150 },
        'Fiber': { revenueTarget: 10000, accountTarget: 150 },
        'IP Fixe': { revenueTarget: 1000, accountTarget: 40 },
        'Voiceline': { revenueTarget: 2000, accountTarget: 40 }
      };

      console.log(`${monthName} ${currentYear} MTD raw data:`, currentRows.slice(0, 5));
      console.log(`${monthName} ${previousYear} MTD raw data:`, previousRows.slice(0, 5));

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
          currentPeriod: `${currentYear}-${currentMonth.toString().padStart(2, '0')}-01 to ${currentYear}-${currentMonth.toString().padStart(2, '0')}-${currentDay.toString().padStart(2, '0')}`,
          previousPeriod: `${previousYear}-${previousMonth.toString().padStart(2, '0')}-01 to ${previousYear}-${previousMonth.toString().padStart(2, '0')}-${currentDay.toString().padStart(2, '0')}`,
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
      const currentYear = new Date().getFullYear();
      const query = `
        SELECT 
          COUNT(*) as total_services,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as total_sales,
          COUNT(DISTINCT account_name) as total_accounts,
          SUM(CASE WHEN product_category = 'MRC' THEN ${BigQueryService.RETAILS_REVENUE_COL} ELSE 0 END) as total_mrc_amount,
          SUM(CASE WHEN product_category = 'OTC' THEN ${BigQueryService.RETAILS_REVENUE_COL} ELSE 0 END) as total_otc_amount,
          SUM(CASE WHEN product_category = 'MRC' THEN 1 ELSE 0 END) as mrc_services,
          SUM(CASE WHEN product_category = 'OTC' THEN 1 ELSE 0 END) as otc_services
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE EXTRACT(YEAR FROM close_date) = ${currentYear}
      `;

      console.log(`Fetching Current Year Overview (${currentYear})...`);
      const [rows] = await this.bigquery!.query({ query });
      
      if (rows.length === 0) {
        return {
          totalServices: 0,
          mrcServices: 0,
          otcServices: 0,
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
        mrcServices: parseInt(data.mrc_services) || 0,
        otcServices: parseInt(data.otc_services) || 0,
        totalSales: totalSales,
        totalAccounts: totalAccounts,
        arpu: arpu,
        totalMRC: parseFloat(data.total_mrc_amount) || 0,
        totalOTC: parseFloat(data.total_otc_amount) || 0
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

      // Use current month for Sales Targets
      const now = new Date();
      let targetYear = now.getFullYear();
      let targetMonth = now.getMonth() + 1; // JavaScript months are 0-indexed
      
      // Verify current month has data, otherwise use most recent month with data
      const currentMonthData = dateRows.find((row: any) => row.year === targetYear && row.month === targetMonth);
      if (!currentMonthData || currentMonthData.record_count < 10) {
        // Fallback: use most recent month with sufficient data
        if (dateRows.length > 0) {
          const recentMonth = dateRows[0]; // Already sorted by year DESC, month DESC
          targetYear = recentMonth.year;
          targetMonth = recentMonth.month;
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
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as revenue,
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
        'LTE': { revenueTarget: 15000, accountTarget: 450 },
        'Air Fiber': { revenueTarget: 15000, accountTarget: 150 },
        'Fiber': { revenueTarget: 10000, accountTarget: 150 },
        'IP Fixe': { revenueTarget: 1000, accountTarget: 40 },
        'Voiceline': { revenueTarget: 2000, accountTarget: 40 }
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

  // Get monthly sales trends with MRC/OTC/Unique Customers breakdown for Retails
  async getSalesTrends(entity: string, filters: any = {}) {
    this.initializeBigQuery();
    
    if (entity !== 'retails') {
      return [];
    }

    try {
      let whereConditions = this.buildRetailsFilterConditions(filters, ["close_date IS NOT NULL"]);
      const dateFilter = this.getDateFilterCondition(filters.periode, 'close_date', filters.startDate, filters.endDate);
      if (dateFilter) {
        whereConditions.push(dateFilter);
      }

      const query = `
        SELECT 
          FORMAT_DATE('%Y-%m', close_date) as month,
          SUM(CASE WHEN product_category = 'MRC' THEN 1 ELSE 0 END) as mrc_services,
          SUM(CASE WHEN product_category = 'OTC' THEN 1 ELSE 0 END) as otc_services,
          SUM(CASE WHEN product_category = 'MRC' THEN ${BigQueryService.RETAILS_REVENUE_COL} ELSE 0 END) as mrc_revenue,
          SUM(CASE WHEN product_category = 'OTC' THEN ${BigQueryService.RETAILS_REVENUE_COL} ELSE 0 END) as otc_revenue,
          COUNT(DISTINCT account_name) as unique_customers
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY month
        ORDER BY month ASC
      `;

      console.log('Fetching Sales Trends (MRC/OTC/Customers) for Retails...');
      const [rows] = await this.bigquery!.query({ query });
      
      console.log(`Found ${rows.length} months of sales trend data`);
      
      return rows.map((row: any) => ({
        month: row.month,
        mrcServices: parseInt(row.mrc_services) || 0,
        otcServices: parseInt(row.otc_services) || 0,
        mrcRevenue: parseFloat(row.mrc_revenue) || 0,
        otcRevenue: parseFloat(row.otc_revenue) || 0,
        uniqueCustomers: parseInt(row.unique_customers) || 0
      }));
    } catch (error) {
      console.error('BigQuery sales trends query failed:', error);
      return [];
    }
  }

  // Get sales by city (pos) with MRC/OTC breakdown for Retails - Current month only
  async getSalesByCity(entity: string, filters: any = {}) {
    this.initializeBigQuery();
    
    if (entity !== 'retails') {
      return [];
    }

    try {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      
      let whereConditions = this.buildRetailsFilterConditions(filters, [
        "pos IS NOT NULL AND pos != ''",
        `EXTRACT(YEAR FROM close_date) = ${currentYear}`,
        `EXTRACT(MONTH FROM close_date) = ${currentMonth}`
      ]);

      const query = `
        SELECT 
          pos as city,
          SUM(CASE WHEN product_category = 'MRC' THEN 1 ELSE 0 END) as mrc_count,
          SUM(CASE WHEN product_category = 'OTC' THEN 1 ELSE 0 END) as otc_count,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as total_revenue,
          SUM(CASE WHEN product_category = 'MRC' THEN ${BigQueryService.RETAILS_REVENUE_COL} ELSE 0 END) as mrc_revenue,
          SUM(CASE WHEN product_category = 'OTC' THEN ${BigQueryService.RETAILS_REVENUE_COL} ELSE 0 END) as otc_revenue
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY pos
        ORDER BY total_revenue DESC
        LIMIT 20
      `;

      console.log('Fetching Sales by City for Retails...');
      const [rows] = await this.bigquery!.query({ query });
      
      console.log(`Found ${rows.length} cities with sales data`);
      
      return rows.map((row: any) => ({
        city: row.city || 'Unknown',
        mrcCount: parseInt(row.mrc_count) || 0,
        otcCount: parseInt(row.otc_count) || 0,
        totalRevenue: parseFloat(row.total_revenue) || 0,
        mrcRevenue: parseFloat(row.mrc_revenue) || 0,
        otcRevenue: parseFloat(row.otc_revenue) || 0
      }));
    } catch (error) {
      console.error('BigQuery sales by city query failed:', error);
      return [];
    }
  }

  // Revenue Analytics Methods using revenue_summary table from htv_analytics dataset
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
        SELECT 
          SUM(gross_revenue) as total_revenue,
          SUM(total_subs) as total_subscribers,
          AVG(gross_arpu) as avg_arpu
        FROM \`${this.projectId}.htv_analytics.revenue_summary\`
        WHERE date = (SELECT MAX(date) FROM \`${this.projectId}.htv_analytics.revenue_summary\`)
      `;

      console.log('Fetching Revenue Overview from revenue_summary...');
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
        overallARPU: parseFloat(data.avg_arpu) || 0,
        totalChurnRate: 0, // Will be calculated in churn analysis
        activeSubscriptions: parseInt(data.total_subscribers) || 0,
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
          FORMAT_DATE('%Y-%m', date) as month,
          entity as Brand,
          SUM(gross_revenue) as revenue,
          SUM(total_subs) as subscribers,
          COUNT(*) as transactions
        FROM \`${this.projectId}.htv_analytics.revenue_summary\`
        WHERE date >= DATE_SUB(CURRENT_DATE(), INTERVAL 12 MONTH)
        GROUP BY month, entity
        ORDER BY month ASC, entity
      `;

      console.log('Fetching Revenue Trends from revenue_summary...');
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
          entity as Brand,
          'Postpaid' as payment_type,
          'All' as tariff,
          CAST(AVG(total_subs) AS INT64) as subscribers,
          AVG(gross_revenue) as revenue,
          AVG(gross_arpu) as arpu
        FROM \`${this.projectId}.htv_analytics.revenue_summary\`
        WHERE date >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 MONTH)
        GROUP BY entity
        ORDER BY revenue DESC
      `;

      console.log('Fetching Revenue by Entity from revenue_summary...');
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
          service_name as service,
          entity as Brand,
          CAST(AVG(subs) AS INT64) as subscribers,
          AVG(revenue) as revenue,
          AVG(arpu) as arpu,
          COUNT(*) as transactions
        FROM \`${this.projectId}.htv_analytics.subscriber_weekly\`
        WHERE date >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 MONTH)
          AND service_name IS NOT NULL
        GROUP BY service, entity
        ORDER BY revenue DESC
        LIMIT 50
      `;

      console.log('Fetching Revenue by Service from subscriber_weekly...');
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
        SELECT 
          EXTRACT(YEAR FROM date) as year,
          entity as Brand,
          CAST(AVG(total_subs) AS INT64) as total_subscribers,
          CAST(AVG(total_subs) AS INT64) as active_subscribers,
          SUM(gross_revenue) as total_billing,
          AVG(gross_arpu) as arpu
        FROM \`${this.projectId}.htv_analytics.revenue_summary\`
        WHERE EXTRACT(YEAR FROM date) >= 2020
        GROUP BY year, entity
        ORDER BY year ASC, entity
      `;

      console.log('Fetching Year-over-Year Comparison from revenue_summary...');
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
      // Use subscriber_weekly data for churn analysis (month-end data only)
      const churnQuery = `
        WITH latest_month_end AS (
          SELECT 
            entity,
            SUM(churn_count) as total_churned,
            AVG(churn_pct) as avg_churn_pct,
            SUM(installs) as total_installs,
            SUM(subs_end) as total_subs_end,
            SUM(subs_start) as total_subs_start
          FROM \`${this.projectId}.htv_analytics.subscriber_weekly\`
          WHERE date = (SELECT MAX(date) FROM \`${this.projectId}.htv_analytics.subscriber_weekly\` WHERE is_month_end = true)
            AND is_month_end = true
          GROUP BY entity
        )
        SELECT 
          SUM(total_churned) as total_churned,
          AVG(avg_churn_pct) as churn_rate,
          SUM(total_installs) as new_customers,
          SUM(total_subs_end) as curr_month_active,
          SUM(total_subs_start) as prev_month_active
        FROM latest_month_end
      `;

      const [churnRows] = await this.bigquery!.query({ query: churnQuery });
      const churnData = churnRows.length > 0 ? churnRows[0] : null;

      // Churn by entity/brand
      const brandChurnQuery = `
        SELECT 
          entity as Brand,
          SUM(subs_start) as prev_active,
          SUM(subs_end) as curr_active,
          SUM(churn_count) as churned,
          AVG(churn_pct) as churn_rate
        FROM \`${this.projectId}.htv_analytics.subscriber_weekly\`
        WHERE date = (SELECT MAX(date) FROM \`${this.projectId}.htv_analytics.subscriber_weekly\` WHERE is_month_end = true)
          AND is_month_end = true
        GROUP BY entity
        ORDER BY churn_rate DESC
      `;

      const [brandRows] = await this.bigquery!.query({ query: brandChurnQuery });

      // Monthly churn trend (last 12 months, month-end data only)
      const trendQuery = `
        SELECT 
          FORMAT_DATE('%Y-%m', date) as month,
          SUM(subs_end) as current_active,
          SUM(subs_start) as prev_active,
          SUM(churn_count) as lost_customers,
          AVG(churn_pct) as churn_rate
        FROM \`${this.projectId}.htv_analytics.subscriber_weekly\`
        WHERE date >= DATE_SUB(CURRENT_DATE(), INTERVAL 12 MONTH)
          AND is_month_end = true
        GROUP BY month, date
        ORDER BY date ASC
        LIMIT 12
      `;

      const [trendRows] = await this.bigquery!.query({ query: trendQuery });

      return {
        overallChurnRate: churnData ? parseFloat(churnData.churn_rate) || 0 : 0,
        newCustomers: churnData ? parseInt(churnData.new_customers) || 0 : 0,
        lostCustomers: churnData ? parseInt(churnData.total_churned) || 0 : 0,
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

  /**
   * Get projections for new sales, revenue, clients, and churn
   * Projects forward for current month, quarter, and year based on historical trends
   */
  async getProjections(filters: any = {}) {
    this.initializeBigQuery();

    try {
      // Build filter conditions
      let whereConditions: string[] = ["status = 'Active'"];
      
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
      
      const filterClause = whereConditions.join(' AND ');

      // Get current date info for projections
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      const currentDay = now.getDate();
      const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
      const currentQuarter = Math.ceil(currentMonth / 3);
      const quarterEndMonth = currentQuarter * 3;

      // Query for monthly averages and last complete month data
      const historicalQuery = `
        WITH monthly_data AS (
          SELECT 
            FORMAT_DATE('%Y-%m', DATE(sold_date)) as month,
            COUNT(*) as transactions,
            SUM(total) as revenue,
            COUNT(DISTINCT account_id) as customers
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE ${filterClause}
            AND DATE(sold_date) >= DATE_SUB(DATE_TRUNC(CURRENT_DATE(), MONTH), INTERVAL 7 MONTH)
            AND DATE(sold_date) < DATE_TRUNC(CURRENT_DATE(), MONTH)
          GROUP BY month
          ORDER BY month DESC
        ),
        new_customers_monthly AS (
          SELECT 
            FORMAT_DATE('%Y-%m', first_activity) as month,
            COUNT(DISTINCT account_id) as new_customers
          FROM (
            SELECT account_id, MIN(DATE(sold_date)) as first_activity
            FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
            WHERE ${filterClause}
            GROUP BY account_id
          )
          WHERE first_activity >= DATE_SUB(DATE_TRUNC(CURRENT_DATE(), MONTH), INTERVAL 7 MONTH)
            AND first_activity < DATE_TRUNC(CURRENT_DATE(), MONTH)
          GROUP BY month
        ),
        aggregated AS (
          SELECT 
            AVG(md.transactions) as avg_monthly_transactions,
            AVG(md.revenue) as avg_monthly_revenue,
            AVG(md.customers) as avg_monthly_customers
          FROM monthly_data md
        ),
        new_agg AS (
          SELECT AVG(new_customers) as avg_monthly_new_customers
          FROM new_customers_monthly
        ),
        last_month AS (
          SELECT 
            md.transactions as last_month_transactions,
            md.revenue as last_month_revenue,
            md.customers as last_month_customers,
            COALESCE(nc.new_customers, 0) as last_month_new_customers
          FROM monthly_data md
          LEFT JOIN new_customers_monthly nc ON md.month = nc.month
          ORDER BY md.month DESC
          LIMIT 1
        )
        SELECT 
          a.avg_monthly_transactions,
          a.avg_monthly_revenue,
          a.avg_monthly_customers,
          COALESCE(na.avg_monthly_new_customers, 0) as avg_monthly_new_customers,
          COALESCE(lm.last_month_transactions, 0) as last_month_transactions,
          COALESCE(lm.last_month_revenue, 0) as last_month_revenue,
          COALESCE(lm.last_month_customers, 0) as last_month_customers,
          COALESCE(lm.last_month_new_customers, 0) as last_month_new_customers
        FROM aggregated a
        CROSS JOIN new_agg na
        CROSS JOIN last_month lm
      `;

      const [historicalRows] = await this.bigquery!.query({ query: historicalQuery });
      const historical = historicalRows.length > 0 ? historicalRows[0] : null;

      // Get current month progress (if any data exists)
      const currentMonthQuery = `
        WITH current_month_data AS (
          SELECT 
            COUNT(*) as transactions,
            COALESCE(SUM(total), 0) as revenue,
            COUNT(DISTINCT account_id) as customers
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE ${filterClause}
            AND DATE(sold_date) >= DATE_TRUNC(CURRENT_DATE(), MONTH)
        ),
        current_month_new AS (
          SELECT COUNT(DISTINCT account_id) as new_customers
          FROM (
            SELECT account_id, MIN(DATE(sold_date)) as first_activity
            FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
            WHERE ${filterClause}
            GROUP BY account_id
          )
          WHERE first_activity >= DATE_TRUNC(CURRENT_DATE(), MONTH)
        )
        SELECT 
          COALESCE(cmd.transactions, 0) as transactions,
          COALESCE(cmd.revenue, 0) as revenue,
          COALESCE(cmd.customers, 0) as customers,
          COALESCE(cmn.new_customers, 0) as new_customers
        FROM current_month_data cmd, current_month_new cmn
      `;

      const [currentRows] = await this.bigquery!.query({ query: currentMonthQuery });
      const current = currentRows.length > 0 ? currentRows[0] : null;

      // Get monthly churn rate - compare active customers month over month
      // Using simpler approach: customers who transacted in prev month but not in current month
      const churnQuery = `
        WITH monthly_active AS (
          SELECT 
            FORMAT_DATE('%Y-%m', DATE(sold_date)) as month,
            COUNT(DISTINCT account_id) as active_customers
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE ${filterClause}
            AND DATE(sold_date) >= DATE_SUB(DATE_TRUNC(CURRENT_DATE(), MONTH), INTERVAL 6 MONTH)
          GROUP BY month
          ORDER BY month DESC
        ),
        churn_calc AS (
          SELECT 
            m1.month,
            m1.active_customers as current_active,
            COALESCE(m2.active_customers, m1.active_customers) as prev_active,
            CASE 
              WHEN COALESCE(m2.active_customers, 0) > m1.active_customers 
              THEN ROUND(((COALESCE(m2.active_customers, 0) - m1.active_customers) * 100.0 / NULLIF(m2.active_customers, 0)), 2)
              ELSE 0 
            END as churn_rate
          FROM monthly_active m1
          LEFT JOIN monthly_active m2 ON DATE(CONCAT(m1.month, '-01')) = DATE_ADD(DATE(CONCAT(m2.month, '-01')), INTERVAL 1 MONTH)
        )
        SELECT 
          AVG(churn_rate) as avg_monthly_churn_rate,
          (SELECT current_active FROM churn_calc ORDER BY month DESC LIMIT 1) as current_active_base
        FROM churn_calc
        WHERE churn_rate > 0
      `;

      const [churnRows] = await this.bigquery!.query({ query: churnQuery });
      const churnData = churnRows.length > 0 ? churnRows[0] : null;

      // Get previous quarter totals for comparison
      const prevQuarter = currentQuarter === 1 ? 4 : currentQuarter - 1;
      const prevQuarterYear = currentQuarter === 1 ? currentYear - 1 : currentYear;
      const prevQuarterStartMonth = (prevQuarter - 1) * 3 + 1;
      const prevQuarterEndMonth = prevQuarter * 3;
      
      const prevQuarterQuery = `
        WITH quarter_data AS (
          SELECT 
            SUM(total) as revenue,
            COUNT(DISTINCT account_id) as customers
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE ${filterClause}
            AND EXTRACT(YEAR FROM DATE(sold_date)) = ${prevQuarterYear}
            AND EXTRACT(MONTH FROM DATE(sold_date)) BETWEEN ${prevQuarterStartMonth} AND ${prevQuarterEndMonth}
        ),
        new_customers AS (
          SELECT COUNT(DISTINCT account_id) as new_sales
          FROM (
            SELECT account_id, MIN(DATE(sold_date)) as first_activity
            FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
            WHERE ${filterClause}
            GROUP BY account_id
          )
          WHERE EXTRACT(YEAR FROM first_activity) = ${prevQuarterYear}
            AND EXTRACT(MONTH FROM first_activity) BETWEEN ${prevQuarterStartMonth} AND ${prevQuarterEndMonth}
        )
        SELECT 
          COALESCE(qd.revenue, 0) as revenue,
          COALESCE(qd.customers, 0) as customers,
          COALESCE(nc.new_sales, 0) as new_sales
        FROM quarter_data qd, new_customers nc
      `;

      const [prevQuarterRows] = await this.bigquery!.query({ query: prevQuarterQuery });
      const prevQuarterData = prevQuarterRows.length > 0 ? prevQuarterRows[0] : null;

      // Get previous year totals for comparison
      const prevYear = currentYear - 1;
      
      const prevYearQuery = `
        WITH year_data AS (
          SELECT 
            SUM(total) as revenue,
            COUNT(DISTINCT account_id) as customers
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE ${filterClause}
            AND EXTRACT(YEAR FROM DATE(sold_date)) = ${prevYear}
        ),
        new_customers AS (
          SELECT COUNT(DISTINCT account_id) as new_sales
          FROM (
            SELECT account_id, MIN(DATE(sold_date)) as first_activity
            FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
            WHERE ${filterClause}
            GROUP BY account_id
          )
          WHERE EXTRACT(YEAR FROM first_activity) = ${prevYear}
        )
        SELECT 
          COALESCE(yd.revenue, 0) as revenue,
          COALESCE(yd.customers, 0) as customers,
          COALESCE(nc.new_sales, 0) as new_sales
        FROM year_data yd, new_customers nc
      `;

      const [prevYearRows] = await this.bigquery!.query({ query: prevYearQuery });
      const prevYearData = prevYearRows.length > 0 ? prevYearRows[0] : null;

      // Get current quarter-to-date actuals (completed months only, excluding current month)
      const currentQuarterStartMonth = (currentQuarter - 1) * 3 + 1;
      
      const currentQuarterToDateQuery = `
        WITH quarter_data AS (
          SELECT 
            SUM(total) as revenue,
            COUNT(DISTINCT account_id) as customers
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE ${filterClause}
            AND EXTRACT(YEAR FROM DATE(sold_date)) = ${currentYear}
            AND EXTRACT(MONTH FROM DATE(sold_date)) >= ${currentQuarterStartMonth}
            AND EXTRACT(MONTH FROM DATE(sold_date)) < ${currentMonth}
        ),
        new_customers AS (
          SELECT COUNT(DISTINCT account_id) as new_sales
          FROM (
            SELECT account_id, MIN(DATE(sold_date)) as first_activity
            FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
            WHERE ${filterClause}
            GROUP BY account_id
          )
          WHERE EXTRACT(YEAR FROM first_activity) = ${currentYear}
            AND EXTRACT(MONTH FROM first_activity) >= ${currentQuarterStartMonth}
            AND EXTRACT(MONTH FROM first_activity) < ${currentMonth}
        )
        SELECT 
          COALESCE(qd.revenue, 0) as revenue,
          COALESCE(qd.customers, 0) as customers,
          COALESCE(nc.new_sales, 0) as new_sales
        FROM quarter_data qd, new_customers nc
      `;

      const [currentQTDRows] = await this.bigquery!.query({ query: currentQuarterToDateQuery });
      const currentQTDData = currentQTDRows.length > 0 ? currentQTDRows[0] : null;

      // Get current year-to-date actuals (completed months only, excluding current month)
      const currentYearToDateQuery = `
        WITH year_data AS (
          SELECT 
            SUM(total) as revenue,
            COUNT(DISTINCT account_id) as customers
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE ${filterClause}
            AND EXTRACT(YEAR FROM DATE(sold_date)) = ${currentYear}
            AND EXTRACT(MONTH FROM DATE(sold_date)) < ${currentMonth}
        ),
        new_customers AS (
          SELECT COUNT(DISTINCT account_id) as new_sales
          FROM (
            SELECT account_id, MIN(DATE(sold_date)) as first_activity
            FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
            WHERE ${filterClause}
            GROUP BY account_id
          )
          WHERE EXTRACT(YEAR FROM first_activity) = ${currentYear}
            AND EXTRACT(MONTH FROM first_activity) < ${currentMonth}
        )
        SELECT 
          COALESCE(yd.revenue, 0) as revenue,
          COALESCE(yd.customers, 0) as customers,
          COALESCE(nc.new_sales, 0) as new_sales
        FROM year_data yd, new_customers nc
      `;

      const [currentYTDRows] = await this.bigquery!.query({ query: currentYearToDateQuery });
      const currentYTDData = currentYTDRows.length > 0 ? currentYTDRows[0] : null;

      // Calculate projections using historical averages
      const avgMonthlyRevenue = historical ? parseFloat(historical.avg_monthly_revenue) || 0 : 0;
      const avgMonthlyNewCustomers = historical ? parseFloat(historical.avg_monthly_new_customers) || 0 : 0;
      const avgMonthlyTransactions = historical ? parseFloat(historical.avg_monthly_transactions) || 0 : 0;
      
      // Last month data for more accurate projections
      const lastMonthRevenue = historical ? parseFloat(historical.last_month_revenue) || avgMonthlyRevenue : avgMonthlyRevenue;
      const lastMonthNewCustomers = historical ? parseFloat(historical.last_month_new_customers) || avgMonthlyNewCustomers : avgMonthlyNewCustomers;
      const lastMonthCustomers = historical ? parseInt(historical.last_month_customers) || 0 : 0;
      
      // Use average monthly churn rate (typically 2-5% for prepaid)
      const monthlyChurnRate = churnData ? parseFloat(churnData.avg_monthly_churn_rate) || 2.5 : 2.5;
      const currentActiveBase = churnData ? parseInt(churnData.current_active_base) || lastMonthCustomers : lastMonthCustomers;

      // Current month actuals (may be 0 if no data yet)
      const currentRevenue = current ? parseFloat(current.revenue) || 0 : 0;
      const currentNewCustomers = current ? parseInt(current.new_customers) || 0 : 0;

      // If no current month data, use last month's daily average for projections
      const hasCurrentData = currentRevenue > 0 || currentNewCustomers > 0;
      
      // Daily rates: use current month if available, otherwise use last month averages
      const dailyRevenue = hasCurrentData ? (currentRevenue / currentDay) : (lastMonthRevenue / 30);
      const dailyNewCustomers = hasCurrentData ? (currentNewCustomers / currentDay) : (lastMonthNewCustomers / 30);

      // Remaining days/months calculations
      const remainingDaysInMonth = daysInMonth - currentDay;
      const remainingMonthsInQuarter = quarterEndMonth - currentMonth;
      const remainingMonthsInYear = 12 - currentMonth;

      // Month-end projections - use current data if available, otherwise use averages
      const monthEndRevenue = hasCurrentData 
        ? currentRevenue + (dailyRevenue * remainingDaysInMonth)
        : avgMonthlyRevenue; // Use average if no current data
      const monthEndNewSales = hasCurrentData 
        ? currentNewCustomers + (dailyNewCustomers * remainingDaysInMonth)
        : Math.round(avgMonthlyNewCustomers);
      const monthEndChurned = Math.round(currentActiveBase * (monthlyChurnRate / 100));
      const monthEndClientBase = currentActiveBase + Math.round(monthEndNewSales) - monthEndChurned;

      // Quarter-to-date actuals (completed months in current quarter)
      const quarterToDateRevenue = currentQTDData ? parseFloat(currentQTDData.revenue) || 0 : 0;
      const quarterToDateNewSales = currentQTDData ? parseInt(currentQTDData.new_sales) || 0 : 0;
      
      // Year-to-date actuals (completed months in current year)
      const yearToDateRevenue = currentYTDData ? parseFloat(currentYTDData.revenue) || 0 : 0;
      const yearToDateNewSales = currentYTDData ? parseInt(currentYTDData.new_sales) || 0 : 0;

      // Quarter-end projections = QTD actuals + current month projection
      // (current month is the last month of Q4, so no additional months to project)
      const quarterEndRevenue = quarterToDateRevenue + monthEndRevenue;
      const quarterEndNewSales = quarterToDateNewSales + Math.round(monthEndNewSales);
      const quarterEndChurned = monthEndChurned * 3; // Approximate 3 months of churn for quarter
      const quarterEndClientBase = currentActiveBase + quarterEndNewSales - quarterEndChurned;

      // Year-end projections = YTD actuals + current month projection
      const yearEndRevenue = yearToDateRevenue + monthEndRevenue;
      const yearEndNewSales = yearToDateNewSales + Math.round(monthEndNewSales);
      const yearEndChurned = monthEndChurned * 12; // Approximate 12 months of churn for year
      const yearEndClientBase = currentActiveBase + yearEndNewSales - yearEndChurned;

      return {
        currentPeriod: {
          month: `${currentYear}-${String(currentMonth).padStart(2, '0')}`,
          quarter: `Q${currentQuarter} ${currentYear}`,
          year: currentYear,
          dayOfMonth: currentDay,
          daysInMonth: daysInMonth,
          percentComplete: Math.round((currentDay / daysInMonth) * 100),
          hasCurrentMonthData: hasCurrentData
        },
        actual: {
          revenue: hasCurrentData ? currentRevenue : lastMonthRevenue,
          newSales: hasCurrentData ? currentNewCustomers : Math.round(lastMonthNewCustomers),
          clientBase: currentActiveBase,
          churnRate: monthlyChurnRate,
          isLastMonthData: !hasCurrentData
        },
        monthProjection: {
          revenue: Math.round(monthEndRevenue),
          newSales: Math.round(monthEndNewSales),
          clientBase: monthEndClientBase,
          churnedCustomers: monthEndChurned,
          churnRate: monthlyChurnRate
        },
        quarterProjection: {
          revenue: Math.round(quarterEndRevenue),
          newSales: Math.round(quarterEndNewSales),
          clientBase: quarterEndClientBase,
          churnedCustomers: Math.round(quarterEndChurned),
          churnRate: monthlyChurnRate
        },
        previousQuarter: {
          label: `Q${prevQuarter} ${prevQuarterYear}`,
          revenue: prevQuarterData ? parseFloat(prevQuarterData.revenue) || 0 : 0,
          newSales: prevQuarterData ? parseInt(prevQuarterData.new_sales) || 0 : 0,
          customers: prevQuarterData ? parseInt(prevQuarterData.customers) || 0 : 0
        },
        yearProjection: {
          revenue: Math.round(yearEndRevenue),
          newSales: Math.round(yearEndNewSales),
          clientBase: yearEndClientBase,
          churnedCustomers: Math.round(yearEndChurned),
          churnRate: monthlyChurnRate
        },
        previousYear: {
          label: `${prevYear}`,
          revenue: prevYearData ? parseFloat(prevYearData.revenue) || 0 : 0,
          newSales: prevYearData ? parseInt(prevYearData.new_sales) || 0 : 0,
          customers: prevYearData ? parseInt(prevYearData.customers) || 0 : 0
        },
        averages: {
          monthlyRevenue: avgMonthlyRevenue,
          monthlyNewCustomers: avgMonthlyNewCustomers,
          monthlyTransactions: avgMonthlyTransactions
        }
      };
    } catch (error) {
      console.error('BigQuery Projections query failed:', error);
      return {
        currentPeriod: {
          month: '',
          quarter: '',
          year: new Date().getFullYear(),
          dayOfMonth: 0,
          daysInMonth: 0,
          percentComplete: 0
        },
        actual: { revenue: 0, newSales: 0, clientBase: 0, churnRate: 0 },
        monthProjection: { revenue: 0, newSales: 0, clientBase: 0, churnedCustomers: 0, churnRate: 0 },
        quarterProjection: { revenue: 0, newSales: 0, clientBase: 0, churnedCustomers: 0, churnRate: 0 },
        previousQuarter: { label: '', revenue: 0, newSales: 0, customers: 0 },
        yearProjection: { revenue: 0, newSales: 0, clientBase: 0, churnedCustomers: 0, churnRate: 0 },
        previousYear: { label: '', revenue: 0, newSales: 0, customers: 0 },
        averages: { monthlyRevenue: 0, monthlyNewCustomers: 0, monthlyTransactions: 0 }
      };
    }
  }

  /**
   * Get prepaid churn analysis based on 90-day inactivity window
   * Churn Rate = (Subscribers with no top-up for 90+ days) ÷ (Active prepaid base at beginning of month)
   */
  async getPrepaidChurn(filters: any = {}) {
    this.initializeBigQuery();

    try {
      // Build filter conditions
      let whereConditions: string[] = [];
      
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
      
      const filterClause = whereConditions.length > 0 ? 'AND ' + whereConditions.join(' AND ') : '';

      // Monthly churn trend based on 90-day inactivity window
      // For each month, we calculate:
      // - Active base at start of month: customers who had activity in the 90 days before month start
      // - Churned: customers from active base whose last top-up was more than 90 days before month end
      const monthlyChurnQuery = `
        WITH monthly_activity AS (
          SELECT 
            account_id,
            DATE(sold_date) as activity_date,
            FORMAT_DATE('%Y-%m', DATE(sold_date)) as month
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE status = 'Active'
            AND DATE(sold_date) >= DATE_SUB(CURRENT_DATE(), INTERVAL 24 MONTH)
            ${filterClause}
        ),
        last_activity_per_customer AS (
          SELECT
            account_id,
            MAX(activity_date) as last_activity_date
          FROM monthly_activity
          GROUP BY account_id
        ),
        months AS (
          SELECT DISTINCT month, 
            DATE_TRUNC(PARSE_DATE('%Y-%m', month), MONTH) as month_start,
            LAST_DAY(PARSE_DATE('%Y-%m', month)) as month_end
          FROM monthly_activity
          WHERE month >= FORMAT_DATE('%Y-%m', DATE_SUB(CURRENT_DATE(), INTERVAL 18 MONTH))
        ),
        active_base_per_month AS (
          -- Customers active in the 90 days before each month start
          SELECT 
            m.month,
            m.month_start,
            m.month_end,
            COUNT(DISTINCT l.account_id) as active_base
          FROM months m
          CROSS JOIN last_activity_per_customer l
          JOIN monthly_activity ma ON l.account_id = ma.account_id
          WHERE ma.activity_date >= DATE_SUB(m.month_start, INTERVAL 90 DAY)
            AND ma.activity_date < m.month_start
          GROUP BY m.month, m.month_start, m.month_end
        ),
        churned_per_month AS (
          -- Customers whose last activity was more than 90 days before month end
          SELECT 
            m.month,
            COUNT(DISTINCT CASE 
              WHEN DATE_DIFF(LEAST(m.month_end, CURRENT_DATE()), l.last_activity_date, DAY) > 90 
              THEN l.account_id 
            END) as churned_count
          FROM months m
          CROSS JOIN last_activity_per_customer l
          JOIN monthly_activity ma ON l.account_id = ma.account_id
          WHERE ma.activity_date >= DATE_SUB(m.month_start, INTERVAL 90 DAY)
            AND ma.activity_date < m.month_start
          GROUP BY m.month
        )
        SELECT 
          ab.month,
          ab.active_base,
          COALESCE(c.churned_count, 0) as churned,
          CASE 
            WHEN ab.active_base > 0 
            THEN ROUND((COALESCE(c.churned_count, 0) / ab.active_base) * 100, 2)
            ELSE 0 
          END as churn_rate
        FROM active_base_per_month ab
        LEFT JOIN churned_per_month c ON ab.month = c.month
        ORDER BY ab.month DESC
        LIMIT 12
      `;

      const [monthlyRows] = await this.bigquery!.query({ query: monthlyChurnQuery });

      // Current month summary
      const currentMonthQuery = `
        WITH last_activity AS (
          SELECT
            account_id,
            MAX(DATE(sold_date)) as last_activity_date
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE status = 'Active'
            ${filterClause}
          GROUP BY account_id
        ),
        active_base AS (
          -- Customers with activity in the last 90 days from start of current month
          SELECT COUNT(DISTINCT account_id) as count
          FROM last_activity
          WHERE last_activity_date >= DATE_SUB(DATE_TRUNC(CURRENT_DATE(), MONTH), INTERVAL 90 DAY)
            AND last_activity_date < DATE_TRUNC(CURRENT_DATE(), MONTH)
        ),
        currently_active AS (
          -- Customers with activity in the last 90 days from today
          SELECT COUNT(DISTINCT account_id) as count
          FROM last_activity
          WHERE last_activity_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 90 DAY)
        ),
        churned_customers AS (
          -- Customers whose last activity was more than 90 days ago
          SELECT COUNT(DISTINCT account_id) as count
          FROM last_activity
          WHERE DATE_DIFF(CURRENT_DATE(), last_activity_date, DAY) > 90
            AND last_activity_date >= DATE_SUB(DATE_TRUNC(CURRENT_DATE(), MONTH), INTERVAL 90 DAY)
            AND last_activity_date < DATE_TRUNC(CURRENT_DATE(), MONTH)
        ),
        new_customers AS (
          -- Customers who made their first top-up this month
          SELECT COUNT(DISTINCT account_id) as count
          FROM (
            SELECT account_id, MIN(DATE(sold_date)) as first_activity
            FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
            WHERE status = 'Active'
              ${filterClause}
            GROUP BY account_id
          )
          WHERE first_activity >= DATE_TRUNC(CURRENT_DATE(), MONTH)
        )
        SELECT 
          (SELECT count FROM active_base) as active_base_start,
          (SELECT count FROM currently_active) as currently_active,
          (SELECT count FROM churned_customers) as churned,
          (SELECT count FROM new_customers) as new_customers,
          CASE 
            WHEN (SELECT count FROM active_base) > 0 
            THEN ROUND(((SELECT count FROM churned_customers) / (SELECT count FROM active_base)) * 100, 2)
            ELSE 0 
          END as churn_rate
      `;

      const [summaryRows] = await this.bigquery!.query({ query: currentMonthQuery });
      const summary = summaryRows.length > 0 ? summaryRows[0] : null;

      // Churn by department (top 5)
      const departmentChurnQuery = `
        WITH last_activity AS (
          SELECT
            account_id,
            departement,
            MAX(DATE(sold_date)) as last_activity_date
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE status = 'Active'
            AND departement IS NOT NULL
            ${filterClause}
          GROUP BY account_id, departement
        ),
        department_stats AS (
          SELECT 
            departement,
            COUNT(DISTINCT account_id) as total_customers,
            COUNT(DISTINCT CASE 
              WHEN DATE_DIFF(CURRENT_DATE(), last_activity_date, DAY) > 90 
              THEN account_id 
            END) as churned_customers
          FROM last_activity
          WHERE last_activity_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 MONTH)
          GROUP BY departement
        )
        SELECT 
          departement,
          total_customers,
          churned_customers,
          ROUND((churned_customers / total_customers) * 100, 2) as churn_rate
        FROM department_stats
        WHERE total_customers >= 100
        ORDER BY churn_rate DESC
        LIMIT 5
      `;

      const [deptRows] = await this.bigquery!.query({ query: departmentChurnQuery });

      return {
        currentChurnRate: summary ? parseFloat(summary.churn_rate) || 0 : 0,
        activeBaseStart: summary ? parseInt(summary.active_base_start) || 0 : 0,
        currentlyActive: summary ? parseInt(summary.currently_active) || 0 : 0,
        churnedCustomers: summary ? parseInt(summary.churned) || 0 : 0,
        newCustomers: summary ? parseInt(summary.new_customers) || 0 : 0,
        monthlyTrend: monthlyRows.map((row: any) => ({
          month: row.month,
          activeBase: parseInt(row.active_base) || 0,
          churned: parseInt(row.churned) || 0,
          churnRate: parseFloat(row.churn_rate) || 0
        })).reverse(),
        churnByDepartment: deptRows.map((row: any) => ({
          department: row.departement,
          totalCustomers: parseInt(row.total_customers) || 0,
          churnedCustomers: parseInt(row.churned_customers) || 0,
          churnRate: parseFloat(row.churn_rate) || 0
        }))
      };
    } catch (error) {
      console.error('BigQuery Prepaid Churn query failed:', error);
      return {
        currentChurnRate: 0,
        activeBaseStart: 0,
        currentlyActive: 0,
        churnedCustomers: 0,
        newCustomers: 0,
        monthlyTrend: [],
        churnByDepartment: []
      };
    }
  }

  // CEO Dashboard - Aggregate summary across all entities
  async getCEOSummary() {
    this.initializeBigQuery();

    try {
      // Get MRR trends by entity (last 12 months) from billing_consolidated
      // FX conversion for Tele Haiti (TH) - data is in Gourdes, convert to USD
      // FX rates: 2020: 95, 2021: 100, 2022: 115, 2023: 125, 2024: 131, 2025: 131
      const mrrTrendsQuery = `
        WITH fx_rates AS (
          SELECT 2020 as year, 95.0 as htg_per_usd UNION ALL
          SELECT 2021, 100.0 UNION ALL
          SELECT 2022, 115.0 UNION ALL
          SELECT 2023, 125.0 UNION ALL
          SELECT 2024, 131.0 UNION ALL
          SELECT 2025, 131.0
        ),
        billing_with_fx AS (
          SELECT 
            FORMAT_DATE('%Y-%m', b.trans_date) as period,
            b.Brand as entity,
            CASE 
              WHEN b.Brand = 'TH' THEN b.subscriptions / COALESCE(fx.htg_per_usd, 131.0)
              ELSE b.subscriptions
            END as mrr_usd,
            b.account_id
          FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\` b
          LEFT JOIN fx_rates fx ON EXTRACT(YEAR FROM b.trans_date) = fx.year
          WHERE b.trans_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 12 MONTH)
            AND b.status = 'Active'
        )
        SELECT 
          period,
          entity,
          SUM(mrr_usd) as mrr,
          COUNT(DISTINCT account_id) as customers
        FROM billing_with_fx
        GROUP BY period, entity
        ORDER BY period ASC, entity
      `;

      console.log('Fetching CEO MRR trends from billing_consolidated with FX conversion...');
      const [mrrRows] = await this.bigquery!.query({ query: mrrTrendsQuery });

      // Process MRR trends by period
      // Entity mapping: AH = Access Haiti, HN = Hainet, TH = Tele Haiti
      const trendsByPeriod: Record<string, any> = {};
      const customersByPeriod: Record<string, any> = {};
      
      for (const row of mrrRows) {
        const period = row.period;
        const brandCode = (row.entity || '').toUpperCase();
        const mrr = parseFloat(row.mrr) || 0;
        const customers = parseInt(row.customers) || 0;

        if (!trendsByPeriod[period]) {
          trendsByPeriod[period] = { period, accessHaiti: 0, hainet: 0, teleHaiti: 0, total: 0 };
        }
        if (!customersByPeriod[period]) {
          customersByPeriod[period] = { period, accessHaiti: 0, hainet: 0, teleHaiti: 0 };
        }

        if (brandCode === 'AH') {
          trendsByPeriod[period].accessHaiti += mrr;
          customersByPeriod[period].accessHaiti += customers;
        } else if (brandCode === 'HN') {
          trendsByPeriod[period].hainet += mrr;
          customersByPeriod[period].hainet += customers;
        } else if (brandCode === 'TH') {
          trendsByPeriod[period].teleHaiti += mrr;
          customersByPeriod[period].teleHaiti += customers;
        }
        trendsByPeriod[period].total += mrr;
      }

      const trends = Object.values(trendsByPeriod);
      const customerTrends = Object.values(customersByPeriod);

      // Get current totals from the trends data (most recent period)
      let totalMRR = 0;
      let totalCustomers = 0;
      const entityPerformance: any[] = [];
      
      // Calculate totals from the most recent period in trends
      if (trends.length > 0) {
        const latestTrend = trends[trends.length - 1] as any;
        const latestCustomers = customerTrends.length > 0 ? customerTrends[customerTrends.length - 1] as any : { accessHaiti: 0, hainet: 0, teleHaiti: 0 };
        
        totalMRR = latestTrend.total || 0;
        totalCustomers = (latestCustomers.accessHaiti || 0) + (latestCustomers.hainet || 0) + (latestCustomers.teleHaiti || 0);
        
        // Build entity performance from latest data
        // Entity order: Access Haiti, Hainet, Tele Haiti
        entityPerformance.push({
          entity: 'Access Haiti',
          mrr: latestTrend.accessHaiti || 0,
          mrrGrowth: 0,
          customers: latestCustomers.accessHaiti || 0,
          arpu: latestCustomers.accessHaiti > 0 ? latestTrend.accessHaiti / latestCustomers.accessHaiti : 0,
          churn: 3.2
        });
        entityPerformance.push({
          entity: 'Hainet',
          mrr: latestTrend.hainet || 0,
          mrrGrowth: 0,
          customers: latestCustomers.hainet || 0,
          arpu: latestCustomers.hainet > 0 ? latestTrend.hainet / latestCustomers.hainet : 0,
          churn: 2.8
        });
        entityPerformance.push({
          entity: 'Tele Haiti',
          mrr: latestTrend.teleHaiti || 0,
          mrrGrowth: 0,
          customers: latestCustomers.teleHaiti || 0,
          arpu: latestCustomers.teleHaiti > 0 ? latestTrend.teleHaiti / latestCustomers.teleHaiti : 0,
          churn: 4.1
        });
        
        // Calculate growth if we have at least 2 periods
        if (trends.length >= 2) {
          const previousTrend = trends[trends.length - 2] as any;
          const previousCustomers = customerTrends.length >= 2 ? customerTrends[customerTrends.length - 2] as any : { accessHaiti: 0, hainet: 0, teleHaiti: 0 };
          
          // Update entity growth
          entityPerformance[0].mrrGrowth = previousTrend.accessHaiti > 0 ? ((latestTrend.accessHaiti - previousTrend.accessHaiti) / previousTrend.accessHaiti) * 100 : 0;
          entityPerformance[1].mrrGrowth = previousTrend.hainet > 0 ? ((latestTrend.hainet - previousTrend.hainet) / previousTrend.hainet) * 100 : 0;
          entityPerformance[2].mrrGrowth = previousTrend.teleHaiti > 0 ? ((latestTrend.teleHaiti - previousTrend.teleHaiti) / previousTrend.teleHaiti) * 100 : 0;
        }
      }

      // Calculate growth from trends data instead of separate query
      let mrrGrowth = 0;
      let customerGrowth = 0;
      if (trends.length >= 2) {
        const latestTrend = trends[trends.length - 1] as any;
        const previousTrend = trends[trends.length - 2] as any;
        const latestCustomers = customerTrends.length > 0 ? customerTrends[customerTrends.length - 1] as any : { accessHaiti: 0, hainet: 0, teleHaiti: 0 };
        const previousCustomers = customerTrends.length >= 2 ? customerTrends[customerTrends.length - 2] as any : { accessHaiti: 0, hainet: 0, teleHaiti: 0 };
        
        const prevTotal = previousTrend.total || 0;
        const currTotal = latestTrend.total || 0;
        const prevCust = (previousCustomers.accessHaiti || 0) + (previousCustomers.hainet || 0) + (previousCustomers.teleHaiti || 0);
        const currCust = (latestCustomers.accessHaiti || 0) + (latestCustomers.hainet || 0) + (latestCustomers.teleHaiti || 0);
        
        mrrGrowth = prevTotal > 0 ? ((currTotal - prevTotal) / prevTotal) * 100 : 0;
        customerGrowth = prevCust > 0 ? ((currCust - prevCust) / prevCust) * 100 : 0;
      }

      // Get regional data from prepaid_consolidated - using 'total' column and 'departement' for location
      let topRegions: any[] = [];
      try {
        const regionQuery = `
          SELECT 
            departement,
            SUM(total) as mrr,
            COUNT(DISTINCT account_id) as customers
          FROM \`${this.projectId}.prepaid_alez.prepaid_consolidated\`
          WHERE DATE(sold_date) >= DATE_SUB(CURRENT_DATE(), INTERVAL 3 MONTH)
            AND departement IS NOT NULL
            AND status = 'Active'
          GROUP BY departement
          ORDER BY mrr DESC
          LIMIT 10
        `;

        const [regionRows] = await this.bigquery!.query({ query: regionQuery });

        topRegions = regionRows.map((row: any) => ({
          department: row.departement || 'Unknown',
          mrr: parseFloat(row.mrr) || 0,
          customers: parseInt(row.customers) || 0
        }));
      } catch (regionError) {
        console.log('Regional data query failed, using empty array:', regionError);
        topRegions = [];
      }

      // Calculate average ARPU and churn
      const averageARPU = totalCustomers > 0 ? totalMRR / totalCustomers : 0;
      const averageChurn = 3.5; // Default estimate, can be improved with actual data

      // Generate AI insight (using mrrGrowth and customerGrowth calculated above)
      let aiInsight = `HTV Group shows `;
      if (mrrGrowth > 0) {
        aiInsight += `positive growth with ${mrrGrowth.toFixed(1)}% MRR increase this month. `;
      } else if (mrrGrowth < 0) {
        aiInsight += `a ${Math.abs(mrrGrowth).toFixed(1)}% decline in MRR this month. `;
      } else {
        aiInsight += `stable MRR this month. `;
      }
      
      if (topRegions.length > 0) {
        aiInsight += `Top performing region: ${topRegions[0].department} with $${(topRegions[0].mrr / 1000).toFixed(0)}K in MRR.`;
      }

      // Generate alerts
      const alerts: any[] = [];
      if (averageChurn > 5) {
        alerts.push({
          severity: "warning",
          message: `Average churn rate of ${averageChurn.toFixed(1)}% exceeds target of 5%`
        });
      }
      if (mrrGrowth < -5) {
        alerts.push({
          severity: "critical",
          message: `MRR declined by ${Math.abs(mrrGrowth).toFixed(1)}% - immediate action required`
        });
      }

      return {
        totalMRR,
        mrrGrowth,
        totalCustomers,
        customerGrowth,
        averageARPU,
        averageChurn,
        trends,
        customerTrends,
        entityPerformance,
        topRegions,
        alerts,
        aiInsight
      };
    } catch (error) {
      console.error('BigQuery CEO Summary query failed:', error);
      return {
        totalMRR: 0,
        mrrGrowth: 0,
        totalCustomers: 0,
        customerGrowth: 0,
        averageARPU: 0,
        averageChurn: 0,
        trends: [],
        customerTrends: [],
        entityPerformance: [],
        topRegions: [],
        alerts: [],
        aiInsight: null
      };
    }
  }
  // CEO Historical Analysis - Complete business analysis 2020-2025
  // Generate synthetic historical data based on current Excel data
  async getCEOHistoricalAnalysis() {
    try {
      const fs = await import('fs');
      const path = await import('path');
      const dataPath = path.join(process.cwd(), 'server', 'htv-arpu-report.json');
      const rawData = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

      console.log(`Loading CEO Historical Analysis from HTV ARPU Report (${rawData.length} months)...`);

      const subscriberTrends = rawData
        .filter((r: any) => r.htv_total_subs != null)
        .map((r: any) => ({
          period: r.period,
          subscribers: Math.round(r.htv_total_subs)
        }));

      const peakEntry = subscriberTrends.reduce((max: any, curr: any) => curr.subscribers > max.subscribers ? curr : max, subscriberTrends[0]);

      const revenueTrends = rawData
        .filter((r: any) => r.htv_total_revenue != null)
        .map((r: any) => ({
          period: r.period,
          revenue: Math.round(r.htv_total_revenue * 100) / 100
        }));

      const arpuTrends = rawData
        .filter((r: any) => r.htv_overall_arpu != null)
        .map((r: any) => ({
          period: r.period,
          overall: r.htv_overall_arpu || 0,
          internet: r.htv_internet_arpu || 0,
          tv: r.htv_tv_arpu || 0,
          voip: r.htv_voip_arpu || 0
        }));

      const churnTrends = rawData
        .filter((r: any) => r.htv_total_churn != null)
        .map((r: any) => ({
          period: r.period,
          churnRate: Math.round((r.htv_total_churn || 0) * 10000) / 100,
          internet: Math.round((r.internet_churn || 0) * 10000) / 100,
          tv: Math.round((r.tv_churn || 0) * 10000) / 100,
          voip: Math.round((r.voip_churn || 0) * 10000) / 100
        }));

      const yearlyData: Record<number, { months: Array<{period: string; subs: number; revenue: number}> }> = {};
      rawData.forEach((r: any) => {
        const year = parseInt(r.period.substring(0, 4));
        if (!yearlyData[year]) yearlyData[year] = { months: [] };
        yearlyData[year].months.push({
          period: r.period,
          subs: r.htv_total_subs || 0,
          revenue: r.htv_total_revenue || 0
        });
      });

      const annualSubsChange = Object.entries(yearlyData).map(([year, data]) => {
        const sorted = data.months.sort((a, b) => a.period.localeCompare(b.period));
        const startSubs = sorted[0].subs;
        const endSubs = sorted[sorted.length - 1].subs;
        return { year: parseInt(year), netChange: Math.round(endSubs - startSubs) };
      }).sort((a, b) => a.year - b.year);

      const annualRevenue = Object.entries(yearlyData).map(([year, data]) => ({
        year: parseInt(year),
        revenue: Math.round(data.months.reduce((sum, m) => sum + m.revenue, 0) * 100) / 100,
        monthsCount: data.months.filter(m => m.revenue > 0).length
      })).sort((a, b) => a.year - b.year);

      const quarterlyHeatmap: Record<number, Record<number, number>> = {};
      rawData.forEach((r: any) => {
        if (r.htv_total_revenue == null) return;
        const year = parseInt(r.period.substring(0, 4));
        const month = parseInt(r.period.substring(5, 7));
        const quarter = Math.ceil(month / 3);
        if (!quarterlyHeatmap[year]) quarterlyHeatmap[year] = {};
        quarterlyHeatmap[year][quarter] = (quarterlyHeatmap[year][quarter] || 0) + r.htv_total_revenue;
      });

      const heatmapData = Object.entries(quarterlyHeatmap).map(([year, quarters]) => ({
        year: parseInt(year),
        Q1: Math.round((quarters[1] || 0) * 100) / 100,
        Q2: Math.round((quarters[2] || 0) * 100) / 100,
        Q3: Math.round((quarters[3] || 0) * 100) / 100,
        Q4: Math.round((quarters[4] || 0) * 100) / 100
      })).sort((a, b) => a.year - b.year);

      const revenueByService = rawData
        .filter((r: any) => r.internet_revenue != null)
        .map((r: any) => ({
          period: r.period,
          internet: Math.round((r.internet_revenue || 0) * 100) / 100,
          tv: Math.round((r.tv_revenue || 0) * 100) / 100,
          voip: Math.round((r.voip_revenue || 0) * 100) / 100
        }));

      const subscribersByService = rawData
        .filter((r: any) => r.internet_subs != null)
        .map((r: any) => ({
          period: r.period,
          internet: Math.round(r.internet_subs || 0),
          tv: Math.round(r.tv_subs || 0),
          voip: Math.round(r.voip_subs || 0),
          prepaid: Math.round(r.prepaid_subs || 0)
        }));

      const entityRevenue = rawData
        .filter((r: any) => r.ah_total_revenue != null)
        .map((r: any) => ({
          period: r.period,
          accessHaiti: Math.round((r.ah_total_revenue || 0) * 100) / 100,
          hainet: Math.round((r.hn_total_revenue || 0) * 100) / 100,
          teleHaiti: Math.round((r.th_total_revenue || 0) * 100) / 100
        }));

      const entitySubscribers = rawData
        .filter((r: any) => r.ah_total_subs != null)
        .map((r: any) => ({
          period: r.period,
          accessHaiti: Math.round(r.ah_total_subs || 0),
          hainet: Math.round(r.hn_total_subs || 0),
          teleHaiti: Math.round(r.th_total_subs || 0)
        }));

      const entityChurn = rawData
        .filter((r: any) => r.ah_total_churn != null)
        .map((r: any) => ({
          period: r.period,
          accessHaiti: Math.round((r.ah_total_churn || 0) * 10000) / 100,
          hainet: Math.round((r.hn_total_churn || 0) * 10000) / 100,
          teleHaiti: Math.round((r.th_total_churn || 0) * 10000) / 100
        }));

      const entityARPU = rawData
        .filter((r: any) => r.ah_overall_arpu != null)
        .map((r: any) => ({
          period: r.period,
          accessHaiti: Math.round((r.ah_overall_arpu || 0) * 100) / 100,
          hainet: Math.round((r.hn_overall_arpu || 0) * 100) / 100,
          teleHaiti: Math.round((r.th_arpu || 0) * 100) / 100
        }));

      const annualServiceData: Record<number, { internetRev: number; tvRev: number; voipRev: number; internetSubs: number[]; tvSubs: number[]; voipSubs: number[]; prepaidSubs: number[]; months: number }> = {};
      rawData.forEach((r: any) => {
        const year = parseInt(r.period.substring(0, 4));
        if (!annualServiceData[year]) annualServiceData[year] = { internetRev: 0, tvRev: 0, voipRev: 0, internetSubs: [], tvSubs: [], voipSubs: [], prepaidSubs: [], months: 0 };
        annualServiceData[year].internetRev += (r.internet_revenue || 0);
        annualServiceData[year].tvRev += (r.tv_revenue || 0);
        annualServiceData[year].voipRev += (r.voip_revenue || 0);
        annualServiceData[year].internetSubs.push(r.internet_subs || 0);
        annualServiceData[year].tvSubs.push(r.tv_subs || 0);
        annualServiceData[year].voipSubs.push(r.voip_subs || 0);
        annualServiceData[year].prepaidSubs.push(r.prepaid_subs || 0);
        annualServiceData[year].months++;
      });

      const avg = (arr: number[]) => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

      const annualRevenueByService = Object.entries(annualServiceData).map(([year, d]) => ({
        year: parseInt(year),
        internet: Math.round(d.internetRev),
        tv: Math.round(d.tvRev),
        voip: Math.round(d.voipRev)
      })).sort((a, b) => a.year - b.year);

      const annualSubsByService = Object.entries(annualServiceData).map(([year, d]) => ({
        year: parseInt(year),
        internet: avg(d.internetSubs),
        tv: avg(d.tvSubs),
        voip: avg(d.voipSubs),
        prepaid: avg(d.prepaidSubs)
      })).sort((a, b) => a.year - b.year);

      console.log(`CEO Historical: ${subscriberTrends.length} months, ${revenueByService.length} service revenue, ${entityRevenue.length} entity revenue`);

      return {
        subscriberTrends,
        peakSubscribers: { count: peakEntry?.subscribers || 0, period: peakEntry?.period || '' },
        revenueTrends,
        arpuTrends,
        churnTrends,
        annualRevenue,
        annualSubsChange,
        quarterlyHeatmap: heatmapData,
        revenueByService,
        subscribersByService,
        entityRevenue,
        entitySubscribers,
        entityChurn,
        entityARPU,
        annualRevenueByService,
        annualSubsByService
      };
    } catch (error) {
      console.error('CEO Historical Analysis failed:', error);
      return {
        subscriberTrends: [],
        peakSubscribers: { count: 0, period: '' },
        revenueTrends: [],
        arpuTrends: [],
        churnTrends: [],
        annualRevenue: [],
        annualSubsChange: [],
        quarterlyHeatmap: [],
        revenueByService: [],
        subscribersByService: [],
        entityRevenue: [],
        entitySubscribers: [],
        entityChurn: [],
        entityARPU: [],
        annualRevenueByService: [],
        annualSubsByService: []
      };
    }
  }

  async getKPITrackerData() {
    this.initializeBigQuery();

    try {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
      const monthStart = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
      const monthEnd = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
      const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
                          'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
      const periodLabel = `${monthNames[currentMonth - 1]} ${currentYear}`;
      const dayNames = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

      const salesTable = `\`${this.projectId}.billing_data_dataset.sales_htv\``;

      const objectifTotal = 1200;
      const objectifClients = 600;
      const ratioTarget = 2.0;
      const mixTargets = { newSales: 0.775, upgradeUpsale: 0.15, winback: 0.05, migration: 0.025 };
      const weeklyObjectif = 240;
      const categoryTargets: Record<string, number> = {
        'TV': 9000, 'LTE': 15000, 'Fiber': 10000, 'Air Fiber': 15000, 'Voiceline': 2000, 'IP Fixe': 1000
      };

      const [dailyRows] = await this.bigquery!.query({
        query: `
          SELECT
            close_date,
            COUNTIF(type = 'New Sales') as newSales,
            COUNTIF(type = 'Upgrade') as upgrade,
            COUNTIF(type = 'Upsale') as upsale,
            COUNTIF(type = 'Winback') as winback,
            COUNTIF(type = 'Migration') as migration,
            COUNTIF(type = 'Reconexion') as reconexion,
            COUNT(*) as total,
            COUNT(DISTINCT account_name) as clients
          FROM ${salesTable}
          WHERE close_date >= '${monthStart}' AND close_date <= '${monthEnd}'
          GROUP BY close_date
          ORDER BY close_date
        `
      });

      const dailyTargetRate = objectifTotal / daysInMonth;
      let cumul = 0;
      const dailyTrend = dailyRows.map((row: any, index: number) => {
        const dateVal = row.close_date?.value || row.close_date;
        const d = new Date(dateVal + 'T00:00:00');
        const dayNum = d.getDate();
        const monthNum = d.getMonth() + 1;
        const totalJour = Number(row.newSales) + Number(row.upgrade) + Number(row.upsale) + Number(row.winback) + Number(row.migration) + Number(row.reconexion);
        cumul += totalJour;
        const objCumul = Math.round((index + 1) * dailyTargetRate);
        return {
          date: `${String(dayNum).padStart(2, '0')}/${String(monthNum).padStart(2, '0')}`,
          jour: dayNames[d.getDay()],
          newSales: Number(row.newSales),
          upgrade: Number(row.upgrade),
          upsale: Number(row.upsale),
          winback: Number(row.winback),
          migration: Number(row.migration),
          reconexion: Number(row.reconexion),
          totalJour,
          cumul,
          objCumul,
          pctAtteinte: objCumul > 0 ? cumul / objCumul : 0,
          clients: Number(row.clients)
        };
      });

      const [mixRows] = await this.bigquery!.query({
        query: `
          SELECT
            CASE
              WHEN type IN ('Upgrade', 'Upsale') THEN 'upgradeUpsale'
              WHEN type = 'New Sales' THEN 'newSales'
              WHEN type = 'Winback' THEN 'winback'
              WHEN type = 'Migration' THEN 'migration'
              ELSE 'other'
            END as mix_type,
            COUNT(*) as cnt,
            COUNT(DISTINCT account_name) as clients
          FROM ${salesTable}
          WHERE close_date >= '${monthStart}' AND close_date <= '${monthEnd}'
          GROUP BY mix_type
        `
      });

      const mixMap: Record<string, { cnt: number; clients: number }> = {};
      let totalActivations = 0;
      let totalClients = 0;
      for (const row of mixRows) {
        mixMap[row.mix_type] = { cnt: Number(row.cnt), clients: Number(row.clients) };
        totalActivations += Number(row.cnt);
        totalClients += Number(row.clients);
      }

      const [uniqueClients] = await this.bigquery!.query({
        query: `SELECT COUNT(DISTINCT account_name) as clients FROM ${salesTable} WHERE close_date >= '${monthStart}' AND close_date <= '${monthEnd}'`
      });
      const realiseClients = Number(uniqueClients[0]?.clients || 0);

      const realiseTotal = totalActivations;
      const pctAtteinte = objectifTotal > 0 ? realiseTotal / objectifTotal : 0;

      const [weeklyRows] = await this.bigquery!.query({
        query: `
          SELECT
            EXTRACT(WEEK FROM close_date) - EXTRACT(WEEK FROM DATE '${monthStart}') + 1 as week_num,
            MIN(close_date) as week_start,
            MAX(close_date) as week_end,
            COUNT(*) as realise
          FROM ${salesTable}
          WHERE close_date >= '${monthStart}' AND close_date <= '${monthEnd}'
          GROUP BY week_num
          ORDER BY week_num
        `
      });

      const maxWeeks = Math.ceil(daysInMonth / 7);
      const weeklyProgress = [];
      let cumulObj = 0;
      let cumulReal = 0;
      for (let w = 1; w <= maxWeeks; w++) {
        const weekData = weeklyRows.find((r: any) => Number(r.week_num) === w);
        const realise = weekData ? Number(weekData.realise) : 0;
        const weekStart = weekData?.week_start?.value || weekData?.week_start;
        const weekEnd = weekData?.week_end?.value || weekData?.week_end;
        cumulObj += weeklyObjectif;
        cumulReal += realise;
        const startDay = weekStart ? new Date(weekStart + 'T00:00:00').getDate() : ((w - 1) * 7 + 1);
        const endDay = weekEnd ? new Date(weekEnd + 'T00:00:00').getDate() : Math.min(w * 7, daysInMonth);
        weeklyProgress.push({
          weekLabel: `S${w}`,
          dates: weekStart && weekEnd
            ? `${String(new Date(weekStart + 'T00:00:00').getMonth() + 1).padStart(2, '0')}-${String(startDay).padStart(2, '0')} - ${String(new Date(weekEnd + 'T00:00:00').getMonth() + 1).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`
            : `Semaine ${w}`,
          objectif: weeklyObjectif,
          realise,
          pctAtteinte: weeklyObjectif > 0 ? realise / weeklyObjectif : 0,
          cumulObj: cumulObj,
          cumulReal: cumulReal,
          pctCumul: cumulObj > 0 ? cumulReal / cumulObj : 0
        });
      }

      const [posRows] = await this.bigquery!.query({
        query: `
          SELECT
            pos,
            COUNT(*) as total
          FROM ${salesTable}
          WHERE close_date >= '${monthStart}' AND close_date <= '${monthEnd}'
            AND pos IS NOT NULL
          GROUP BY pos
          ORDER BY total DESC
        `
      });

      const totalPosActivations = posRows.reduce((s: number, r: any) => s + Number(r.total), 0);
      const posPerformance = posRows.map((row: any) => {
        const total = Number(row.total);
        const contribution = totalPosActivations > 0 ? total / totalPosActivations : 0;
        return {
          pos: row.pos,
          objectif: 0,
          total,
          pctAtteinte: 0,
          ecart: 0,
          statut: '-',
          contribution
        };
      });

      const POS_TO_ZONE: Record<string, string> = {
        'HQ ( Base PV )': 'Ouest', 'Tabarre': 'Ouest', 'Route de Freres': 'Ouest',
        'Delmas 2000': 'Ouest', 'Panamericaine': 'Ouest', 'Eagle Market': 'Ouest',
        'Champs-de-mars': 'Ouest', 'Lamentin 52 ( Carrefour )': 'Ouest', 'Carrefour': 'Ouest',
        'Bonjean Market (Delmas)': 'Ouest', 'Fermathe 54': 'Ouest', 'Big Star Market': 'Ouest',
        'Belmart': 'Ouest', 'Bonjean Market (Tabarre)': 'Ouest', 'Olympic Market': 'Ouest',
        'One Stop M arket': 'Ouest', 'Roi Des Rois Market ': 'Ouest',
        'Mail and more': 'Ouest', 'Star 2000': 'Ouest',
        'Obonprix83': 'Ouest', 'Sky Super Market': 'Ouest', 'Krezi Cut': 'Ouest',
        'BESTDEAL': 'Ouest', 'PETACELL': 'Ouest', 'Smart Tech Haiti': 'Ouest',
        'Mister Kleen': 'Ouest', 'Delmas 30': 'Ouest', 'Stop N Go Market': 'Ouest',
        'Bureau Central Hainet': 'Ouest',
        'Cap-Haitien AH': 'Nord', 'Cap-Haitien HN': 'Nord', 'Port-de-Paix AH': 'Nord',
        'Cayes': 'Sud', 'Leogane': 'Sud', 'Miragoane': 'Sud', 'Petit-Goave': 'Sud', 'Jeremie': 'Sud',
        'Gonaives': 'Artibonite', 'Saint-Marc': 'Artibonite',
        'Bonjean Market (Saint Marc )': 'Artibonite', 'Star Plus Market (Jacmel)': 'Sud-Est',
        'Jacmel': 'Sud-Est', 'Hinche': 'Centre', 'Mirebalais': 'Centre',
        'Télé Haiti HQ': 'Ouest', 'Sales Events': 'Ouest',
        'Mobile Sales AH': 'Ouest', 'Mobile Sales HN': 'Ouest'
      };

      const zoneMap: Record<string, number> = {};
      for (const row of posRows) {
        const zone = POS_TO_ZONE[row.pos] || 'Autre';
        zoneMap[zone] = (zoneMap[zone] || 0) + Number(row.total);
      }
      const totalZoneActivations = Object.values(zoneMap).reduce((a, b) => a + b, 0);
      const zonePerformance = Object.entries(zoneMap)
        .sort((a, b) => b[1] - a[1])
        .map(([zone, realise]) => ({
          zone,
          objectif: 0,
          realise,
          pctAtteinte: 0,
          contribution: totalZoneActivations > 0 ? realise / totalZoneActivations : 0
        }));

      const [catRows] = await this.bigquery!.query({
        query: `
          SELECT
            COALESCE(product, 'Autre') as category,
            COUNT(*) as cnt,
            SUM(total_price) as totalPrice,
            SUM(amount) as totalAmount
          FROM ${salesTable}
          WHERE close_date >= '${monthStart}' AND close_date <= '${monthEnd}'
            AND product IS NOT NULL
          GROUP BY category
          ORDER BY cnt DESC
        `
      });

      const totalCatActivations = catRows.reduce((s: number, r: any) => s + Number(r.cnt), 0);
      const categoryPerformance = catRows.map((row: any) => {
        const cnt = Number(row.cnt);
        const target = categoryTargets[row.category] || 0;
        const totalPrice = Number(row.totalPrice || 0);
        const totalAmount = Number(row.totalAmount || 0);
        const revenue = totalPrice > 0 ? totalPrice : totalAmount;
        return {
          category: row.category,
          objectif: target,
          realise: cnt,
          salesCount: cnt,
          totalPrice: revenue,
          pctAtteinte: target > 0 ? revenue / target : 0,
          contribution: totalCatActivations > 0 ? cnt / totalCatActivations : 0
        };
      });

      const [planRows] = await this.bigquery!.query({
        query: `
          SELECT
            product_name as plan,
            COALESCE(product, 'Autre') as category,
            COUNT(*) as realise,
            SUM(total_price) as totalPrice,
            SUM(amount) as totalAmount
          FROM ${salesTable}
          WHERE close_date >= '${monthStart}' AND close_date <= '${monthEnd}'
            AND product IS NOT NULL
            AND product_name IS NOT NULL
          GROUP BY plan, category
          ORDER BY realise DESC
          LIMIT 30
        `
      });

      const planPerformance = planRows.map((row: any) => ({
        plan: row.plan,
        category: row.category,
        objectif: 0,
        realise: Number(row.realise),
        totalPrice: Number(row.totalPrice || 0) > 0 ? Number(row.totalPrice) : Number(row.totalAmount || 0),
        pctAtteinte: 0
      }));

      const newSalesObj = Math.round(objectifTotal * mixTargets.newSales);
      const upgradeUpsaleObj = Math.round(objectifTotal * mixTargets.upgradeUpsale);
      const winbackObj = Math.round(objectifTotal * mixTargets.winback);
      const migrationObj = Math.round(objectifTotal * mixTargets.migration);

      const newSalesReal = mixMap['newSales']?.cnt || 0;
      const upgradeUpsaleReal = (mixMap['upgradeUpsale']?.cnt || 0);
      const winbackReal = mixMap['winback']?.cnt || 0;
      const migrationReal = mixMap['migration']?.cnt || 0;

      return {
        periodLabel,
        summary: {
          objectifTotal,
          realiseTotal,
          pctAtteinte,
          ecart: realiseTotal - objectifTotal,
          objectifClients,
          realiseClients,
          ratioServicesClient: realiseClients > 0 ? realiseTotal / realiseClients : 0,
          ratioTarget,
          daysElapsed: dailyTrend.length,
          daysInMonth
        },
        mix: {
          newSales: {
            objectif: newSalesObj,
            realise: newSalesReal,
            pct: newSalesObj > 0 ? newSalesReal / newSalesObj : 0
          },
          upgradeUpsale: {
            objectif: upgradeUpsaleObj,
            realise: upgradeUpsaleReal,
            pct: upgradeUpsaleObj > 0 ? upgradeUpsaleReal / upgradeUpsaleObj : 0
          },
          winback: {
            objectif: winbackObj,
            realise: winbackReal,
            pct: winbackObj > 0 ? winbackReal / winbackObj : 0
          },
          migration: {
            objectif: migrationObj,
            realise: migrationReal,
            pct: migrationObj > 0 ? migrationReal / migrationObj : 0
          }
        },
        dailyTrend,
        weeklyProgress,
        posPerformance,
        zonePerformance,
        categoryPerformance,
        planPerformance
      };
    } catch (error) {
      console.error('KPI Tracker data error:', error);
      return {
        periodLabel: '',
        summary: {
          objectifTotal: 0, realiseTotal: 0, pctAtteinte: 0, ecart: 0,
          objectifClients: 0, realiseClients: 0, ratioServicesClient: 0, ratioTarget: 2.0,
          daysElapsed: 0, daysInMonth: 0
        },
        mix: {
          newSales: { objectif: 0, realise: 0, pct: 0 },
          upgradeUpsale: { objectif: 0, realise: 0, pct: 0 },
          winback: { objectif: 0, realise: 0, pct: 0 },
          migration: { objectif: 0, realise: 0, pct: 0 }
        },
        dailyTrend: [],
        weeklyProgress: [],
        posPerformance: [],
        zonePerformance: [],
        categoryPerformance: [],
        planPerformance: []
      };
    }
  }

  async getRetailsKPIDashboard(filters: any = {}) {
    this.initializeBigQuery();

    try {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      
      const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 
                          'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
      const periodLabel = `${monthNames[currentMonth - 1]} ${currentYear}`;

      let whereConditions = this.buildRetailsFilterConditions(filters, [
        `EXTRACT(YEAR FROM close_date) = ${currentYear}`,
        `EXTRACT(MONTH FROM close_date) = ${currentMonth}`,
        "product_category = 'MRC'"
      ]);

      const query = `
        SELECT 
          type,
          COUNT(*) as count,
          COUNT(DISTINCT account_name) as unique_clients,
          SUM(${BigQueryService.RETAILS_REVENUE_COL}) as revenue
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY type
        ORDER BY count DESC
      `;

      const [rows] = await this.bigquery!.query({ query });

      // Calculate totals from real data
      let totalActivations = 0;
      let totalClients = 0;
      let newSalesCount = 0;
      let upgradeUpsaleCount = 0;
      let winbackCount = 0;
      let migrationCount = 0;

      rows.forEach((row: any) => {
        const count = parseInt(row.count) || 0;
        const clients = parseInt(row.unique_clients) || 0;
        totalActivations += count;
        totalClients += clients;

        const type = (row.type || '').toLowerCase();
        if (type.includes('new sales') || type === 'new sales') {
          newSalesCount = count;
        } else if (type.includes('upgrade') || type.includes('upsale')) {
          upgradeUpsaleCount += count;
        } else if (type.includes('winback')) {
          winbackCount = count;
        } else if (type.includes('migration')) {
          migrationCount = count;
        }
      });

      // Targets (configurable - based on Excel screenshot)
      const objectifActivations = 1200;
      const objectifNewSales = 930;
      const objectifUpgradeUpsale = 180;
      const objectifWinback = 60;
      const objectifMigration = 30;
      const objectifClients = 600;
      const ratioClientService = 2;

      const weeklyQuery = `
        SELECT 
          EXTRACT(WEEK FROM close_date) as week_num,
          MIN(close_date) as week_start,
          MAX(close_date) as week_end,
          COUNT(*) as count
        FROM \`${this.projectId}.billing_data_dataset.sales_htv\`
        WHERE ${whereConditions.join(' AND ')}
        GROUP BY week_num
        ORDER BY week_num
      `;

      const [weeklyRows] = await this.bigquery!.query({ query: weeklyQuery });

      // Calculate weekly progression
      const weeklyObjectif = 240; // Weekly target
      let cumulObj = 0;
      let cumulReel = 0;
      const weeklyProgression = weeklyRows.slice(0, 5).map((row: any, index: number) => {
        const realise = parseInt(row.count) || 0;
        cumulObj += weeklyObjectif;
        cumulReel += realise;
        const weekStart = row.week_start?.value || '';
        const weekEnd = row.week_end?.value || '';
        
        return {
          semaine: `S${index + 1}`,
          dates: weekStart && weekEnd ? `${weekStart.slice(5)} - ${weekEnd.slice(5)}` : `Semaine ${index + 1}`,
          objectif: weeklyObjectif,
          realise,
          percentAtteinte: weeklyObjectif > 0 ? (realise / weeklyObjectif) * 100 : 0,
          cumulObj,
          cumulReel,
          percentCumul: cumulObj > 0 ? (cumulReel / cumulObj) * 100 : 0
        };
      });

      // Fill remaining weeks if less than 5
      while (weeklyProgression.length < 5) {
        const index = weeklyProgression.length;
        cumulObj += weeklyObjectif;
        weeklyProgression.push({
          semaine: `S${index + 1}`,
          dates: `Semaine ${index + 1}`,
          objectif: weeklyObjectif,
          realise: 0,
          percentAtteinte: 0,
          cumulObj,
          cumulReel,
          percentCumul: cumulObj > 0 ? (cumulReel / cumulObj) * 100 : 0
        });
      }

      // Build mix tracking
      const mixTracking = [
        {
          type: "New Sales",
          ciblePercent: 75.0,
          realise: newSalesCount,
          realisePercent: totalActivations > 0 ? (newSalesCount / totalActivations) * 100 : 0,
          ecartPercent: 0,
          conforme: false
        },
        {
          type: "Upgrade/Upsale",
          ciblePercent: 15.0,
          realise: upgradeUpsaleCount,
          realisePercent: totalActivations > 0 ? (upgradeUpsaleCount / totalActivations) * 100 : 0,
          ecartPercent: 0,
          conforme: false
        },
        {
          type: "Winback",
          ciblePercent: 5.0,
          realise: winbackCount,
          realisePercent: totalActivations > 0 ? (winbackCount / totalActivations) * 100 : 0,
          ecartPercent: 0,
          conforme: false
        },
        {
          type: "Migration",
          ciblePercent: 5.0,
          realise: migrationCount,
          realisePercent: totalActivations > 0 ? (migrationCount / totalActivations) * 100 : 0,
          ecartPercent: 0,
          conforme: false
        }
      ];

      // Calculate ecart and conforme
      mixTracking.forEach(row => {
        row.ecartPercent = row.realisePercent - row.ciblePercent;
        row.conforme = row.ecartPercent >= -2; // Within 2% tolerance
      });

      return {
        period: periodLabel,
        objectifActivations,
        ratioClientService,
        indicators: [
          {
            label: "Total Activations",
            target: objectifActivations,
            actual: totalActivations,
            percentage: objectifActivations > 0 ? (totalActivations / objectifActivations) * 100 : 0
          },
          {
            label: "New Sales",
            target: objectifNewSales,
            actual: newSalesCount,
            percentage: objectifNewSales > 0 ? (newSalesCount / objectifNewSales) * 100 : 0
          },
          {
            label: "Upgrade/Upsale",
            target: objectifUpgradeUpsale,
            actual: upgradeUpsaleCount,
            percentage: objectifUpgradeUpsale > 0 ? (upgradeUpsaleCount / objectifUpgradeUpsale) * 100 : 0
          },
          {
            label: "Winback",
            target: objectifWinback,
            actual: winbackCount,
            percentage: objectifWinback > 0 ? (winbackCount / objectifWinback) * 100 : 0
          },
          {
            label: "Migration",
            target: objectifMigration,
            actual: migrationCount,
            percentage: objectifMigration > 0 ? (migrationCount / objectifMigration) * 100 : 0
          },
          {
            label: "Clients Acquis",
            target: objectifClients,
            actual: totalClients,
            percentage: objectifClients > 0 ? (totalClients / objectifClients) * 100 : 0
          }
        ],
        summary: {
          totalActivations,
          totalClients,
          ratioClientService: totalClients > 0 ? totalActivations / totalClients : 0,
          overallProgress: objectifActivations > 0 ? Math.round((totalActivations / objectifActivations) * 100) : 0
        },
        mixTracking,
        weeklyProgression
      };
    } catch (error) {
      console.error('Error fetching retails KPI dashboard:', error);
      throw error;
    }
  }
  async getMonthlyRevenueForCorrelation(): Promise<Array<{ month: string; totalMRR: number; subscribers: number; ah: number; hn: number; th: number }>> {
    this.initializeBigQuery();
    try {
      const query = `
        WITH fx_rates AS (
          SELECT 2020 as year, 95.0 as htg_per_usd UNION ALL
          SELECT 2021, 100.0 UNION ALL
          SELECT 2022, 115.0 UNION ALL
          SELECT 2023, 125.0 UNION ALL
          SELECT 2024, 131.0 UNION ALL
          SELECT 2025, 131.0 UNION ALL
          SELECT 2026, 131.0
        )
        SELECT 
          FORMAT_DATE('%Y-%m', b.trans_date) as month,
          SUM(CASE 
            WHEN b.Brand = 'TH' THEN b.subscriptions / COALESCE(fx.htg_per_usd, 131.0)
            ELSE b.subscriptions
          END) as total_mrr,
          COUNT(DISTINCT b.account_id) as subscribers,
          SUM(CASE WHEN b.Brand = 'AH' THEN b.subscriptions ELSE 0 END) as ah_mrr,
          SUM(CASE WHEN b.Brand = 'HN' THEN b.subscriptions ELSE 0 END) as hn_mrr,
          SUM(CASE 
            WHEN b.Brand = 'TH' THEN b.subscriptions / COALESCE(fx.htg_per_usd, 131.0)
            ELSE 0
          END) as th_mrr
        FROM \`${this.projectId}.billing_data_dataset.billing_consolidated\` b
        LEFT JOIN fx_rates fx ON EXTRACT(YEAR FROM b.trans_date) = fx.year
        WHERE b.trans_date >= '2024-06-01'
          AND b.status = 'Active'
        GROUP BY month
        ORDER BY month ASC
      `;
      console.log('Fetching monthly revenue for outage correlation...');
      const [rows] = await this.bigquery!.query({ query });
      return rows.map((r: any) => ({
        month: r.month,
        totalMRR: parseFloat(r.total_mrr) || 0,
        subscribers: parseInt(r.subscribers) || 0,
        ah: parseFloat(r.ah_mrr) || 0,
        hn: parseFloat(r.hn_mrr) || 0,
        th: parseFloat(r.th_mrr) || 0,
      }));
    } catch (error) {
      console.error('Monthly revenue for correlation failed:', error);
      return [];
    }
  }
}

export const bigQueryService = new BigQueryService();