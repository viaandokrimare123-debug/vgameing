// vg-arena core logic (runtime-agnostic so it can be unit/e2e tested in Node and run in Deno).
//
// The browser sends ONLY its input log. This code replays it in the shared deterministic simulation
// using server-held obstacle seeds and decides the result. There is no score field to forge.
import { SIM, validateInputs, simulatePlayer, analyzeInputs } from "./arena-sim.mjs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ArenaError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

// Translate database exceptions into stable, user-safe errors. Unknown errors never leak details.
export function mapDbError(err) {
  const msg = String((err && err.message) || err || "");
  const rules = [
    [/already submitted/i, 409, "ALREADY_SUBMITTED", "Your result for this match was already submitted."],
    [/too early/i, 400, "TOO_EARLY", "That result was submitted before the run could have finished."],
    [/window closed/i, 410, "WINDOW_CLOSED", "The submission window for this match has closed."],
    [/not accepting results|cannot be settled/i, 409, "MATCH_NOT_ACTIVE", "This match is not accepting results."],
    [/not a participant|match not found/i, 404, "NOT_FOUND", "Match not found."],
    [/still playing/i, 409, "IN_PROGRESS", "Your opponent is still playing."],
    [/invalid result/i, 400, "INVALID_RESULT", "The result was not valid."],
    [/input log too large/i, 413, "TOO_LARGE", "Input log is too large."],
  ];
  for (const [re, status, code, text] of rules) if (re.test(msg)) return new ArenaError(status, code, text);
  return new ArenaError(500, "ARENA_ERROR", "Something went wrong settling this match. Please try again.");
}

async function rpc(client, name, args) {
  const { data, error } = await client.rpc(name, args);
  if (error) throw mapDbError(error);
  return data;
}

// admin: service-role client (rpc only used for the three service-only functions).
// asUser: client authenticated as the caller (used only to prove they are a participant).
export async function handleArenaAction({ action, body, userId, admin, asUser }) {
  if (!userId) throw new ArenaError(401, "UNAUTHENTICATED", "Sign in to play in the Arena.");
  const matchId = body && body.match_id;
  if (typeof matchId !== "string" || !UUID_RE.test(matchId)) throw new ArenaError(400, "BAD_REQUEST", "match_id is required.");

  if (action === "submit") {
    const inputs = body.inputs;
    const check = validateInputs(inputs);
    if (!check.ok) throw new ArenaError(400, "BAD_INPUTS", "Your input log was rejected: " + check.reason + ".");
    const seeds = await rpc(admin, "arena_chunk_seeds_internal", { p_match: matchId });
    if (!Array.isArray(seeds) || seeds.length < Math.ceil(SIM.MAX_TICKS / SIM.CHUNK_TICKS)) {
      throw new ArenaError(500, "ARENA_ERROR", "Match seeds unavailable.");
    }
    // NOTE: any extra fields in the body (score, survived_ticks, ...) are ignored on purpose.
    const sim = simulatePlayer(inputs, seeds);
    if (sim.incomplete) throw new ArenaError(500, "ARENA_ERROR", "Replay could not complete.");
    const flags = analyzeInputs(inputs, sim.survivedTicks);
    const stored = await rpc(admin, "arena_store_submission", {
      p_match: matchId, p_user: userId, p_survived_ticks: sim.survivedTicks, p_orbs: sim.orbs,
      p_death_tick: sim.deathTick, p_flags: flags, p_inputs: inputs,
    });
    const mine = { survived_ticks: sim.survivedTicks, survived_seconds: Math.round(sim.survivedTicks / SIM.TICK_RATE * 10) / 10,
                   orbs: sim.orbs, shields_used: sim.shieldsUsed, survived_full_match: sim.deathTick === null };
    if (stored && stored.both_submitted) {
      const match = await rpc(admin, "arena_settle_match", { p_match: matchId });
      return { status: "finished", verified_result: mine, match };
    }
    return { status: "waiting_for_opponent", verified_result: mine };
  }

  if (action === "settle") {
    // Only a participant may trigger settlement; the database refuses it before the deadline.
    const { error } = await asUser.rpc("arena_get_match", { p_match: matchId });
    if (error) throw new ArenaError(404, "NOT_FOUND", "Match not found.");
    try {
      const match = await rpc(admin, "arena_settle_match", { p_match: matchId });
      return { status: "finished", match };
    } catch (e) {
      if (e instanceof ArenaError && e.code === "IN_PROGRESS") return { status: "in_progress" };
      throw e;
    }
  }

  throw new ArenaError(400, "BAD_ACTION", "Unknown action.");
}
