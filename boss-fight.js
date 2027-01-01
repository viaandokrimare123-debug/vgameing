/* Vgameing Ender Dragon global raid: shared counter, 24-hour event cycle, 1% rare reward. */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const TARGET = 100000;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const CLIENT_CLEANUP_MS = 2 * 60 * 60 * 1000;
  let initialized = false;
  let busy = false;
  let raidState = null;
  let raidRewardClaimBusy = false;
  const raidRewardClaimedCycles = new Set();
  let eventEndAt = 0;
  let stateRefreshBusy = false;
  let bossRealtimeChannel = null;
  let syncFailures = 0;
  let syncNextAllowedAt = 0;
  let syncWarned = false;
  const BOSS_CACHE_KEY = 'vg-boss-state-cache-v1';

  function isTransientNetworkError(error) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    const msg = String((error && (error.message || error.details || error)) || '');
    return /failed to fetch|networkerror|load failed|fetch failed|err_network|err_internet_disconnected|aborted|timed?\s*out/i.test(msg);
  }

  function saveCachedState(state) {
    try {
      if (state && typeof state === 'object') {
        sessionStorage.setItem(BOSS_CACHE_KEY, JSON.stringify(state));
      }
    } catch (_) {}
  }

  function loadCachedState() {
    try {
      const raw = sessionStorage.getItem(BOSS_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  async function fetchBossStateViaFallback() {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
    try {
      const res = await fetch('./api/boss-state', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) throw new Error('Fallback HTTP ' + res.status);
      const data = await res.json();
      if (!data || typeof data !== 'object' || data.error) {
        throw new Error((data && data.error) || 'Invalid fallback state');
      }
      return data;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function client() {
    return window.vgSupabase || (typeof vgSupabase !== 'undefined' ? vgSupabase : null);
  }

  function getSessionId() {
    const key = 'vg-boss-session-id-v1';
    try {
      let id = sessionStorage.getItem(key);
      if (!id) {
        id = window.crypto && typeof window.crypto.randomUUID === 'function'
          ? window.crypto.randomUUID()
          : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
              const r = Math.random() * 16 | 0;
              return (c === 'x' ? r : (r & 3 | 8)).toString(16);
            });
        sessionStorage.setItem(key, id);
      }
      return id;
    } catch (_) {
      return '00000000-0000-4000-8000-' + Math.floor(Math.random() * 1e12).toString().padStart(12, '0');
    }
  }

  function setStatus(message, isError) {
    const status = $('bossFightStatus');
    const globalStatus = $('bossGlobalStatus');
    const log = $('bossFightLog');
    if (status) status.textContent = message;
    if (globalStatus) {
      globalStatus.textContent = message;
      globalStatus.style.color = isError ? '#fda4af' : '';
    }
    if (log) log.textContent = message;
  }

  async function maybeClaimRaidReward(state) {
    if (!state || !state.defeated || !window.vgAuthUser || raidRewardClaimBusy) return;
    const cycle = String(state.cycle_started_at || "");
    const userId = String(window.vgAuthUser.id || "");
    const claimKey = userId + ":" + cycle;
    if (!cycle || !userId || raidRewardClaimedCycles.has(claimKey)) return;
    const sb = client();
    if (!sb || !sb.functions) return;
    raidRewardClaimBusy = true;
    try {
      const result = await sb.functions.invoke("vgameing-economy", { body: { action: "boss_reward" } });
      const data = result.data || {};
      const message = String(data.error || (result.error && result.error.message) || "");
      if (result.error || data.error) {
        if (/already claimed|join the raid|land at least one/i.test(message)) raidRewardClaimedCycles.add(claimKey);
        return;
      }
      if (data.success) {
        raidRewardClaimedCycles.add(claimKey);
        setStatus("🏆 RAID REWARD CLAIMED · +" + Number(data.reward || 0) + " V-Coins" +
          (Number(data.cores_awarded || 0) ? " · +" + Number(data.cores_awarded) + " V-Core" : "") +
          " · " + Number(data.damage || 0).toLocaleString() + " confirmed damage.");
        window.dispatchEvent(new Event("vg-auth-ready"));
      }
    } catch (error) {
      console.warn("[Vgameing] Raid reward check failed:", error);
    } finally {
      raidRewardClaimBusy = false;
    }
  }

  function paintState(state) {
    if (!state) return;
    const hadState = !!raidState;
    const wasDefeated = !!(raidState && raidState.defeated);
    raidState = state;
    saveCachedState(state);
    eventEndAt = Date.parse(state.event_ends_at) || (Date.now() + DAY_MS);
    const count = Math.max(0, Math.min(Number(state.total_clicks) || 0, TARGET));
    const target = Number(state.target_clicks) || TARGET;
    const percent = Math.min(100, count / target * 100);
    const countText = count.toLocaleString() + ' / ' + target.toLocaleString();
    const phases = [
      {name:'PHASE 1 · CRYSTAL SHIELD',buff:'TEAM BUFF: CRYSTAL SCOUT',description:'0–25% · Community strikes weaken the End Crystals. Crystal Scout highlights the shield weak point.'},
      {name:'PHASE 2 · PILLAR ASSAULT',buff:'TEAM BUFF: PILLAR GUARD',description:'25–50% · The obsidian pillars activate. Pillar Guard is now unlocked for the whole raid.'},
      {name:'PHASE 3 · DRAGON BREATH',buff:'TEAM BUFF: BREATH WARD',description:'50–75% · Breath zones sweep the arena. Breath Ward is unlocked for every raider.'},
      {name:'PHASE 4 · ENRAGE',buff:'TEAM BUFF: FINAL SURGE',description:'75–100% · The dragon enrages. Final Surge is active until the community completes the raid.'}
    ];
    const phaseIndex = state.defeated ? 3 : Math.min(3, Math.floor(percent / 25));
    const phase = phases[phaseIndex];
    const phaseName = $('vgRaidPhaseName');
    const phaseBuff = $('vgRaidPhaseBuff');
    const phaseDescription = $('vgRaidPhaseDescription');
    if (phaseName) phaseName.textContent = state.defeated ? '🏆 RAID COMPLETE · DRAGON DEFEATED' : phase.name;
    if (phaseBuff) phaseBuff.textContent = state.defeated ? 'TEAM BUFF: VICTORY AURA' : phase.buff;
    if (phaseDescription) phaseDescription.textContent = state.defeated ? 'The community defeated the Ender Dragon. Victory Aura is unlocked for this raid cycle.' : phase.description;
    for (let i = 0; i < 4; i++) {
      const step = $('vgRaidPhaseStep' + (i + 1));
      if (step) {
        step.style.background = i <= phaseIndex ? 'rgba(168,85,247,.35)' : 'rgba(255,255,255,.04)';
        step.style.border = i === phaseIndex ? '1px solid #00f3ff' : '1px solid transparent';
        step.style.color = i <= phaseIndex ? '#e9d5ff' : '#9ca3af';
      }
    }
    const arena = $('bossFightArena');
    if (arena) {
      arena.dataset.phase = String(phaseIndex + 1);
      arena.style.boxShadow = phaseIndex === 2 ? 'inset 0 0 45px rgba(249,115,22,.18)' : phaseIndex === 3 ? 'inset 0 0 55px rgba(239,68,68,.24)' : '';
      arena.style.borderColor = phaseIndex === 2 ? 'rgba(249,115,22,.65)' : phaseIndex === 3 ? 'rgba(239,68,68,.7)' : '';
    }

    const hpText = $('bossFightHpText');
    const hpBar = $('bossFightHpBar');
    const globalCount = $('bossGlobalCount');
    const globalFill = $('vgBossFill');
    const bannerCount = $('vgBossCount');
    if (hpText) hpText.textContent = countText + ' attacks';
    if (hpBar) hpBar.style.width = percent + '%';
    if (globalCount) globalCount.textContent = countText;
    if (globalFill) globalFill.style.width = percent + '%';
    if (bannerCount) bannerCount.textContent = countText + ' global attacks';

    const boss = $('bossFightBoss');
    if (boss) boss.textContent = state.defeated ? '🏆' : '🐉';
    const attackBtn = $('bossAttackBtn');
    if (attackBtn) {
      attackBtn.disabled = busy || !!state.defeated;
      attackBtn.textContent = state.defeated ? '🏆 ENDER DRAGON DEFEATED' : (busy ? '⚡ STRIKE IN PROGRESS…' : '⚔️ ATTACK THE ENDER DRAGON');
    }
    if (state.defeated && !wasDefeated) setStatus('WORLD RAID CLEARED — waiting for the next 24-hour cycle.');
    else if (wasDefeated && !state.defeated) setStatus('NEW 24-HOUR RAID CYCLE LIVE — attack the Ender Dragon!');
    else if (!hadState && !state.defeated) setStatus('GLOBAL RAID ONLINE · every strike counts for all players.');
    paintCountdown();
    refreshFactionTotals(state);
    if (state.defeated) maybeClaimRaidReward(state);
  }

  function paintCountdown() {
    const node = $('bossEventCountdown');
    if (!node) return;
    if (!eventEndAt) {
      node.textContent = 'SYNCING…';
      return;
    }
    const remaining = Math.max(0, Math.floor((eventEndAt - Date.now()) / 1000));
    const hh = String(Math.floor(remaining / 3600)).padStart(2, '0');
    const mm = String(Math.floor((remaining % 3600) / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');
    node.textContent = hh + ':' + mm + ':' + ss;
    node.setAttribute('aria-label', hh + ' hours ' + mm + ' minutes ' + ss + ' seconds until global event reset');
    if (remaining === 0 && Date.now() >= syncNextAllowedAt) refreshState(false);
  }

  async function refreshState(force) {
    const isManual = force === true;
    if (stateRefreshBusy) return;
    if (!isManual && document.hidden) return;
    if (!isManual && Date.now() < syncNextAllowedAt) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (!raidState) {
        const cached = loadCachedState();
        if (cached) paintState(cached);
      }
      setStatus('Offline — showing last saved raid state until connection returns.', true);
      return;
    }
    const sb = client();
    stateRefreshBusy = true;
    try {
      let nextState = null;
      let directError = null;
      if (sb) {
        try {
          const result = await sb.rpc('vg_get_boss_state');
          if (result.error) throw result.error;
          nextState = result.data;
        } catch (err) {
          directError = err;
          if (!isTransientNetworkError(err)) throw err;
          // Brief retry once on transient browser/iframe fetch blips
          await new Promise(resolve => setTimeout(resolve, 450));
          const retry = await sb.rpc('vg_get_boss_state').catch(e => ({ error: e }));
          if (retry && !retry.error && retry.data) {
            nextState = retry.data;
            directError = null;
          } else {
            directError = (retry && retry.error) || directError;
          }
        }
      }
      if (!nextState) {
        // Same-origin read-only fallback keeps the live counter synced if direct
        // cross-origin requests to Supabase are blocked or transiently drop.
        try {
          nextState = await fetchBossStateViaFallback();
        } catch (fallbackErr) {
          throw directError || fallbackErr;
        }
      }
      syncFailures = 0;
      syncNextAllowedAt = 0;
      syncWarned = false;
      paintState(nextState);
    } catch (error) {
      syncFailures = Math.min(syncFailures + 1, 5);
      const backoffMs = Math.min(60000, 15000 * Math.pow(2, syncFailures - 1));
      syncNextAllowedAt = Date.now() + backoffMs;
      if (!raidState) {
        const cached = loadCachedState();
        if (cached) paintState(cached);
      }
      if (isTransientNetworkError(error)) {
        if (!syncWarned || isManual) {
          syncWarned = true;
          console.warn('[Vgameing] Ender Dragon raid sync temporarily unreachable; retrying automatically.', error && error.message ? error.message : error);
        }
        setStatus(raidState ? 'Connection lost — showing last synced raid state. Retrying automatically…' : 'Could not sync global raid. Check connection and retry.', true);
      } else {
        console.error('[Vgameing] Could not sync Ender Dragon raid:', error);
        setStatus('Could not sync global raid. Check connection and retry.', true);
      }
    } finally {
      stateRefreshBusy = false;
    }
  }

  // Realtime pushes each accepted global state update to every connected player.
  // A slower RPC refresh remains as a fallback for missed/disconnected Realtime events.
  function setupRealtimeSync() {
    const sb = client();
    if (!sb || bossRealtimeChannel) return;

    bossRealtimeChannel = sb
      .channel('vg-boss-state-live')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'vg_boss_event_state',
          filter: 'id=eq.1'
        },
        payload => {
          if (payload && payload.new) paintState(payload.new);
        }
      )
      .subscribe(status => {
        if (status === 'SUBSCRIBED') {
          setStatus('LIVE SYNC CONNECTED · accepted attacks update for every player.');
          refreshState();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('[Vgameing] Boss Realtime channel status:', status);
          // The 15-second RPC refresh below remains active as a fallback.
        }
      });
  }

  let myFaction = null;

  function setFactionStatus(message, isError) {
    const status = $("vgFactionStatus");
    if (status) {
      status.textContent = message;
      status.style.color = isError ? "#fda4af" : "";
    }
  }

  async function refreshFactionTotals(state) {
    const sb = client();
    const host = $("vgFactionScoreboard");
    if (!sb || !host || !state || !state.cycle_started_at) return;
    try {
      const result = await sb.from("vg_faction_raid_totals")
        .select("faction,total_damage")
        .eq("cycle_started_at", state.cycle_started_at);
      if (result.error) throw result.error;
      const totals = new Map((result.data || []).map(row => [row.faction, Number(row.total_damage) || 0]));
      const factions = ["Redstone Engineers", "Nether Raiders", "Void Explorers"];
      host.innerHTML = factions.map((name, index) => {
        const value = totals.get(name) || 0;
        const selected = name === myFaction;
        return '<div class="rounded-xl border ' + (selected ? 'border-yellow-300/50 bg-yellow-300/10' : 'border-gray-800 bg-white/5') + ' p-3">' +
          '<div class="text-[10px] font-bold text-gray-400">' + name + '</div>' +
          '<div class="mt-1 text-xl font-black text-white">' + value.toLocaleString() + '</div>' +
          '<div class="text-[9px] text-gray-500">raid damage points</div></div>';
      }).join("");
    } catch (error) {
      if (!isTransientNetworkError(error)) console.warn("[V-Gaming] Faction scoreboard unavailable:", error);
      host.innerHTML = '<div class="rounded-xl border border-gray-800 bg-white/5 p-3 text-xs text-gray-500">Faction totals are temporarily unavailable.</div>';
    }
  }

  async function loadFactionStatus() {
    const sb = client();
    const select = $("vgFactionSelect");
    const joinButton = $("vgJoinFactionBtn");
    const label = $("vgMyFaction");
    if (!sb) return;
    try {
      const session = await sb.auth.getSession();
      if (!session.data || !session.data.session) {
        myFaction = null;
        setFactionStatus("Sign in to join a faction. Guest strikes still count toward the global raid.", false);
        if (joinButton) joinButton.textContent = "LOGIN TO JOIN";
        return;
      }
      const result = await sb.rpc("vg_get_my_faction");
      if (result.error) throw result.error;
      myFaction = typeof result.data === "string" ? result.data : null;
      if (myFaction) {
        if (select) { select.value = myFaction; select.disabled = true; }
        if (joinButton) { joinButton.disabled = true; joinButton.textContent = "FACTION LOCKED"; }
        if (label) label.textContent = myFaction;
        setFactionStatus("You're a member of " + myFaction + ". Your accepted raid strikes add to its total.", false);
      } else {
        if (select) select.disabled = false;
        if (joinButton) { joinButton.disabled = false; joinButton.textContent = "JOIN FACTION"; }
        if (label) label.textContent = "NOT JOINED";
        setFactionStatus("Choose one faction. Your choice is permanent for this account.", false);
      }
      if (raidState) await refreshFactionTotals(raidState);
    } catch (error) {
      if (isTransientNetworkError(error)) {
        setFactionStatus("Faction status will sync once your connection returns.", false);
      } else {
        setFactionStatus("Could not load faction status. " + (error.message || ""), true);
      }
    }
  }

  async function joinFaction() {
    const sb = client();
    const select = $("vgFactionSelect");
    const button = $("vgJoinFactionBtn");
    const faction = select && select.value;
    if (!sb || !faction) { setFactionStatus("Choose a faction first.", true); return; }
    try {
      const session = await sb.auth.getSession();
      if (!session.data || !session.data.session) {
        if (typeof window.openLogin === "function") window.openLogin();
        setFactionStatus("Sign in with Google to join a faction.", true);
        return;
      }
      if (button) { button.disabled = true; button.textContent = "JOINING…"; }
      const result = await sb.rpc("vg_join_faction", { p_faction: faction });
      if (result.error) throw result.error;
      myFaction = result.data && result.data.faction ? result.data.faction : null;
      if (select && myFaction) { select.value = myFaction; select.disabled = true; }
      if ($("vgMyFaction")) $("vgMyFaction").textContent = myFaction || "NOT JOINED";
      setFactionStatus(myFaction === faction ? "Welcome to " + myFaction + "! Your raid strikes now count for your team." : "This account already belongs to " + myFaction + ". Faction membership cannot be changed.", false);
      await refreshFactionTotals(raidState);
    } catch (error) {
      setFactionStatus(error.message || "Could not join this faction.", true);
    } finally {
      if (button) { button.disabled = !!myFaction; button.textContent = myFaction ? "FACTION LOCKED" : "JOIN FACTION"; }
    }
  }

  if ($("vgJoinFactionBtn")) $("vgJoinFactionBtn").addEventListener("click", joinFaction);
  window.addEventListener("vg-auth-ready", loadFactionStatus);
  window.addEventListener("vg-auth-ready", () => { if (raidState && raidState.defeated) maybeClaimRaidReward(raidState); });

  async function attack() {
    if (busy || !raidState || raidState.defeated) return;
    if (!window.vgAuthUser) {
      setStatus('Sign in with Google to join the raid and earn account-bound V-Coins.', true);
      if (typeof window.openLogin === 'function') window.openLogin();
      return;
    }
    const sb = client();
    if (!sb) {
      setStatus('Global raid needs a live server connection. Your click was not counted.', true);
      return;
    }
    busy = true;
    const button = $('bossAttackBtn');
    if (button) {
      button.disabled = true;
      button.textContent = '⚡ STRIKE IN PROGRESS…';
    }
    try {
      const result = myFaction && window.vgAuthUser
        ? await sb.rpc('vg_boss_attack', { p_session_id: getSessionId(), p_faction: myFaction })
        : await sb.rpc('vg_boss_attack', { p_session_id: getSessionId() });
      if (result.error) throw result.error;
      const state = result.data;
      paintState(state);
      if (state.faction_damage_added) await refreshFactionTotals(state);
      if (state.victory_now) {
        const reward = state.ultra_rare
          ? '🌟 ULTRA-RARE DROP! Dragon Heart Relic (1% server roll)!'
          : '🎁 Dragon Cache earned! The 1% Dragon Heart Relic did not drop this time.';
        setStatus('🏆 THE ENDER DRAGON HAS FALLEN! ' + reward);
        if (button) button.textContent = '🏆 ENDER DRAGON DEFEATED';
        try {
          window.dispatchEvent(new CustomEvent('vg:boss-reward', {
            detail: { item: state.ultra_rare ? 'Dragon Heart Relic' : 'Dragon Cache', ultraRare: !!state.ultra_rare }
          }));
        } catch (_) {}
      } else if (state.defeated) {
        setStatus('The Ender Dragon is already defeated for this event cycle.');
      } else if (state.accepted === false) {
        setStatus('Strike rate-limited — wait a moment before attacking again.', true);
      } else {
        setStatus('⚔️ Strike registered! ' + Number(state.total_clicks).toLocaleString() + ' / ' + TARGET.toLocaleString() + ' global attacks.');
      }
    } catch (error) {
      console.error('[Vgameing] Ender Dragon attack failed:', error);
      setStatus('Attack was not confirmed by the server. Please retry.', true);
    } finally {
      busy = false;
      if (raidState) paintState(raidState);
    }
  }

  // Browser-only cache cleanup is supplementary; the actual two-hour cleanup is a Supabase pg_cron job.
  function resetTemporaryClientState() {
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const key = sessionStorage.key(i);
        if (key && (key.startsWith('vg-temp-cache:') || key.startsWith('vg-session-pool:'))) sessionStorage.removeItem(key);
      }
    } catch (error) {
      console.warn('[Vgameing] Temporary browser cache cleanup skipped:', error);
    }
    try {
      const pool = window.vgTemporarySessionPool;
      if (Array.isArray(pool)) pool.length = 0;
      else if (pool && typeof pool === 'object') Object.keys(pool).forEach(key => delete pool[key]);
    } catch (error) {
      console.warn('[Vgameing] Temporary browser pool cleanup skipped:', error);
    }
    try {
      window.dispatchEvent(new CustomEvent('vg:temporary-session-reset', { detail: { at: Date.now(), intervalMs: CLIENT_CLEANUP_MS } }));
    } catch (_) {}
  }

  window.initBossFight = function () {
    if (!$('bossFightApp')) return;
    if (!initialized) {
      const attackBtn = $('bossAttackBtn');
      const refreshBtn = $('bossRefreshBtn');
      if (attackBtn) attackBtn.addEventListener('click', attack);
      if (refreshBtn) refreshBtn.addEventListener('click', () => refreshState(true));
      initialized = true;
    }
    if (!raidState) {
      const cached = loadCachedState();
      if (cached) paintState(cached);
    }
    refreshState(false);
    loadFactionStatus();
    setupRealtimeSync();
    paintCountdown();
  };

  if (!window.__vgBossSystemsStarted) {
    window.__vgBossSystemsStarted = true;
    window.addEventListener('online', () => {
      syncFailures = 0;
      syncNextAllowedAt = 0;
      syncWarned = false;
      setupRealtimeSync();
      refreshState(true);
      loadFactionStatus();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() >= syncNextAllowedAt) {
        refreshState(false);
      }
    });
    window.setInterval(paintCountdown, 1000);
    window.setInterval(() => {
      if (document.hidden) return;
      setupRealtimeSync();
      refreshState(false);
    }, 15000);
    window.setInterval(resetTemporaryClientState, CLIENT_CLEANUP_MS);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', window.initBossFight, { once: true });
    } else {
      window.initBossFight();
    }
  }
})();
