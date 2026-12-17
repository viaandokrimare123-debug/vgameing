const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Current documented Gemini Developer API models, ordered for speed and fallback.
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.1-flash-lite"];

type Citation = { title: string; url: string };
type ModelResult = { answer: string; citations: Citation[]; searched: boolean };

function wantsLiveSearch(message: string): boolean {
  return /\b(latest|current|today|yesterday|this week|this month|recent|newest|trending|news|price|pricing|weather|forecast|score|schedule|standings|release date|updates?|what happened|as of|202[6-9])\b/i.test(message) ||
    /\b(search (the )?web|look up online|browse online|on the internet|find online|check online|research this|give (me )?sources|with citations)\b/i.test(message);
}

function safeCitations(steps: unknown[]): Citation[] {
  const found = new Map<string, Citation>();
  for (const step of steps as Array<Record<string, unknown>>) {
    if (step?.type !== "model_output" || !Array.isArray(step.content)) continue;
    for (const block of step.content as Array<Record<string, unknown>>) {
      if (block?.type !== "text" || !Array.isArray(block.annotations)) continue;
      for (const annotation of block.annotations as Array<Record<string, unknown>>) {
        if (annotation?.type !== "url_citation" || typeof annotation.url !== "string") continue;
        try {
          const url = new URL(annotation.url);
          if (url.protocol !== "https:" && url.protocol !== "http:") continue;
          const title = typeof annotation.title === "string" && annotation.title.trim()
            ? annotation.title.trim().slice(0, 120)
            : url.hostname;
          found.set(url.href, { title, url: url.href });
        } catch {
          // Ignore malformed provider annotations.
        }
      }
    }
  }
  return Array.from(found.values()).slice(0, 8);
}

function readOutput(data: Record<string, unknown>): { answer: string; citations: Citation[]; searched: boolean } {
  const steps = Array.isArray(data.steps) ? data.steps as Array<Record<string, unknown>> : [];
  const parts: string[] = [];
  let searched = false;
  for (const step of steps) {
    if (step?.type === "google_search_call") searched = true;
    if (step?.type !== "model_output" || !Array.isArray(step.content)) continue;
    for (const block of step.content as Array<Record<string, unknown>>) {
      if (block?.type === "text" && typeof block.text === "string") parts.push(block.text);
    }
  }
  return {
    answer: parts.join("\n").trim() ||
      (typeof data.output_text === "string" ? data.output_text.trim() : ""),
    citations: safeCitations(steps),
    searched,
  };
}

async function callModel(
  model: string,
  message: string,
  systemInstruction: string,
  apiKey: string,
  useSearch: boolean,
  timeoutMs: number,
): Promise<ModelResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const payload: Record<string, unknown> = {
      model,
      input: message,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: model.includes("flash-lite") ? "minimal" : "low" },
    };
    if (useSearch) payload.tools = [{ type: "google_search" }];

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
        "Api-Revision": "2026-05-20",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const raw = await response.text();
    let data: Record<string, unknown> = {};
    try { data = JSON.parse(raw); } catch { /* Use a safe provider error below. */ }

    if (!response.ok) {
      const providerError = data.error as Record<string, unknown> | undefined;
      const providerMessage = typeof providerError?.message === "string"
        ? String(providerError.message).slice(0, 240)
        : "Gemini returned HTTP " + response.status + ".";
      const error = new Error(providerMessage) as Error & { status?: number; model?: string };
      error.status = response.status;
      error.model = model;
      throw error;
    }

    if (data.status && data.status !== "completed") {
      const error = new Error("Gemini returned interaction status " + String(data.status) + ".") as Error & { status?: number; model?: string };
      error.status = 502;
      error.model = model;
      throw error;
    }

    const result = readOutput(data);
    if (!result.answer) {
      const error = new Error("Gemini returned an empty answer.") as Error & { status?: number; model?: string };
      error.status = 502;
      error.model = model;
      throw error;
    }
    return result;
  } finally {
    clearTimeout(timeout);
  }
}

