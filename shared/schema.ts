import { z } from "zod";
import { pgTable, text, serial, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

// Saved Queries Table - for storing user reports and queries
export const savedQueries = pgTable("saved_queries", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  queryType: text("query_type").notNull(), // 'report_builder' | 'ai_chat'
  queryConfig: jsonb("query_config").notNull(), // stores metrics, dimensions, filters, etc.
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertSavedQuerySchema = createInsertSchema(savedQueries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSavedQuery = z.infer<typeof insertSavedQuerySchema>;
export type SavedQuery = typeof savedQueries.$inferSelect;

// Analytics Data Types
export const analyticsMetricsSchema = z.object({
  totalTransactions: z.number(),
  totalRevenue: z.number(),
  uniqueCustomers: z.number(),
  arpu: z.number(),
  totalVendors: z.number(),
  totalServicePlans: z.number(),
  totalCities: z.number(),
  totalDepartments: z.number(),
});

export const monthlyTrendSchema = z.object({
  month: z.string(),
  transactions: z.number(),
  revenue: z.number(),
  uniqueCustomers: z.number(),
  avgTransaction: z.number(),
});

export const geographicalDataSchema = z.object({
  city: z.string(),
  department: z.string(),
  transactions: z.number(),
  revenue: z.number(),
  uniqueCustomers: z.number(),
  avgTransaction: z.number(),
  vendorCount: z.number(),
});

export const entitySchema = z.enum(['alez', 'retails', 'telehaiti', 'revenue']);

export const filtersSchema = z.object({
  periode: z.string().optional(),
  departement: z.string().optional(),
  ville: z.string().optional(),
  vendeur: z.string().optional(),
  plan: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export type AnalyticsMetrics = z.infer<typeof analyticsMetricsSchema>;
export type MonthlyTrend = z.infer<typeof monthlyTrendSchema>;
export type GeographicalData = z.infer<typeof geographicalDataSchema>;
export type Entity = z.infer<typeof entitySchema>;
export type Filters = z.infer<typeof filtersSchema>;

// Original user types (keeping for compatibility)
export const users = null as any; // Placeholder since we're not using database
export const insertUserSchema = z.object({
  username: z.string(),
  password: z.string(),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = {
  id: string;
  username: string;
  password: string;
};

// BigQuery Admin Authentication
export const bigQueryAdminSchema = z.object({
  username: z.string(),
  password: z.string(),
});

export const bigQuerySessionSchema = z.object({
  authenticated: z.boolean(),
  expiresAt: z.date().optional(),
});

export type BigQueryAdmin = z.infer<typeof bigQueryAdminSchema>;
export type BigQuerySession = z.infer<typeof bigQuerySessionSchema>;
