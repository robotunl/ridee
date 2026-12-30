import { createServer, type Server } from "node:http";
import { pathToFileURL } from "node:url";
import cors from "cors";
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { checkDatabase } from "./db/client";
import { env } from "./env";
import { createContext } from "./context";
import { getPostgisCapabilities } from "./repositories/routes";
import { appRouter } from "./routers";

export function createApp(): Express {
  const app = express();

  const origins =
    env.corsOrigin === "*"
      ? true
      : env.corsOrigin.split(",").map((origin) => origin.trim());

  app.use(cors({ origin: origins, credentials: false }));
  app.use(express.json({ limit: "8mb" }));

  app.get("/", (_req, res) => {
    res.json({
      name: "Ridee API",
      version: "0.2.0",
      trpc: "/trpc",
      health: "/health",
    });
  });

  app.get("/health", async (_req, res) => {
    const databaseUp = await checkDatabase();
    let postgis = false;
    if (databaseUp) {
      try {
        postgis = (await getPostgisCapabilities()).postgis;
      } catch {
        postgis = false;
      }
    }
    res.status(databaseUp ? 200 : 503).json({
      ok: databaseUp,
      database: databaseUp ? "up" : "down",
      postgis,
    });
  });

  app.use(
    "/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
      onError: ({ error, path }) => {
        if (error.code === "INTERNAL_SERVER_ERROR") {
          console.error(`[trpc] ${path ?? "unknown"}`, error);
        }
      },
    }),
  );

  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      console.error("[api] Unhandled error", error);
      if (res.headersSent) return;
      res.status(500).json({ error: "Internal server error" });
    },
  );

  return app;
}

export async function startServer(port = env.port): Promise<Server> {
  const app = createApp();
  const server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "0.0.0.0", () => resolve());
  });
  console.log(`Ridee API listening on http://localhost:${port}`);
  return server;
}

const isMain =
  process.argv[1] !== undefined &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isMain) {
  startServer().catch((error) => {
    console.error("Failed to start Ridee API:", error);
    process.exit(1);
  });
}
