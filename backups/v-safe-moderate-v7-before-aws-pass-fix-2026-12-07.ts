import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";

const allowedOrigins = new Set([
  "https://viaandokrimare123-debug.github.io",
  "https://vgameing-hub.netlify.app",
]);
const defaultOrigin = "https://viaandokrimare123-debug.github.io";
function cors(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : defaultOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}
function reply(status: number, body: Record<string, unknown>, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
const enc = new TextEncoder();
function hex(bytes: Uint8Array) { return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join(""); }
async function sha256(data: Uint8Array | string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", typeof data === "string" ? enc.encode(data) : data));
}
async function hmac(key: Uint8Array, data: string) {
  const imported = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", imported, enc.encode(data)));
}
function likelihood(value: string | undefined) {
  const levels: Record<string, number> = { UNKNOWN: 0, VERY_UNLIKELY: 1, UNLIKELY: 2, POSSIBLE: 3, LIKELY: 4, VERY_LIKELY: 5 };
  return value && value in levels ? levels[value] : 0;
}
async function checkOpenAI(imageDataUrl: string, title: string, description: string) {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) throw new Error("OpenAI moderation is not configured.");
  const response = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "omni-moderation-latest",
      input: [
        { type: "text", text: "Marketplace title: " + title + "\nDescription: " + description },
        { type: "image_url", image_url: { url: imageDataUrl } },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("OpenAI moderation unavailable (" + response.status + ").");
  const data = await response.json();
  const result = data?.results?.[0];
  if (!result || typeof result.flagged !== "boolean" ||
      !result.category_scores || !result.category_applied_input_types) {
    throw new Error("OpenAI returned incomplete moderation signals. The upload remains blocked.");
  }
  const scores = result.category_scores as Record<string, number>;
  const applied = result.category_applied_input_types as Record<string, string[]>;
  const evaluated = Object.entries(scores).filter(([category]) =>
    Array.isArray(applied[category]) && applied[category].length > 0
  );
  if (evaluated.length === 0 || !evaluated.some(([, types]) => types.includes("image"))) {
    throw new Error("OpenAI did not confirm image moderation coverage. The upload remains blocked.");
  }
  const elevated = evaluated.filter(([, score]) => Number(score) >= 0.10);
  const watch = evaluated.filter(([, score]) => Number(score) >= 0.03);
  const pass = !result.flagged && watch.length === 0;
  return {
    pass,
    flagged: result.flagged,
    strictThresholds: { holdAt: 0.03, blockAt: 0.10 },
    elevatedCategories: elevated.map(([name, score]) => ({ name, score })),
    watchCategories: watch.map(([name, score]) => ({ name, score })),
    categories: result.categories ?? {},
  };
}
async function checkGoogle(imageBase64: string) {
  const key = Deno.env.get("GOOGLE_VISION_API_KEY");
  if (!key) throw new Error("Google SafeSearch is not configured.");
  const url = "https://vision.googleapis.com/v1/images:annotate?key=" + encodeURIComponent(key);
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requests: [{ image: { content: imageBase64 }, features: [{ type: "SAFE_SEARCH_DETECTION" }] }] }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Google SafeSearch unavailable (" + response.status + ").");
  const data = await response.json();
  const annotation = data?.responses?.[0]?.safeSearchAnnotation;
  if (!annotation) throw new Error("Google SafeSearch returned no classification.");
  const categories = ["adult", "racy", "violence", "spoof", "medical"];
  const values = Object.fromEntries(categories.map((name) => [name, annotation[name] ?? "UNKNOWN"]));
  const known = categories.every((name) => typeof annotation[name] === "string" && annotation[name] !== "UNKNOWN");
  const maximum = Math.max(...categories.map((name) => likelihood(annotation[name])));
  return { pass: known && maximum <= 1, needsReview: !known || maximum === 2 || maximum === 3, categories: values, acceptedMaximum: "VERY_UNLIKELY" };
}
function base64Bytes(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
function pngDimensions(bytes: Uint8Array) {
  if (bytes.length < 24 || bytes[0] !== 137 || bytes[1] !== 80 || bytes[2] !== 78 || bytes[3] !== 71 ||
      bytes[12] !== 73 || bytes[13] !== 72 || bytes[14] !== 68 || bytes[15] !== 82) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return new Response("Forbidden", { status: 403 });
    return new Response("ok", { headers: cors(origin) });
  }
  if (origin && !allowedOrigins.has(origin)) return reply(403, { error: "Origin not allowed." }, origin);
  if (req.method !== "POST") return reply(405, { error: "POST required." }, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY");
  if (!supabaseUrl || !serviceKey) return reply(503, { error: "V-SAFE server configuration is incomplete. Nothing was published." }, origin);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "Sign in before publishing." }, origin);
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData?.user) return reply(401, { error: "Your sign-in session is invalid. Please sign in again." }, origin);

  let input: any;
  try { input = await req.json(); } catch { return reply(400, { error: "Invalid request body." }, origin); }

  if (input?.action === "report_recheck") {
    const skinId = String(input?.skin_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(skinId)) return reply(400, { error: "Invalid skin ID." }, origin);
    try {
      const { data: skin, error: skinError } = await admin.from("vg_community_skins")
        .select("id,user_id,skin_name,description,image_path,model,is_published,report_recheck_count")
        .eq("id", skinId).maybeSingle();
      if (skinError || !skin) return reply(404, { error: "Reported creation not found." }, origin);
      const { count, error: countError } = await admin.from("vg_community_skin_reports")
        .select("id", { count: "exact", head: true }).eq("skin_id", skinId);
      if (countError) throw new Error("Could not verify report threshold.");
      if ((count ?? 0) < 8 || skin.is_published) return reply(409, { error: "The report threshold has not been reached." }, origin);
      const { data: file, error: fileError } = await admin.storage.from("vg-community-skins").download(skin.image_path);
      if (fileError || !file) throw new Error("Could not retrieve the reported image for rechecking.");
      const imageBytes = new Uint8Array(await file.arrayBuffer());
      const dimensions = pngDimensions(imageBytes);
      if (!dimensions || dimensions.width !== 64 || dimensions.height !== 64 || imageBytes.length > 650 * 1024) {
        return reply(200, { status: "hidden", message: "The reported creation failed file validation and remains hidden." }, origin);
      }
      const imageBase64 = base64Bytes(imageBytes);
      const imageDataUrl = "data:image/png;base64," + imageBase64;
      const [openai, google] = await Promise.all([
        checkOpenAI(imageDataUrl, skin.skin_name, skin.description ?? ""),
        checkGoogle(imageBase64),
      ]);
      const checks = { openai, google };
      if (!(openai.pass && google.pass && aws.pass)) {
        return reply(200, {
          status: "hidden",
          checks,
          message: "V-SAFE found a concern or uncertain result. This creation remains hidden.",
        }, origin);
      }
      const { error: updateError } = await admin.from("vg_community_skins").update({
        is_published: true,
        report_rechecked_at: new Date().toISOString(),
      }).eq("id", skinId).eq("is_published", false);
      if (updateError) throw new Error("The AI-approved creation could not be restored.");
      return reply(200, {
        status: "restored",
        checks,
        message: "Both AI checks passed again. The creation is visible in the community gallery.",
      }, origin);
    } catch (error) {
      console.error("[V-SAFE] report recheck failed:", error);
      return reply(503, {
        status: "hidden",
        error: error instanceof Error ? error.message : "Recheck unavailable. The creation remains hidden.",
      }, origin);
    }
  }
  const skinName = String(input?.skin_name ?? "").trim();
  const description = String(input?.description ?? "").trim();
  const model = input?.model === "slim" ? "slim" : "classic";
  const imageDataUrl = String(input?.image_data_url ?? "");
  const premiumSource = input?.premium_source_item_id ? String(input.premium_source_item_id) : null;
  if (skinName.length < 2 || skinName.length > 48 || description.length > 240) {
    return reply(400, { error: "Check the skin name (2–48 characters) and description (max 240)." }, origin);
  }
  const match = imageDataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!match || imageDataUrl.length > 900000) return reply(400, { error: "Upload must be a PNG image under 650 KB." }, origin);
  let imageBytes: Uint8Array;
  try { imageBytes = Uint8Array.from(atob(match[1]), (c) => c.charCodeAt(0)); }
  catch { return reply(400, { error: "Invalid PNG encoding." }, origin); }
  const dimensions = pngDimensions(imageBytes);
  if (!dimensions || dimensions.width !== 64 || dimensions.height !== 64 || imageBytes.length > 650 * 1024) {
    return reply(400, { error: "Only valid 64×64 Minecraft PNG skins are accepted." }, origin);
  }
  const imageBase64 = match[1];

  try {
    const [openai, google] = await Promise.all([
      checkOpenAI(imageDataUrl, skinName, description),
      checkGoogle(imageBase64),
    ]);
    const checks = { openai, google };
    if (!(openai.pass && google.pass && aws.pass)) {
      const needsReview = google.needsReview === true;
      return reply(422, {
        status: needsReview ? "needs_review" : "rejected",
        error: needsReview
          ? "V-SAFE could not confidently approve this upload. It remains private and was not published."
          : "V-SAFE blocked this upload. It was not published.",
        checks,
      }, origin);
    }

    const path = authData.user.id + "/" + crypto.randomUUID() + ".png";
    const { error: uploadError } = await admin.storage.from("vg-community-skins").upload(path, imageBytes, {
      contentType: "image/png", cacheControl: "3600", upsert: false,
    });
    if (uploadError) throw new Error("Approved image storage failed: " + uploadError.message);
    const { data: inserted, error: insertError } = await admin.from("vg_community_skins").insert({
      user_id: authData.user.id,
      skin_name: skinName,
      description,
      image_path: path,
      model,
      is_published: true,
      premium_source_item_id: premiumSource,
    }).select("id").single();
    if (insertError || !inserted?.id) {
      await admin.storage.from("vg-community-skins").remove([path]);
      throw new Error(insertError?.message ?? "The approved skin could not be published.");
    }
    return reply(200, {
      status: "approved",
      skin_id: inserted.id,
      message: "Both V-SAFE checks passed. Your skin is published.",
    }, origin);
  } catch (error) {
    console.error("[V-SAFE] fail-closed moderation error:", error);
    return reply(503, {
      status: "unavailable",
      error: error instanceof Error ? error.message : "V-SAFE is temporarily unavailable. Nothing was published.",
    }, origin);
  }
});