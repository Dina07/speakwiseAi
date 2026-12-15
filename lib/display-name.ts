import { readAppEnvFiles } from "./env-files.ts";

export const DEFAULT_DISPLAY_NAME = "User";

/**
 * Reads USERNAME only from the app's own env files (.env.local, then .env).
 * process.env is deliberately ignored because Windows always defines a system
 * USERNAME variable, which would otherwise replace the configured name.
 */
export function getDisplayName(cwd?: string): string {
  const value = readAppEnvFiles(cwd).USERNAME?.trim() ?? "";
  return value ? value.slice(0, 60) : DEFAULT_DISPLAY_NAME;
}
