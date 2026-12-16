/* V-GAMEING AI multi-domain upgrade — progressive enhancement for the existing Gemini/Supabase chat. */
(() => {
  const boot = () => {
    const win = document.getElementById("vgChatWindow");
    const messages = document.getElementById("vgMessages");
    const oldInput = document.getElementById("vgChatInput");
    const oldSend = document.getElementById("vgSend");
    const close = document.getElementById("vgChatClose");
    if (!win || !messages || !oldInput || !oldSend || !close || win.dataset.vgAiV2 === "1") return;
    win.dataset.vgAiV2 = "1";

    const SUPABASE_URL = "https://xtmjivldcwyajgyhmygk.supabase.co";
    const FUNCTION_URL = SUPABASE_URL + "/functions/v1/bright-api";
    const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_LJYIhtSx9nbKbt9VjLXkeg_ubMt_KSI";
    const HISTORY_KEY = "vg-ai-conversations-v2";

    const modes = [
      ["general","✨","General Assistant","Everyday questions, explanations and ideas."],
      ["gaming","🎮","Gaming Expert","Game guides, tactics, settings and strategies."],
      ["minecraft","⛏️","Minecraft Expert","Seeds, survival, builds, redstone and mobs."],
      ["roblox","🧱","Roblox Expert","Roblox gameplay, Studio and game concepts."],
      ["coding","💻","Coding Assistant","HTML, CSS, JavaScript and programming."],
      ["python","🐍","Python Assistant","Learn Python, debug code and build projects."],
      ["website","🌐","Website Builder","Plan, design and improve websites."],
      ["youtube","▶️","YouTube Assistant","Video ideas, scripts, titles and descriptions."],
      ["design","🎨","Thumbnail & Design","Visual concepts, layouts and design feedback."],
      ["study","📚","Study Assistant","Understand lessons, revise and make notes."],
      ["maths","➗","Maths Assistant","Step-by-step maths explanations and practice."],
      ["science","🔬","Science Assistant","Science concepts and safe project explanations."],
      ["technology","⚙️","Technology Expert","Computers, software and troubleshooting."],
      ["writing","✍️","Creative Writer","Stories, writing, brainstorming and editing."],
      ["productivity","📅","Productivity Assistant","Planning, organization and task breakdowns."],
      ["knowledge","🧠","Knowledge Assistant","General knowledge and clear explanations."],
      ["research","🔎","Research Assistant","Compare information, explain evidence and distinguish verified facts from uncertainty."],
      ["business","📈","Business Assistant","Explain business ideas, planning, marketing and project decisions."]
    ];
    const tools = [
      ["text","✍️","Text Generator","Write a clear, useful first draft for this request: "],
      ["code","⌨️","Code Generator","Create working, well-commented code for: "],
      ["explain","🔍","Code Explainer","Explain this code step by step in beginner-friendly language: "],
      ["debug","🛠️","Bug Finder","Help diagnose this bug. Ask for missing details if needed, explain the cause, then suggest a safe fix: "],
      ["website","🌐","Website Idea","Generate a practical website concept with pages, features and a visual direction for: "],
      ["challenge","🏆","Gaming Challenge","Create a fun, fair gaming challenge with rules, objective and difficulty: "],
      ["script","🎬","YouTube Script","Write an engaging Hinglish-friendly YouTube script about: "],
      ["title","💡","Title & Description","Suggest clickable but honest titles and a concise description for: "],
      ["notes","📝","Study Notes","Create organized revision notes with key terms and examples about: "],
      ["quiz","❓","Quiz Generator","Create a quiz on this topic, with answers and short explanations: "],
      ["project","🚀","Project Ideas","Suggest achievable project ideas, materials and build steps for: "],
      ["summary","📄","Text Summarizer","Summarize the following text, keeping the important facts: "]
    ];

    const style = document.createElement("style");
    style.textContent = `
      #vgChatWindow{width:min(440px,calc(100vw - 24px))!important;height:min(720px,calc(100vh - 110px))!important;max-height:calc(100dvh - 110px)!important;display:none;flex-direction:column;overflow:hidden;border:1px solid rgba(0,243,255,.32)!important;border-radius:22px!important;background:radial-gradient(ellipse at 10% 0%,rgba(0,243,255,.12),transparent 45%),linear-gradient(160deg,#101827,#080d18 70%)!important;box-shadow:0 24px 90px rgba(0,0,0,.62),0 0 38px rgba(0,243,255,.12)!important;z-index:99999}
      #vgChatWindow.open{display:flex!important}
      .vg-quick{display:none!important}#vgChatWindow .vg-chat-head{flex-shrink:0;padding:14px 16px!important;border-bottom:1px solid rgba(0,243,255,.18)!important;background:rgba(7,13,25,.88)!important}
      #vgChatWindow .vg-chat-title{font-size:16px!important;font-weight:900;letter-spacing:.02em}
      #vgChatWindow #vgMessages{flex:1;min-height:120px;overflow-y:auto;padding:14px!important;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}
      #vgChatWindow .vg-msg{max-width:92%;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55;padding:11px 13px;border-radius:15px;font-size:13px}
      #vgChatWindow .vg-user{align-self:flex-end;background:linear-gradient(135deg,#00d9e8,#00a6b8)!important;color:#031016!important;border:1px solid rgba(0,243,255,.55)}
      #vgChatWindow .vg-bot{align-self:flex-start;background:rgba(20,31,48,.92)!important;color:#e5f3ff!important;border:1px solid rgba(0,243,255,.14)}
      .vg-ai-toolbar{flex-shrink:0;padding:10px 12px;border-top:1px solid rgba(0,243,255,.14);background:rgba(5,11,21,.92);display:grid;gap:9px}
      .vg-ai-row{display:flex;gap:8px;align-items:center}
      .vg-ai-label{font-size:9px;font-weight:900;letter-spacing:.16em;color:#7dd3fc;text-transform:uppercase}
      .vg-ai-select,.vg-ai-search{min-width:0;width:100%;background:#0b1422;color:#e5f3ff;border:1px solid rgba(0,243,255,.22);border-radius:10px;padding:9px 10px;font-size:12px;outline:none}
      .vg-ai-select:focus,.vg-ai-search:focus{border-color:#00f3ff;box-shadow:0 0 0 2px rgba(0,243,255,.12)}
      .vg-ai-tools{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
      .vg-ai-tool{min-width:0;border:1px solid rgba(0,243,255,.15);background:rgba(17,29,46,.8);border-radius:10px;padding:8px 5px;color:#dbeafe;font-size:10px;font-weight:700;text-align:center;cursor:pointer;transition:transform .16s,border-color .16s,background .16s}
      .vg-ai-tool:hover{transform:translateY(-1px);border-color:rgba(0,243,255,.65);background:rgba(0,243,255,.09)}
      .vg-ai-tool span{display:block;font-size:16px;margin-bottom:3px}
      .vg-ai-toolbar details summary{cursor:pointer;display:flex;justify-content:space-between;align-items:center;color:#a5f3fc;font-size:10px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;list-style:none}
      .vg-ai-toolbar details summary::-webkit-details-marker{display:none}
      .vg-ai-toolgrid{max-height:155px;overflow:auto;margin-top:8px}
      .vg-ai-inputrow{flex-shrink:0;display:flex;gap:8px;padding:11px 12px 13px;background:#070d18;border-top:1px solid rgba(0,243,255,.15)}
      #vgChatInput{flex:1;min-width:0;background:#111d2d!important;color:#f8fafc!important;border:1px solid rgba(0,243,255,.25)!important;border-radius:12px!important;padding:11px 12px!important;font-size:13px!important;outline:none}
      #vgChatInput:focus{border-color:#00f3ff!important}
      #vgSend{border-radius:12px!important;padding:0 16px!important;background:linear-gradient(135deg,#00f3ff,#00b8ca)!important;color:#031016!important;font-weight:900}
      .vg-ai-head-actions{display:flex;gap:6px;align-items:center}
      .vg-ai-head-actions button{border:1px solid rgba(0,243,255,.2);border-radius:8px;padding:5px 8px;color:#a5f3fc;background:rgba(0,243,255,.06);font-size:10px;font-weight:800}
      .vg-ai-mode-hint{font-size:10px;color:#8da6bd;line-height:1.35}
      .vg-ai-typing{color:#67e8f9;font-size:12px;padding:5px 3px}
      @media(max-width:600px){#vgChatWindow{right:10px!important;bottom:150px!important;width:calc(100vw - 20px)!important;height:min(690px,calc(100dvh - 170px))!important}}
      @media(prefers-reduced-motion:reduce){#vgChatWindow *,#vgChatWindow *:before{scroll-behavior:auto!important;transition:none!important;animation:none!important}}
    `;
    document.head.appendChild(style);

    // Replace old listeners with the upgraded controls while keeping the existing open/close button.
    const input = oldInput.cloneNode(true);
    input.value = "";
    input.placeholder = "Ask anything — gaming, coding, school, ideas...";
    input.removeAttribute("onkeydown");
    oldInput.replaceWith(input);
    const send = oldSend.cloneNode(true);
    send.textContent = "Send";
    oldSend.replaceWith(send);

    const head = win.querySelector(".vg-chat-head");
    if (head) {
      const actions = document.createElement("div");
      actions.className = "vg-ai-head-actions";
      actions.innerHTML = '<button type="button" id="vgAiNewChat">＋ New chat</button>';
      head.appendChild(actions);
    }

    const toolbar = document.createElement("div");
    toolbar.className = "vg-ai-toolbar";
    const modeOptions = modes.map(m => '<option value="' + m[0] + '">' + m[1] + ' ' + m[2] + '</option>').join("");
    toolbar.innerHTML =
      '<div class="vg-ai-row"><div style="flex:1;min-width:0"><div class="vg-ai-label">Specialist mode</div><select id="vgAiMode" class="vg-ai-select" aria-label="Choose AI specialist mode">' + modeOptions + '</select></div></div>' +
      '<div id="vgAiModeHint" class="vg-ai-mode-hint">Your all-purpose assistant. Ask about anything.</div>' +
      '<details><summary><span>⚡ Quick AI tools</span><span>＋</span></summary><input id="vgAiToolSearch" class="vg-ai-search" style="margin-top:8px" placeholder="Search tools..." aria-label="Search AI tools"><div id="vgAiTools" class="vg-ai-tools vg-ai-toolgrid"></div></details>';
    const inputRow = document.createElement("div");
    inputRow.className = "vg-ai-inputrow";
    const inputParent = win.querySelector(".vg-input");
    inputRow.appendChild(input);
    inputRow.appendChild(send);
    if (inputParent) inputParent.replaceWith(toolbar, inputRow);
    else win.append(toolbar, inputRow);

    const modeSelect = toolbar.querySelector("#vgAiMode");
    const modeHint = toolbar.querySelector("#vgAiModeHint");
    const toolSearch = toolbar.querySelector("#vgAiToolSearch");
    const toolGrid = toolbar.querySelector("#vgAiTools");
    let busy = false;
    let history = [];
    let activeMode = "general";
    try {
      const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      if (Array.isArray(saved)) history = saved.slice(-60);
    } catch (_) {}
    const esc = value => String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
    const modeFor = id => modes.find(m => m[0] === id) || modes[0];
    const save = () => { try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-60))); } catch (_) {} };
    const addMessage = (value, type) => {
      const node = document.createElement("div");
      node.className = "vg-msg " + (type === "user" ? "vg-user" : "vg-bot");
      node.textContent = value;
      messages.appendChild(node);
      messages.scrollTop = messages.scrollHeight;
    };
    const renderWelcome = () => {
      messages.innerHTML = "";
      addMessage("Hey! I'm V-GAMEING AI. I can help with much more than Minecraft — coding, Python, Roblox, YouTube, design, school, technology, writing and everyday questions. Choose a specialist mode or use a quick tool below.", "bot");
    };
    const renderTools = (query = "") => {
      const filtered = tools.filter(t => (t[2] + " " + t[3]).toLowerCase().includes(query.toLowerCase()));
      toolGrid.innerHTML = filtered.map(t => '<button type="button" class="vg-ai-tool" data-tool="' + t[0] + '"><span>' + t[1] + '</span>' + esc(t[2]) + '</button>').join("");
    };
    const updateMode = () => {
      activeMode = modeSelect.value;
      const m = modeFor(activeMode);
      modeHint.textContent = m[3] + " The AI will receive this specialist instruction with your request.";
    };
    const sendMessage = async (preset) => {
      const text = String(preset || input.value || "").trim();
      if (!text || busy) return;
      const m = modeFor(activeMode);
      addMessage(text, "user");
      input.value = "";
      const record = { question: text, mode: activeMode, answer: "", at: Date.now() };
      history.push(record);
      save();
      busy = true;
      send.disabled = true;
      send.textContent = "…";
      const typing = document.createElement("div");
      typing.className = "vg-ai-typing";
      typing.textContent = "V-GAMEING AI is thinking…";
      messages.appendChild(typing);
      messages.scrollTop = messages.scrollHeight;
      const previousTurns = history.slice(-7, -1).filter(item => item.answer).map(item => "User: " + item.question + "\nV-GAMEING AI: " + item.answer).join("\n\n");
      const modeInstruction = "You are V-GAMEING AI, a fast, accurate, friendly multi-domain assistant. Current specialist mode: " + m[2] + ". " + m[3] + " If General Assistant is selected, automatically identify the best domain for the question and answer as that specialist without asking the user to switch modes. Answer directly. SPEED: simple questions get an immediate 1-3 sentence answer; avoid long introductions, repetition and unnecessary steps. Keep complex answers focused. EMOJIS: use a few relevant emojis naturally in headings or key points (🎮 gaming, 💻 coding, 📚 study, 🔎 research, ⚡ tips); never clutter every sentence. Understand typos, informal wording and Hinglish; match the user's language. Be accurate, age-appropriate, and honest about uncertainty. For coding, provide complete relevant examples and explain them. Never invent current facts, citations, live research, or completed actions. Use recent conversation context for follow-ups when useful.\n\nRecent conversation:\n" + (previousTurns || "No earlier turns.") + "\n\nUser request: " + text;
      let requestTimer;
      try {
        const controller = new AbortController();
        requestTimer = setTimeout(() => controller.abort(), 45000);
        const response = await fetch(FUNCTION_URL, {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "apikey": SUPABASE_PUBLISHABLE_KEY,
            "Authorization": "Bearer " + SUPABASE_PUBLISHABLE_KEY
          },
          body: JSON.stringify({ message: modeInstruction })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || data.message || ("HTTP " + response.status));
        const answer = data.answer || "The AI returned an empty response. Please try again.";
        typing.remove();
        addMessage(answer, "bot");
        record.answer = answer;
        save();
      } catch (error) {
        typing.remove();
        const reason = error.name === "AbortError" ? "The request took too long. Try a shorter question." : "The AI service is temporarily unavailable. Please try again in a moment.";
        addMessage("⚠️ " + reason, "bot");
      } finally {
        if (requestTimer) clearTimeout(requestTimer);
        busy = false;
        send.disabled = false;
        send.textContent = "Send";
        input.focus();
      }
    };

    modeSelect.addEventListener("change", updateMode);
    toolSearch.addEventListener("input", () => renderTools(toolSearch.value));
    toolGrid.addEventListener("click", event => {
      const button = event.target.closest("[data-tool]");
      if (!button) return;
      const tool = tools.find(t => t[0] === button.dataset.tool);
      if (!tool) return;
      const detail = window.prompt("What should V-GAMEING AI help you with using " + tool[2] + "?");
      if (detail && detail.trim()) sendMessage(tool[3] + detail.trim());
    });
    send.addEventListener("click", () => sendMessage());
    input.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
      }
    });
    const newChat = document.getElementById("vgAiNewChat");
    if (newChat) newChat.addEventListener("click", () => { if (!busy) { renderWelcome(); input.focus(); } });
    renderTools();
    updateMode();
    renderWelcome();
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
