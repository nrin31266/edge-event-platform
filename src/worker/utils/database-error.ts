export function databaseErrorMessage(error: unknown): string {
  while (error instanceof Error && error.cause instanceof Error)
    error = error.cause;
  return error instanceof Error ? error.message : "";
}
