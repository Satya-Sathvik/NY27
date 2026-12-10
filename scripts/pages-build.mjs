#!/usr/bin/env node
// The site as static files for GitHub Pages (the user's request, 10 Dec 2026), in dist-pages/.
// GitHub Pages can't run the backend, so the pages call the API on Vercel (VITE_API_BASE), which
// allows this origin with CORS (CORS_ORIGINS in worker/index.ts). The site lives in the repo's
// folder (https://satya-sathvik.github.io/NY27/), so it is built with that base path.
//
//   node scripts/pages-build.mjs              build dist-pages/
//   node scripts/pages-build.mjs --publish    build, then push it to the repo's gh-pages branch
//
// Options: --base /NY27/ (the repo's name), --api https://ny2027-interioring.vercel.app
//
// What Pages can't do: per-greeting link previews (a crawler gets the site's own preview, as
// Pages serves 404.html for /g/<id>), and the bot's /v/<id>.mp4 videos (they stay on the backend).
import { execFileSync, execSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "dist-pages");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const base = `/${arg("--base", "/NY27/").replace(/^\/+|\/+$/g, "")}/`;
const api = arg("--api", "https://ny2027-interioring.vercel.app").replace(/\/$/, "");

execSync(`npx vite build --base ${base}`, { cwd: ROOT, stdio: "inherit", env: { ...process.env, VITE_API_BASE: api } });
const client = join(ROOT, "dist", "client");
if (!existsSync(join(client, "index.html"))) throw new Error("dist/client/index.html is missing: did vite build run?");

rmSync(OUT, { recursive: true, force: true });
cpSync(client, OUT, { recursive: true });
rmSync(join(OUT, ".assetsignore"), { force: true }); // Cloudflare's, not a page
// Pages has no rewrites: any path it doesn't have (/NY27/business, /NY27/g/<id>) gets 404.html,
// so 404.html is the app too, and the app reads the path.
cpSync(join(OUT, "index.html"), join(OUT, "404.html"));
// Serve the files as they are (no Jekyll; it would drop folders starting with "_").
writeFileSync(join(OUT, ".nojekyll"), "");
console.log(`\nBuilt ${OUT} for ${base}, calling the API at ${api}.`);

if (process.argv.includes("--publish")) {
  // The built files as the only commit of the gh-pages branch, pushed over the old one.
  const remote = execFileSync("git", ["remote", "get-url", "origin"], { cwd: ROOT, encoding: "utf8" }).trim();
  const work = mkdtempSync(join(tmpdir(), "ny-pages-"));
  cpSync(OUT, work, { recursive: true });
  const git = (...args) => execFileSync("git", args, { cwd: work, stdio: "inherit" });
  git("init", "-q", "-b", "gh-pages");
  git("add", "-A");
  git("-c", "user.name=GitHub Pages build", "-c", "user.email=pages@users.noreply.github.com", "commit", "-q", "-m", `Site for GitHub Pages (${base}, API ${api})`);
  git("push", "-f", remote, "gh-pages:gh-pages");
  rmSync(work, { recursive: true, force: true });
  console.log(`Pushed to ${remote} gh-pages.`);
}
