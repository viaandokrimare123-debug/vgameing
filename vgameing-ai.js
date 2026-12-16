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
    style.textContent += "#vgChatWindow{position:fixed!important;left:50%!important;top:50%!important;right:auto!important;bottom:auto!important;transform:translate(-50%,-50%)!important;width:min(920px,calc(100vw - 48px))!important;height:min(820px,calc(100dvh - 64px))!important;max-height:calc(100dvh - 64px)!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:24px!important;background:#101319!important;box-shadow:0 32px 120px rgba(0,0,0,.72),0 0 0 100vmax rgba(0,0,0,.58)!important}#vgChatWindow.open{display:flex!important}#vgChatWindow .vg-chat-head{min-height:68px;padding:14px 20px!important;background:#101319!important;border-bottom:1px solid rgba(255,255,255,.08)!important}#vgChatWindow .vg-chat-title{font-size:16px!important;color:#f8fafc}#vgChatWindow .vg-chat-status{color:#94a3b8!important}.vg-quick{display:none!important}#vgChatWindow #vgMessages{padding:30px clamp(18px,7vw,88px)!important;gap:24px;background:#101319}#vgChatWindow .vg-msg{max-width:86%;font-size:15px;line-height:1.72;padding:0}#vgChatWindow .vg-user{max-width:78%;padding:12px 16px;border-radius:20px 20px 5px 20px!important;background:#263341!important;color:#f8fafc!important;border:1px solid rgba(255,255,255,.06)}#vgChatWindow .vg-bot{max-width:100%;background:transparent!important;color:#e5e7eb!important;border:0!important}.vg-ai-toolbar{padding:10px clamp(14px,6vw,76px) 8px;background:#101319;border-top:1px solid rgba(255,255,255,.07)}.vg-ai-select,.vg-ai-search{background:#191f28;color:#e5edf6;border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:10px}.vg-ai-tool{background:#1a2029;border:1px solid rgba(255,255,255,.09);border-radius:12px;padding:10px;color:#dbe5ef}.vg-ai-inputrow{padding:10px clamp(14px,6vw,76px) 22px;background:#101319}.vg-ai-inputrow #vgChatInput{min-height:52px;background:#1b222c!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:17px!important;padding:15px 17px!important;font-size:14px!important}.vg-ai-inputrow #vgSend{width:52px;height:52px;border-radius:16px!important;background:#00cbd8!important;color:#061216!important;font-size:0!important}.vg-ai-inputrow #vgSend:after{content:'↑';font-size:23px}.vg-ai-head-actions button{padding:8px 11px;border-radius:10px;background:#1b222c;color:#dce6f2;border:1px solid rgba(255,255,255,.1)}.vg-ai-welcome{max-width:620px;margin:auto;width:100%;padding:34px 8px 24px;text-align:center}.vg-ai-welcome-mark{width:54px;height:54px;margin:0 auto 18px;border-radius:18px;display:grid;place-items:center;background:rgba(0,243,255,.1);border:1px solid rgba(0,243,255,.25);font-size:25px}.vg-ai-welcome h2{font-size:clamp(24px,4vw,34px);color:#f8fafc;margin:0 0 10px}.vg-ai-welcome p{font-size:14px;color:#9aa8b8;margin:0 auto 24px;max-width:470px}.vg-ai-suggestions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;text-align:left}.vg-ai-suggestion{border:1px solid rgba(255,255,255,.09);background:#191f28;border-radius:14px;padding:13px;color:#dce5ef;font-size:12px;cursor:pointer;text-align:left}.vg-ai-suggestion strong{display:block;color:#f4f8fc;font-size:13px;margin-bottom:4px}@media(max-width:600px){#vgChatWindow{left:0!important;top:0!important;transform:none!important;width:100vw!important;height:100dvh!important;max-height:100dvh!important;border-radius:0!important}#vgChatWindow #vgMessages{padding:22px 16px!important}.vg-ai-inputrow{padding:8px 12px 16px}.vg-ai-toolbar{padding:8px 12px}.vg-ai-suggestions{grid-template-columns:1fr 1fr}}";
    style.textContent += "\n      #vgChatWindow{isolation:isolate;transform-origin:center center}\n      #vgChatWindow.open{animation:vgAiWindowIn .42s cubic-bezier(.2,.85,.25,1) both,vgAiGlow 5s ease-in-out .42s infinite alternate}\n      #vgChatWindow:before{content:\"\";position:absolute;inset:-2px;z-index:-1;pointer-events:none;border-radius:inherit;background:conic-gradient(from 0deg,transparent 0 18%,rgba(0,243,255,.38) 26%,transparent 36% 58%,rgba(93,110,255,.28) 68%,transparent 78%);filter:blur(18px);opacity:.45;animation:vgAiOrbit 12s linear infinite}\n      #vgChatWindow .vg-chat-head{position:relative;overflow:hidden}\n      #vgChatWindow .vg-chat-head:after{content:\"\";position:absolute;left:-35%;bottom:0;width:32%;height:1px;background:linear-gradient(90deg,transparent,#00f3ff,transparent);filter:drop-shadow(0 0 5px #00f3ff);animation:vgAiScan 6s ease-in-out infinite}\n      #vgChatWindow .vg-chat-title{background:linear-gradient(90deg,#fff,#a5f3fc,#fff);background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent!important;animation:vgAiTitleShine 6s linear infinite}\n      #vgChatWindow .vg-msg{animation:vgAiMessageIn .34s cubic-bezier(.2,.8,.2,1) both;transform-origin:bottom}\n      #vgChatWindow .vg-user{box-shadow:0 5px 20px rgba(0,210,225,.08);transition:transform .2s,box-shadow .2s}\n      #vgChatWindow .vg-user:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(0,210,225,.16)}\n      #vgChatWindow .vg-bot{position:relative}\n      #vgChatWindow .vg-bot:before{content:\"✦\";position:absolute;left:-27px;top:1px;color:#67e8f9;font-size:13px;text-shadow:0 0 12px rgba(0,243,255,.75);animation:vgAiSpark 3s ease-in-out infinite}\n      #vgChatWindow .vg-ai-welcome{animation:vgAiWelcomeIn .65s cubic-bezier(.2,.8,.2,1) both}\n      #vgChatWindow .vg-ai-welcome-mark{animation:vgAiFloat 4s ease-in-out infinite,vgAiMarkGlow 3s ease-in-out infinite alternate}\n      #vgChatWindow .vg-ai-suggestion{transition:transform .22s,border-color .22s,background .22s,box-shadow .22s}\n      #vgChatWindow .vg-ai-suggestion:hover{transform:translateY(-4px);border-color:rgba(0,243,255,.5);box-shadow:0 10px 28px rgba(0,243,255,.09)}\n      #vgChatWindow .vg-ai-inputrow #vgSend{transition:transform .18s,filter .18s,box-shadow .18s}\n      #vgChatWindow .vg-ai-inputrow #vgSend:hover{transform:translateY(-2px) scale(1.035);filter:brightness(1.12);box-shadow:0 7px 22px rgba(0,220,235,.25)}\n      #vgChatWindow .vg-ai-typing{display:flex;align-items:center;gap:9px}\n      #vgChatWindow .vg-ai-typing:after{content:\"•••\";letter-spacing:3px;color:#00e7f5;animation:vgAiDots 1s ease-in-out infinite}\n      @keyframes vgAiWindowIn{from{opacity:0;transform:translate(-50%,-47%) scale(.965);filter:blur(8px)}to{opacity:1;transform:translate(-50%,-50%) scale(1);filter:blur(0)}}\n      @keyframes vgAiGlow{from{box-shadow:0 32px 110px rgba(0,0,0,.68),0 0 24px rgba(0,243,255,.07)}to{box-shadow:0 32px 110px rgba(0,0,0,.68),0 0 42px rgba(0,243,255,.16)}}\n      @keyframes vgAiOrbit{to{transform:rotate(360deg)}}\n      @keyframes vgAiScan{0%,100%{left:-35%;opacity:0}25%,75%{opacity:1}50%{left:105%}}\n      @keyframes vgAiTitleShine{to{background-position:200% center}}\n      @keyframes vgAiMessageIn{from{opacity:0;transform:translateY(12px) scale(.985)}to{opacity:1;transform:translateY(0) scale(1)}}\n      @keyframes vgAiWelcomeIn{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}\n      @keyframes vgAiFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}\n      @keyframes vgAiMarkGlow{from{box-shadow:0 0 12px rgba(0,243,255,.08)}to{box-shadow:0 0 30px rgba(0,243,255,.24)}}\n      @keyframes vgAiSpark{0%,100%{opacity:.45;transform:scale(.8) rotate(-15deg)}50%{opacity:1;transform:scale(1.15) rotate(15deg)}}\n      @keyframes vgAiDots{0%,100%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-2px)}}\n      @media(max-width:600px){#vgChatWindow.open{animation:vgAiMobileIn .34s cubic-bezier(.2,.85,.25,1) both,vgAiGlow 5s ease-in-out .34s infinite alternate}}\n      @keyframes vgAiMobileIn{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:translateY(0)}}\n      @media(prefers-reduced-motion:reduce){#vgChatWindow.open,#vgChatWindow:before,#vgChatWindow .vg-chat-title,#vgChatWindow .vg-chat-head:after,#vgChatWindow .vg-msg,#vgChatWindow .vg-ai-welcome,#vgChatWindow .vg-ai-welcome-mark,#vgChatWindow .vg-bot:before,#vgChatWindow .vg-ai-typing:after{animation:none!important}#vgChatWindow *{transition:none!important}}\n";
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
      const welcome = document.createElement("section");
      welcome.className = "vg-ai-welcome";
      welcome.innerHTML = '<div class="vg-ai-welcome-mark">✦</div><h2>What can I help with?</h2><p>Your V-GAMEING assistant for gaming, coding, learning, creativity and everyday questions.</p><div class="vg-ai-suggestions"><button class="vg-ai-suggestion" type="button" data-prompt="Help me improve FPS in my game"><strong>🎮 Gaming help</strong>Improve FPS and game settings</button><button class="vg-ai-suggestion" type="button" data-prompt="Help me build a website with HTML, CSS and JavaScript"><strong>💻 Coding</strong>Build or debug a project</button><button class="vg-ai-suggestion" type="button" data-prompt="Explain this topic in simple words"><strong>📚 Learn something</strong>Get a clear explanation</button><button class="vg-ai-suggestion" type="button" data-prompt="Give me 5 creative YouTube Shorts ideas"><strong>🎬 Creator ideas</strong>Find your next video idea</button></div>';
      messages.appendChild(welcome);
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
    messages.addEventListener("click", event => { const item = event.target.closest("[data-prompt]"); if (item) sendMessage(item.getAttribute("data-prompt")); });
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
