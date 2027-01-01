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
