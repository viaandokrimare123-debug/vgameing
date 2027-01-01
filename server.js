import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const BLOCKED_PREFIXES = [
  "/supabase",
  "/backups",
  "/node_modules",
  "/.git",
  "/.github",
  "/.env"
];

const BLOCKED_FILES = new Set([
  "/server.js",
  "/package.json",
  "/package-lock.json",
  "/metadata.json",
  "/netlify.toml",
  "/.env.example"
]);

// Keep links written for GitHub Pages (/vgameing/...) working locally
app.use((req, res, next) => {
  if (req.path === "/vgameing") {
    return res.redirect(302, "/");
  }
  if (req.path.startsWith("/vgameing/")) {
    const queryIndex = req.originalUrl.indexOf("?");
    const query = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : "";
    const target = req.path.slice("/vgameing".length) || "/";
    return res.redirect(302, `${target}${query}`);
  }
  next();
});

// Block direct HTTP access to server/config/backend migration files
app.use((req, res, next) => {
  const lower = req.path.toLowerCase();
  if (
    BLOCKED_FILES.has(lower) ||
    BLOCKED_PREFIXES.some((prefix) => lower === prefix || lower.startsWith(`${prefix}/`))
  ) {
    return res.status(404).send("Not found");
  }
  next();
});

// Always serve the V-Gaming Hub home page at /
app.get("/", (_req, res) => {
  res.setHeader("Cache-Control", "no-cache");
  res.sendFile(path.join(__dirname, "index.html"));
});

// Read-only fallback for the public Ender Dragon raid counter when a browser
// or preview frame transiently fails to reach Supabase directly.
const BOSS_RPC_URL = `${process.env.SUPABASE_URL || "https://xtmjivldcwyajgyhmygk.supabase.co"}/rest/v1/rpc/vg_get_boss_state`;
const BOSS_PUBLIC_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_LJYIhtSx9nbKbt9VjLXkeg_ubMt_KSI";
let cachedBossState = null;
let cachedBossStateAt = 0;
let bossStateFetchPromise = null;

app.get("/api/boss-state", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const now = Date.now();
  if (cachedBossState && now - cachedBossStateAt < 3000) {
    return res.json(cachedBossState);
  }
  if (!bossStateFetchPromise) {
    bossStateFetchPromise = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const upstream = await fetch(BOSS_RPC_URL, {
          method: "POST",
          headers: {
            apikey: BOSS_PUBLIC_KEY,
            "Content-Type": "application/json"
          },
          body: "{}",
          signal: controller.signal
        });
        if (!upstream.ok) {
          throw new Error(`Upstream HTTP ${upstream.status}`);
        }
        const data = await upstream.json();
        cachedBossState = data;
        cachedBossStateAt = Date.now();
        return data;
      } finally {
        clearTimeout(timeout);
        bossStateFetchPromise = null;
      }
    })();
  }
  try {
    const data = await bossStateFetchPromise;
    return res.json(data);
  } catch (err) {
    if (cachedBossState) {
      return res.json(cachedBossState);
    }
    return res.status(503).json({ error: "Boss raid state temporarily unavailable." });
  }
});

app.use(
  express.static(__dirname, {
    dotfiles: "ignore",
    extensions: ["html"],
    index: ["index.html"],
    setHeaders(res, filePath) {
      if (filePath.endsWith(".webmanifest")) {
        res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      } else if (filePath.endsWith(".html") || filePath.endsWith("sw.js")) {
        res.setHeader("Cache-Control", "no-cache");
      }
    }
  })
);

app.use((req, res) => {
  if (req.accepts("html")) {
    return res.status(404).sendFile(path.join(__dirname, "offline.html"));
  }
  return res.status(404).json({ error: "Not found" });
});

app.listen(PORT, HOST, () => {
  console.log(`V-Gaming Hub static server listening on http://${HOST}:${PORT}`);
});
