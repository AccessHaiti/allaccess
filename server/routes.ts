import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage, switchToBigQuery } from "./storage";
import { entitySchema, bigQueryAdminSchema, insertSavedQuerySchema, dashboardUsers, dashboardSessions, createUserSchema, updateUserSchema, AVAILABLE_PAGES, ALLOWED_EMAIL_DOMAINS } from "@shared/schema";
import { sendConfirmationEmail, getConfirmationUrl } from "./email-service";
import { bigQueryService } from "./bigquery-service";
import { aiChatService } from "./ai-chat-service";
import { OutageService, OutageFilters } from "./outage-service";
import { subscriberService } from "./subscriber-service";
import { fuelService } from "./fuel-service";

const outageService = new OutageService();
import { db } from "./db";
import { savedQueries } from "@shared/schema";
import { eq, lt } from "drizzle-orm";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import bcrypt from "bcryptjs";

interface SessionData {
  userId: number;
  username: string;
  displayName: string;
  role: string;
  allowedPages: string[];
  expiresAt: Date;
}

const sessionCache = new Map<string, SessionData>();

function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

async function storeSession(token: string, data: SessionData) {
  sessionCache.set(token, data);
  try {
    await db.insert(dashboardSessions).values({
      token,
      userId: data.userId,
      username: data.username,
      displayName: data.displayName,
      role: data.role,
      allowedPages: data.allowedPages,
      expiresAt: data.expiresAt,
    }).onConflictDoUpdate({
      target: dashboardSessions.token,
      set: {
        userId: data.userId,
        username: data.username,
        displayName: data.displayName,
        role: data.role,
        allowedPages: data.allowedPages,
        expiresAt: data.expiresAt,
      },
    });
  } catch (e) {
    console.error("Failed to persist session:", e);
  }
}

async function getSession(token: string): Promise<SessionData | null> {
  const cached = sessionCache.get(token);
  if (cached) {
    if (new Date() > cached.expiresAt) {
      sessionCache.delete(token);
      db.delete(dashboardSessions).where(eq(dashboardSessions.token, token)).catch(() => {});
      return null;
    }
    return cached;
  }
  try {
    const [row] = await db.select().from(dashboardSessions).where(eq(dashboardSessions.token, token));
    if (!row || new Date() > row.expiresAt) {
      if (row) db.delete(dashboardSessions).where(eq(dashboardSessions.token, token)).catch(() => {});
      return null;
    }
    const session: SessionData = {
      userId: row.userId,
      username: row.username,
      displayName: row.displayName,
      role: row.role,
      allowedPages: row.allowedPages,
      expiresAt: row.expiresAt,
    };
    sessionCache.set(token, session);
    return session;
  } catch (e) {
    console.error("Failed to load session from DB:", e);
    return null;
  }
}

async function deleteSession(token: string) {
  sessionCache.delete(token);
  try {
    await db.delete(dashboardSessions).where(eq(dashboardSessions.token, token));
  } catch (e) {
    console.error("Failed to delete session:", e);
  }
}

async function requireAuthAsync(req: Request & { session?: SessionData }, res: Response, next: NextFunction) {
  const sessionToken = req.headers.authorization?.replace('Bearer ', '') || req.cookies?.dashboardSession;
  
  if (!sessionToken) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  const session = await getSession(sessionToken);
  if (!session) {
    return res.status(401).json({ error: 'Session expired or invalid' });
  }
  
  req.session = session;
  next();
}

function requirePage(page: string) {
  return (req: Request & { session?: SessionData }, res: Response, next: NextFunction) => {
    if (!req.session) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (req.session.role === 'admin') return next();
    if (!req.session.allowedPages.includes(page)) {
      return res.status(403).json({ error: 'You do not have access to this resource' });
    }
    next();
  };
}

