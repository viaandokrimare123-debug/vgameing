const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type ChatTurn = { role: "user" | "model"; text: string };

const MAX_MESSAGE_LENGTH = 1200;
const MAX_HISTORY_ITEMS = 12;
const MAX_HISTORY_ITEM_LENGTH = 1400;
const MODES = new Set(["general", "gaming", "minecraft", "creator", "coding"]);
const LANGUAGES = new Set(["auto", "english", "hindi", "hinglish"]);

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function safeHistory(value: unknown): ChatTurn[] {
  if (!Array.isArray(value)) return [];
  const turns: ChatTurn[] = [];
  for (const item of value.slice(-MAX_HISTORY_ITEMS)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const role = row.role === "assistant" || row.role === "model"
      ? "model"
      : row.role === "user"
      ? "user"
      : null;
    const rawText = typeof row.text === "string"
      ? row.text
      : typeof row.content === "string"
      ? row.content
      : "";
    const text = rawText.trim().slice(0, MAX_HISTORY_ITEM_LENGTH);
    if (!role || !text) continue;
    const turn = { role, text } as ChatTurn;
    if (turns.length && turns[turns.length - 1].role === role) {
      turns[turns.length - 1] = turn;
    } else {
      turns.push(turn);
    }
  }

  // Gemini history should start with the user and end with a model turn before
  // the current user message is appended.
  if (turns[0]?.role === "model") turns.shift();
  if (turns[turns.length - 1]?.role === "user") turns.pop();
  return turns.slice(-MAX_HISTORY_ITEMS);
}

function modeGuidance(mode: string): string {
  switch (mode) {
    case "gaming":
      return "Focus on practical gaming strategy, controls, game concepts, and fair play.";
    case "minecraft":
      return "Focus on Minecraft editions, survival, building, Redstone, mobs, crafting, and version-aware advice. Never invent a seed or call one verified unless it was actually checked.";
    case "creator":
      return "Help with gaming video ideas, openings, titles, outlines, and audience-friendly explanations. Do not promise views or growth.";
    case "coding":
      return "Explain coding step by step, use small examples, and ask which language or runtime when it is unclear.";
    default:
      return "Answer general questions clearly while keeping the user's gaming context in mind.";
  }
}

function languageGuidance(language: string): string {
  switch (language) {
    case "english":
      return "Reply in English.";
    case "hindi":
      return "Reply in clear Hindi.";
    case "hinglish":
      return "Reply in natural Hinglish (Hindi and English mixed).";
    default:
      return "Match the language used by the user.";
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST for chat messages." }, 405);

  try {
    const url = new URL(req.url);
    let payload: Record<string, unknown> = {};
    const raw = await req.text();

    if (raw.length > 32000) return json({ error: "The conversation is too large. Clear it and try again." }, 413);

    if (raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          payload = parsed as Record<string, unknown>;
          const nested = payload.body && typeof payload.body === "object"
            ? payload.body as Record<string, unknown>
            : null;
          if (nested) payload = { ...nested, ...payload };
        }
      } catch {
        const params = new URLSearchParams(raw);
        payload.message = params.get("message") ?? params.get("text") ?? params.get("prompt") ?? raw;
      }
    }

    const candidate = payload.message ?? payload.text ?? payload.prompt ?? payload.input
      ?? url.searchParams.get("message") ?? url.searchParams.get("text") ?? url.searchParams.get("prompt") ?? "";
    const message = typeof candidate === "string" ? candidate.trim() : "";
    if (!message) return json({ error: "Message is required." }, 400);
    if (message.length > MAX_MESSAGE_LENGTH) {
      return json({ error: `Keep each message under ${MAX_MESSAGE_LENGTH} characters.` }, 413);
    }

    const requestedMode = typeof payload.mode === "string" ? payload.mode.toLowerCase() : "general";
    const requestedLanguage = typeof payload.language === "string" ? payload.language.toLowerCase() : "auto";
    const mode = MODES.has(requestedMode) ? requestedMode : "general";
    const language = LANGUAGES.has(requestedLanguage) ? requestedLanguage : "auto";
    const history = safeHistory(payload.history ?? payload.messages);

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) return json({ error: "AI service is not configured." }, 500);

    const systemInstruction = `You are V-GAMEING AI, a friendly assistant on a gaming community website.
Be accurate, concise, respectful, and age-appropriate. Explain unfamiliar gaming and coding ideas clearly.
${modeGuidance(mode)}
${languageGuidance(language)}
Never claim you accessed a user's account, wallet, private data, or performed an action on the website.
Never claim a Minecraft seed is real or verified unless you actually checked it.
Do not promise views, rewards, purchases, or account changes.`;

    const contents = [
      ...history.map(turn => ({
        role: turn.role,
        parts: [{ text: turn.text }],
      })),
      { role: "user", parts: [{ text: message }] },
    ];

    // Try the fast model first. Retry only when the provider reports temporary
    // capacity or rate-limit conditions.
    const models = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"];
    let lastError: unknown = null;

    for (const model of models) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents,
          }),
        },
      );
      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        const answer = data?.candidates?.[0]?.content?.parts
          ?.map((part: { text?: string }) => part?.text || "")
          .join("")
          .trim();
        if (answer) return json({ answer, model });
      }

      lastError = { model, status: response.status };
      if (response.status !== 429 && response.status !== 503) break;
    }

    console.error("V-GAMEING AI provider request failed:", lastError);
    return json({ error: "The AI is temporarily busy. Please try again shortly." }, 503);
  } catch (error) {
    console.error("V-GAMEING AI function error:", error);
    return json({ error: "The AI request could not be completed." }, 500);
  }
});