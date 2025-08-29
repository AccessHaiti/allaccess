import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { entitySchema } from "@shared/schema";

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

  const httpServer = createServer(app);
  return httpServer;
}