function requireAdmin(req: Request & { session?: SessionData }, res: Response, next: NextFunction) {
  if (!req.session || req.session.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

async function seedAdminUser() {
  const adminUsername = process.env.DASHBOARD_USERNAME;
  const adminPassword = process.env.DASHBOARD_PASSWORD;
  if (!adminUsername || !adminPassword) return;

  const existing = await db.select().from(dashboardUsers).where(eq(dashboardUsers.username, adminUsername.toLowerCase()));
  if (existing.length === 0) {
    const hash = await bcrypt.hash(adminPassword, 10);
    await db.insert(dashboardUsers).values({
      username: adminUsername.toLowerCase(),
      passwordHash: hash,
      displayName: "Administrator",
      role: "admin",
      allowedPages: AVAILABLE_PAGES.map(p => p.id),
      isActive: true,
      emailConfirmed: true,
      mustChangePassword: false,
    });
    console.log(`✅ Admin user "${adminUsername}" created`);
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  await seedAdminUser();

  app.use("/api/analytics", requireAuthAsync);
  app.use("/api/bigquery/datasets", requireAuthAsync);
  app.use("/api/bigquery/debug", requireAuthAsync);
  app.use("/api/bigquery/initialize", requireAuthAsync);
  app.use("/api/bigquery/status", requireAuthAsync);
  app.use("/api/query-center", requireAuthAsync);
  app.use("/api/saved-queries", requireAuthAsync);
  app.use("/api/admin", requireAuthAsync, requireAdmin);

  app.get("/api/auth/confirm", async (req, res) => {
    try {
      const token = req.query.token as string;
      if (!token) {
        return res.status(400).json({ error: 'Confirmation token is required' });
      }

      const [user] = await db.select().from(dashboardUsers).where(eq(dashboardUsers.confirmationToken, token));
      if (!user) {
        return res.status(400).json({ error: 'Invalid or expired confirmation token' });
      }
      if (user.confirmationTokenExpiresAt && new Date() > user.confirmationTokenExpiresAt) {
        return res.status(400).json({ error: 'Confirmation token has expired. Contact your administrator.' });
      }

      res.json({
        valid: true,
        email: user.username,
        displayName: user.displayName,
        alreadyConfirmed: user.emailConfirmed,
      });
    } catch (error) {
      console.error('Error validating confirmation token:', error);
      res.status(500).json({ error: 'Failed to validate token' });
    }
  });

  app.post("/api/auth/confirm", async (req, res) => {
    try {
      const { token, newPassword } = req.body;
      if (!token || !newPassword || newPassword.length < 6) {
        return res.status(400).json({ error: 'Token and a new password (min 6 characters) are required' });
      }

      const [user] = await db.select().from(dashboardUsers).where(eq(dashboardUsers.confirmationToken, token));
      if (!user) {
        return res.status(400).json({ error: 'Invalid or expired confirmation token' });
      }
      if (user.confirmationTokenExpiresAt && new Date() > user.confirmationTokenExpiresAt) {
        return res.status(400).json({ error: 'Confirmation token has expired. Contact your administrator.' });
      }

      const hash = await bcrypt.hash(newPassword, 10);
      await db.update(dashboardUsers)
        .set({
          passwordHash: hash,
          emailConfirmed: true,
          mustChangePassword: false,
          confirmationToken: null,
          confirmationTokenExpiresAt: null,
        })
        .where(eq(dashboardUsers.id, user.id));

      res.json({ success: true, message: 'Email confirmed and password set. You can now log in.' });
    } catch (error) {
      console.error('Error confirming account:', error);
      res.status(500).json({ error: 'Failed to confirm account' });
    }
  });

  app.post("/api/admin/users/:id/resend-invitation", requireAuthAsync, requireAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const [user] = await db.select().from(dashboardUsers).where(eq(dashboardUsers.id, userId));
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      if (user.emailConfirmed) {
        return res.status(400).json({ error: 'User has already confirmed their email' });
      }

      const newToken = crypto.randomBytes(32).toString('hex');
      const tokenExpiry = new Date(Date.now() + 48 * 60 * 60 * 1000);
      const tempPassword = crypto.randomBytes(6).toString('base64url');
      const hash = await bcrypt.hash(tempPassword, 10);

      await db.update(dashboardUsers)
        .set({
          confirmationToken: newToken,
          confirmationTokenExpiresAt: tokenExpiry,
          passwordHash: hash,
        })
        .where(eq(dashboardUsers.id, userId));

      const emailSent = await sendConfirmationEmail(user.username, user.displayName, tempPassword, newToken);
      const confirmationLink = getConfirmationUrl(newToken);
      res.json({ success: true, emailSent, confirmationLink, tempPassword });
    } catch (error) {
      console.error('Error resending invitation:', error);
      res.status(500).json({ error: 'Failed to resend invitation' });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = bigQueryAdminSchema.parse(req.body);
      
      const [user] = await db.select().from(dashboardUsers).where(eq(dashboardUsers.username, username.toLowerCase()));
      
      if (!user || !user.isActive) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const validPassword = await bcrypt.compare(password, user.passwordHash);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      if (user.mustChangePassword || !user.emailConfirmed) {
        return res.status(200).json({ 
          success: false,
          mustChangePassword: true,
          userId: user.id,
          message: 'Please set a new password to activate your account.'
        });
      }
      
      const sessionToken = generateSessionToken();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      
      await storeSession(sessionToken, {
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        allowedPages: user.allowedPages,
        expiresAt,
      });
      
      res.cookie('dashboardSession', sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000,
      });
      
      res.json({ 
        success: true, 
        sessionToken,
        user: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          allowedPages: user.allowedPages,
        },
        expiresAt: expiresAt.toISOString(),
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(400).json({ error: 'Invalid login data' });
    }
  });

  app.post("/api/auth/set-password", async (req, res) => {
    try {
      const { userId, currentPassword, newPassword } = req.body;
      if (!userId || !currentPassword || !newPassword || newPassword.length < 6) {
        return res.status(400).json({ error: 'Current password, and new password (min 6 characters) are required' });
      }

      const [user] = await db.select().from(dashboardUsers).where(eq(dashboardUsers.id, userId));
      if (!user || !user.isActive) {
        return res.status(401).json({ error: 'Invalid request' });
      }

      if (user.emailConfirmed && !user.mustChangePassword) {
        return res.status(403).json({ error: 'Password change not required. Use your existing credentials to log in.' });
      }

      const validPassword = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!validPassword) {
        return res.status(401).json({ error: 'Current password is incorrect' });
      }

      const hash = await bcrypt.hash(newPassword, 10);
      await db.update(dashboardUsers)
        .set({
          passwordHash: hash,
          emailConfirmed: true,
          mustChangePassword: false,
          confirmationToken: null,
          confirmationTokenExpiresAt: null,
        })
        .where(eq(dashboardUsers.id, user.id));

      const sessionToken = generateSessionToken();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await storeSession(sessionToken, {
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        allowedPages: user.allowedPages,
        expiresAt,
      });

      res.cookie('dashboardSession', sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000,
      });

      res.json({
        success: true,
        sessionToken,
        user: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          allowedPages: user.allowedPages,
        },
        expiresAt: expiresAt.toISOString(),
      });
    } catch (error) {
      console.error('Set password error:', error);
      res.status(500).json({ error: 'Failed to set password' });
    }
  });

  app.post("/api/bigquery/login", async (req, res) => {
    try {
      const { username, password } = bigQueryAdminSchema.parse(req.body);
      
      const [user] = await db.select().from(dashboardUsers).where(eq(dashboardUsers.username, username.toLowerCase()));
      
      if (!user || !user.isActive) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      if (!user.emailConfirmed) {
        return res.status(403).json({ error: 'Please confirm your email first.' });
      }
      
      const validPassword = await bcrypt.compare(password, user.passwordHash);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      const sessionToken = generateSessionToken();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      
      await storeSession(sessionToken, {
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        allowedPages: user.allowedPages,
        expiresAt,
      });
      
      res.cookie('dashboardSession', sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000,
      });
      
      res.json({ 
        success: true, 
        sessionToken,
        user: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          allowedPages: user.allowedPages,
        },
        expiresAt: expiresAt.toISOString(),
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(400).json({ error: 'Invalid login data' });
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    const sessionToken = req.headers.authorization?.replace('Bearer ', '') || req.cookies?.dashboardSession;
    if (sessionToken) {
      await deleteSession(sessionToken);
    }
    res.clearCookie('dashboardSession');
    res.clearCookie('bigQuerySession');
    res.json({ success: true });
  });

  app.post("/api/bigquery/logout", async (req, res) => {
    const sessionToken = req.headers.authorization?.replace('Bearer ', '') || req.cookies?.dashboardSession;
    if (sessionToken) {
      await deleteSession(sessionToken);
    }
    res.clearCookie('dashboardSession');
    res.clearCookie('bigQuerySession');
    res.json({ success: true });
  });

  app.get("/api/auth/session", async (req, res) => {
    const sessionToken = req.headers.authorization?.replace('Bearer ', '') || req.cookies?.dashboardSession;
    
    if (!sessionToken) {
      return res.json({ authenticated: false });
    }
    
    const session = await getSession(sessionToken);
    if (!session) {
      return res.json({ authenticated: false });
    }
    
    res.json({ 
      authenticated: true,
      user: {
        id: session.userId,
        username: session.username,
        displayName: session.displayName,
        role: session.role,
        allowedPages: session.allowedPages,
      },
      expiresAt: session.expiresAt.toISOString(),
    });
  });

  app.get("/api/bigquery/session", async (req, res) => {
    const sessionToken = req.headers.authorization?.replace('Bearer ', '') || req.cookies?.dashboardSession;
    
    if (!sessionToken) {
      return res.json({ authenticated: false });
    }
    
    const session = await getSession(sessionToken);
    if (!session) {
      return res.json({ authenticated: false });
    }
    
    res.json({ 
      authenticated: true,
      user: {
        id: session.userId,
        username: session.username,
        displayName: session.displayName,
        role: session.role,
        allowedPages: session.allowedPages,
      },
      expiresAt: session.expiresAt.toISOString(),
    });
  });

  app.get("/api/admin/users", async (_req, res) => {
    try {
      const allUsers = await db.select({
        id: dashboardUsers.id,
        username: dashboardUsers.username,
        displayName: dashboardUsers.displayName,
        role: dashboardUsers.role,
        allowedPages: dashboardUsers.allowedPages,
        isActive: dashboardUsers.isActive,
        emailConfirmed: dashboardUsers.emailConfirmed,
        createdAt: dashboardUsers.createdAt,
      }).from(dashboardUsers);
      res.json(allUsers);
    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  });

  app.post("/api/admin/users", async (req, res) => {
    try {
      const data = createUserSchema.parse(req.body);
      const hash = await bcrypt.hash(data.password, 10);
      const confirmationToken = crypto.randomBytes(32).toString('hex');
      const tokenExpiry = new Date(Date.now() + 48 * 60 * 60 * 1000);
      
      const [newUser] = await db.insert(dashboardUsers).values({
        username: data.username.toLowerCase(),
        passwordHash: hash,
        displayName: data.displayName,
        role: data.role,
        allowedPages: data.allowedPages,
        isActive: data.isActive,
        emailConfirmed: false,
        mustChangePassword: true,
        confirmationToken,
        confirmationTokenExpiresAt: tokenExpiry,
      }).returning({
        id: dashboardUsers.id,
        username: dashboardUsers.username,
        displayName: dashboardUsers.displayName,
        role: dashboardUsers.role,
        allowedPages: dashboardUsers.allowedPages,
        isActive: dashboardUsers.isActive,
        emailConfirmed: dashboardUsers.emailConfirmed,
        createdAt: dashboardUsers.createdAt,
      });

      const emailSent = await sendConfirmationEmail(
        data.username.toLowerCase(),
        data.displayName,
        data.password,
        confirmationToken,
      );
      
      const confirmationLink = !emailSent ? getConfirmationUrl(confirmationToken) : undefined;
      res.json({ ...newUser, emailSent, confirmationLink });
    } catch (error: any) {
      if (error.code === '23505') {
        return res.status(400).json({ error: 'An account with this email already exists' });
      }
      console.error('Error creating user:', error);
      res.status(400).json({ error: error.message || 'Failed to create user' });
    }
  });

  app.patch("/api/admin/users/:id", async (req: Request & { session?: SessionData }, res) => {
    try {
      const userId = parseInt(req.params.id);
      const data = updateUserSchema.parse(req.body);
      
      const updateData: any = {};
      if (data.displayName !== undefined) updateData.displayName = data.displayName;
      if (data.role !== undefined) updateData.role = data.role;
      if (data.allowedPages !== undefined) updateData.allowedPages = data.allowedPages;
      if (data.isActive !== undefined) updateData.isActive = data.isActive;
      if (data.password) updateData.passwordHash = await bcrypt.hash(data.password, 10);
      
      const [updated] = await db.update(dashboardUsers)
        .set(updateData)
        .where(eq(dashboardUsers.id, userId))
        .returning({
          id: dashboardUsers.id,
          username: dashboardUsers.username,
          displayName: dashboardUsers.displayName,
          role: dashboardUsers.role,
          allowedPages: dashboardUsers.allowedPages,
          isActive: dashboardUsers.isActive,
          createdAt: dashboardUsers.createdAt,
        });
      
      if (!updated) {
        return res.status(404).json({ error: 'User not found' });
      }

      if (data.isActive === false) {
        await db.delete(dashboardSessions).where(eq(dashboardSessions.userId, userId));
        sessionCache.clear();
      } else if (data.allowedPages || data.role) {
        const updateFields: Record<string, any> = {};
        if (data.allowedPages) updateFields.allowedPages = data.allowedPages;
        if (data.role) updateFields.role = data.role;
        await db.update(dashboardSessions).set(updateFields).where(eq(dashboardSessions.userId, userId));
        sessionCache.clear();
      }
      
      res.json(updated);
    } catch (error: any) {
      console.error('Error updating user:', error);
      res.status(400).json({ error: error.message || 'Failed to update user' });
    }
  });

  app.delete("/api/admin/users/:id", async (req: Request & { session?: SessionData }, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (req.session?.userId === userId) {
        return res.status(400).json({ error: 'Cannot delete your own account' });
      }
      
      await db.delete(dashboardUsers).where(eq(dashboardUsers.id, userId));
      
      await db.delete(dashboardSessions).where(eq(dashboardSessions.userId, userId));
      sessionCache.clear();
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting user:', error);
      res.status(500).json({ error: 'Failed to delete user' });
    }
  });

  app.get("/api/admin/available-pages", (_req, res) => {
    res.json(AVAILABLE_PAGES);
  });

  // CEO Dashboard - Network Summary (no network-impact page permission needed)
  app.get("/api/analytics/ceo/network-summary", requireAuthAsync, requirePage("ceo-dashboard"), async (_req: any, res) => {
    try {
      outageService.loadData();
      const summary = outageService.getOutageSummary({});
      const monthlyStats = outageService.getMonthlyOutageStats({});
      const deptStats = outageService.getDepartmentOutageStats({});
      const topSites = outageService.getTopOutageSites(5, {});

      const last6Months = monthlyStats.slice(-6);
      const prev6Months = monthlyStats.slice(-12, -6);

      const recentIncidents = last6Months.reduce((s, m) => s + m.totalIncidents, 0);
      const prevIncidents = prev6Months.reduce((s, m) => s + m.totalIncidents, 0);
      const incidentTrend = prevIncidents > 0 ? ((recentIncidents - prevIncidents) / prevIncidents) * 100 : null;

      const recentDowntime = last6Months.reduce((s, m) => s + m.totalDowntimeHours, 0);
      const prevDowntime = prev6Months.reduce((s, m) => s + m.totalDowntimeHours, 0);
      const downtimeTrend = prevDowntime > 0 ? ((recentDowntime - prevDowntime) / prevDowntime) * 100 : null;

      res.json({
        totalEvents: summary.totalEvents,
        totalDowntimeHours: summary.totalDowntimeHours,
        avgDurationHours: summary.avgDurationHours,
        uniqueSitesAffected: summary.uniqueSitesAffected,
        totalSites: summary.totalSites,
        dateRange: summary.dateRange,
        problemTypes: summary.problemTypes.slice(0, 5),
        topDepartments: deptStats.slice(0, 5),
        topSites: topSites,
        monthlyTrend: last6Months,
        incidentTrend: incidentTrend !== null ? Math.round(incidentTrend * 10) / 10 : null,
        downtimeTrend: downtimeTrend !== null ? Math.round(downtimeTrend * 10) / 10 : null,
        recentIncidents,
        recentDowntimeHours: Math.round(recentDowntime),
      });
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch network summary" });
    }
  });

  // Fuel Consumption Analytics Routes (must be before :entity routes)
  app.get("/api/analytics/fuel/filter-options", requireAuthAsync, requirePage("fuel-consumption"), async (_req: any, res) => {
    try {
      res.json(fuelService.getFilterOptions());
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch fuel filter options" });
    }
  });

  app.get("/api/analytics/fuel/summary", requireAuthAsync, requirePage("fuel-consumption"), async (req: any, res) => {
    try {
      const filters = {
        year: req.query.year ? parseInt(req.query.year as string) : undefined,
        site: req.query.site as string || undefined,
        supplier: req.query.supplier as string || undefined,
        month: req.query.month as string || undefined,
      };
      res.json(fuelService.getSummary(filters));
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch fuel summary" });
    }
  });

  app.get("/api/analytics/fuel/monthly-trend", requireAuthAsync, requirePage("fuel-consumption"), async (req: any, res) => {
    try {
      const filters = {
        year: req.query.year ? parseInt(req.query.year as string) : undefined,
        site: req.query.site as string || undefined,
        supplier: req.query.supplier as string || undefined,
      };
      res.json(fuelService.getMonthlyTrend(filters));
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch monthly trend" });
    }
  });

  app.get("/api/analytics/fuel/yearly-comparison", requireAuthAsync, requirePage("fuel-consumption"), async (_req: any, res) => {
    try {
      res.json(fuelService.getYearlyComparison());
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch yearly comparison" });
    }
  });

  app.get("/api/analytics/fuel/top-sites", requireAuthAsync, requirePage("fuel-consumption"), async (req: any, res) => {
    try {
      const filters = {
        year: req.query.year ? parseInt(req.query.year as string) : undefined,
        supplier: req.query.supplier as string || undefined,
      };
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 15;
      res.json(fuelService.getTopSites(filters, limit));
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch top sites" });
    }
  });

  app.get("/api/analytics/fuel/supplier-breakdown", requireAuthAsync, requirePage("fuel-consumption"), async (req: any, res) => {
    try {
      const filters = {
        year: req.query.year ? parseInt(req.query.year as string) : undefined,
        site: req.query.site as string || undefined,
      };
      res.json(fuelService.getSupplierBreakdown(filters));
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch supplier breakdown" });
    }
  });

  app.get("/api/analytics/fuel/price-trend", requireAuthAsync, requirePage("fuel-consumption"), async (req: any, res) => {
    try {
      const filters = {
        site: req.query.site as string || undefined,
      };
      res.json(fuelService.getPriceTrend(filters));
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch price trend" });
    }
  });

  app.get("/api/analytics/fuel/records", requireAuthAsync, requirePage("fuel-consumption"), async (req: any, res) => {
    try {
      const filters = {
        year: req.query.year ? parseInt(req.query.year as string) : undefined,
        site: req.query.site as string || undefined,
        supplier: req.query.supplier as string || undefined,
        month: req.query.month as string || undefined,
      };
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const pageSize = req.query.pageSize ? parseInt(req.query.pageSize as string) : 50;
      res.json(fuelService.getDetailedRecords(filters, page, pageSize));
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch fuel records" });
    }
  });

  app.get("/api/analytics/fuel/seasonal-patterns", requireAuthAsync, requirePage("fuel-consumption"), async (_req: any, res) => {
    try {
      res.json(fuelService.getSeasonalPatterns());
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch seasonal patterns" });
    }
  });

  app.get("/api/analytics/fuel/cost-anomalies", requireAuthAsync, requirePage("fuel-consumption"), async (req: any, res) => {
    try {
      const filters = {
        year: req.query.year ? parseInt(req.query.year as string) : undefined,
        site: req.query.site as string || undefined,
      };
      res.json(fuelService.getCostAnomalies(filters));
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch cost anomalies" });
    }
  });

  app.get("/api/analytics/fuel/site-efficiency", requireAuthAsync, requirePage("fuel-consumption"), async (req: any, res) => {
    try {
      const filters = {
        year: req.query.year ? parseInt(req.query.year as string) : undefined,
      };
      res.json(fuelService.getSiteEfficiency(filters));
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch site efficiency" });
    }
  });

  app.get("/api/analytics/fuel/month-over-month", requireAuthAsync, requirePage("fuel-consumption"), async (_req: any, res) => {
    try {
      res.json(fuelService.getMonthOverMonth());
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch month-over-month data" });
    }
  });

  app.get("/api/analytics/fuel/exchange-rate-impact", requireAuthAsync, requirePage("fuel-consumption"), async (_req: any, res) => {
    try {
      res.json(fuelService.getExchangeRateImpact());
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch exchange rate impact" });
    }
  });

  app.get("/api/analytics/fuel/cost-heatmap", requireAuthAsync, requirePage("fuel-consumption"), async (_req: any, res) => {
    try {
      res.json(fuelService.getCostHeatmap());
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch cost heatmap" });
    }
  });

  app.get("/api/analytics/field-ops/summary", requireAuthAsync, requirePage("field-ops"), async (_req: any, res) => {
    try {
      const summary = await bigQueryService.getFieldOpsSummary();
      res.json(summary);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch field ops summary" });
    }
  });

  app.get("/api/analytics/field-ops/work-types", requireAuthAsync, requirePage("field-ops"), async (_req: any, res) => {
    try {
      const workTypes = await bigQueryService.getFieldOpsWorkTypes();
      res.json(workTypes);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch field ops work types" });
    }
  });

  app.get("/api/analytics/field-ops/territories", requireAuthAsync, requirePage("field-ops"), async (_req: any, res) => {
    try {
      const territories = await bigQueryService.getFieldOpsTerritories();
      res.json(territories);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch field ops territories" });
    }
  });

  app.get("/api/analytics/field-ops/monthly-trends", requireAuthAsync, requirePage("field-ops"), async (_req: any, res) => {
    try {
      const trends = await bigQueryService.getFieldOpsMonthlyTrends();
      res.json(trends);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch field ops monthly trends" });
    }
  });

  // Analytics API Routes
  
  // Get complete metrics for an entity
  app.get("/api/analytics/:entity/metrics", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/:entity/trends", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/:entity/geographical", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/:entity/current-year-overview", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/:entity/current-month-targets", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/:entity/sales-to-date", requireAuthAsync, requirePage("alez"), async (req, res) => {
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

  // Get sales trends (MRC/OTC/Unique Customers) for retails
  app.get("/api/analytics/:entity/sales-trends", requireAuthAsync, requirePage("alez"), async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query;
      const salesTrends = await bigQueryService.getSalesTrends(entity, filters);
      res.json(salesTrends);
    } catch (error) {
      console.error('Error fetching sales trends:', error);
      res.status(500).json({ error: "Failed to fetch sales trends" });
    }
  });

  // Get sales by city for retails
  app.get("/api/analytics/:entity/sales-by-city", requireAuthAsync, requirePage("alez"), async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filters = req.query;
      const salesByCity = await bigQueryService.getSalesByCity(entity, filters);
      res.json(salesByCity);
    } catch (error) {
      console.error('Error fetching sales by city:', error);
      res.status(500).json({ error: "Failed to fetch sales by city" });
    }
  });

  // Get plan performance data for an entity
  app.get("/api/analytics/:entity/plans", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/:entity/city-trends", requireAuthAsync, requirePage("alez"), async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const data = await storage.getCityTrends(entity);
      res.json(data);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch city trends data" });
    }
  });

  // Get department trends comparison data
  app.get("/api/analytics/:entity/department-trends", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/:entity/region-trends", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/:entity/new-customers", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/:entity/new-sales", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/:entity/filter-options", requireAuthAsync, requirePage("alez"), async (req, res) => {
    try {
      const entity = entitySchema.parse(req.params.entity);
      const filterOptions = await bigQueryService.getFilterOptions(entity);
      res.json(filterOptions);
    } catch (error) {
      res.status(400).json({ error: "Invalid entity or failed to fetch filter options" });
    }
  });

  // Get Month-to-Date performance comparison
  app.get("/api/analytics/:entity/mtd-performance", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/alez/prepaid-churn", requireAuthAsync, requirePage("alez"), async (req, res) => {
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
  app.get("/api/analytics/alez/projections", requireAuthAsync, requirePage("alez"), async (req, res) => {
    try {
      const filters = req.query; // Get filters from query parameters
      const projections = await bigQueryService.getProjections(filters);
      res.json(projections);
    } catch (error) {
      console.error('Error fetching projections:', error);
      res.status(500).json({ error: "Failed to fetch projections data" });
    }
  });

  app.get("/api/analytics/ceo/summary", requireAuthAsync, requirePage('ceo'), async (req, res) => {
    try {
      await subscriberService.loadData();
      const subSummary = subscriberService.getSummary();
      const byEntity = subscriberService.getRevenueByEntity();
      const byDepartment = subscriberService.getRevenueByDepartment();

      const entityMap: Record<string, any> = {};
      for (const e of byEntity) {
        entityMap[e.entity] = e;
      }
      const ah = entityMap['Access Haiti'] || { activeAccounts: 0, totalAccounts: 0, activeMRR: 0, onHoldMRR: 0, churnedAccounts: 0, churnRate: 0 };
      const hn = entityMap['Hainet'] || { activeAccounts: 0, totalAccounts: 0, activeMRR: 0, onHoldMRR: 0, churnedAccounts: 0, churnRate: 0 };
      const th = entityMap['Tele Haiti'] || { activeAccounts: 0, totalAccounts: 0, activeMRR: 0, onHoldMRR: 0, churnedAccounts: 0, churnRate: 0 };

      const avgChurn = subSummary.averageChurn;
      const totalActive = subSummary.activeAccounts;
      const totalMRR = subSummary.totalMRR;
      const overallARPU = totalActive > 0 ? totalMRR / totalActive : 0;

      const topRegions = byDepartment
        .filter(d => d.department !== 'Diaspora/Other')
        .slice(0, 10)
        .map(d => ({
          department: d.department,
          mrr: d.activeMRR,
          customers: d.activeAccounts,
          atRiskMRR: d.atRiskMRR,
        }));

      const alerts: Array<{ severity: 'critical' | 'warning' | 'info'; message: string; entity?: string }> = [];
      if (subSummary.atRiskMRR > 500000) {
        alerts.push({ severity: 'critical', message: `$${(subSummary.atRiskMRR / 1000).toFixed(0)}K MRR at risk from on-hold accounts`, entity: 'HTV Group' });
      }
      if (ah.churnRate > 5) {
        alerts.push({ severity: 'critical', message: `Access Haiti: ${ah.churnRate.toFixed(2)}% monthly churn — above 5% critical threshold`, entity: 'Access Haiti' });
      } else if (ah.churnRate > 3) {
        alerts.push({ severity: 'warning', message: `Access Haiti: ${ah.churnRate.toFixed(2)}% monthly churn — elevated, watch closely`, entity: 'Access Haiti' });
      }
      if (hn.churnRate > 3) {
        alerts.push({ severity: 'warning', message: `Hainet: ${hn.churnRate.toFixed(2)}% monthly churn — above normal range`, entity: 'Hainet' });
      }
      if (th.churnRate > 4) {
        alerts.push({ severity: 'warning', message: `Tele Haiti: ${th.churnRate.toFixed(2)}% monthly churn rate`, entity: 'Tele Haiti' });
      }
      for (const e of byEntity) {
        if (e.onHoldMRR > 100000) {
          alerts.push({ severity: 'warning', message: `${e.entity}: $${(e.onHoldMRR / 1000).toFixed(0)}K MRR on hold`, entity: e.entity });
        }
      }
      const ouestData = byDepartment.find(d => d.department === 'Ouest');
      if (ouestData) {
        const ouestPct = totalMRR > 0 ? (ouestData.activeMRR / totalMRR) * 100 : 0;
        if (ouestPct > 85) {
          alerts.push({ severity: 'info', message: `Geographic concentration: Ouest represents ${ouestPct.toFixed(1)}% of total MRR — high single-market dependency`, entity: 'HTV Group' });
        }
      }
      // === GROWTH METRICS & LTV from ARPU Report ===
      interface GrowthMetrics {
        mrrGrowthMoM: number;
        mrrGrowthYoY: number | null;
        subsNetAddsMoM: number;
        subsGrowthMoMPct: number;
        subsGrowthYoY: number | null;
        subsGrowthYoYPct: number | null;
        htvLTV: number;
        ahLTV: number; hnLTV: number; thLTV: number;
        ahMoMGrowth: number; hnMoMGrowth: number; thMoMGrowth: number;
        ahYoYGrowth: number | null; hnYoYGrowth: number | null; thYoYGrowth: number | null;
        priorPeriod: string; yoyPeriod: string;
        narrative: string;
        arpuMoMDelta: number;
        arpuYoYDelta: number | null;
        churnMoMDelta: number;
        churnYoYDelta: number | null;
        lifetimeMonths: number;
      }
      let growth: GrowthMetrics = {
        mrrGrowthMoM: 0, mrrGrowthYoY: null,
        subsNetAddsMoM: 0, subsGrowthMoMPct: 0,
        subsGrowthYoY: null, subsGrowthYoYPct: null,
        htvLTV: 0, ahLTV: 0, hnLTV: 0, thLTV: 0,
        ahMoMGrowth: 0, hnMoMGrowth: 0, thMoMGrowth: 0,
        ahYoYGrowth: null, hnYoYGrowth: null, thYoYGrowth: null,
        priorPeriod: '', yoyPeriod: '',
        narrative: '',
        arpuMoMDelta: 0, arpuYoYDelta: null,
        churnMoMDelta: 0, churnYoYDelta: null,
        lifetimeMonths: 0,
      };
      try {
        const reportPath = path.join(process.cwd(), 'server', 'htv-arpu-report.json');
        const arpuRaw: any[] = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
        const now = new Date();
        const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const completed = arpuRaw
          .filter((r: any) => r.htv_total_revenue != null && r.period < currentPeriod)
          .sort((a: any, b: any) => a.period.localeCompare(b.period));

        if (completed.length >= 2) {
          const latest = completed[completed.length - 1];
          const prior = completed[completed.length - 2];
          const [ly, lm] = latest.period.split('-');
          const yoyPeriodStr = `${parseInt(ly) - 1}-${lm}`;
          const yoy = completed.find((r: any) => r.period === yoyPeriodStr) || null;

          const safeDiv = (a: number, b: number) => b > 0 ? ((a - b) / b) * 100 : 0;

          const mrrGrowthMoM = safeDiv(latest.htv_total_revenue, prior.htv_total_revenue);
          const subsNetAddsMoM = latest.htv_total_subs - prior.htv_total_subs;
          const subsGrowthMoMPct = safeDiv(latest.htv_total_subs, prior.htv_total_subs);
          const mrrGrowthYoY = yoy ? safeDiv(latest.htv_total_revenue, yoy.htv_total_revenue) : null;
          const subsGrowthYoY = yoy ? latest.htv_total_subs - yoy.htv_total_subs : null;
          const subsGrowthYoYPct = yoy ? safeDiv(latest.htv_total_subs, yoy.htv_total_subs) : null;

          const htvLTV = latest.htv_total_churn > 0 ? latest.htv_overall_arpu / latest.htv_total_churn : 0;
          const ahLTV = latest.ah_total_churn > 0 ? (latest.ah_overall_arpu || 0) / latest.ah_total_churn : 0;
          const hnLTV = latest.hn_total_churn > 0 ? (latest.hn_overall_arpu || 0) / latest.hn_total_churn : 0;
          const thLTV = latest.th_total_churn > 0 ? (latest.th_arpu || 0) / latest.th_total_churn : 0;
          const lifetimeMonths = latest.htv_total_churn > 0 ? Math.round(1 / latest.htv_total_churn) : 0;

          const ahMoMGrowth = safeDiv(latest.ah_total_revenue, prior.ah_total_revenue);
          const hnMoMGrowth = safeDiv(latest.hn_total_revenue, prior.hn_total_revenue);
          const thMoMGrowth = safeDiv(latest.th_total_revenue, prior.th_total_revenue);
          const ahYoYGrowth = yoy ? safeDiv(latest.ah_total_revenue, yoy.ah_total_revenue) : null;
          const hnYoYGrowth = yoy ? safeDiv(latest.hn_total_revenue, yoy.hn_total_revenue) : null;
          const thYoYGrowth = yoy ? safeDiv(latest.th_total_revenue, yoy.th_total_revenue) : null;

          const arpuMoMDelta = latest.htv_overall_arpu - prior.htv_overall_arpu;
          const arpuYoYDelta = yoy ? latest.htv_overall_arpu - yoy.htv_overall_arpu : null;
          const churnMoMDelta = (latest.htv_total_churn - prior.htv_total_churn) * 100;
          const churnYoYDelta = yoy ? (latest.htv_total_churn - yoy.htv_total_churn) * 100 : null;

          const fmtUSD = (n: number) => n >= 1000000 ? `$${(n/1000000).toFixed(2)}M` : `$${(n/1000).toFixed(0)}K`;
          const fmtPct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`;
          const periodLabel = new Date(latest.period + '-15').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
          const priorLabel = new Date(prior.period + '-15').toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

          const entityGrowths = [
            { name: 'Access Haiti', growth: ahMoMGrowth },
            { name: 'Hainet', growth: hnMoMGrowth },
            { name: 'Tele Haiti', growth: thMoMGrowth },
          ].sort((a, b) => b.growth - a.growth);
          const topEntity = entityGrowths[0];

          const worstChurnEntity = [
            { name: 'Access Haiti', churn: latest.ah_total_churn },
            { name: 'Hainet', churn: latest.hn_total_churn },
            { name: 'Tele Haiti', churn: latest.th_total_churn },
          ].sort((a, b) => b.churn - a.churn)[0];

          const riskNote = subSummary.atRiskMRR > 100000 ? ` ${fmtUSD(subSummary.atRiskMRR)} MRR remains at risk from on-hold accounts.` : '';

          const narrative = [
            `${periodLabel} — HTV Group generated ${fmtUSD(latest.htv_total_revenue)} in MRR, ${mrrGrowthMoM >= 0 ? 'up' : 'down'} ${fmtPct(Math.abs(mrrGrowthMoM))} from ${priorLabel}${mrrGrowthYoY !== null ? ` and ${mrrGrowthYoY >= 0 ? 'up' : 'down'} ${fmtPct(Math.abs(mrrGrowthYoY))} year-over-year` : ''}.`,
            `The subscriber base ${subsNetAddsMoM >= 0 ? 'grew by' : 'declined by'} ${Math.abs(subsNetAddsMoM).toLocaleString()} net accounts to ${latest.htv_total_subs.toLocaleString()}${subsGrowthYoY !== null ? `, up ${Math.abs(subsGrowthYoY).toLocaleString()} vs. the same period last year` : ''}.`,
            `${topEntity.name} led${topEntity.growth < 0 ? ' with the smallest decline' : ' growth'} at ${fmtPct(topEntity.growth)} MoM revenue.`,
            `Monthly churn stands at ${(latest.htv_total_churn * 100).toFixed(2)}% — ${worstChurnEntity.name} carries the highest attrition at ${(worstChurnEntity.churn * 100).toFixed(2)}%.`,
            lifetimeMonths > 0 ? `At current churn, average customer lifetime is ~${lifetimeMonths} months, with an estimated group LTV of ${fmtUSD(htvLTV)} per subscriber.${riskNote}` : riskNote,
          ].filter(Boolean).join(' ');

          growth = {
            mrrGrowthMoM, mrrGrowthYoY,
            subsNetAddsMoM, subsGrowthMoMPct,
            subsGrowthYoY, subsGrowthYoYPct,
            htvLTV, ahLTV, hnLTV, thLTV,
            ahMoMGrowth, hnMoMGrowth, thMoMGrowth,
            ahYoYGrowth, hnYoYGrowth, thYoYGrowth,
            priorPeriod: prior.period,
            yoyPeriod: yoyPeriodStr,
            narrative,
            arpuMoMDelta, arpuYoYDelta,
            churnMoMDelta, churnYoYDelta,
            lifetimeMonths,
          };
        }
      } catch (growthErr) {
        console.error('Growth metrics computation failed:', growthErr);
      }

      // Inject YoY growth alerts now that growth metrics are available
      if (growth.mrrGrowthYoY !== null) {
        if (growth.mrrGrowthYoY <= -10) {
          const yoyLabel = growth.yoyPeriod ? new Date(growth.yoyPeriod + '-15').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'prior year';
          alerts.unshift({ severity: 'critical', message: `Revenue down ${growth.mrrGrowthYoY.toFixed(1)}% year-over-year vs ${yoyLabel} — accelerating decline requires board action`, entity: 'HTV Group' });
        } else if (growth.mrrGrowthYoY <= -5) {
          const yoyLabel = growth.yoyPeriod ? new Date(growth.yoyPeriod + '-15').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'prior year';
          alerts.unshift({ severity: 'warning', message: `Revenue down ${growth.mrrGrowthYoY.toFixed(1)}% year-over-year vs ${yoyLabel} — sustained decline`, entity: 'HTV Group' });
        }
      }
      if (growth.subsGrowthYoY !== null && growth.subsGrowthYoY < -500) {
        alerts.push({ severity: 'warning', message: `Subscriber base down ${Math.abs(growth.subsGrowthYoY).toLocaleString()} year-over-year — check retention programs`, entity: 'HTV Group' });
      }

      const summary = {
        totalMRR,
        mrrGrowth: growth.mrrGrowthMoM,
        mrrGrowthMoM: growth.mrrGrowthMoM,
        mrrGrowthYoY: growth.mrrGrowthYoY,
        totalCustomers: totalActive,
        activeFreeAccounts: subSummary.activeFreeAccounts,
        activePayingSQL: subSummary.activePayingSQL,
        dataMonth: subSummary.dataMonth || 'unknown',
        customerGrowth: growth.subsGrowthMoMPct,
        subsNetAddsMoM: growth.subsNetAddsMoM,
        subsGrowthYoY: growth.subsGrowthYoY,
        subsGrowthYoYPct: growth.subsGrowthYoYPct,
        averageARPU: overallARPU,
        averageChurn: avgChurn,
        arpuMoMDelta: growth.arpuMoMDelta,
        arpuYoYDelta: growth.arpuYoYDelta,
        churnMoMDelta: growth.churnMoMDelta,
        churnYoYDelta: growth.churnYoYDelta,
        htvLTV: growth.htvLTV,
        lifetimeMonths: growth.lifetimeMonths,
        priorPeriod: growth.priorPeriod,
        yoyPeriod: growth.yoyPeriod,
        atRiskMRR: subSummary.atRiskMRR,
        onHoldAccounts: subSummary.onHoldAccounts,
        onHoldPayingAccounts: subSummary.onHoldPayingAccounts,
        cancelledAccounts: subSummary.cancelledAccounts,
        otherAccounts: subSummary.otherAccounts,
        totalAccounts: subSummary.totalAccounts,
        trends: [],
        customerTrends: [],
        entityPerformance: [
          {
            entity: "Access Haiti",
            mrr: ah.activeMRR,
            mrrGrowth: growth.ahMoMGrowth,
            mrrGrowthYoY: growth.ahYoYGrowth,
            customers: ah.activeAccounts,
            freeAccounts: ah.activeFreeAccounts || 0,
            totalAccounts: ah.totalAccounts,
            arpu: ah.activeAccounts > 0 ? ah.activeMRR / ah.activeAccounts : 0,
            churn: ah.churnRate || 0,
            onHoldMRR: ah.onHoldMRR,
            churnedAccounts: ah.churnedAccounts,
            ltv: growth.ahLTV,
          },
          {
            entity: "Hainet",
            mrr: hn.activeMRR,
            mrrGrowth: growth.hnMoMGrowth,
            mrrGrowthYoY: growth.hnYoYGrowth,
            customers: hn.activeAccounts,
            freeAccounts: hn.activeFreeAccounts || 0,
            totalAccounts: hn.totalAccounts,
            arpu: hn.activeAccounts > 0 ? hn.activeMRR / hn.activeAccounts : 0,
            churn: hn.churnRate || 0,
            onHoldMRR: hn.onHoldMRR,
            churnedAccounts: hn.churnedAccounts,
            ltv: growth.hnLTV,
          },
          {
            entity: "Tele Haiti",
            mrr: th.activeMRR,
            mrrGrowth: growth.thMoMGrowth,
            mrrGrowthYoY: growth.thYoYGrowth,
            customers: th.activeAccounts,
            freeAccounts: th.activeFreeAccounts || 0,
            totalAccounts: th.totalAccounts,
            arpu: th.activeAccounts > 0 ? th.activeMRR / th.activeAccounts : 0,
            churn: th.churnRate || 0,
            onHoldMRR: th.onHoldMRR,
            churnedAccounts: th.churnedAccounts,
            ltv: growth.thLTV,
          }
        ],
        topRegions,
        alerts,
        narrative: growth.narrative,
        aiInsight: growth.narrative,
      };
      
      res.json(summary);
    } catch (error) {
      console.error('Error fetching CEO summary:', error);
      res.status(500).json({ error: "Failed to fetch CEO summary data" });
    }
  });

  // CEO Dashboard ARPU Report - from Excel file data
  app.get("/api/analytics/ceo/arpu-report", requireAuthAsync, requirePage('ceo'), async (req, res) => {
    try {
      const reportPath = path.join(process.cwd(), 'server', 'htv-arpu-report.json');
      const report = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
      const now = new Date();
      const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const completedMonths = report.filter((r: any) => r.period < currentPeriod && r.htv_total_revenue != null);

      const requestedPeriod = req.query.period as string | undefined;
      let latest: any = null;
      if (requestedPeriod) {
        latest = completedMonths.find((r: any) => r.period === requestedPeriod) || null;
      }
      if (!latest) {
        latest = completedMonths.length > 0 ? completedMonths[completedMonths.length - 1] : null;
      }
      if (!latest) {
        res.status(404).json({ error: "No completed month data found" });
        return;
      }

      const availablePeriods = completedMonths.map((r: any) => r.period).reverse();

      const prepaidRevenue = latest.htv_total_revenue - latest.internet_revenue - latest.tv_revenue - latest.voip_revenue;

      const arpuData = {
        latestMonth: latest.period,
        availablePeriods,
        entities: {
          accessHaiti: {
            name: "Access Haiti",
            totalSubs: latest.ah_total_subs,
            totalRevenue: latest.ah_total_revenue,
            churnRate: (latest.ah_total_churn || 0) * 100,
            overallARPU: latest.ah_overall_arpu,
            services: []
          },
          hainet: {
            name: "Hainet",
            totalSubs: latest.hn_total_subs,
            totalRevenue: latest.hn_total_revenue,
            churnRate: (latest.hn_total_churn || 0) * 100,
            overallARPU: latest.hn_overall_arpu,
            services: []
          },
          teleHaiti: {
            name: "Tele Haiti",
            totalSubs: latest.th_total_subs,
            totalRevenue: latest.th_total_revenue,
            churnRate: (latest.th_total_churn || 0) * 100,
            overallARPU: latest.th_arpu,
            services: []
          }
        },
        htvTotal: {
          totalSubs: latest.htv_total_subs,
          totalRevenue: latest.htv_total_revenue,
          overallARPU: latest.htv_overall_arpu
        },
        serviceBreakdown: {
          contractInternet: {
            subs: latest.internet_subs - (latest.prepaid_subs || 0),
            revenue: latest.internet_revenue
          },
          prepaidInternet: {
            subs: latest.prepaid_subs || 0,
            revenue: prepaidRevenue > 0 ? prepaidRevenue : 0
          },
          voip: {
            subs: latest.voip_subs,
            revenue: latest.voip_revenue
          },
          tv: {
            subs: latest.tv_subs,
            revenue: latest.tv_revenue
          }
        },
        serviceARPU: {
          internet: { arpu: latest.htv_internet_arpu, subs: latest.internet_subs, revenue: latest.internet_revenue },
          tv: { arpu: latest.htv_tv_arpu, subs: latest.tv_subs, revenue: latest.tv_revenue },
          voip: { arpu: latest.htv_voip_arpu, subs: latest.voip_subs, revenue: latest.voip_revenue }
        },
        customerSegment: {
          corporate: { subs: latest.corporate_subs || 0 },
          residential: { subs: latest.residential_subs || 0 },
          prepaid: { subs: latest.prepaid_subs || 0 }
        },
        churnByService: {
          overall: (latest.htv_total_churn || 0) * 100,
          internet: (latest.internet_churn || 0) * 100,
          tv: (latest.tv_churn || 0) * 100,
          voip: (latest.voip_churn || 0) * 100
        }
      };
      res.json(arpuData);
    } catch (error) {
      console.error('Error fetching ARPU report:', error);
      res.status(500).json({ error: "Failed to fetch ARPU report data" });
    }
  });

  // CEO Dashboard Historical Analysis - Complete business analysis 2020-2025
  app.get("/api/analytics/ceo/historical", requireAuthAsync, requirePage('ceo'), async (req, res) => {
    try {
      const historicalData = await bigQueryService.getCEOHistoricalAnalysis();
      res.json(historicalData);
    } catch (error) {
      console.error('Error fetching CEO historical analysis:', error);
      res.status(500).json({ error: "Failed to fetch CEO historical analysis data" });
    }
  });

  // KPI Tracker Dashboard - sales activations tracking
  app.get("/api/analytics/kpi-tracker", requireAuthAsync, requirePage('kpi-tracker'), async (req, res) => {
    try {
      const data = await bigQueryService.getKPITrackerData();
      res.json(data);
    } catch (error) {
      console.error('Error fetching KPI tracker data:', error);
      res.status(500).json({ error: "Failed to fetch KPI tracker data" });
    }
  });

  // Retails KPI Dashboard
  app.get("/api/analytics/retails/kpi-dashboard", requireAuthAsync, requirePage('retails'), async (req, res) => {
    try {
      const filters = req.query;
      const data = await bigQueryService.getRetailsKPIDashboard(filters);
      res.json(data);
    } catch (error) {
      console.error('Error fetching retails KPI dashboard:', error);
      res.status(500).json({ error: "Failed to fetch retails KPI dashboard" });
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

  // BigQuery vs Excel comparison endpoint
  app.get('/api/bigquery/compare-excel', async (req, res) => {
    try {
      // Query BQ billing_consolidated for Feb 2026
      const bqQuery = `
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
          b.Brand,
          FORMAT_DATE('%Y-%m', b.trans_date) as period,
          SUM(b.subscriptions) as raw_subscriptions,
          SUM(CASE 
            WHEN b.Brand = 'TH' THEN b.subscriptions / COALESCE(fx.htg_per_usd, 131.0)
            ELSE b.subscriptions
          END) as mrr_usd,
          COUNT(DISTINCT b.account_id) as subscribers,
          SUM(b.total_revenue) as total_revenue_col
        FROM \`looker-studio-htv.billing_data_dataset.billing_consolidated\` b
        LEFT JOIN fx_rates fx ON EXTRACT(YEAR FROM b.trans_date) = fx.year
        WHERE FORMAT_DATE('%Y-%m', b.trans_date) IN ('2026-02', '2026-01', '2025-12')
          AND b.status = 'Active'
        GROUP BY b.Brand, FORMAT_DATE('%Y-%m', b.trans_date)
        ORDER BY period DESC, b.Brand
      `;
      
      // Also query revenue_summary from htv_analytics
      const revSummaryQuery = `
        SELECT 
          entity,
          FORMAT_DATE('%Y-%m', date) as period,
          gross_revenue,
          net_revenue,
          total_subs,
          gross_arpu,
          net_arpu
        FROM \`looker-studio-htv.htv_analytics.revenue_summary\`
        WHERE date >= '2025-12-01'
        ORDER BY date DESC, entity
      `;

      const [billingRows] = await bigQueryService.runRawQuery(bqQuery);
      
      let revSummaryRows: any[] = [];
      try {
        const [rows] = await bigQueryService.runRawQuery(revSummaryQuery);
        revSummaryRows = rows;
      } catch (e) {
        revSummaryRows = [{ error: 'revenue_summary table not accessible' }];
      }

      // Excel reference values (Feb 2026)
      const excelReference = {
        period: '2026-02',
        accessHaiti: 525986.19,
        hainet: 178665.70,
        teleHaiti: 36958.99,
        total: 741610.88,
        source: 'HTV_Subscriber_ARPU_Report_February_2026.xlsx'
      };

      res.json({
        excelReference,
        billingConsolidated: billingRows,
        revenueSummary: revSummaryRows,
        comparison: billingRows.filter((r: any) => r.period === '2026-02').map((r: any) => ({
          brand: r.Brand,
          bqMRR: parseFloat(r.mrr_usd),
          excelMRR: r.Brand === 'AH' ? excelReference.accessHaiti : r.Brand === 'HN' ? excelReference.hainet : excelReference.teleHaiti,
          difference: parseFloat(r.mrr_usd) - (r.Brand === 'AH' ? excelReference.accessHaiti : r.Brand === 'HN' ? excelReference.hainet : excelReference.teleHaiti),
          matchPercent: ((parseFloat(r.mrr_usd) / (r.Brand === 'AH' ? excelReference.accessHaiti : r.Brand === 'HN' ? excelReference.hainet : excelReference.teleHaiti)) * 100).toFixed(1)
        }))
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // List BigQuery datasets
  app.get('/api/bigquery/datasets', requireAuthAsync, requirePage('bigquery'), async (req, res) => {
    try {
      const datasets = await bigQueryService.listDatasets();
      res.json({ datasets });
    } catch (error) {
      console.error('Failed to list datasets:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // List tables in a dataset
  app.get('/api/bigquery/datasets/:datasetId/tables', requireAuthAsync, requirePage('bigquery'), async (req, res) => {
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
  app.get('/api/bigquery/datasets/:datasetId/tables/:tableId/schema', requireAuthAsync, requirePage('bigquery'), async (req, res) => {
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
  app.get('/api/bigquery/datasets/:datasetId/tables/:tableId/preview', requireAuthAsync, requirePage('bigquery'), async (req, res) => {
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
  app.get('/api/bigquery/debug', async (req, res) => {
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
  app.get("/api/analytics/revenue/overview", requireAuthAsync, requirePage("billing"), async (req, res) => {
    try {
      const overview = await bigQueryService.getRevenueOverview('revenue');
      res.json(overview);
    } catch (error) {
      console.error('Revenue overview error:', error);
      res.status(500).json({ error: "Failed to fetch revenue overview" });
    }
  });

  app.get("/api/analytics/revenue/trends", requireAuthAsync, requirePage("billing"), async (req, res) => {
    try {
      const trends = await bigQueryService.getRevenueTrends('revenue');
      res.json(trends);
    } catch (error) {
      console.error('Revenue trends error:', error);
      res.status(500).json({ error: "Failed to fetch revenue trends" });
    }
  });

  app.get("/api/analytics/revenue/by-entity", requireAuthAsync, requirePage("billing"), async (req, res) => {
    try {
      const data = await bigQueryService.getRevenueByEntity('revenue');
      res.json(data);
    } catch (error) {
      console.error('Revenue by entity error:', error);
      res.status(500).json({ error: "Failed to fetch revenue by entity" });
    }
  });

  app.get("/api/analytics/revenue/by-service", requireAuthAsync, requirePage("billing"), async (req, res) => {
    try {
      const data = await bigQueryService.getRevenueByService('revenue');
      res.json(data);
    } catch (error) {
      console.error('Revenue by service error:', error);
      res.status(500).json({ error: "Failed to fetch revenue by service" });
    }
  });

  app.get("/api/analytics/revenue/churn", requireAuthAsync, requirePage("billing"), async (req, res) => {
    try {
      const churnData = await bigQueryService.getChurnAnalysis('revenue');
      res.json(churnData);
    } catch (error) {
      console.error('Churn analysis error:', error);
      res.status(500).json({ error: "Failed to fetch churn analysis" });
    }
  });

  app.get("/api/analytics/revenue/explore-transactions", requireAuthAsync, requirePage("billing"), async (req, res) => {
    try {
      const data = await bigQueryService.exploreTransactionTypes('revenue');
      res.json(data);
    } catch (error) {
      console.error('Explore transactions error:', error);
      res.status(500).json({ error: "Failed to explore transaction types" });
    }
  });

  app.get("/api/analytics/revenue/year-over-year", requireAuthAsync, requirePage("billing"), async (req, res) => {
    try {
      const data = await bigQueryService.getYearOverYearComparison('revenue');
      res.json(data);
    } catch (error) {
      console.error('Year-over-year comparison error:', error);
      res.status(500).json({ error: "Failed to fetch year-over-year comparison" });
    }
  });

  // ==========================================
  // AI CHAT & QUERY CENTER API ROUTES
  // ==========================================

  // AI Chat endpoint
  app.post("/api/query-center/chat", requireAuthAsync, requirePage("query-center"), async (req, res) => {
    try {
      const { messages } = req.body;
      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: "Messages array required" });
      }
      const chatResponse = await aiChatService.chat(messages);
      
      res.json({ 
        response: chatResponse.response || "Response unavailable",
        result: chatResponse.result || null,
      });
    } catch (error: any) {
      console.error('AI Chat error:', error);
      res.status(500).json({ error: error.message || "Failed to process chat" });
    }
  });

  // Generate query from natural language prompt
  app.post("/api/query-center/generate-query", requireAuthAsync, requirePage("query-center"), async (req, res) => {
    res.status(501).json({ error: "Use AI Chat instead" });
  });

  // Execute a custom report query
  app.post("/api/query-center/execute", requireAuthAsync, requirePage("query-center"), async (req, res) => {
    try {
      const { entity, metrics, dimensions, filters, period } = req.body;
      
      const queryFilters: any = { ...filters };
      if (period && period !== 'all') {
        queryFilters.periode = period;
      }

      let result: any = {};

      const hasMetrics = metrics.some((m: string) => ['billing', 'revenue', 'transactions', 'customers', 'arpu'].includes(m));
      const hasTrends = dimensions.some((d: string) => ['month', 'quarter', 'year'].includes(d));
      const hasGeo = dimensions.some((d: string) => ['department', 'city'].includes(d));

      if (entity === 'all') {
        if (hasMetrics) {
          result.metrics = await bigQueryService.getAnalyticsMetrics('revenue', queryFilters);
        }
        if (hasTrends) {
          result.trends = await bigQueryService.getRevenueTrends('revenue');
        }
        result.byEntity = await bigQueryService.getRevenueByEntity('revenue');
        if (hasGeo) {
          result.geographical = await bigQueryService.getGeographicalData('alez', queryFilters);
        }
      } else if (entity === 'alez') {
        if (hasMetrics) {
          result.metrics = await bigQueryService.getAnalyticsMetrics('alez', queryFilters);
        }
        if (hasTrends) {
          result.trends = await bigQueryService.getAnalyticsTrends('alez', queryFilters);
        }
        if (hasGeo) {
          result.geographical = await bigQueryService.getGeographicalData('alez', queryFilters);
        }
      } else if (entity === 'retails') {
        if (hasMetrics) {
          result.metrics = await bigQueryService.getAnalyticsMetrics('retails', queryFilters);
        }
        if (hasTrends) {
          result.trends = await bigQueryService.getAnalyticsTrends('retails', queryFilters);
        }
        if (hasGeo) {
          result.geographical = await bigQueryService.getGeographicalData('retails', queryFilters);
        }
      } else if (entity === 'revenue' || entity === 'billing') {
        if (hasMetrics) {
          result.metrics = await bigQueryService.getAnalyticsMetrics('revenue', queryFilters);
        }
        if (hasTrends) {
          result.trends = await bigQueryService.getRevenueTrends('revenue');
        }
        result.byEntity = await bigQueryService.getRevenueByEntity('revenue');
      }

      res.json(result);
    } catch (error: any) {
      console.error('Execute query error:', error);
      res.status(500).json({ error: error.message || "Failed to execute query" });
    }
  });

  // ==========================================
  // SAVED QUERIES API ROUTES
  // ==========================================

  // Get all saved queries
  app.get("/api/saved-queries", requireAuthAsync, requirePage("query-center"), async (req, res) => {
    try {
      const queries = await db.select().from(savedQueries).orderBy(savedQueries.updatedAt);
      res.json(queries);
    } catch (error: any) {
      console.error('Get saved queries error:', error);
      res.status(500).json({ error: "Failed to fetch saved queries" });
    }
  });

  // Get a single saved query by ID
  app.get("/api/saved-queries/:id", requireAuthAsync, requirePage("query-center"), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [query] = await db.select().from(savedQueries).where(eq(savedQueries.id, id));
      if (!query) {
        return res.status(404).json({ error: "Query not found" });
      }
      res.json(query);
    } catch (error: any) {
      console.error('Get saved query error:', error);
      res.status(500).json({ error: "Failed to fetch saved query" });
    }
  });

  // Create a new saved query
  app.post("/api/saved-queries", requireAuthAsync, requirePage("query-center"), async (req, res) => {
    try {
      const data = insertSavedQuerySchema.parse(req.body);
      const [newQuery] = await db.insert(savedQueries).values(data).returning();
      res.status(201).json(newQuery);
    } catch (error: any) {
      console.error('Create saved query error:', error);
      res.status(400).json({ error: error.message || "Failed to create saved query" });
    }
  });

  // Update a saved query
  app.patch("/api/saved-queries/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      const [updatedQuery] = await db
        .update(savedQueries)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(savedQueries.id, id))
        .returning();
      if (!updatedQuery) {
        return res.status(404).json({ error: "Query not found" });
      }
      res.json(updatedQuery);
    } catch (error: any) {
      console.error('Update saved query error:', error);
      res.status(400).json({ error: error.message || "Failed to update saved query" });
    }
  });

  // Delete a saved query
  app.delete("/api/saved-queries/:id", requireAuthAsync, requirePage("query-center"), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [deletedQuery] = await db.delete(savedQueries).where(eq(savedQueries.id, id)).returning();
      if (!deletedQuery) {
        return res.status(404).json({ error: "Query not found" });
      }
      res.json({ success: true, deleted: deletedQuery });
    } catch (error: any) {
      console.error('Delete saved query error:', error);
      res.status(500).json({ error: "Failed to delete saved query" });
    }
  });

  // ==========================================
  // Network Outage & Churn Correlation APIs
  // ==========================================

  function extractOutageFilters(query: any): OutageFilters {
    const filters: OutageFilters = {};
    if (query.dateFrom) filters.dateFrom = String(query.dateFrom);
    if (query.dateTo) filters.dateTo = String(query.dateTo);
    if (query.department) filters.department = String(query.department);
    if (query.city) filters.city = String(query.city);
    if (query.site) filters.site = String(query.site);
    return filters;
  }

  app.get("/api/analytics/network/outage-filter-options", requireAuthAsync, requirePage("network-impact"), async (_req: any, res) => {
    try {
      outageService.loadData();
      res.json(outageService.getFilterOptions());
    } catch (error: any) {
      console.error('Filter options error:', error);
      res.status(500).json({ error: "Failed to fetch filter options" });
    }
  });

  app.get("/api/analytics/network/outage-summary", requireAuthAsync, requirePage("network-impact"), async (req, res) => {
    try {
      outageService.loadData();
      const filters = extractOutageFilters(req.query);
      res.json(outageService.getOutageSummary(filters));
    } catch (error: any) {
      console.error('Outage summary error:', error);
      res.status(500).json({ error: "Failed to fetch outage summary" });
    }
  });

  app.get("/api/analytics/network/monthly-outages", requireAuthAsync, requirePage("network-impact"), async (req, res) => {
    try {
      outageService.loadData();
      const filters = extractOutageFilters(req.query);
      res.json(outageService.getMonthlyOutageStats(filters));
    } catch (error: any) {
      console.error('Monthly outages error:', error);
      res.status(500).json({ error: "Failed to fetch monthly outages" });
    }
  });

  app.get("/api/analytics/network/department-outages", requireAuthAsync, requirePage("network-impact"), async (req, res) => {
    try {
      outageService.loadData();
      const filters = extractOutageFilters(req.query);
      res.json(outageService.getDepartmentOutageStats(filters));
    } catch (error: any) {
      console.error('Department outages error:', error);
      res.status(500).json({ error: "Failed to fetch department outages" });
    }
  });

  app.get("/api/analytics/network/top-sites", requireAuthAsync, requirePage("network-impact"), async (req, res) => {
    try {
      outageService.loadData();
      const filters = extractOutageFilters(req.query);
      res.json(outageService.getTopOutageSites(20, filters));
    } catch (error: any) {
      console.error('Top outage sites error:', error);
      res.status(500).json({ error: "Failed to fetch top outage sites" });
    }
  });

  app.get("/api/analytics/network/outage-by-department", requireAuthAsync, requirePage("network-impact"), async (req, res) => {
    try {
      outageService.loadData();
      const filters = extractOutageFilters(req.query);
      res.json(outageService.getMonthlyOutageByDepartment(filters));
    } catch (error: any) {
      console.error('Outage by department error:', error);
      res.status(500).json({ error: "Failed to fetch outage by department" });
    }
  });

  app.get("/api/analytics/network/churn-correlation", requireAuthAsync, requirePage("network-impact"), async (req, res) => {
    try {
      outageService.loadData();
      const filters = extractOutageFilters(req.query);
      const monthlyOutages = outageService.getMonthlyOutageStats(filters);

      await subscriberService.loadData();
      const prepaidChurn = await bigQueryService.getPrepaidChurn({});
      const monthlyChurnTrend = prepaidChurn.monthlyTrend || [];
      const churnByDept = prepaidChurn.churnByDepartment || [];

      const bqRevenue = await subscriberService.getMonthlyRevenueForCorrelation();

      const churnMap = new Map<string, { churnRate: number; churned: number; activeBase: number }>();
      for (const c of monthlyChurnTrend) {
        churnMap.set(c.month, { churnRate: c.churnRate, churned: c.churned, activeBase: c.activeBase });
      }

      const revenueMap = new Map<string, { totalMRR: number; ah: number; hn: number; th: number }>();
      for (const r of bqRevenue) {
        revenueMap.set(r.month, { totalMRR: r.totalMRR, ah: r.ah, hn: r.hn, th: r.th });
      }

      const correlation = monthlyOutages.map(o => {
        const churn = churnMap.get(o.month);
        const churnLag1 = churnMap.get(getNextMonth(o.month));
        const rev = revenueMap.get(o.month);
        const revLag1 = revenueMap.get(getNextMonth(o.month));
        return {
          month: o.month,
          incidents: o.totalIncidents,
          downtimeHours: o.totalDowntimeHours,
          sitesAffected: o.uniqueSitesAffected,
          churnRate: churn?.churnRate ?? null,
          lostCustomers: churn?.churned ?? null,
          activeBase: churn?.activeBase ?? null,
          churnRateLag1: churnLag1?.churnRate ?? null,
          totalMRR: rev?.totalMRR ?? null,
          mrrLag1: revLag1?.totalMRR ?? null,
          subscribers: null,
          revenueAH: rev?.ah ?? null,
          revenueHN: rev?.hn ?? null,
          revenueTH: rev?.th ?? null,
        };
      });

      const deptOutages = outageService.getDepartmentOutageStats(filters);

      const departmentCorrelation = churnByDept.map((c: any) => {
        const deptOutage = deptOutages.find(d => d.department === c.department);
        return {
          department: c.department,
          churnRate: c.churnRate,
          totalCustomers: c.totalCustomers,
          churnedCustomers: c.churnedCustomers,
          outageIncidents: deptOutage?.totalIncidents ?? 0,
          outageHours: deptOutage?.totalDowntimeHours ?? 0,
          outageAvgHours: deptOutage?.avgDurationHours ?? 0,
        };
      });

      const monthlyRevenue = bqRevenue.filter(r => r.month >= '2024-06').map(r => ({
        month: r.month,
        totalRevenue: r.totalMRR,
        ahRevenue: r.ah,
        hnRevenue: r.hn,
        thRevenue: r.th,
      }));

      res.json({
        monthlyCorrelation: correlation,
        monthlyRevenue,
        departmentCorrelation,
        departmentOutages: deptOutages,
        churnTrend: monthlyChurnTrend,
      });
    } catch (error: any) {
      console.error('Churn correlation error:', error);
      res.status(500).json({ error: "Failed to fetch churn correlation" });
    }
  });

  app.get("/api/analytics/network/subscriber-revenue", requireAuthAsync, requirePage("network-impact"), async (req, res) => {
    try {
      await subscriberService.loadData();
      outageService.loadData();
      const filters = extractOutageFilters(req.query);

      const summary = subscriberService.getSummary();
      const byDepartment = subscriberService.getRevenueByDepartment();
      const byEntity = subscriberService.getRevenueByEntity();
      const deptOutages = outageService.getDepartmentOutageStats(filters);

      const departmentCorrelation = byDepartment.map(dept => {
        const outage = deptOutages.find(o => o.department === dept.department);
        const lostRevenuePct = dept.totalAccounts > 0
          ? ((dept.onHoldAccounts + dept.cancelledAccounts) / dept.totalAccounts) * 100
          : 0;
        return {
          ...dept,
          outageIncidents: outage?.totalIncidents ?? 0,
          outageHours: outage?.totalDowntimeHours ?? 0,
          outageAvgDuration: outage?.avgDurationHours ?? 0,
          outageSites: outage?.uniqueSites ?? 0,
          lostRevenuePct: Math.round(lostRevenuePct * 10) / 10,
          revenuePerIncident: outage && outage.totalIncidents > 0
            ? Math.round(dept.atRiskMRR / outage.totalIncidents)
            : 0,
        };
      });

      res.json({ summary, byEntity, departmentCorrelation });
    } catch (error: any) {
      console.error('Subscriber revenue error:', error);
      res.status(500).json({ error: "Failed to fetch subscriber revenue data" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

function getNextMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
