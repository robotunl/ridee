import type { HealthDTO } from "@ridee/shared";
import { checkDatabase } from "../db/client";
import { getPostgisCapabilities } from "../repositories/routes";
import { publicProcedure, router } from "../trpc";
import { authRouter } from "./auth";
import { preferencesRouter } from "./preferences";
import { ridesRouter } from "./rides";
import { routesRouter } from "./routes";

export const appRouter = router({
  health: publicProcedure.query(async (): Promise<HealthDTO> => {
    const databaseUp = await checkDatabase();
    let postgis = false;
    if (databaseUp) {
      try {
        postgis = (await getPostgisCapabilities()).postgis;
      } catch {
        postgis = false;
      }
    }
    return {
      ok: databaseUp,
      database: databaseUp ? "up" : "down",
      postgis,
    };
  }),
  auth: authRouter,
  preferences: preferencesRouter,
  routes: routesRouter,
  rides: ridesRouter,
});

export type AppRouter = typeof appRouter;
