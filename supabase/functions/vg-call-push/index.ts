import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "https://viaandokrimare123-debug.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Vary": "Origin"
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });

function validUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

// deno-lint-ignore no-explicit-any
function isQuiet(p: any): boolean {
  if (!p.quiet_on) return false;
  let now: string;
  try { now = new Intl.DateTimeFormat("en-GB", { timeZone: p.time_zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()); }
  catch { return false; }
  const [h, m] = now.split(":").map(Number);
  const t = h * 60 + m;
  return p.quiet_start <= p.quiet_end ? t >= p.quiet_start && t < p.quiet_end : t >= p.quiet_start || t < p.quiet_end;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST required" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY") || "";
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY") || "";
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return reply({ error: "Sign in required" }, 401);

  const authClient = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return reply({ error: "Invalid session" }, 401);
  const callerId = authData.user.id;

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "Invalid JSON" }, 400); }

  if (body.action === "public-key") {
    if (!publicKey) return reply({ error: "Push notifications are not configured yet." }, 503);
    return reply({ publicKey });
  }
  if (!publicKey) return reply({ error: "Push public key is not configured on the server." }, 503);

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  if (body.action === "register-subscription") {
    const sub = body.subscription as any;
    if (!sub || typeof sub.endpoint !== "string" || sub.endpoint.length > 2048 ||
        typeof sub.keys?.p256dh !== "string" || typeof sub.keys?.auth !== "string") {
      return reply({ error: "Invalid push subscription." }, 400);
    }
    let endpoint: URL;
    try { endpoint = new URL(sub.endpoint); } catch { return reply({ error: "Invalid push endpoint." }, 400); }
    if (endpoint.protocol !== "https:") return reply({ error: "Push endpoint must use HTTPS." }, 400);

    const { error } = await admin.from("vg_call_push_subscriptions").upsert({
      user_id: callerId,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      updated_at: new Date().toISOString()
    }, { onConflict: "endpoint" });
    if (error) {
      console.error("Subscription registration failed", error.message);
      return reply({ error: "Could not save this device's alert subscription." }, 500);
    }
    return reply({ registered: true, message: "This device is synced for V-GAMEING alerts." });
  }

  if (!privateKey) return reply({ error: "Push private key is not configured on the server." }, 503);

  if (!["send-call", "send-missed", "send-social"].includes(String(body.action))) {
    return reply({ error: "Unsupported action" }, 400);
  }

  let recipientId = "";
  let eventType = "";
  let eventId = "";
  let title = "";
  let message = "";
  let targetUrl = "/vgameing/friends.html";
  let ttl = 60 * 60;
  let icon = "";
  let expiresAt = 0;

  if (body.action === "send-call" || body.action === "send-missed") {
    const missed = body.action === "send-missed";
    if (!validUuid(body.callId)) return reply({ error: "Invalid call ID." }, 400);
    const { data: call, error: callError } = await admin.from("vg_call_sessions")
      .select("id,caller_id,callee_id,status,call_type,created_at")
      .eq("id", body.callId).maybeSingle();
    if (callError || !call || call.caller_id !== callerId || call.status !== (missed ? "ended" : "ringing") || Date.now() - Date.parse(call.created_at) > 120000) {
      return reply({ error: "Call not found or caller is not authorized." }, 403);
    }
    const { data: friendship } = await admin.from("vg_friend_requests").select("id")
      .eq("status", "accepted")
      .or(`and(requester_id.eq.${callerId},addressee_id.eq.${call.callee_id}),and(requester_id.eq.${call.callee_id},addressee_id.eq.${callerId})`)
      .limit(1);
    if (!friendship?.length) return reply({ error: "Calls are only allowed between accepted friends." }, 403);
    const { data: prefs } = await admin.from("vg_call_settings").select("*").eq("user_id", call.callee_id).maybeSingle();
    if (prefs && (!prefs.push_calls || prefs.dnd || isQuiet(prefs))) return reply({ sent: 0, message: "The recipient has not enabled push for this time." });
    if (!missed) {
      const { data: busy } = await admin.from("vg_call_sessions").select("id").eq("status", "accepted")
        .gt("created_at", new Date(Date.now() - 3 * 3600 * 1000).toISOString())
        .or(`caller_id.eq.${call.callee_id},callee_id.eq.${call.callee_id}`).limit(1);
      if (busy?.length) return reply({ sent: 0, message: "The recipient has not enabled push while in another call." });
    }
    const { data: who } = await admin.from("vg_profiles").select("gamer_tag,avatar_url").eq("user_id", callerId).maybeSingle();
    const name = who?.gamer_tag || "A V-GAMEING friend";
    if (who?.avatar_url?.startsWith("https://")) icon = who.avatar_url;
    const kind = call.call_type === "voice" ? "Voice" : "Video";
    recipientId = call.callee_id;
    eventType = missed ? "missed-call" : "call";
    eventId = call.id;
    title = missed ? `Missed ${kind} Call` : `Incoming ${kind} Call`;
    message = missed ? `${name} called you.` : `${name} is calling you.`;
    targetUrl = missed ? "/vgameing/friends.html" : `/vgameing/friends.html?incomingCall=${encodeURIComponent(call.id)}`;
    ttl = missed ? 3600 : 45;
    if (!missed) expiresAt = Date.now() + 50000;
  } else {
    if (!validUuid(body.eventId)) return reply({ error: "Invalid notification event ID." }, 400);
    eventType = String(body.eventType || "");
    eventId = body.eventId;

    if (eventType === "friend-request") {
      const { data: row } = await admin.from("vg_friend_requests")
        .select("id,requester_id,addressee_id,status").eq("id", eventId).maybeSingle();
      if (!row || row.requester_id !== callerId || row.status !== "pending") {
        return reply({ error: "Friend request event is not authorized." }, 403);
      }
      recipientId = row.addressee_id;
      title = "New friend request";
      message = "A V-GAMEING player sent you a friend request.";
    } else if (eventType === "friend-accepted") {
      const { data: row } = await admin.from("vg_friend_requests")
        .select("id,requester_id,addressee_id,status").eq("id", eventId).maybeSingle();
      if (!row || row.addressee_id !== callerId || row.status !== "accepted") {
        return reply({ error: "Friend acceptance event is not authorized." }, 403);
      }
      recipientId = row.requester_id;
      title = "Friend request accepted";
      message = "Your V-GAMEING friend request was accepted.";
    } else if (eventType === "friend-message") {
      const { data: row } = await admin.from("vg_friend_messages")
        .select("id,sender_id,receiver_id").eq("id", eventId).maybeSingle();
      if (!row || row.sender_id !== callerId) {
        return reply({ error: "Message notification is not authorized." }, 403);
      }
      const { data: friendship } = await admin.from("vg_friend_requests").select("id")
        .eq("status", "accepted")
        .or(`and(requester_id.eq.${callerId},addressee_id.eq.${row.receiver_id}),and(requester_id.eq.${row.receiver_id},addressee_id.eq.${callerId})`)
        .limit(1);
      if (!friendship?.length) return reply({ error: "Messaging is only allowed between accepted friends." }, 403);
      recipientId = row.receiver_id;
      title = "New private message";
      message = "A V-GAMEING friend sent you a message.";
    } else if (eventType === "lfg-join") {
      const { data: row } = await admin.from("vg_lfg_join_requests")
        .select("id,room_id,requester_id,status").eq("id", eventId).maybeSingle();
      if (!row || row.requester_id !== callerId || row.status !== "pending") {
        return reply({ error: "Squad request event is not authorized." }, 403);
      }
      const { data: room } = await admin.from("vg_lfg_rooms")
        .select("id,owner_id,game_name").eq("id", row.room_id).maybeSingle();
      if (!room || room.owner_id === callerId) return reply({ error: "Squad room not found." }, 404);
      recipientId = room.owner_id;
      title = "New squad join request";
      message = "A V-GAMEING player requested to join your " + room.game_name + " squad.";
      targetUrl = "/vgameing/friends.html?social=lfg";
    } else if (eventType === "lfg-accepted") {
      const { data: row } = await admin.from("vg_lfg_join_requests")
        .select("id,room_id,requester_id,status").eq("id", eventId).maybeSingle();
      if (!row || row.status !== "accepted") return reply({ error: "Squad acceptance event is not valid." }, 403);
      const { data: room } = await admin.from("vg_lfg_rooms")
        .select("id,owner_id,game_name").eq("id", row.room_id).maybeSingle();
      if (!room || room.owner_id !== callerId) return reply({ error: "Only the room owner can send this alert." }, 403);
      recipientId = row.requester_id;
      title = "Squad request accepted";
      message = "Your request to join the " + room.game_name + " squad was accepted.";
      targetUrl = "/vgameing/friends.html?social=lfg";
    } else {
      return reply({ error: "Unsupported social notification type." }, 400);
    }
  }

  const { data: subscriptions, error: subscriptionError } = await admin
    .from("vg_call_push_subscriptions")
    .select("id,endpoint,p256dh,auth")
    .eq("user_id", recipientId);
  if (subscriptionError) {
    console.error("Could not load push subscriptions", subscriptionError.message);
    return reply({ error: "Could not load alert subscriptions." }, 500);
  }
  if (!subscriptions?.length) {
    return reply({ sent: 0, message: "The recipient has no active push subscription." });
  }

  const { error: logError } = await admin.from("vg_push_delivery_log").insert({
    event_type: eventType,
    event_id: eventId,
    recipient_id: recipientId
  });
  if (logError?.code === "23505") return reply({ sent: 0, duplicate: true, message: "This alert was already sent." });
  if (logError) {
    console.error("Push deduplication failed", logError.message);
    return reply({ error: "Could not safely queue this alert." }, 500);
  }

  const { data: sender } = await admin.from("vg_profiles").select("gamer_tag").eq("user_id", callerId).maybeSingle();
  if (body.action === "send-social" && eventType === "friend-request") {
    message = (sender?.gamer_tag || "A player") + " sent you a friend request.";
  } else if (body.action === "send-social" && eventType === "friend-accepted") {
    message = (sender?.gamer_tag || "A player") + " accepted your friend request.";
  } else if (body.action === "send-social" && eventType === "friend-message") {
    message = (sender?.gamer_tag || "A friend") + " sent you a private message.";
  } else if (body.action === "send-social" && eventType === "lfg-join") {
    message = (sender?.gamer_tag || "A player") + " requested to join your squad.";
  }

  webpush.setVapidDetails("https://viaandokrimare123-debug.github.io/vgameing/", publicKey, privateKey);
  const payload = JSON.stringify({
    title,
    body: message,
    kind: eventType,
    eventId,
    url: targetUrl,
    icon,
    expiresAt
  });
  let sent = 0;
  let failed = 0;
  const stale: string[] = [];
  const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
  await Promise.all(subscriptions.map(async (sub: any) => {
    let delivered = false;
    for (let attempt = 0; attempt < 3 && !delivered; attempt++) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
          { TTL: ttl, urgency: body.action !== "send-social" ? "high" : "normal" }
        );
        sent++;
        delivered = true;
      } catch (error) {
        const status = (error as any)?.statusCode;
        if (status === 404 || status === 410) {
          stale.push(sub.id);
          break;
        }
        if (attempt < 2) {
          await pause(350 * (attempt + 1));
        } else {
          failed++;
          console.error("Push delivery failed after retries", status, String(error));
        }
      }
    }
  }));
  if (stale.length) {
    await admin.from("vg_call_push_subscriptions").delete().in("id", [...new Set(stale)]);
  }

  // Do not permanently deduplicate a notification that never reached any device.
  // A later retry with the same call/event ID must be allowed to try again.
  if (sent === 0) {
    const { error: releaseError } = await admin.from("vg_push_delivery_log").delete()
      .eq("event_type", eventType)
      .eq("event_id", eventId)
      .eq("recipient_id", recipientId);
    if (releaseError) console.error("Could not release failed push deduplication row", releaseError.message);
  }

  console.info("V-GAMEING push delivery summary", {
    eventType,
    subscriptionCount: subscriptions.length,
    sent,
    failed,
    stale: stale.length
  });
  return reply({
    sent,
    failed,
    message: sent ? "V-GAMEING alert sent." : "No active device received the alert; retry is allowed."
  });
});
