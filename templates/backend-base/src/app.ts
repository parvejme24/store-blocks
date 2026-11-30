import express, { Express, Router } from "express";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import path from "node:path";
import fs from "node:fs";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { notFoundHandler } from "./middlewares/not-found.js";

export async function createApp(): Promise<Express> {
  const app = express();

  // Security & standard middlewares
  app.use(helmet());
  app.use(
    cors({
      origin: [env.FRONTEND_URL],
      credentials: true
    })
  );
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));

  // Basic rate limiter
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests from this IP, please try again later",
        details: null
      }
    }
  });
  app.use("/api", limiter);

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  });

  // Dynamic module loader: mounts every module listed in store.config.json.
  for (const moduleName of readModuleList()) {
    const modPath = `./modules/${moduleName}/index.js`;
    let mod: { router?: Router; basePath?: string };
    try {
      mod = await import(modPath);
    } catch (err) {
      // Fail fast: a module that cannot load (for example a payment gateway with missing
      // env variables) must stop startup, not silently disappear from the API.
      throw new Error(`Module '${moduleName}' failed to load: ${err instanceof Error ? err.message : String(err)}`);
    }
    if (mod.router && mod.basePath) {
      app.use(mod.basePath, mod.router);
      logger.info(`Mounted module '${moduleName}' at ${mod.basePath}`);
    }
  }

  // Fallbacks
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}


/**
 * Reads the module list from store.config.json. The file lives in the project root;
 * the backend usually runs from backend/, so both places are checked.
 */
function readModuleList(): string[] {
  const candidates = [
    path.resolve(process.cwd(), "store.config.json"),
    path.resolve(process.cwd(), "..", "store.config.json")
  ];
  const configPath = candidates.find((candidate) => fs.existsSync(candidate));
  if (!configPath) {
    logger.warn("store.config.json not found; no modules mounted");
    return [];
  }
  const config: unknown = JSON.parse(fs.readFileSync(configPath, "utf-8"));
  const modules = (config as { modules?: unknown }).modules;
  if (!Array.isArray(modules) || !modules.every((m): m is string => typeof m === "string")) {
    throw new Error(`${configPath}: "modules" must be an array of module names`);
  }
  return modules;
}
