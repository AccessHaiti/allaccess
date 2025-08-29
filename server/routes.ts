import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage, switchToBigQuery } from "./storage";
import { entitySchema } from "@shared/schema";
import { bigQueryService } from "./bigquery-service";

export async function registerRoutes(app: Express): Promise<Server> {
  // Analytics API Routes
  
  // Get complete metrics for an entity
  app.get("/api/analytics/:entity/metrics", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const metrics = await storage.getCompleteMetrics(entity);
      res.json(metrics);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch metrics" });
    }
  });

  // Get monthly trends for an entity
  app.get("/api/analytics/:entity/trends", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const trends = await storage.getMonthlyTrends(entity);
      res.json(trends);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch trends" });
    }
  });

  // Get geographical data for an entity
  app.get("/api/analytics/:entity/geographical", async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const geoData = await storage.getGeographicalData(entity);
      res.json(geoData);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch geographical data" });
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
    } catch (error) {
      res.status(500).json({ success: false, message: "BigQuery initialization error", error: error.message });
    }
  });

  app.get("/api/bigquery/status", async (req, res) => {
    try {
      const isConnected = await bigQueryService.testConnection();
      res.json({ connected: isConnected });
    } catch (error) {
      res.json({ connected: false, error: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
