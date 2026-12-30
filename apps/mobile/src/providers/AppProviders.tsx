import { useState, type ReactNode } from "react";
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import type { AppRouter } from "@ridee/api/types";
import { API_BASE_URL } from "@/lib/config";
import { TRPCProvider } from "@/lib/trpc";
import { getToken } from "@/lib/tokenStore";
import { AmapProvider } from "./AmapProvider";
import { AuthProvider } from "./AuthProvider";
import { RecorderProvider } from "./RecorderProvider";

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: 0,
          },
        },
      }),
  );

  const [trpcClient] = useState(() =>
    createTRPCClient<AppRouter>({
      links: [
        httpBatchLink({
          url: `${API_BASE_URL}/trpc`,
          headers: async () => {
            const token = await getToken();
            return token ? { Authorization: `Bearer ${token}` } : {};
          },
        }),
      ],
    }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        <AuthProvider>
          <AmapProvider>
            <RecorderProvider>{children}</RecorderProvider>
          </AmapProvider>
        </AuthProvider>
      </TRPCProvider>
    </QueryClientProvider>
  );
}
