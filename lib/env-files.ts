import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Parses KEY=VALUE lines from a dotenv-style file. Supports comments, optional
 * `export ` prefixes, and single or double quoted values. Blank values are kept
 * as empty strings so that `.env.local` can deliberately override `.env`.
 */
export function parseEnvText(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2];
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.endsWith(quote) && value.length >= 2) {
      value = value.slice(1, -1);
    } else {
      const hash = value.search(/\s#/);
      if (hash >= 0) value = value.slice(0, hash);
      value = value.trim();
    }
    result[match[1]] = value;
  }
  return result;
}

function readEnvFile(file: string): Record<string, string> {
  try {
    return parseEnvText(readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

/** Values from `.env` overlaid by `.env.local` (including blank values). */
export function readAppEnvFiles(cwd: string = process.cwd()): Record<string, string> {
  return {
    ...readEnvFile(path.join(cwd, ".env")),
    ...readEnvFile(path.join(cwd, ".env.local")),
  };
}
