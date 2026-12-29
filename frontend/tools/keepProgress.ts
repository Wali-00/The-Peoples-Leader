import { readFileSync, writeFile } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

/** What the game writes into the browser about the progress of the player. The account is not among it. */
const KEYS = ["tpl.missions", "tpl.hero", "tpl.learned", "tpl.saves", "tpl.settings"];
/** When the browser was last in step with the file. */
const STAMP = "tpl.kept";
/** Not in git: everybody has his own, and a pull does not touch it. */
const FILE = ".progress.json";
const PLACE = "/__progress";
/** Longer than any real progress. */
const MOST = 64_000;

interface Kept {
  at: number;
  items: Record<string, string>;
}

/** Only our keys, only words; anything else is no progress. */
function sound(text: string): Kept | null {
  try {
    const { at, items } = JSON.parse(text) as Partial<Kept>;
    if (typeof at !== "number" || !items) return null;
    const ours = KEYS.filter((key) => typeof items[key] === "string").map((key) => [key, items[key]]);
    return { at, items: Object.fromEntries(ours) as Kept["items"] };
  } catch {
    return null;
  }
}

function read(file: string): Kept | null {
  try {
    return sound(readFileSync(file, "utf8"));
  } catch {
    return null; // nobody has played here yet
  }
}

/** Runs in the page before the game does: fills an empty or older browser, and then reports every change. */
const page = (kept: Kept | null) => /* js */ `(() => {
  const keys = ${JSON.stringify(KEYS)}, stamp = "${STAMP}", store = localStorage;
  const kept = ${JSON.stringify(kept).replaceAll("<", "\\u003c")};
  const done = (text) => { try { return JSON.parse(text).done || 0; } catch { return -1; } };
  const newer = kept && (store.getItem(stamp)
    ? kept.at > Number(store.getItem(stamp))
    : done(kept.items[keys[0]]) >= done(store.getItem(keys[0])));
  if (newer) {
    for (const key of keys) if (key in kept.items) store.setItem(key, kept.items[key]); else store.removeItem(key);
    store.setItem(stamp, String(kept.at));
  }
  const all = () => Object.fromEntries(keys.map((key) => [key, store.getItem(key)]).filter(([, text]) => text !== null));
  let last = newer ? JSON.stringify(all()) : "";
  const report = () => {
    const items = all(), now = JSON.stringify(items);
    if (now === last || !(keys[0] in items)) return;
    last = now;
    const at = Date.now();
    store.setItem(stamp, String(at));
    fetch("${PLACE}", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ at, items }) }).catch(() => { last = ""; });
  };
  setInterval(report, 3000);
  addEventListener("pagehide", report);
})();`;

/**
 * The browser keeps the progress for one address and one browser only. While the game is played
 * from "npm run dev" this keeps a copy in a file, so another browser or another port goes on
 * where the player was.
 */
export function keepProgress(): Plugin {
  let file = FILE;
  return {
    name: "keep-progress",
    apply: "serve",
    config: () => ({ server: { watch: { ignored: [`**/${FILE}`] } } }),
    configResolved(config) {
      file = join(config.root, FILE);
    },
    transformIndexHtml: () => [{ tag: "script", children: page(read(file)), injectTo: "head-prepend" }],
    configureServer(server) {
      server.middlewares.use(PLACE, (request, response) => {
        const end = (status: number) => {
          response.statusCode = status;
          response.end();
        };
        // only our own page may write it
        const json = request.headers["content-type"] === "application/json";
        if (request.method !== "POST" || !json || request.headers["sec-fetch-site"] !== "same-origin") return end(403);
        let text = "";
        request.setEncoding("utf8");
        request.on("data", (part: string) => {
          text += part;
          if (text.length > MOST) request.destroy();
        });
        request.on("end", () => {
          const kept = sound(text);
          if (!kept) return end(400);
          writeFile(file, JSON.stringify(kept), (error) => end(error ? 500 : 204));
        });
      });
    },
  };
}
