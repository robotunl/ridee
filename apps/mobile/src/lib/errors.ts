import { TRPCClientError } from "@trpc/client";

export function getErrorMessage(error: unknown): string {
  if (error instanceof TRPCClientError) {
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "操作失败，请稍后重试";
}
