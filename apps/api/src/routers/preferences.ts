import { TRPCError } from "@trpc/server";
import {
  preferencesSaveInputSchema,
  type PreferencesDTO,
} from "@ridee/shared";
import { toPreferencesDTO } from "../mappers";
import {
  getPreferences,
  upsertPreferences,
} from "../repositories/users";
import { protectedProcedure, router } from "../trpc";

export const preferencesRouter = router({
  get: protectedProcedure.query(async ({ ctx }): Promise<PreferencesDTO | null> => {
    const row = await getPreferences(ctx.user.id);
    return toPreferencesDTO(row);
  }),

  save: protectedProcedure
    .input(preferencesSaveInputSchema)
    .mutation(async ({ ctx, input }): Promise<PreferencesDTO> => {
      const row = await upsertPreferences(ctx.user.id, input);
      const dto = toPreferencesDTO(row);
      if (!dto) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "保存偏好失败",
        });
      }
      return dto;
    }),
});
