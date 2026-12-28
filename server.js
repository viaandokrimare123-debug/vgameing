import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const BLOCKED_PATHS = new Set([
  "/server.js",
  "/package.json",
  "/package-lock.json",
  "/metadata.json",
  "/netlify.toml",
]);

app.use((req, res, next) => {
  if (req.path === "/vgameing" || req.path.startsWith("/vgameing/")) {
    const target = req.originalUrl.replace(/^\/vgameing(?=\/|\?|$)/, "") || "/";
    return res.redirect(302, target);
  }
  if (
    BLOCKED_PATHS.has(req.path) ||
    req.path.startsWith("/.github/") ||
    req.path.startsWith("/supabase/") ||
    req.path.startsWith("/node_modules/")
  ) {
    return res.status(404).end();
  }
  next();
});

app.get("/", (_req, res) => {
  res.setHeader("Cache-Control", "no-cache");
  res.sendFile(path.join(__dirname, "v-gaming-drive-render.html"));
});

app.use(
  express.static(__dirname, {
    extensions: ["html"],
    index: ["index.html"],
    dotfiles: "ignore",
    setHeaders: (res, filePath) => {
      if (filePath.endsWith(".webmanifest")) {
        res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      } else if (filePath.endsWith(".html") || filePath.endsWith("sw.js")) {
        res.setHeader("Cache-Control", "no-cache");
      }
    },
  })
);

app.use((_req, res) => {
  res.status(404).send("Not Found");
});

app.listen(PORT, HOST, () => {
  console.log(`V-Gaming Hub server listening on http://${HOST}:${PORT}`);
});
