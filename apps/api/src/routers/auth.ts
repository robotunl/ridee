import { TRPCError } from "@trpc/server";
import {
  loginInputSchema,
  registerInputSchema,
  type AuthMeDTO,
  type AuthResponseDTO,
} from "@ridee/shared";
import { hashPassword, verifyPassword } from "../auth/password";
import {
  createSession,
  deleteSessionByToken,
} from "../auth/session";
import { toPreferencesDTO, toUserDTO } from "../mappers";
import {
  createUser,
  findUserByEmail,
  getPreferences,
  hasCompletePreferences,
} from "../repositories/users";
import { protectedProcedure, publicProcedure, router } from "../trpc";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "23505"
  );
}

export const authRouter = router({
  register: publicProcedure
    .input(registerInputSchema)
    .mutation(async ({ input }): Promise<AuthResponseDTO> => {
      const email = normalizeEmail(input.email);
      const existing = await findUserByEmail(email);
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "该邮箱已注册",
        });
      }

      let user;
      try {
        user = await createUser({
          email,
          passwordHash: await hashPassword(input.password),
          displayName: input.displayName.trim(),
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "该邮箱已注册",
          });
        }
        throw error;
      }

      const { token } = await createSession(user.id);
      return {
        token,
        user: toUserDTO(user),
        preferences: null,
        hasCompletedOnboarding: false,
      };
    }),

  login: publicProcedure
    .input(loginInputSchema)
    .mutation(async ({ input }): Promise<AuthResponseDTO> => {
      const user = await findUserByEmail(normalizeEmail(input.email));
      if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "邮箱或密码错误",
        });
      }

      const preferences = await getPreferences(user.id);
      const { token } = await createSession(user.id);
      return {
        token,
        user: toUserDTO(user),
        preferences: toPreferencesDTO(preferences),
        hasCompletedOnboarding: hasCompletePreferences(preferences),
      };
    }),

  me: protectedProcedure.query(async ({ ctx }): Promise<AuthMeDTO> => {
    const preferences = await getPreferences(ctx.user.id);
    return {
      user: toUserDTO(ctx.user),
      preferences: toPreferencesDTO(preferences),
      hasCompletedOnboarding: hasCompletePreferences(preferences),
    };
  }),

  logout: protectedProcedure.mutation(async ({ ctx }) => {
    if (ctx.sessionToken) {
      await deleteSessionByToken(ctx.sessionToken);
    }
    return { success: true };
  }),
});
