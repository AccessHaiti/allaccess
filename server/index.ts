import express, { type Request, Response, NextFunction } from "express";
import cookieParser from "cookie-parser";
import fs from "fs";
import path from "path";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { switchToBigQuery } from "./storage";

process.on('unhandledRejection', (reason: any) => {
  console.error(`[CRASH] Unhandled Rejection: ${reason?.stack || reason}`);
});

process.on('uncaughtException', (err) => {
  console.error(`[CRASH] Uncaught Exception: ${err.stack || err}`);
});

process.on('SIGTERM', () => {
  console.log('[SIGNAL] SIGTERM received — graceful shutdown');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('[SIGNAL] SIGINT received');
  process.exit(0);
});

const app = express();

app.get("/_health", (_req, res) => {
  res.json({ status: "ok", uptime: Math.round(process.uptime()), pid: process.pid });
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
  const hasCredentials = process.env.GOOGLE_CLOUD_PROJECT_ID && 
    (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
  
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

  // Check if a production build exists — if so, serve it to avoid Vite's
  // dev-mode cartographer plugin which causes issues on large files
  const distPublic = path.resolve(import.meta.dirname, "..", "dist", "public");
  const hasBuild = fs.existsSync(distPublic);

  if (app.get("env") === "development" && !hasBuild) {
    log("Development mode — starting Vite dev server");
    await setupVite(app, server);
  } else {
    if (hasBuild) {
      log(`Serving pre-built frontend from dist/public`);
    } else {
      log(`Production mode — serving static files`);
    }
    try {
      app.use(express.static(distPublic));
      app.use("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distPublic, "index.html"));
      });
      log(`Static file serving ready`);
    } catch (err: any) {
      log(`ERROR setting up static serving: ${err.message}`);
      app.use("*", (_req: Request, res: Response) => {
        res.status(500).send("Server error: " + err.message);
      });
    }
  }

  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({ port, host: "0.0.0.0" }, () => {
    log(`serving on port ${port}`);
  });
})();
