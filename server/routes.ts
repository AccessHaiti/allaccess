import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage, switchToBigQuery } from "./storage";
import { entitySchema, bigQueryAdminSchema } from "@shared/schema";
import { bigQueryService } from "./bigquery-service";

// Simple in-memory session store for BigQuery authentication
const bigQuerySessions = new Map<string, { authenticated: boolean; expiresAt: Date }>();

// Middleware to check BigQuery authentication
function requireBigQueryAuth(req: Request & { bigQuerySession?: any }, res: Response, next: NextFunction) {
  const sessionToken = req.headers.authorization?.replace('Bearer ', '') || req.cookies?.bigQuerySession;
  
  if (!sessionToken) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  const session = bigQuerySessions.get(sessionToken);
  if (!session || !session.authenticated || new Date() > session.expiresAt) {
    bigQuerySessions.delete(sessionToken);
    return res.status(401).json({ error: 'Session expired or invalid' });
  }
  
  req.bigQuerySession = session;
  next();
}

// Generate a simple session token
function generateSessionToken(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

export async function registerRoutes(app: Express): Promise<Server> {
  // BigQuery Authentication Routes
  app.post("/api/bigquery/login", async (req, res) => {
    try {
      console.log('BigQuery login attempt:', req.body);
      const { username, password } = bigQueryAdminSchema.parse(req.body);
      console.log('Parsed credentials:', { username, password: password ? '[HIDDEN]' : 'undefined' });
      
      const isValid = await storage.validateBigQueryAdmin(username, password);
      console.log('Validation result:', isValid);
      
      if (!isValid) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      const sessionToken = generateSessionToken();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
      
      bigQuerySessions.set(sessionToken, {
        authenticated: true,
        expiresAt
      });
      
      res.cookie('bigQuerySession', sessionToken, {
        httpOnly: true,
        secure: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
      });
      
      res.json({ 
        success: true, 
        sessionToken,
        expiresAt: expiresAt.toISOString()
      });
    } catch (error) {
      console.error('BigQuery login error:', error);
      res.status(400).json({ error: 'Invalid login data' });
    }
  });

  app.post("/api/bigquery/logout", (req, res) => {
    const sessionToken = req.headers.authorization?.replace('Bearer ', '') || req.cookies?.bigQuerySession;
    if (sessionToken) {
      bigQuerySessions.delete(sessionToken);
    }
    res.clearCookie('bigQuerySession');
    res.json({ success: true });
  });

  app.get("/api/bigquery/session", (req, res) => {
    const sessionToken = req.headers.authorization?.replace('Bearer ', '') || req.cookies?.bigQuerySession;
    
    if (!sessionToken) {
      return res.json({ authenticated: false });
    }
    
    const session = bigQuerySessions.get(sessionToken);
    if (!session || !session.authenticated || new Date() > session.expiresAt) {
      bigQuerySessions.delete(sessionToken);
      return res.json({ authenticated: false });
    }
    
    res.json({ 
      authenticated: true,
      expiresAt: session.expiresAt.toISOString()
    });
  });

  // Analytics API Routes
  
  // Get complete metrics for an entity
  app.get("/api/analytics/:entity/metrics", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query; // Get filters from query parameters
      const metrics = await storage.getCompleteMetrics(entity, filters);
      res.json(metrics);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch metrics" });
    }
  });

  // Get monthly trends for an entity
  app.get("/api/analytics/:entity/trends", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query; // Get filters from query parameters
      const trends = await storage.getMonthlyTrends(entity, filters);
      res.json(trends);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch trends" });
    }
  });

  // Get geographical data for an entity
  app.get("/api/analytics/:entity/geographical", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query; // Get filters from query parameters
      const geoData = await storage.getGeographicalData(entity, filters);
      res.json(geoData);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch geographical data" });
    }
  });

  // Get current year overview data for retails  
  app.get("/api/analytics/:entity/current-year-overview", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const overview = await bigQueryService.getCurrentYearOverview(entity);
      res.json(overview);
    } catch (error) {
      console.error(`Failed to get current year overview for ${req.params.entity}:`, error);
      res.status(500).json({ error: "Failed to fetch current year overview" });
    }
  });

  // Get sales targets data for retails
  app.get("/api/analytics/:entity/current-month-targets", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query;
      const salesTargets = await bigQueryService.getSalesTargets(entity, filters);
      res.json(salesTargets);
    } catch (error) {
      console.error('Error fetching sales targets:', error);
      res.status(500).json({ error: "Failed to fetch sales targets" });
    }
  });

  // Get sales to date data for retails
  app.get("/api/analytics/:entity/sales-to-date", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query;
      const salesToDate = await bigQueryService.getSalesToDate(entity, filters);
      res.json(salesToDate);
    } catch (error) {
      console.error('Error fetching sales to date:', error);
      res.status(500).json({ error: "Failed to fetch sales to date" });
    }
  });

  // Get plan performance data for an entity
  app.get("/api/analytics/:entity/plans", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query; // Get filters from query parameters
      const planData = await storage.getPlanData(entity, filters);
      res.json(planData);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch plan data" });
    }
  });

  // Get city trends comparison data
  app.get("/api/analytics/:entity/city-trends", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const data = await storage.getCityTrends(entity);
      res.json(data);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch city trends data" });
    }
  });

  // Get department trends comparison data
  app.get("/api/analytics/:entity/department-trends", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query; // Get filters from query parameters
      const data = await storage.getDepartmentTrends(entity, filters);
      res.json(data);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch department trends data" });
    }
  });

  // Get region trends comparison data
  app.get("/api/analytics/:entity/region-trends", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query; // Get filters from query parameters
      const data = await storage.getRegionTrends(entity, filters);
      res.json(data);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch region trends data" });
    }
  });

  // Get new customer trends for an entity
  app.get("/api/analytics/:entity/new-customers", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query; // Get filters from query parameters
      const newCustomerData = await bigQueryService.getNewCustomerTrends(entity, filters);
      res.json(newCustomerData);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch new customer trends" });
    }
  });

  // Get new sales metrics for an entity (from sales_alez table)
  app.get("/api/analytics/:entity/new-sales", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query; // Get filters from query parameters
      const newSalesData = await bigQueryService.getNewSalesMetrics(entity, filters);
      res.json(newSalesData);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch new sales metrics" });
    }
  });

  // Get filter options for an entity
  app.get("/api/analytics/:entity/filter-options", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filterOptions = await bigQueryService.getFilterOptions(entity);
      res.json(filterOptions);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch filter options" });
    }
  });

  // Get Month-to-Date performance comparison
  app.get("/api/analytics/:entity/mtd-performance", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query; // Get filters from query parameters
      const mtdData = await bigQueryService.getMTDPerformance(entity, filters);
      res.json(mtdData);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch MTD performance" });
    }
  });

  // Get prepaid churn analysis (90-day inactivity window)
  app.get("/api/analytics/alez/prepaid-churn", async (req, res) => {
    try {
      const filters = req.query; // Get filters from query parameters
      const churnData = await bigQueryService.getPrepaidChurn(filters);
      res.json(churnData);
    } catch (error) {
      console.error('Error fetching prepaid churn:', error);
      res.status(500).json({ error: "Failed to fetch prepaid churn data" });
    }
  });

  // Get projections for new sales, revenue, clients, and churn
  app.get("/api/analytics/alez/projections", async (req, res) => {
    try {
      const filters = req.query; // Get filters from query parameters
      const projections = await bigQueryService.getProjections(filters);
      res.json(projections);
    } catch (error) {
      console.error('Error fetching projections:', error);
      res.status(500).json({ error: "Failed to fetch projections data" });
    }
  });

  // BigQuery connection and testing routes
  app.post("/api/bigquery/initialize", async (req, res) => {
    try {
      const success = await switchToBigQuery();
      if (success) {
        const isConnected = await bigQueryService.testConnection();
        res.json({ 
          success: true, 
          connected: isConnected, 
          message: isConnected ? "BigQuery connected successfully" : "BigQuery initialized but connection test failed"
        });
      } else {
        res.status(500).json({ success: false, message: "Failed to initialize BigQuery" });
      }
    } catch (error: any) {
      res.status(500).json({ success: false, message: "BigQuery initialization error", error: error.message });
    }
  });

  app.get("/api/bigquery/status", async (req, res) => {
    try {
      const isConnected = await bigQueryService.testConnection();
      res.json({ connected: isConnected });
    } catch (error: any) {
      res.json({ connected: false, error: error.message });
    }
  });

  // Debug endpoint to check credentials
  app.get("/api/bigquery/debug", async (req, res) => {
    try {
      const credentials = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS;
      if (!credentials) {
        return res.json({ 
          error: "No credentials found",
          env_vars: Object.keys(process.env).filter(key => key.includes('GOOGLE'))
        });
      }
      
      res.json({
        credentials_length: credentials.length,
        first_100_chars: credentials.substring(0, 100),
        last_100_chars: credentials.substring(credentials.length - 100),
        has_private_key: credentials.includes('private_key'),
        has_client_email: credentials.includes('client_email'),
        project_id: process.env.GOOGLE_CLOUD_PROJECT_ID
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // List BigQuery datasets
  app.get('/api/bigquery/datasets', requireBigQueryAuth, async (req, res) => {
    try {
      const datasets = await bigQueryService.listDatasets();
      res.json({ datasets });
    } catch (error) {
      console.error('Failed to list datasets:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // List tables in a dataset
  app.get('/api/bigquery/datasets/:datasetId/tables', requireBigQueryAuth, async (req, res) => {
    try {
      const { datasetId } = req.params;
      const tables = await bigQueryService.listTables(datasetId);
      res.json({ tables });
    } catch (error) {
      console.error('Failed to list tables:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Get table schema
  app.get('/api/bigquery/datasets/:datasetId/tables/:tableId/schema', requireBigQueryAuth, async (req, res) => {
    try {
      const { datasetId, tableId } = req.params;
      const schema = await bigQueryService.getTableSchema(datasetId, tableId);
      res.json(schema);
    } catch (error) {
      console.error('Failed to get table schema:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Preview table data
  app.get('/api/bigquery/datasets/:datasetId/tables/:tableId/preview', requireBigQueryAuth, async (req, res) => {
    try {
      const { datasetId, tableId } = req.params;
      const limit = parseInt(req.query.limit as string) || 10;
      const data = await bigQueryService.previewTable(datasetId, tableId, limit);
      res.json({ data });
    } catch (error) {
      console.error('Failed to preview table:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Debug credentials endpoint
  app.get('/api/bigquery/debug', requireBigQueryAuth, async (req, res) => {
    try {
      const credentials = process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
      const projectId = process.env.GOOGLE_CLOUD_PROJECT_ID;
      
      const debug = {
        hasCredentials: !!credentials,
        hasProjectId: !!projectId,
        projectId: projectId,
        credentialsLength: credentials?.length || 0,
        credentialsStart: credentials?.substring(0, 50) || '',
        credentialsIsJson: credentials?.startsWith('{') || false,
        credentialsIsBase64: /^[A-Za-z0-9+/]+=*$/.test(credentials || '') || false
      };
      
      res.json(debug);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Revenue Analytics Routes
  app.get("/api/analytics/revenue/overview", async (req, res) => {
    try {
      const overview = await bigQueryService.getRevenueOverview('revenue');
      res.json(overview);
    } catch (error) {
      console.error('Revenue overview error:', error);
      res.status(500).json({ error: "Failed to fetch revenue overview" });
    }
  });

  app.get("/api/analytics/revenue/trends", async (req, res) => {
    try {
      const trends = await bigQueryService.getRevenueTrends('revenue');
      res.json(trends);
    } catch (error) {
      console.error('Revenue trends error:', error);
      res.status(500).json({ error: "Failed to fetch revenue trends" });
    }
  });

  app.get("/api/analytics/revenue/by-entity", async (req, res) => {
    try {
      const data = await bigQueryService.getRevenueByEntity('revenue');
      res.json(data);
    } catch (error) {
      console.error('Revenue by entity error:', error);
      res.status(500).json({ error: "Failed to fetch revenue by entity" });
    }
  });

  app.get("/api/analytics/revenue/by-service", async (req, res) => {
    try {
      const data = await bigQueryService.getRevenueByService('revenue');
      res.json(data);
    } catch (error) {
      console.error('Revenue by service error:', error);
      res.status(500).json({ error: "Failed to fetch revenue by service" });
    }
  });

  app.get("/api/analytics/revenue/churn", async (req, res) => {
    try {
      const churnData = await bigQueryService.getChurnAnalysis('revenue');
      res.json(churnData);
    } catch (error) {
      console.error('Churn analysis error:', error);
      res.status(500).json({ error: "Failed to fetch churn analysis" });
    }
  });

  app.get("/api/analytics/revenue/explore-transactions", async (req, res) => {
    try {
      const data = await bigQueryService.exploreTransactionTypes('revenue');
      res.json(data);
    } catch (error) {
      console.error('Explore transactions error:', error);
      res.status(500).json({ error: "Failed to explore transaction types" });
    }
  });

  app.get("/api/analytics/revenue/year-over-year", async (req, res) => {
    try {
      const data = await bigQueryService.getYearOverYearComparison('revenue');
      res.json(data);
    } catch (error) {
      console.error('Year-over-year comparison error:', error);
      res.status(500).json({ error: "Failed to fetch year-over-year comparison" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
