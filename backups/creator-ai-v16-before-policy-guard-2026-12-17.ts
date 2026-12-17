import { createClient } from "npm:@supabase/supabase-js@2.95.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const allowedModes = new Set(["full_pack", "hook_doctor", "idea_lab", "retention_coach", "shorts_repurpose", "wallet", "image"]);
const recentRequests = new Map<string, number[]>();
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const USER_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}").default;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default;
const CF_ACCOUNT_ID = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
const CF_API_TOKEN = Deno.env.get("CLOUDFLARE_API_TOKEN");
const TEXT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
function rateLimit(key: string) {
  const now = Date.now();
  const recent = (recentRequests.get(key) || []).filter((time) => now - time < 60_000);
  if (recent.length >= 8) return false;
  recent.push(now); recentRequests.set(key, recent); return true;
}
function adminClient() {
  if (!SERVICE_KEY) throw new Error("Supabase server secret is not configured.");
  return createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}
async function getAuthenticatedUser(req: Request) {
  const authorization = req.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ") || !USER_KEY) throw new Error("Sign-in session missing. Refresh the page and try again.");
  const client = createClient(SUPABASE_URL, USER_KEY, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new Error("Your session expired. Refresh the page and try again.");
  return data.user;
}
async function isOwnerAccount(admin: ReturnType<typeof createClient>, userId: string): Promise<boolean> {
  // Owner access is verified server-side against the protected admin allowlist.
  // Never trust a client-supplied owner flag or editable user metadata.
  const { data, error } = await admin.from("vg_admins").select("user_id").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Owner permissions could not be verified.");
  return Boolean(data?.user_id);
}
async function ensureWallet(admin: ReturnType<typeof createClient>, userId: string) {
  const { error: insertError } = await admin.from("creator_wallets").upsert({ user_id: userId, credits: 2 }, { onConflict: "user_id", ignoreDuplicates: true });
  if (insertError) throw insertError;
  const { data, error } = await admin.from("creator_wallets").select("credits").eq("user_id", userId).single();
  if (error || !data) throw error ?? new Error("Wallet could not be loaded.");
  return Number(data.credits);
}
async function spendCredits(admin: ReturnType<typeof createClient>, userId: string, cost: number, reason: string) {
  const { data, error } = await admin.rpc("spend_creator_credits", { p_user_id: userId, p_cost: cost, p_reason: reason, p_request_id: crypto.randomUUID() });
  if (error) throw new Error(error.message.includes("INSUFFICIENT_CREDITS") ? "You are out of credits. Check the credit packs below." : "Credits could not be reserved. Please try again.");
  return Number(data);
}
async function refundCredits(admin: ReturnType<typeof createClient>, userId: string, amount: number, reason: string) {
  const { error } = await admin.rpc("refund_creator_credits", { p_user_id: userId, p_amount: amount, p_reason: reason, p_request_id: crypto.randomUUID() });
  if (error) console.error("Credit refund failed", error);
}
async function cloudflareRun(model: string, input: Record<string, unknown>) {
  if (!CF_ACCOUNT_ID || !CF_API_TOKEN) throw new Error("Cloudflare AI is not connected yet. The site owner must add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to Supabase Edge Function Secrets.");
  const url = "https://api.cloudflare.com/client/v4/accounts/" + encodeURIComponent(CF_ACCOUNT_ID) + "/ai/run/" + model;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Authorization": "Bearer " + CF_API_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.success === false) {
    console.error("Cloudflare Workers AI error", response.status, JSON.stringify(payload).slice(0, 1200));
    if (response.status === 429) throw new Error("Cloudflare AI free daily allowance or rate limit has been reached. Try again after the limit resets.");
    if (response.status === 401 || response.status === 403) throw new Error("Cloudflare rejected the API token. Check its Workers AI permissions and account ID.");
    throw new Error("Cloudflare AI request failed (HTTP " + response.status + "). Try again shortly.");
  }
  return payload?.result ?? payload;
}
const modeInstructions: Record<string, string> = {
  full_pack: "Create a complete creator pack: 5 distinct titles, 3 opening hooks, a natural spoken script with timestamps, description, 8-12 relevant tags, 3 thumbnail concepts, pinned comment, and an editing plan. Make every section specific.",
  hook_doctor: "Act as a retention editor. Give 5 stronger first 2-second hooks, explain why each works, then write a tight opening sequence. Avoid misleading hooks.",
  idea_lab: "Generate 10 original video ideas. For each give a title, twist, first visual moment, and why viewers may care. Mix repeatable series with one-off ideas.",
  retention_coach: "Review the supplied script or concept. Identify weak sections, suggest a stronger sequence, write 3 pattern interrupts, and provide a revised opening. Be constructive.",
  shorts_repurpose: "Turn the supplied long-video idea or script into 3 distinct vertical Shorts. Give each a hook, concise beat-by-beat script, visual notes, payoff, and title."
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only." }, 405);
  try {
    const user = await getAuthenticatedUser(req);
    if (!rateLimit(user.id)) return json({ error: "Quick-use limit reached. Wait a minute and try again." }, 429);
    const body = await req.json();
    const mode = String(body.mode || "full_pack");
    if (!allowedModes.has(mode)) return json({ error: "Choose a valid creator mode." }, 400);
    const admin = adminClient();
    const ownerAccess = await isOwnerAccount(admin, user.id);
    let credits = await ensureWallet(admin, user.id);
    const displayedCredits = ownerAccess ? "∞" : credits;
    if (mode === "wallet") return json({ credits: displayedCredits, unlimited: ownerAccess, freeStarterCredits: 2, freeAllowance: ownerAccess ? "Owner account · unlimited Creator AI credits." : "One-time starter allowance; no automatic refill after successful use.", packs: [
      { name: "Mini", price: "₹15", credits: 8 }, { name: "Creator", price: "₹30", credits: 18 }, { name: "Studio", price: "₹40", credits: 26 }
    ], modeCosts: { full_pack: 3, hook_doctor: 1, idea_lab: 2, retention_coach: 2, shorts_repurpose: 2, image: 5 }, provider: "Cloudflare Workers AI" });

    if (mode === "image") {
      const promptText = String(body.prompt || "").trim().slice(0, 1200);
      const style = String(body.style || "cinematic gaming").slice(0, 60);
      if (promptText.length < 5) return json({ error: "Describe the thumbnail you want (at least 5 characters)." }, 400);
      if (!CF_ACCOUNT_ID || !CF_API_TOKEN) return json({ error: "Cloudflare AI is not connected yet. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to Supabase Edge Function Secrets first." }, 503);
      if (!ownerAccess) {
        try { credits = await spendCredits(admin, user.id, 5, "AI thumbnail generation"); }
        catch (e) {
          const current = await ensureWallet(admin, user.id);
          return json({ error: e instanceof Error ? e.message : "Not enough credits.", credits: current }, 402);
        }
      }
      const imagePrompt = [
        "Professional original YouTube gaming thumbnail background, wide 16:9 landscape composition.",
        "Visual style: " + style + ".",
        "Main concept: " + promptText + ".",
        "Use a strong readable focal subject, dramatic cinematic lighting, vivid balanced colors, polished high-quality digital artwork, and clear foreground/background separation.",
        "Leave useful negative space for a headline to be added by the website. Do not draw letters, words, logos, watermarks, UI, or fake brand marks.",
        "General-audience friendly."
      ].join("\n");
      try {
        const result = await cloudflareRun(IMAGE_MODEL, { prompt: imagePrompt, steps: 4 });
        const imageData = result?.image;
        if (typeof imageData !== "string" || imageData.length < 100) throw new Error("FLUX did not return a usable image. Your 5 credits will be returned.");
        return json({ imageData, mimeType: "image/jpeg", credits: displayedCredits, unlimited: ownerAccess, model: "FLUX.1 Schnell · Cloudflare Workers AI" });
      } catch (error) {
        if (!ownerAccess) await refundCredits(admin, user.id, 5, "Cloudflare image generation refund");
        const current = ownerAccess ? "∞" : await ensureWallet(admin, user.id);
        const message = error instanceof Error ? error.message : "Image generation failed. Your credit was returned.";
        return json({ error: message + (ownerAccess ? "" : " Your 5 credits have been returned."), credits: current, unlimited: ownerAccess }, message.includes("allowance") || message.includes("rate limit") ? 429 : 502);
      }
    }

    const topic = String(body.topic || "").trim().slice(0, 700);
    const context = String(body.context || "").trim().slice(0, 1800);
    const language = String(body.language || "Hinglish").slice(0, 40);
    const format = String(body.format || "YouTube Short").slice(0, 60);
    const tone = String(body.tone || "Funny + high-energy").slice(0, 60);
    if (topic.length < 3) return json({ error: "Add a video idea or topic (at least 3 characters)." }, 400);
    if (!CF_ACCOUNT_ID || !CF_API_TOKEN) return json({ error: "Cloudflare AI is not connected yet. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to Supabase Edge Function Secrets first." }, 503);

    const system = "You are V-Gaming Hub's AI Creator Copilot: an expert, friendly, practical YouTube producer, script editor, thumbnail strategist, Shorts storyteller, and creator coach. Sound like a skilled creative partner, not a stiff chatbot. Be specific, natural, encouraging, and honest. Do not claim live research or current facts unless the user provides sources. Never invent analytics, search volumes, trends, algorithm secrets, or competitor data. Never promise virality, guaranteed views, subscribers, rankings, or earnings. Do not copy another creator's exact script or distinctive style. Write spoken scripts in short, natural, pronunciation-friendly sentences.";
    const prompt = [
      "CREATOR SETTINGS",
      "Language: " + language + ". If Hinglish, naturally mix everyday Hindi and English used in India. Avoid textbook Hindi.",
      "Format: " + format,
      "Vibe: " + tone,
      "Task mode: " + mode,
      "Video idea / niche: " + topic,
      "Extra context or existing script: " + (context || "None provided"),
      "",
      "TASK",
      modeInstructions[mode],
      "",
      "QUALITY RULES",
      "Make every suggestion concrete and ready to record or edit. Explain briefly why important recommendations work. Give alternatives rather than repeating the same idea. Structure the answer with clear headings and compact bullets. If the request needs current facts, say that live research is not available in this response instead of guessing. End with one useful next step."
    ].join("\n");
    const textCost: Record<string, number> = { full_pack: 3, hook_doctor: 1, idea_lab: 2, retention_coach: 2, shorts_repurpose: 2 };
    const cost = textCost[mode] ?? 1;
    if (!ownerAccess) {
      try { credits = await spendCredits(admin, user.id, cost, "Creator AI · " + mode); }
      catch (e) {
        const current = await ensureWallet(admin, user.id);
        return json({ error: e instanceof Error ? e.message : "Not enough credits.", credits: current }, 402);
      }
    }

    try {
      const result = await cloudflareRun(TEXT_MODEL, {
        messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
        max_tokens: 3000,
        temperature: 0.75,
        top_p: 0.9
      });
      const answer = typeof result?.response === "string" ? result.response.trim()
        : typeof result?.output_text === "string" ? result.output_text.trim()
        : "";
      if (!answer) throw new Error("Cloudflare text model returned an empty answer. Try a more specific idea.");
      return json({ answer, credits: displayedCredits, unlimited: ownerAccess, cost: ownerAccess ? 0 : cost, model: "Llama 3.3 70B · Cloudflare Workers AI", sources: [] });
    } catch (error) {
      if (!ownerAccess) await refundCredits(admin, user.id, cost, "Creator AI text generation refund");
      const current = ownerAccess ? "∞" : await ensureWallet(admin, user.id);
      const message = error instanceof Error ? error.message : "Cloudflare AI could not complete this request.";
      const status = message.includes("allowance") || message.includes("rate limit") ? 429 : message.includes("not connected") ? 503 : 502;
      return json({ error: message + (ownerAccess ? "" : " Your credits have been returned."), credits: current, unlimited: ownerAccess }, status);
    }
  } catch (error) {
    console.error("creator-ai error", error);
    const message = error instanceof Error ? error.message : "Something went wrong.";
    return json({ error: message }, message.includes("session") ? 401 : 500);
  }
});