function addSources(answer: string, citations: Citation[]): string {
  if (!citations.length) return answer;
  return answer + "\n\nSources:\n" +
    citations.map((item, index) => (index + 1) + ". " + item.title + " — " + item.url).join("\n");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const json = (value: unknown, status = 200) =>
    new Response(JSON.stringify(value), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    if (req.method !== "POST") return json({ error: "Use POST for chat requests.", code: "METHOD_NOT_ALLOWED" }, 405);

    const body = await req.json().catch(() => ({}));
    const message = typeof body?.message === "string" ? body.message.trim() :
      typeof body?.text === "string" ? body.text.trim() :
      typeof body?.prompt === "string" ? body.prompt.trim() : "";

    if (!message) return json({ error: "Message is required.", code: "EMPTY_MESSAGE" }, 400);
    if (message.length > 12000) return json({ error: "Please keep each message under 12,000 characters.", code: "MESSAGE_TOO_LONG" }, 413);

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) return json({
      error: "V-GAMEING AI is not configured: its Gemini API key is missing. The project owner needs to check the server secret.",
      code: "AI_NOT_CONFIGURED",
    }, 503);

    // Classify only the current user's question, not the full assistant prompt/history.
    // Older chat turns may contain words such as "current" or "online".
    const userMessage = typeof body?.userMessage === "string" && body.userMessage.trim()
      ? body.userMessage.trim()
      : (() => {
          const marker = message.lastIndexOf("User request:");
          return marker >= 0 ? message.slice(marker + "User request:".length).trim() : message;
        })();
    const requestedSearch = wantsLiveSearch(userMessage);
    // Gemini 3 API Search grounding requires a paid API tier and can create metered usage.
    // Keep it off unless the owner explicitly enables it in Edge Function secrets.
    const searchEnabled = Deno.env.get("ENABLE_GEMINI_WEB_SEARCH") === "true";
    const useSearch = requestedSearch && searchEnabled;

    const systemInstruction = [
      "You are V-GAMEING AI, a friendly, capable multi-domain assistant.",
      "You are a gaming specialist and a strong general assistant: help with Roblox, Minecraft, PC hardware, RAM/laptop compatibility, game settings, coding, Python, websites, YouTube, design, school subjects, science, technology, writing, productivity and general knowledge.",
      "You also understand V-GAMEING Hub: it includes a Seed Vault, Arcade, Minecraft Quiz, Challenge Generator, World Boss, community/friends, daily missions, Minecraft tools, Creator Studio, Python Lab and Skin Maker. Do not invent features, seed values, player balances or live site status.",
      "Follow the user's selected specialist mode, but answer the actual question even if it belongs to another topic.",
      "Answer the question directly first. For simple questions, use 1–3 concise sentences. For a technical problem, diagnose likely causes and give practical step-by-step checks without pretending to access the user's device or website.",
      "Understand typos, informal wording and Hinglish; respond in the user's language. Use a few relevant emojis naturally.",
      "For PC hardware, explain compatibility and uncertainty; never invent device specifications.",
      "When Google Search is enabled and used, ground current facts in search results and include source links. Never claim to have browsed if no Search call occurred.",
      "When live Search is not available, say that current facts have not been verified online. Do not invent citations, live prices, schedules or current status.",
      "For technical problems, distinguish confirmed evidence from hypotheses. Do not claim to inspect V-GAMEING production logs or change the site unless supplied evidence or a connected tool actually did so.",
      "Use safe, age-appropriate language. Never claim to have performed actions unless a connected tool actually performed them.",
    ].join(" ");

    let lastError: { model: string; status: number; message: string } | null = null;

    // A live-search request gets one grounded attempt first. If Search cannot run,
    // fall back to ordinary Gemini so the user still receives a useful answer.
    if (useSearch) {
      try {
        const result = await callModel(MODELS[0], message, systemInstruction, apiKey, true, 7000);
        return json({
          answer: addSources(result.answer, result.citations),
          model: MODELS[0],
          citations: result.citations,
          webSearchRequested: true,
          webSearchUsed: result.searched,
          webSearchAvailable: true,
        });
      } catch (error) {
        const e = error as Error & { status?: number; model?: string };
        lastError = {
          model: MODELS[0],
          status: Number(e.status || 0),
          message: e.name === "AbortError" ? "Request timed out." : String(e.message || "Unknown provider error").slice(0, 240),
        };
        console.error("V-GAMEING AI Search attempt failed:", JSON.stringify(lastError));
      }
    }

    // Fast sequential failover: short per-model timeouts prevent the old ~45-second wait.
    for (const model of MODELS) {
      try {
        const result = await callModel(
          model,
          message,
          systemInstruction + (requestedSearch ? " Live web search was unavailable for this turn. Be explicit that current facts could not be checked." : ""),
          apiKey,
          false,
          model === MODELS[0] ? 9000 : 6000,
        );
        const warning = requestedSearch
          ? "\n\n⚠️ Live web search is disabled for this project, so I haven't checked current details online."
          : "";
        return json({
          answer: result.answer + warning,
          model,
          citations: [],
          webSearchRequested: requestedSearch,
          webSearchUsed: false,
          webSearchAvailable: searchEnabled,
          ...(requestedSearch ? { warning: "WEB_SEARCH_UNAVAILABLE" } : {}),
        });
      } catch (error) {
        const e = error as Error & { status?: number; model?: string };
        lastError = {
          model,
          status: Number(e.status || 0),
          message: e.name === "AbortError" ? "Request timed out." : String(e.message || "Unknown provider error").slice(0, 240),
        };
        console.error("V-GAMEING AI provider attempt failed:", JSON.stringify(lastError));
        // Don't waste more time on the same API key if it is rejected.
        if (lastError.status === 401 || lastError.status === 403) break;
      }
    }

    if (lastError?.status === 401 || lastError?.status === 403) {
      return json({
        error: "V-GAMEING AI cannot access Gemini. The project owner needs to check the Gemini API key and model permissions.",
        code: "AI_ACCESS_ERROR",
      }, 503);
    }
    if ([429, 503].includes(lastError?.status || 0)) {
      return json({
        error: "Gemini is busy or the API quota has been reached. Your chat is saved; please try again shortly.",
        code: "AI_PROVIDER_BUSY",
        retryable: true,
      }, 503);
    }
    if (lastError?.status === 0) {
      return json({
        error: "Gemini didn't respond before the timeout. The V-GAMEING service is reachable, but the model provider did not answer in time.",
        code: "AI_PROVIDER_TIMEOUT",
        retryable: true,
      }, 504);
    }
    return json({
      error: "V-GAMEING AI couldn't get an answer from its available Gemini models. Please try again with a shorter question.",
      code: "AI_PROVIDER_ERROR",
      retryable: true,
      detail: lastError?.message,
    }, 503);
  } catch (error) {
    console.error("V-GAMEING AI function error:", error);
    return json({
      error: "V-GAMEING AI hit an internal error while processing this message.",
      code: "AI_INTERNAL_ERROR",
      retryable: true,
    }, 500);
  }
});