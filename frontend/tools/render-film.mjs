/**
 * Makes public/video/opening.mp4 again after the story, people or village change.
 *
 *   npm i --no-save playwright && npx playwright install chromium
 *   npx vite --port 5199          (in another terminal)
 *   node tools/render-film.mjs
 *
 * Needs ffmpeg. The sound is copied from the film that is there now.
 * Finished frames stay in tools/frames, so a stopped run can go on later;
 * delete that folder to draw everything again.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const WORKERS = 4;
const FRAMES = "tools/frames";
const VIDEO = "public/video/opening.mp4";
const name = (f) => `${FRAMES}/${String(f).padStart(5, "0")}.jpg`;

mkdirSync(FRAMES, { recursive: true });

async function openFilm() {
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:5199/film.html");
  await page.waitForFunction("window.film", null, { timeout: 120000 });
  await page.evaluate(() => window.film.setSize(1920, 1080));
  return { browser, page };
}

const first = await openFilm();
const total = await first.page.evaluate(() => window.film.frames);
await first.browser.close();
const missing = Array.from({ length: total }, (_, f) => f).filter(
  (f) => !existsSync(name(f)),
);
const share = Math.ceil(missing.length / WORKERS);
await Promise.all(
  Array.from({ length: WORKERS }, async (_, w) => {
    const mine = missing.slice(w * share, (w + 1) * share);
    if (mine.length === 0) return;
    const { browser, page } = await openFilm();
    for (const f of mine) {
      const url = await page.evaluate((n) => window.film.render(n), f);
      writeFileSync(
        `${name(f)}.part`,
        Buffer.from(url.split(",")[1], "base64"),
      );
      renameSync(`${name(f)}.part`, name(f));
    }
    await browser.close();
  }),
);

const result = spawnSync(
  "ffmpeg",
  [
    ["-y", "-framerate", "30", "-i", `${FRAMES}/%05d.jpg`, "-i", VIDEO],
    ["-map", "0:v", "-map", "1:a", "-c:a", "copy"],
    ["-c:v", "libx264", "-preset", "slow", "-crf", "23", "-pix_fmt", "yuv420p"],
    ["-maxrate", "7000k", "-bufsize", "14000k"], // about 50 MB
    ["-g", "60", "-movflags", "+faststart", "tools/opening-new.mp4"],
  ].flat(),
  { stdio: "inherit" },
);
if (result.status === 0) renameSync("tools/opening-new.mp4", VIDEO);
