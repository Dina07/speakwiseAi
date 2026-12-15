#!/usr/bin/env node
/*
 * Builds the static GitHub Pages site into ./docs.
 * In the repository's Settings → Pages, choose "Deploy from a branch",
 * branch "main", folder "/docs".
 *
 * The static site never contains .env / .env.local values: AI uses a key each
 * visitor saves in their own browser.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
// With output: "export" and a custom distDir, Next 16 writes the site into distDir.
const exportDir = path.join(root, ".next-pages");
const docsDir = path.join(root, "docs");

const env = { ...process.env, NEXT_PUBLIC_STATIC_EXPORT: "1" };
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const result = spawnSync(process.execPath, [nextBin, "build"], { stdio: "inherit", env });
if (result.status !== 0) process.exit(result.status ?? 1);

if (!existsSync(exportDir)) {
  console.error("[build:pages] Expected the static export in ./.next-pages, but it was not found.");
  process.exit(1);
}

rmSync(docsDir, { recursive: true, force: true });
cpSync(exportDir, docsDir, { recursive: true });
rmSync(exportDir, { recursive: true, force: true });
// Without this file GitHub Pages runs Jekyll, which drops the _next folder.
writeFileSync(path.join(docsDir, ".nojekyll"), "");

// Safety check: the published folder must not contain secrets from env files.
const suspicious = /sk-ant-[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9]{20,}/;
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
for (const file of walk(docsDir)) {
  if (/\.(html|js|txt|json|css)$/.test(file)) {
    const text = await import("node:fs").then((fs) => fs.readFileSync(file, "utf8"));
    if (suspicious.test(text)) {
      rmSync(docsDir, { recursive: true, force: true });
      console.error(`[build:pages] Aborted: something that looks like an API key was found in ${path.relative(root, file)}.`);
      process.exit(1);
    }
  }
}

console.log("[build:pages] Static site ready in ./docs");
