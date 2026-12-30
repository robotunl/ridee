import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { findUserBySessionToken, type AuthUser } from "./auth/session";

export interface Context {
  user: AuthUser | null;
  sessionToken: string | null;
  req?: CreateExpressContextOptions["req"];
  res?: CreateExpressContextOptions["res"];
}

/** Build a context from a bearer token; useful for tests and HTTP requests. */
export async function createContextFromToken(
  token: string | null,
): Promise<Context> {
  return {
    user: token ? await findUserBySessionToken(token) : null,
    sessionToken: token,
  };
}

export async function createContext(
  opts: CreateExpressContextOptions,
): Promise<Context> {
  const authorization = opts.req.headers.authorization;
  let sessionToken: string | null = null;
  if (authorization?.startsWith("Bearer ")) {
    sessionToken = authorization.slice("Bearer ".length).trim() || null;
  }
  const user = sessionToken
    ? await findUserBySessionToken(sessionToken)
    : null;
  return {
    user,
    sessionToken,
    req: opts.req,
    res: opts.res,
  };
}
