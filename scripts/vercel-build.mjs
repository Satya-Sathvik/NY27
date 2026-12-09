#!/usr/bin/env node
// Builds the site for Vercel with the Build Output API (https://vercel.com/docs/build-output-api):
//   .vercel/output/static           the app (vite build → dist/client)
//   .vercel/output/functions/api.func  worker/index.ts on Vercel's Edge runtime, via vercel/edge.ts
//   .vercel/output/config.json      routes: the backend paths go to the function, the rest is the SPA
// Run by `npm run build:vercel`, and by Vercel itself (vercel.json's buildCommand).
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, ".vercel", "output");

if (!process.argv.includes("--skip-vite")) execSync("npx vite build", { cwd: ROOT, stdio: "inherit" });
const client = join(ROOT, "dist", "client");
if (!existsSync(join(client, "index.html"))) throw new Error("dist/client/index.html is missing: did vite build run?");

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(client, join(OUT, "static"), { recursive: true });
rmSync(join(OUT, "static", ".assetsignore"), { force: true }); // Cloudflare's, not a page

const fn = join(OUT, "functions", "api.func");
mkdirSync(fn, { recursive: true });
await build({
  entryPoints: [join(ROOT, "vercel", "edge.ts")],
  outfile: join(fn, "index.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  conditions: ["edge-light", "worker", "browser"],
  minify: true,
  legalComments: "none",
  define: { __INDEX_HTML__: JSON.stringify(readFileSync(join(client, "index.html"), "utf8")) },
  plugins: [
    {
      // Vite's ?raw imports (worker/stats.html): the file as a string.
      name: "raw",
      setup(b) {
        b.onResolve({ filter: /\?raw$/ }, (args) => ({ path: resolve(args.resolveDir, args.path.replace(/\?raw$/, "")), namespace: "raw" }));
        b.onLoad({ filter: /.*/, namespace: "raw" }, (args) => ({ contents: readFileSync(args.path, "utf8"), loader: "text" }));
      },
    },
  ],
});
writeFileSync(join(fn, ".vc-config.json"), JSON.stringify({ runtime: "edge", entrypoint: "index.js" }, null, 2));

// The same split as wrangler.jsonc's run_worker_first: these paths are the backend's, the rest is static.
const BACKEND = ["^/api/.*$", "^/g/.*$", "^/v/.*$", "^/stats/?$", "^/new-year(?:/.*)?$"];
const config = {
  version: 3,
  routes: [
    // Built files have content hashes in their names: cache them for good.
    { src: "^/assets/(.*)$", headers: { "cache-control": "public, max-age=31536000, immutable" }, continue: true },
    ...BACKEND.map((src) => ({ src, dest: "/api" })),
    { handle: "filesystem" },
    // Anything else is a page of the app (single-page application).
    { src: "^/.*$", dest: "/index.html" },
  ],
};
writeFileSync(join(OUT, "config.json"), JSON.stringify(config, null, 2));
console.log(`Vercel build ready in ${OUT}`);
