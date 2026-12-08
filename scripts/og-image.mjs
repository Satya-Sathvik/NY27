// Renders public/og.png (1200×630), the site's link preview, with the real Midnight film renderer:
// node scripts/og-image.mjs [baseUrl]   (the dev server must be running)
// Set CHROME to a Chrome or Edge executable if it isn't in one of the usual places.
import { chromium } from "playwright-core";
import { existsSync, writeFileSync } from "node:fs";
const base = process.argv[2] ?? "http://localhost:5173";
const executablePath = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
].find((p) => p && existsSync(p));
const browser = await chromium.launch({ executablePath });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(base + "/", { waitUntil: "networkidle" });
const dataUrl = await page.evaluate(async () => {
  const { MidnightRenderer, STAGE_SETTLE } = await import("/src/midnight/renderer.ts");
  const { CHAMPAGNE, ROSE_GOLD, WHITE_GOLD, AMBER } = await import("/src/midnight/timeline.ts");
  const { MARK_PATH } = await import("/src/greeting/brand.ts");
  await document.fonts.load('600 80px "Bodoni Moda"', "Ring in 2027");
  await document.fonts.load('420 30px "Anek Latin"', "A New Year greeting");
  await document.fonts.load('760 30px "Anek Latin"', "Interioring");
  const c = document.createElement("canvas");
  const r = new MidnightRenderer(c, "stage");
  // The dial on the right half; the words on the left.
  r.resize(1200, 630, { x: 650, y: 18, w: 520, h: 595 });
  r.setData({ recipientName: "", message: "", seed: 2027, look: "sky:midnight" });
  const t = STAGE_SETTLE + 1.2;
  r.draw(t);
  // Two of the film's bursts over the dial, caught just after they open.
  const ctx = c.getContext("2d");
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const burst = (x, y, radius, kind, colors, count, age) =>
    r.drawBurst(ctx, { at: t - age, x, y, radius, kind, colors, count, rocket: false, strength: 1 }, t);
  burst(905, 300, 230, "peony", [ROSE_GOLD, WHITE_GOLD], 110, 0.55);
  burst(175, 330, 170, "peony", [CHAMPAGNE, AMBER], 80, 0.7);
  ctx.restore();
  ctx.fillStyle = "#fbf8f1";
  ctx.font = '600 92px "Bodoni Moda"';
  ctx.fillText("Ring in", 72, 214);
  ctx.fillStyle = "#ffd86b";
  ctx.fillText("2027", 72, 310);
  ctx.fillStyle = "#cfc8da";
  ctx.font = '420 30px "Anek Latin"';
  ctx.fillText("Make a New Year greeting film for someone:", 72, 386);
  ctx.fillText("midnight strikes, the sky fills with", 72, 426);
  ctx.fillText("fireworks and their name lights up.", 72, 466);
  ctx.save();
  ctx.translate(72, 524);
  ctx.scale(34 / 150, 34 / 150);
  ctx.fillStyle = "#9d95b0";
  ctx.fill(new Path2D(MARK_PATH));
  ctx.restore();
  ctx.fillStyle = "#9d95b0";
  ctx.font = '500 24px "Anek Latin"';
  ctx.fillText("Made with love by Interioring", 114, 550);
  return c.toDataURL("image/png");
});
writeFileSync("public/og.png", Buffer.from(dataUrl.split(",")[1], "base64"));
console.log("wrote public/og.png");
await browser.close();
