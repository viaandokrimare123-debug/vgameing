(function () {
  "use strict";

  const HISTORY_KEY = "vg_arcade_runs_v1";
  const NOTIFIED_KEY = "vg_arcade_badges_notified_v1";
  const MAX_RUNS = 100;
  const GAME_LABELS = {
    reaction: "Reaction Test",
    cps: "Click-Speed",
    zombie: "Zombie Defense"
  };
  const GAME_ICONS = { reaction: "⚡", cps: "🖱️", zombie: "🧟" };
  const BADGES = [
    {
      id: "first_run",
      icon: "🎮",
      name: "First Run",
      description: "Finish your first arcade game.",
      progress: runs => Math.min(runs.length, 1) + " / 1 run",
      earned: runs => runs.length > 0
    },
    {
      id: "quick_reflex",
      icon: "⚡",
      name: "Quick Reflex",
      description: "Finish a Reaction Test in 250 ms or less.",
      progress: runs => {
        const best = bestFor("reaction", runs);
        return best ? "Best " + formatScore("reaction", best.score) + " · target ≤250 ms" : "Target ≤250 ms";
      },
      earned: runs => runs.some(run => run.game === "reaction" && run.score <= 250)
    },
    {
      id: "speed_demon",
      icon: "🔥",
      name: "Speed Demon",
      description: "Reach 8 CPS in a Click-Speed run.",
      progress: runs => {
        const best = bestFor("cps", runs);
        return isLegacySpeedDemon() || (best && best.score >= 8)
          ? "Completed"
          : "Best " + (best ? best.score.toFixed(2) : "0.00") + " / 8 CPS";
      },
      earned: runs => isLegacySpeedDemon() || runs.some(run => run.game === "cps" && run.score >= 8)
    },
    {
      id: "zombie_defender",
      icon: "🛡️",
      name: "Zombie Defender",
      description: "Eliminate 20 or more zombies in one run.",
      progress: runs => {
        const best = bestFor("zombie", runs);
        return "Best " + (best ? Math.floor(best.score) : 0) + " / 20 kills";
      },
      earned: runs => runs.some(run => run.game === "zombie" && run.score >= 20)
    },
    {
      id: "triple_threat",
      icon: "🌟",
      name: "Triple Threat",
      description: "Play all three arcade games.",
      progress: runs => new Set(runs.map(run => run.game)).size + " / 3 games",
      earned: runs => new Set(runs.map(run => run.game)).size === 3
    },
    {
      id: "arcade_regular",
      icon: "🏅",
      name: "Arcade Regular",
      description: "Finish 10 arcade runs.",
      progress: runs => Math.min(runs.length, 10) + " / 10 runs",
      earned: runs => runs.length >= 10
    }
  ];

  function readHistory() {
    try {
      const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.filter(run => {
        return run && GAME_LABELS[run.game] && Number.isFinite(Number(run.score)) &&
          Number(run.score) >= 0 && typeof run.at === "string" && Number.isFinite(Date.parse(run.at));
      }).slice(0, MAX_RUNS).map(run => ({
        game: run.game,
        score: Number(run.score),
        at: new Date(run.at).toISOString()
      }));
    } catch (error) {
      console.warn("[V-Gaming] Arcade history could not be read.", error);
      return [];
    }
  }

  function saveHistory(runs) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(runs.slice(0, MAX_RUNS)));
      return true;
    } catch (error) {
      console.warn("[V-Gaming] Arcade history could not be saved on this device.", error);
      return false;
    }
  }

  function isLegacySpeedDemon() {
    try {
      return localStorage.getItem("vg_speed_demon_unlocked") === "1";
    } catch (_) {
      return false;
    }
  }

  function bestFor(game, runs) {
    const scores = runs.filter(run => run.game === game);
    if (!scores.length) return null;
    return scores.reduce((best, run) => {
      if (!best) return run;
      return game === "reaction"
        ? (run.score < best.score ? run : best)
        : (run.score > best.score ? run : best);
    }, null);
  }

  function formatScore(game, score) {
    if (game === "reaction") return Math.round(score) + " ms";
    if (game === "cps") return Number(score).toFixed(2) + " CPS";
    return Math.floor(score) + " kills";
  }

  function unlockedCount(runs) {
    return BADGES.filter(badge => badge.earned(runs)).length;
  }

  function getBadgeById(id) {
    return BADGES.find(badge => badge.id === id);
  }

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function buildPanel() {
    const arcade = document.getElementById("arcadeMenu");
    if (!arcade || document.getElementById("vgArcadeCareer")) return;
    const intro = arcade.querySelector(":scope > .text-center");
    if (!intro) return;

    const panel = makeElement("section", "vg-career-panel");
    panel.id = "vgArcadeCareer";
    panel.setAttribute("aria-labelledby", "vgCareerHeading");
    panel.innerHTML =
      '<div class="vg-career-head">' +
        '<div><span class="vg-career-kicker">YOUR ARCADE PROFILE</span>' +
        '<h3 id="vgCareerHeading">🏆 Arcade Career</h3>' +
        '<p>Track your best runs and collect badges as you play.</p></div>' +
        '<div class="vg-career-actions">' +
          '<button type="button" id="vgCareerHistoryButton">📜 Run history</button>' +
          '<button type="button" id="vgCareerBadgesButton">🏅 Badges</button>' +
        '</div>' +
      '</div>' +
      '<div class="vg-career-stats" aria-live="polite">' +
        '<article><span>RUNS SAVED</span><b id="vgCareerRuns">0</b></article>' +
        '<article><span>BADGES EARNED</span><b id="vgCareerBadgeCount">0 / ' + BADGES.length + '</b></article>' +
        '<article><span>REACTION BEST</span><b id="vgCareerReactionBest">—</b></article>' +
        '<article><span>CLICK-SPEED BEST</span><b id="vgCareerCpsBest">—</b></article>' +
        '<article><span>ZOMBIE BEST</span><b id="vgCareerZombieBest">—</b></article>' +
      '</div>' +
      '<p class="vg-career-note">Career stats stay in this browser. They do not affect V-Coins or the global leaderboard.</p>';

    intro.insertAdjacentElement("afterend", panel);
    document.getElementById("vgCareerHistoryButton").addEventListener("click", () => openDialog("history"));
    document.getElementById("vgCareerBadgesButton").addEventListener("click", () => openDialog("badges"));
    renderSummary();
  }

  function renderSummary() {
    const runs = readHistory();
    const put = (id, value) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    };
    put("vgCareerRuns", String(runs.length));
    put("vgCareerBadgeCount", unlockedCount(runs) + " / " + BADGES.length);
    put("vgCareerReactionBest", bestFor("reaction", runs) ? formatScore("reaction", bestFor("reaction", runs).score) : "—");
    put("vgCareerCpsBest", bestFor("cps", runs) ? formatScore("cps", bestFor("cps", runs).score) : "—");
    put("vgCareerZombieBest", bestFor("zombie", runs) ? formatScore("zombie", bestFor("zombie", runs).score) : "—");
  }

  function ensureDialog() {
    let dialog = document.getElementById("vgCareerDialog");
    if (dialog) return dialog;

    dialog = document.createElement("dialog");
    dialog.id = "vgCareerDialog";
    dialog.className = "vg-career-dialog";
    dialog.setAttribute("aria-labelledby", "vgCareerDialogTitle");
    dialog.innerHTML =
      '<div class="vg-career-dialog-shell">' +
        '<header><div><span class="vg-career-kicker">V-GAMING // PLAYER RECORD</span>' +
        '<h2 id="vgCareerDialogTitle">Arcade Career</h2></div>' +
        '<button type="button" id="vgCareerClose" aria-label="Close Arcade Career">✕</button></header>' +
        '<nav class="vg-career-tabs" aria-label="Arcade Career sections">' +
          '<button type="button" data-career-view="overview">Overview</button>' +
          '<button type="button" data-career-view="history">Run history</button>' +
          '<button type="button" data-career-view="badges">Badges</button>' +
        '</nav>' +
        '<div id="vgCareerDialogContent" class="vg-career-dialog-content" tabindex="-1"></div>' +
        '<p class="vg-career-note vg-career-dialog-note">Saved on this device only. These records are separate from server leaderboards and rewards.</p>' +
      '</div>';
    document.body.appendChild(dialog);

    dialog.querySelector("#vgCareerClose").addEventListener("click", () => dialog.close());
    dialog.querySelectorAll("[data-career-view]").forEach(button => {
      button.addEventListener("click", () => renderDialogView(button.dataset.careerView));
    });
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => {
      if (dialog.returnValue === "escape") dialog.returnValue = "";
    });
    dialog.addEventListener("cancel", () => {
      dialog.returnValue = "escape";
    });
    return dialog;
  }

  function openDialog(view) {
    const dialog = ensureDialog();
    if (!dialog.open) dialog.showModal();
    renderDialogView(view || "overview");
    dialog.querySelector("#vgCareerClose").focus();
  }

  function renderDialogView(view) {
    const dialog = ensureDialog();
    const content = dialog.querySelector("#vgCareerDialogContent");
    const runs = readHistory();

    dialog.querySelectorAll("[data-career-view]").forEach(button => {
      const selected = button.dataset.careerView === view;
      button.setAttribute("aria-selected", String(selected));
      button.classList.toggle("active", selected);
    });
    content.replaceChildren();

    if (view === "history") {
      renderHistory(content, runs);
      return;
    }
    if (view === "badges") {
      renderBadges(content, runs);
      return;
    }
    renderOverview(content, runs);
  }

  function renderOverview(content, runs) {
    const summary = makeElement("div", "vg-career-overview");
    const stats = [
      ["Runs saved", String(runs.length)],
      ["Badges earned", unlockedCount(runs) + " / " + BADGES.length],
      ["Reaction Test", bestFor("reaction", runs) ? formatScore("reaction", bestFor("reaction", runs).score) : "No runs yet"],
      ["Click-Speed", bestFor("cps", runs) ? formatScore("cps", bestFor("cps", runs).score) : "No runs yet"],
      ["Zombie Defense", bestFor("zombie", runs) ? formatScore("zombie", bestFor("zombie", runs).score) : "No runs yet"]
    ];
    stats.forEach(([label, value]) => {
      const card = makeElement("article", "vg-career-stat-card");
      card.append(makeElement("span", "", label), makeElement("b", "", value));
      summary.appendChild(card);
    });
    content.appendChild(summary);

    const recent = makeElement("div", "vg-career-recent");
    recent.appendChild(makeElement("h3", "", "Recent runs"));
    appendRuns(recent, runs.slice(0, 5));
    content.appendChild(recent);
  }

  function renderHistory(content, runs) {
    content.appendChild(makeElement("h3", "vg-career-section-title", "Your latest runs"));
    if (!runs.length) {
      content.appendChild(makeElement("p", "vg-career-empty", "No arcade runs saved yet. Play any arcade game and your results will appear here."));
      return;
    }
    appendRuns(content, runs.slice(0, 50));
  }

  function appendRuns(parent, runs) {
    if (!runs.length) {
      parent.appendChild(makeElement("p", "vg-career-empty", "Your recent runs will appear here."));
      return;
    }
    const list = makeElement("div", "vg-career-run-list");
    runs.forEach(run => {
      const row = makeElement("article", "vg-career-run");
      const left = makeElement("div", "vg-career-run-game");
      left.append(
        makeElement("span", "vg-career-run-icon", GAME_ICONS[run.game]),
        makeElement("div", "", GAME_LABELS[run.game])
      );
      left.lastElementChild.appendChild(makeElement("small", "", formatDate(run.at)));
      row.append(left, makeElement("b", "vg-career-run-score", formatScore(run.game, run.score)));
      list.appendChild(row);
    });
    parent.appendChild(list);
  }

  function formatDate(value) {
    try {
      return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
    } catch (_) {
      return "Recently";
    }
  }

  function renderBadges(content, runs) {
    content.appendChild(makeElement("h3", "vg-career-section-title", "Badge collection"));
    content.appendChild(makeElement("p", "vg-career-muted", unlockedCount(runs) + " of " + BADGES.length + " badges earned on this device."));
    const grid = makeElement("div", "vg-career-badge-grid");
    BADGES.forEach(badge => {
      const earned = badge.earned(runs);
      const card = makeElement("article", "vg-career-badge" + (earned ? " earned" : ""));
      card.appendChild(makeElement("span", "vg-career-badge-icon", badge.icon));
      const copy = makeElement("div", "vg-career-badge-copy");
      copy.append(
        makeElement("b", "", badge.name),
        makeElement("p", "", badge.description),
        makeElement("small", "", earned ? "UNLOCKED" : badge.progress(runs))
      );
      card.appendChild(copy);
      if (earned) card.appendChild(makeElement("span", "vg-career-badge-check", "✓"));
      grid.appendChild(card);
    });
    content.appendChild(grid);
  }

  function readNotified() {
    try {
      const value = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || "[]");
      return new Set(Array.isArray(value) ? value.filter(item => typeof item === "string") : []);
    } catch (_) {
      return new Set();
    }
  }

  function notificationsEnabled() {
    try {
      const settings = JSON.parse(localStorage.getItem("vgaming_settings_v2") || "{}");
      return settings.notifications !== false && settings.notifAchievement !== false;
    } catch (_) {
      return true;
    }
  }

  function announceBadges(previousRuns, currentRuns) {
    const before = new Set(BADGES.filter(badge => badge.earned(previousRuns)).map(badge => badge.id));
    const notified = readNotified();
    BADGES.forEach(badge => {
      if (!before.has(badge.id) && badge.earned(currentRuns) && !notified.has(badge.id)) {
        notified.add(badge.id);
        if (notificationsEnabled()) {
          const toast = window.vgToast || window.vgShowToast;
          if (typeof toast === "function") {
            try { toast("🏅 BADGE UNLOCKED: " + badge.name, badge.description); } catch (_) {}
          }
        }
      }
    });
    try { localStorage.setItem(NOTIFIED_KEY, JSON.stringify(Array.from(notified))); } catch (_) {}
  }

  function recordRun(game, rawScore) {
    if (!GAME_LABELS[game]) return;
    const score = Number(rawScore);
    if (!Number.isFinite(score) || score < 0) return;
    const limits = { reaction: 10000, cps: 100, zombie: 1000 };
    if (score > limits[game]) return;

    const previous = readHistory();
    const runs = [{ game, score, at: new Date().toISOString() }, ...previous].slice(0, MAX_RUNS);
    if (saveHistory(runs)) {
      announceBadges(previous, runs);
      renderSummary();
    }
  }

  function installScoreRecorder(attempt) {
    const original = window.submitScore;
    if (typeof original !== "function") {
      if (attempt < 80) window.setTimeout(() => installScoreRecorder(attempt + 1), 100);
      return;
    }
    if (original.__vgCareerWrapped) return;

    const wrapped = function (game, score) {
      recordRun(game, score);
      return original.apply(this, arguments);
    };
    wrapped.__vgCareerWrapped = true;
    window.submitScore = wrapped;
  }


  function installStyles() {
    if (document.getElementById("vgArcadeCareerStyles")) return;
    const style = document.createElement("style");
    style.id = "vgArcadeCareerStyles";
    style.textContent = "\n.vg-career-panel{padding:20px;border:1px solid rgba(0,243,255,.25);border-radius:20px;background:radial-gradient(circle at 100% 0,rgba(176,0,255,.13),transparent 35%),linear-gradient(140deg,rgba(18,18,31,.96),rgba(8,11,20,.96));box-shadow:0 16px 42px rgba(0,0,0,.22)}\n.vg-career-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px}\n.vg-career-kicker{color:#67e8f9;font:900 9px/1.5 ui-monospace,monospace;letter-spacing:.22em}\n.vg-career-head h3{margin:5px 0 0;color:#f8fafc;font-size:22px;font-weight:950}\n.vg-career-head p{margin:5px 0 0;color:#9ca3af;font-size:12px}\n.vg-career-actions{display:flex;flex-wrap:wrap;gap:8px}\n.vg-career-actions button,.vg-career-tabs button,#vgCareerClose{border:1px solid rgba(0,243,255,.35);border-radius:9px;padding:9px 11px;background:rgba(0,243,255,.07);color:#e5e7eb;font-size:11px;font-weight:850;cursor:pointer;transition:background .18s,border-color .18s,transform .18s}\n.vg-career-actions button:hover,.vg-career-tabs button:hover,#vgCareerClose:hover{border-color:#00f3ff;background:rgba(0,243,255,.15);transform:translateY(-1px)}\n.vg-career-actions button:focus-visible,.vg-career-tabs button:focus-visible,#vgCareerClose:focus-visible{outline:2px solid #67e8f9;outline-offset:2px}\n.vg-career-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px;margin-top:18px}\n.vg-career-stats article,.vg-career-stat-card{display:flex;min-width:0;flex-direction:column;gap:7px;padding:12px;border:1px solid rgba(255,255,255,.08);border-radius:12px;background:rgba(0,0,0,.2)}\n.vg-career-stats article span{color:#94a3b8;font:850 8px/1.4 ui-monospace,monospace;letter-spacing:.08em}\n.vg-career-stats article b{color:#f8fafc;font-size:15px;overflow-wrap:anywhere}\n.vg-career-note,.vg-career-muted{margin:12px 0 0;color:#8290a3;font-size:10px;line-height:1.6}\n.vg-career-dialog{width:min(900px,calc(100vw - 24px));max-width:none;height:min(720px,calc(100dvh - 24px));max-height:none;margin:auto;padding:0;overflow:hidden;border:1px solid rgba(0,243,255,.35);border-radius:20px;background:#090d17;color:#f8fafc;box-shadow:0 24px 90px #0009}\n.vg-career-dialog::backdrop{background:rgba(3,6,13,.78);backdrop-filter:blur(5px)}\n.vg-career-dialog-shell{display:flex;height:100%;flex-direction:column}\n.vg-career-dialog header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:19px 22px 14px;border-bottom:1px solid rgba(255,255,255,.08);background:radial-gradient(circle at 100% 0,rgba(0,243,255,.09),transparent 40%)}\n.vg-career-dialog header h2{margin:4px 0 0;font-size:23px;font-weight:950}\n#vgCareerClose{width:36px;height:36px;padding:0;font-size:15px}\n.vg-career-tabs{display:flex;gap:8px;padding:12px 22px;border-bottom:1px solid rgba(255,255,255,.07)}\n.vg-career-tabs button{padding:8px 12px}\n.vg-career-tabs button.active{border-color:#00f3ff;background:#00f3ff1f;color:#67e8f9}\n.vg-career-dialog-content{flex:1;min-height:0;overflow:auto;padding:18px 22px}\n.vg-career-dialog-note{padding:0 22px 16px;margin:0}\n.vg-career-overview{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px}\n.vg-career-stat-card span{color:#94a3b8;font-size:10px}\n.vg-career-stat-card b{color:#f8fafc;font-size:15px;overflow-wrap:anywhere}\n.vg-career-recent{margin-top:22px}\n.vg-career-recent h3,.vg-career-section-title{margin:0 0 11px;color:#e2e8f0;font-size:14px;font-weight:900}\n.vg-career-run-list{display:grid;gap:7px}\n.vg-career-run{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border:1px solid rgba(255,255,255,.08);border-radius:11px;background:rgba(255,255,255,.025)}\n.vg-career-run-game{display:flex;align-items:center;gap:10px;color:#e5e7eb;font-size:12px;font-weight:800}\n.vg-career-run-icon{font-size:19px}\n.vg-career-run-game small{display:block;margin-top:3px;color:#8290a3;font-size:10px;font-weight:500}\n.vg-career-run-score{color:#67e8f9;font:850 12px ui-monospace,monospace;text-align:right;white-space:nowrap}\n.vg-career-empty{padding:24px 12px;border:1px dashed #334155;border-radius:12px;color:#94a3b8;font-size:12px;text-align:center;line-height:1.6}\n.vg-career-badge-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:14px}\n.vg-career-badge{position:relative;display:flex;align-items:flex-start;gap:11px;min-width:0;padding:13px;border:1px solid rgba(255,255,255,.08);border-radius:13px;background:rgba(255,255,255,.025);opacity:.68}\n.vg-career-badge.earned{border-color:rgba(250,204,21,.35);background:linear-gradient(120deg,rgba(250,204,21,.09),rgba(0,243,255,.04));opacity:1}\n.vg-career-badge-icon{display:grid;width:38px;height:38px;flex:0 0 38px;place-items:center;border-radius:11px;background:#ffffff0c;font-size:22px}\n.vg-career-badge-copy{min-width:0;padding-right:18px}\n.vg-career-badge-copy b{color:#f8fafc;font-size:12px}\n.vg-career-badge-copy p{margin:3px 0;color:#9ca3af;font-size:10px;line-height:1.45}\n.vg-career-badge-copy small{color:#67e8f9;font:850 9px/1.5 ui-monospace,monospace;letter-spacing:.04em}\n.vg-career-badge.earned .vg-career-badge-copy small{color:#fde68a}\n.vg-career-badge-check{position:absolute;top:10px;right:11px;color:#86efac;font-size:12px}\n@media(max-width:850px){.vg-career-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.vg-career-overview{grid-template-columns:repeat(3,minmax(0,1fr))}}\n@media(max-width:600px){.vg-career-panel{padding:15px}.vg-career-head{flex-direction:column}.vg-career-actions{width:100%}.vg-career-actions button{flex:1}.vg-career-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.vg-career-stats article:last-child{grid-column:1/-1}.vg-career-dialog{width:calc(100vw - 14px);height:calc(100dvh - 14px);border-radius:15px}.vg-career-dialog header{padding:15px 15px 12px}.vg-career-tabs{padding:10px 14px}.vg-career-tabs button{flex:1;padding:8px 5px;font-size:10px}.vg-career-dialog-content{padding:14px}.vg-career-dialog-note{padding:0 14px 13px}.vg-career-overview{grid-template-columns:repeat(2,minmax(0,1fr))}.vg-career-badge-grid{grid-template-columns:1fr}.vg-career-run{padding:9px}.vg-career-run-game{font-size:11px}}\n@media(prefers-reduced-motion:reduce){.vg-career-actions button,.vg-career-tabs button,#vgCareerClose{transition:none}}\n";
    document.head.appendChild(style);
  }

  function mount() {
    installStyles();
    buildPanel();
    renderSummary();
    installScoreRecorder(0);
    window.showVgAchievements = function () { openDialog("badges"); };
    window.openVgArcadeCareer = openDialog;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();