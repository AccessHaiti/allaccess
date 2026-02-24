import { z } from "zod";
import { pgTable, text, serial, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const savedQueries = pgTable("saved_queries", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  queryType: text("query_type").notNull(),
  queryConfig: jsonb("query_config").notNull(),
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

export const ALLOWED_EMAIL_DOMAINS = [
  "@accesshaiti.net",
  "@accesshaiti.com",
  "@hainet.ht",
  "@telehaiti.ht",
  "@hainet.net",
  "@telehaiti.net",
] as const;

export const dashboardUsers = pgTable("dashboard_users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  role: text("role").notNull().default("viewer"),
  allowedPages: text("allowed_pages").array().notNull(),
  isActive: boolean("is_active").notNull().default(true),
  emailConfirmed: boolean("email_confirmed").notNull().default(false),
  mustChangePassword: boolean("must_change_password").notNull().default(true),
  confirmationToken: text("confirmation_token"),
  confirmationTokenExpiresAt: timestamp("confirmation_token_expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDashboardUserSchema = createInsertSchema(dashboardUsers).omit({
  id: true,
  createdAt: true,
});

export type InsertDashboardUser = z.infer<typeof insertDashboardUserSchema>;
export type DashboardUser = typeof dashboardUsers.$inferSelect;

export const AVAILABLE_PAGES = [
  { id: "ceo", label: "CEO Dashboard" },
  { id: "kpi-tracker", label: "KPI Tracker" },
  { id: "network-impact", label: "Network Impact" },
  { id: "alez", label: "Alez" },
  { id: "retails", label: "Retails" },
  { id: "billing", label: "Billing" },
  { id: "query-center", label: "Query Center" },
  { id: "field-ops", label: "Field Operations" },
  { id: "fuel-consumption", label: "Fuel Consumption" },
  { id: "bigquery", label: "BigQuery Explorer" },
  { id: "admin", label: "User Management" },
] as const;

export const emailDomainValidator = z.string().email().refine(
  (email) => ALLOWED_EMAIL_DOMAINS.some(domain => email.toLowerCase().endsWith(domain)),
  { message: `Email must use one of: ${ALLOWED_EMAIL_DOMAINS.join(', ')}` }
);

export const createUserSchema = z.object({
  username: emailDomainValidator,
  password: z.string().min(6),
  displayName: z.string().min(1).max(100),
  role: z.enum(["admin", "viewer"]),
  allowedPages: z.array(z.string()).min(1),
  isActive: z.boolean().default(true),
});

export const updateUserSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  role: z.enum(["admin", "viewer"]).optional(),
  allowedPages: z.array(z.string()).min(1).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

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

export const users = null as any;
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

export const dashboardSessions = pgTable("dashboard_sessions", {
  token: text("token").primaryKey(),
  userId: serial("user_id").notNull(),
  username: text("username").notNull(),
  displayName: text("display_name").notNull(),
  role: text("role").notNull(),
  allowedPages: text("allowed_pages").array().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type DashboardSession = typeof dashboardSessions.$inferSelect;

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
