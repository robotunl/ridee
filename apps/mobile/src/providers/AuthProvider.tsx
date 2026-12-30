import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AuthMeDTO,
  AuthResponseDTO,
  PreferencesDTO,
  PreferencesSaveInput,
  UserDTO,
} from "@ridee/shared";
import { useTRPC } from "@/lib/trpc";
import { clearToken, getToken, setToken as persistToken } from "@/lib/tokenStore";

interface RegisterValues {
  email: string;
  password: string;
  displayName: string;
}

interface LoginValues {
  email: string;
  password: string;
}

interface AuthContextValue {
  user: UserDTO | null;
  preferences: PreferencesDTO | null;
  hasCompletedOnboarding: boolean;
  isLoading: boolean;
  error: string | null;
  login: (values: LoginValues) => Promise<AuthResponseDTO>;
  register: (values: RegisterValues) => Promise<AuthResponseDTO>;
  logout: () => Promise<void>;
  updatePreferences: (
    values: PreferencesSaveInput,
  ) => Promise<PreferencesDTO>;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const [token, setToken] = useState<string | null>(null);
  const [bootstrapped, setBootstrapped] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const stored = await getToken();
      if (!active) return;
      setToken(stored);
      setBootstrapped(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const meQuery = useQuery({
    ...trpc.auth.me.queryOptions(),
    enabled: bootstrapped && Boolean(token),
    retry: false,
    staleTime: 0,
  });

  const { mutateAsync: loginAsync } = useMutation(
    trpc.auth.login.mutationOptions(),
  );
  const { mutateAsync: registerAsync } = useMutation(
    trpc.auth.register.mutationOptions(),
  );
  const { mutateAsync: logoutAsync } = useMutation(
    trpc.auth.logout.mutationOptions(),
  );
  const { mutateAsync: savePreferencesAsync } = useMutation(
    trpc.preferences.save.mutationOptions(),
  );

  const clearLocalSession = useCallback(async () => {
    await clearToken();
    setToken(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    if (meQuery.error?.data?.code === "UNAUTHORIZED") {
      void clearLocalSession();
    }
  }, [clearLocalSession, meQuery.error]);

  const login = useCallback(
    async (values: LoginValues) => {
      const result = await loginAsync(values);
      await persistToken(result.token);
      setToken(result.token);
      queryClient.setQueryData<AuthMeDTO>(trpc.auth.me.queryKey(), {
        user: result.user,
        preferences: result.preferences,
        hasCompletedOnboarding: result.hasCompletedOnboarding,
      });
      return result;
    },
    [loginAsync, queryClient, trpc],
  );

  const register = useCallback(
    async (values: RegisterValues) => {
      const result = await registerAsync(values);
      await persistToken(result.token);
      setToken(result.token);
      queryClient.setQueryData<AuthMeDTO>(trpc.auth.me.queryKey(), {
        user: result.user,
        preferences: result.preferences,
        hasCompletedOnboarding: result.hasCompletedOnboarding,
      });
      return result;
    },
    [queryClient, registerAsync, trpc],
  );

  const logout = useCallback(async () => {
    try {
      await logoutAsync();
    } catch {
      // Even if the server cannot be reached, drop the local session.
    }
    await clearLocalSession();
  }, [clearLocalSession, logoutAsync]);

  const updatePreferences = useCallback(
    async (values: PreferencesSaveInput) => {
      const saved = await savePreferencesAsync(values);
      const current = queryClient.getQueryData<AuthMeDTO>(
        trpc.auth.me.queryKey(),
      );
      if (current) {
        queryClient.setQueryData<AuthMeDTO>(trpc.auth.me.queryKey(), {
          ...current,
          preferences: saved,
          hasCompletedOnboarding: true,
        });
      } else if (token) {
        void meQuery.refetch();
      }
      return saved;
    },
    [meQuery, queryClient, savePreferencesAsync, token, trpc],
  );

  const retry = useCallback(() => {
    void meQuery.refetch();
  }, [meQuery]);

  const value = useMemo<AuthContextValue>(() => {
    const user = token ? (meQuery.data?.user ?? null) : null;
    const preferences = token
      ? (meQuery.data?.preferences ?? null)
      : null;
    const error =
      token && meQuery.isError && meQuery.error?.data?.code !== "UNAUTHORIZED"
        ? meQuery.error.message
        : null;
    return {
      user,
      preferences,
      hasCompletedOnboarding: token
        ? (meQuery.data?.hasCompletedOnboarding ?? false)
        : false,
      isLoading:
        !bootstrapped || (token !== null && meQuery.isLoading),
      error,
      login,
      register,
      logout,
      updatePreferences,
      retry,
    };
  }, [
    bootstrapped,
    login,
    logout,
    meQuery.data,
    meQuery.error,
    meQuery.isError,
    meQuery.isLoading,
    register,
    retry,
    token,
    updatePreferences,
  ]);

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
