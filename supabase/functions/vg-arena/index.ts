// V-GAMEING Live Arena — server-side result verification (Supabase Edge Function).
// Env var NAMES used (values live only in Supabase): SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { handleArenaAction, ArenaError } from "./arena-core.mjs";

const allowedOrigins = new Set([
  "https://viaandokrimare123-debug.github.io",
  "https://vgameing-hub.netlify.app",
]);

function corsHeaders(origin: string | null): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://viaandokrimare123-debug.github.io",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// Soft per-instance limiter (the database enforces the real one-submission-per-player rule).
const recent = new Map<string, number[]>();
function allow(key: string): boolean {
  const now = Date.now();
  const hits = (recent.get(key) || []).filter((t) => now - t < 60_000);
  if (hits.length >= 20) return false;
  hits.push(now);
  recent.set(key, hits);
  return true;
}

Deno.serve(async (req: Request): Promise<Response> => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return json({ error: "Arena server is not configured.", code: "NOT_CONFIGURED" }, 503, origin);

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sign in to play in the Arena.", code: "UNAUTHENTICATED" }, 401, origin);

  try {
    const raw = await req.text();
    if (raw.length > 60_000) throw new ArenaError(413, "TOO_LARGE", "Request is too large.");
    let body: Record<string, unknown>;
    try { body = JSON.parse(raw); } catch { throw new ArenaError(400, "BAD_REQUEST", "Invalid JSON."); }

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData?.user) throw new ArenaError(401, "UNAUTHENTICATED", "Your session expired. Sign in again.");
    const userId = authData.user.id;
    if (!allow(userId)) throw new ArenaError(429, "RATE_LIMITED", "Too many requests. Slow down.");

    const asUser = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const action = typeof body.action === "string" ? body.action : "";
    const result = await handleArenaAction({ action, body, userId, admin, asUser });
    return json(result, 200, origin);
  } catch (err) {
    if (err instanceof ArenaError) return json({ error: err.message, code: err.code }, err.status, origin);
    console.error("vg-arena failure:", err instanceof Error ? err.message : String(err));
    return json({ error: "Something went wrong. Please try again.", code: "ARENA_ERROR" }, 500, origin);
  }
});
