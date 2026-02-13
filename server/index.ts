import express, { type Request, Response, NextFunction } from "express";
import cookieParser from "cookie-parser";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { switchToBigQuery } from "./storage";

const app = express();

app.get("/_health", (_req, res) => {
  res.json({ status: "ok", env: process.env.NODE_ENV, pid: process.pid });
});

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

// Initialize BigQuery if credentials are available
async function initializeBigQuery() {
  const hasCredentials = process.env.GOOGLE_CLOUD_PROJECT_ID && process.env.GOOGLE_APPLICATION_CREDENTIALS;
  
  if (hasCredentials) {
    log('🔄 Initializing BigQuery connection...');
    try {
      const success = await switchToBigQuery();
      if (success) {
        log('✅ BigQuery integration ready');
      } else {
        log('⚠️  BigQuery initialization failed, using mock data');
      }
    } catch (error) {
      log(`⚠️  BigQuery error, using mock data: ${(error as any).message}`);
    }
  } else {
    log('ℹ️  Using mock data (BigQuery credentials not configured)');
  }
}

(async () => {
  const server = await registerRoutes(app);
  
  // Initialize BigQuery
  await initializeBigQuery();

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    if (!res.headersSent) {
      res.status(status).json({ message });
    }
    console.error(err);
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    log(`Production mode - serving static files`);
    try {
      serveStatic(app);
      log(`Static file serving configured successfully`);
    } catch (err: any) {
      log(`ERROR setting up static serving: ${err.message}`);
      app.use("*", (_req: Request, res: Response) => {
        res.status(500).send("Server error: " + err.message);
      });
    }
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
