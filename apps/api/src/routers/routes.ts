import { TRPCError } from "@trpc/server";
import {
  haversineDistanceMeters,
  recommendInputSchema,
  recommendRoutes,
  routeIdInputSchema,
  routeListInputSchema,
  roundTo,
  type RecommendedRouteDTO,
  type RouteDetailDTO,
  type RouteSummaryDTO,
} from "@ridee/shared";
import {
  toRouteDetailDTO,
  toRouteSummaryDTO,
} from "../mappers";
import { getPreferences } from "../repositories/users";
import {
  getAllRouteRows,
  getNearbyRouteRows,
  getRouteRowById,
  listRouteRows,
  type RouteRow,
} from "../repositories/routes";
import { protectedProcedure, router } from "../trpc";

export const routesRouter = router({
  list: protectedProcedure
    .input(routeListInputSchema)
    .query(async ({ input }): Promise<RouteSummaryDTO[]> => {
      const rows = await listRouteRows(input);
      return rows.map(toRouteSummaryDTO);
    }),

  get: protectedProcedure
    .input(routeIdInputSchema)
    .query(async ({ input }): Promise<RouteDetailDTO> => {
      const row = await getRouteRowById(input.id);
      if (!row) {
        throw new TRPCError({ code: "NOT_FOUND", message: "路线不存在" });
      }
      return toRouteDetailDTO(row);
    }),

  recommend: protectedProcedure
    .input(recommendInputSchema)
    .query(async ({ ctx, input }): Promise<RecommendedRouteDTO[]> => {
      const preferences = await getPreferences(ctx.user.id);
      const nearby = await getNearbyRouteRows(input.lat, input.lng, 30_000);

      // Keep recommendation useful even when the rider is far from Beijing or
      // the seeded region. Nearby routes are kept first, then all routes fill
      // the remaining slots.
      let pool: RouteRow[] = nearby;
      if (pool.length < input.limit) {
        const allRows = await getAllRouteRows();
        const byId = new Map<number, RouteRow>();
        for (const row of [...nearby, ...allRows]) byId.set(row.id, row);
        pool = [...byId.values()];
      }

      const origin = { lat: input.lat, lng: input.lng };
      const candidates = pool.map((route) => ({
        route,
        distanceToStartM: haversineDistanceMeters(origin, {
          lat: route.startLat,
          lng: route.startLng,
        }),
      }));

      return recommendRoutes(
        candidates,
        preferences ?? null,
        input.limit,
      ).map<RecommendedRouteDTO>(({ route, distanceToStartM, score }) => ({
        ...toRouteSummaryDTO(route),
        distanceToStartM: Math.round(distanceToStartM),
        matchScore: roundTo(score, 1),
      }));
    }),
});
