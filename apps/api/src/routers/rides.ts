import { TRPCError } from "@trpc/server";
import { desc, eq } from "drizzle-orm";
import {
  rideIdInputSchema,
  rideListInputSchema,
  rideSaveInputSchema,
  summarizeTrack,
  type RideDetailDTO,
  type RideSummaryDTO,
} from "@ridee/shared";
import { db } from "../db/client";
import { rideRecords, routes } from "../db/schema";
import {
  toRideDetailDTO,
  toRideSummaryDTO,
} from "../mappers";
import { getRouteRowById } from "../repositories/routes";
import { protectedProcedure, router } from "../trpc";

export const ridesRouter = router({
  save: protectedProcedure
    .input(rideSaveInputSchema)
    .mutation(async ({ ctx, input }): Promise<RideSummaryDTO> => {
      let routeName: string | null = null;
      if (input.routeId) {
        const route = await getRouteRowById(input.routeId);
        if (!route) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "路线不存在",
          });
        }
        routeName = route.name;
      }

      const startedAt = new Date(input.startedAt);
      const endedAt = new Date(input.endedAt);
      const stats = summarizeTrack(input.samples);
      const wallTimeSec = Math.max(
        0,
        Math.round((endedAt.getTime() - startedAt.getTime()) / 1000),
      );
      const elapsedTimeSec = Math.max(0, wallTimeSec - input.pausedTimeSec);
      const now = new Date();

      const saved = await db
        .insert(rideRecords)
        .values({
          userId: ctx.user.id,
          clientId: input.clientId,
          routeId: input.routeId ?? null,
          mode: input.mode,
          status: "completed",
          startedAt,
          endedAt,
          distanceM: stats.distanceM,
          elapsedTimeSec,
          activeTimeSec: stats.activeTimeSec,
          avgSpeedMps: stats.avgSpeedMps,
          maxSpeedMps: stats.maxSpeedMps,
          elevationGainM: stats.elevationGainM,
          calories: stats.calories,
          sampleCount: stats.sampleCount,
          track: input.samples,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [rideRecords.userId, rideRecords.clientId],
          set: {
            routeId: input.routeId ?? null,
            mode: input.mode,
            status: "completed",
            startedAt,
            endedAt,
            distanceM: stats.distanceM,
            elapsedTimeSec,
            activeTimeSec: stats.activeTimeSec,
            avgSpeedMps: stats.avgSpeedMps,
            maxSpeedMps: stats.maxSpeedMps,
            elevationGainM: stats.elevationGainM,
            calories: stats.calories,
            sampleCount: stats.sampleCount,
            track: input.samples,
            updatedAt: now,
          },
        })
        .returning();

      const row = saved[0];
      if (!row) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "保存骑行记录失败",
        });
      }
      return toRideSummaryDTO(row, routeName);
    }),

  list: protectedProcedure
    .input(rideListInputSchema)
    .query(async ({ ctx, input }): Promise<RideSummaryDTO[]> => {
      const rows = await db
        .select({
          id: rideRecords.id,
          clientId: rideRecords.clientId,
          routeId: rideRecords.routeId,
          mode: rideRecords.mode,
          status: rideRecords.status,
          startedAt: rideRecords.startedAt,
          endedAt: rideRecords.endedAt,
          distanceM: rideRecords.distanceM,
          elapsedTimeSec: rideRecords.elapsedTimeSec,
          activeTimeSec: rideRecords.activeTimeSec,
          avgSpeedMps: rideRecords.avgSpeedMps,
          maxSpeedMps: rideRecords.maxSpeedMps,
          elevationGainM: rideRecords.elevationGainM,
          calories: rideRecords.calories,
          sampleCount: rideRecords.sampleCount,
          routeName: routes.name,
        })
        .from(rideRecords)
        .leftJoin(routes, eq(rideRecords.routeId, routes.id))
        .where(eq(rideRecords.userId, ctx.user.id))
        .orderBy(desc(rideRecords.startedAt))
        .limit(input.limit);
      return rows.map(({ routeName, ...ride }) =>
        toRideSummaryDTO(ride, routeName ?? null),
      );
    }),

  get: protectedProcedure
    .input(rideIdInputSchema)
    .query(async ({ ctx, input }): Promise<RideDetailDTO> => {
      const rows = await db
        .select({ ride: rideRecords, routeName: routes.name })
        .from(rideRecords)
        .leftJoin(routes, eq(rideRecords.routeId, routes.id))
        .where(eq(rideRecords.id, input.id))
        .limit(1);
      const row = rows[0];
      if (!row || row.ride.userId !== ctx.user.id) {
        throw new TRPCError({ code: "NOT_FOUND", message: "骑行记录不存在" });
      }
      return toRideDetailDTO(row.ride, row.routeName ?? null);
    }),
});
