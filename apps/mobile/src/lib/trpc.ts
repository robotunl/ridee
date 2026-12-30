import { createTRPCContext } from "@trpc/tanstack-react-query";
import type { AppRouter } from "@ridee/api/types";

export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();
