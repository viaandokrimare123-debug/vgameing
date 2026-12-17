/* V-GAMEING AI — ChatGPT-inspired interface with persistent local conversations. */
(() => {
  const boot = () => {
    const win = document.getElementById("vgChatWindow");
    const messages = document.getElementById("vgMessages");
    const oldInput = document.getElementById("vgChatInput");
    const oldSend = document.getElementById("vgSend");
    const close = document.getElementById("vgChatClose");
    if (!win || !messages || !oldInput || !oldSend || !close || win.dataset.vgAiV3 === "1") return;
    win.dataset.vgAiV3 = "1";

    const SUPABASE_URL = "https://xtmjivldcwyajgyhmygk.supabase.co";
    const FUNCTION_URL = SUPABASE_URL + "/functions/v1/bright-api";
    const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_LJYIhtSx9nbKbt9VjLXkeg_ubMt_KSI";
    const STORAGE_KEY = "vg-ai-conversations-v3";
    const LEGACY_KEY = "vg-ai-conversations-v2";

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
      ["research","🔎","Research Assistant","Compare information and explain evidence."],
      ["business","📈","Business Assistant","Business ideas, planning and marketing."]
    ];

    const tools = [
      ["text","✍️","Write anything","Write a useful first draft for: "],
      ["code","⌨️","Write code","Create working, well-commented code for: "],
      ["explain","🔍","Explain code","Explain this code in beginner-friendly steps: "],
      ["debug","🛠️","Fix a bug","Help diagnose and safely fix this bug: "],
      ["website","🌐","Website idea","Create a practical website concept for: "],
      ["challenge","🏆","Gaming challenge","Create a fun, fair gaming challenge about: "],
      ["script","🎬","YouTube script","Write an engaging Hinglish-friendly script about: "],
      ["title","💡","Titles & description","Suggest clickable but honest titles for: "],
      ["notes","📝","Study notes","Create organized revision notes about: "],
      ["quiz","❓","Make a quiz","Create a quiz with answers about: "],
      ["project","🚀","Project ideas","Suggest achievable project ideas for: "],
      ["summary","📄","Summarize text","Summarize this text, keeping its key facts: "]
    ];

    const style = document.createElement("style");
    style.textContent = [
      "#vgChatWindow{position:fixed!important;left:50%!important;top:50%!important;right:auto!important;bottom:auto!important;transform:translate(-50%,-50%)!important;width:min(1050px,calc(100vw - 40px))!important;height:min(850px,calc(100dvh - 48px))!important;max-height:calc(100dvh - 48px)!important;display:none;flex-direction:column;overflow:hidden!important;border:1px solid rgba(255,255,255,.10)!important;border-radius:22px!important;background:#212121!important;color:#ececec!important;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif!important;box-shadow:0 28px 110px rgba(0,0,0,.72),0 0 0 100vmax rgba(0,0,0,.62)!important;z-index:2147483000!important}",
      "#vgChatWindow.open{display:flex!important;animation:vgAiWindowEnter .28s cubic-bezier(.2,.8,.2,1) both!important}",
      "@keyframes vgAiWindowEnter{from{opacity:0;transform:translate(-50%,-48%) scale(.985)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}",
      "#vgChatWindow .vg-chat-head{height:62px;min-height:62px;flex:0 0 62px;display:flex;align-items:center;gap:12px;padding:0 18px!important;background:#212121!important;border-bottom:1px solid rgba(255,255,255,.08)!important;position:relative;z-index:5}",
      "#vgChatWindow .vg-chat-title{font-size:15px!important;font-weight:750;letter-spacing:-.02em;color:#f5f5f5!important;background:none!important;-webkit-text-fill-color:currentColor!important;animation:none!important}",
      "#vgChatWindow .vg-chat-status{margin-top:3px;font-size:10px;color:#9ca3af!important;letter-spacing:.04em}",
      "#vgChatWindow .vg-chat-status:first-letter{color:#34d399}",
      "#vgChatWindow .vg-chat-close{width:34px;height:34px;border:1px solid rgba(255,255,255,.08);border-radius:10px;background:#2b2b2b;color:#d4d4d4;font-size:23px;line-height:1;transition:background .16s,border-color .16s}",
      "#vgChatWindow .vg-chat-close:hover{background:#3a3a3a;border-color:rgba(255,255,255,.18)}",
      "#vgChatWindow .vg-ai-head-actions{display:flex;align-items:center;gap:7px;margin-left:auto}",
      "#vgChatWindow .vg-ai-head-actions button{padding:8px 11px;border-radius:9px;border:1px solid rgba(255,255,255,.10);background:#2b2b2b;color:#e5e5e5;font-size:11px;font-weight:650;white-space:nowrap;transition:background .16s,border-color .16s}",
      "#vgChatWindow .vg-ai-head-actions button:hover{background:#383838;border-color:rgba(255,255,255,.2)}",
      ".vg-ai-layout{display:flex;flex:1;min-height:0;position:relative;overflow:hidden;background:#212121}",
      ".vg-ai-history{display:flex;flex:0 0 0;width:0;min-width:0;flex-direction:column;overflow:hidden;opacity:0;border-right:0 solid transparent;background:#171717;transition:width .22s ease,flex-basis .22s ease,opacity .16s ease}",
      ".vg-ai-layout.history-open .vg-ai-history{width:270px;flex-basis:270px;opacity:1;border-right:1px solid rgba(255,255,255,.07)}",
      ".vg-ai-history-top{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:16px 13px 12px;color:#e5e5e5;font-size:12px;font-weight:750}",
      ".vg-ai-history-top button{border:0;background:transparent;color:#9ca3af;font-size:19px;line-height:1;padding:2px 5px}",
      ".vg-ai-history-note{margin:0 12px 12px;padding:9px 10px;border:1px solid rgba(255,255,255,.07);border-radius:9px;color:#9ca3af;font-size:10px;line-height:1.5;background:rgba(255,255,255,.025)}",
      ".vg-ai-history-list{flex:1;min-height:0;overflow:auto;padding:0 8px 14px;display:flex;flex-direction:column;gap:4px}",
      ".vg-ai-history-item{display:flex;align-items:center;gap:4px;min-width:0;border:1px solid transparent;border-radius:10px;padding:2px;background:transparent;transition:background .15s,border-color .15s}",
      ".vg-ai-history-item:hover{background:#242424}.vg-ai-history-item.is-active{background:#292929;border-color:rgba(255,255,255,.07)}",
      ".vg-ai-history-open{display:block;min-width:0;flex:1;padding:8px 7px;border:0;background:transparent;color:#e5e5e5;text-align:left;cursor:pointer}",
      ".vg-ai-history-title{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-weight:650}",
      ".vg-ai-history-preview{display:block;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#888;font-size:10px}",
      ".vg-ai-history-delete{width:27px;height:27px;flex:0 0 27px;border:0;border-radius:7px;background:transparent;color:#777;font-size:15px;opacity:0;cursor:pointer}",
      ".vg-ai-history-item:hover .vg-ai-history-delete,.vg-ai-history-delete:focus{opacity:1}.vg-ai-history-delete:hover{background:#3b2525;color:#fca5a5}",
      ".vg-ai-history-empty{padding:18px 12px;color:#858585;text-align:center;font-size:11px;line-height:1.6}",
      ".vg-ai-main{display:flex;flex:1;min-width:0;min-height:0;flex-direction:column;position:relative}",
      "#vgChatWindow #vgMessages{display:flex;flex:1;min-height:120px;flex-direction:column;gap:22px;overflow-y:auto;scroll-behavior:smooth;padding:34px 22px 24px!important;background:#212121!important;scrollbar-width:thin;scrollbar-color:#555 transparent}",
      "#vgChatWindow .vg-msg{max-width:min(760px,92%);padding:0;margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.75;animation:vgAiMessageIn .22s ease both}",
      "@keyframes vgAiMessageIn{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}",
      "#vgChatWindow .vg-user{align-self:flex-end;max-width:min(680px,82%);padding:11px 16px;border:1px solid rgba(255,255,255,.06);border-radius:18px 18px 5px 18px;background:#303030!important;color:#f1f1f1!important;box-shadow:none}",
      "#vgChatWindow .vg-bot{align-self:flex-start;max-width:min(760px,96%);padding:0;background:transparent!important;border:0!important;border-radius:0;color:#e5e5e5!important}",
      ".vg-ai-welcome{width:min(690px,100%);margin:auto;padding:44px 8px 38px;text-align:center;animation:vgAiWelcomeEnter .42s ease both}",
      "@keyframes vgAiWelcomeEnter{from{opacity:0;transform:translateY(9px)}to{opacity:1;transform:translateY(0)}}",
      ".vg-ai-welcome-mark{width:48px;height:48px;margin:0 auto 20px;display:grid;place-items:center;border:1px solid rgba(0,210,220,.2);border-radius:16px;background:rgba(0,190,200,.08);color:#75e5e9;font-size:24px;box-shadow:0 0 30px rgba(0,190,200,.08);animation:vgAiMarkFloat 4s ease-in-out infinite}",
      "@keyframes vgAiMarkFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}",
      ".vg-ai-welcome h2{margin:0 0 9px;color:#f5f5f5;font-size:clamp(25px,4vw,34px);font-weight:700;letter-spacing:-.045em}",
      ".vg-ai-welcome p{max-width:470px;margin:0 auto 25px;color:#a3a3a3;font-size:13px;line-height:1.6}",
      ".vg-ai-suggestions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;text-align:left}",
      ".vg-ai-suggestion{min-width:0;padding:13px 14px;border:1px solid rgba(255,255,255,.09);border-radius:13px;background:#272727;color:#a3a3a3;text-align:left;font-size:11px;line-height:1.45;cursor:pointer;transition:transform .17s,border-color .17s,background .17s}",
      ".vg-ai-suggestion strong{display:block;margin-bottom:4px;color:#e5e5e5;font-size:12px;font-weight:700}",
      ".vg-ai-suggestion:hover{transform:translateY(-2px);border-color:rgba(0,215,225,.32);background:#2c2c2c}",
      ".vg-ai-composer{position:relative;flex:0 0 auto;width:min(820px,calc(100% - 36px));margin:0 auto 16px;padding:0;background:transparent;border:0;display:flex;flex-direction:column;gap:7px}",
      ".vg-ai-compose-box{border:1px solid #484848;border-radius:20px;background:#2b2b2b;box-shadow:0 5px 24px rgba(0,0,0,.16);transition:border-color .18s,box-shadow .18s}",
      ".vg-ai-compose-box:focus-within{border-color:#6b7778;box-shadow:0 0 0 2px rgba(0,210,220,.05)}",
      "#vgChatWindow #vgChatInput{display:block;width:100%;min-height:52px;max-height:190px;resize:none;overflow-y:auto;padding:16px 17px 7px!important;border:0!important;outline:0!important;border-radius:20px 20px 0 0!important;background:transparent!important;color:#f5f5f5!important;font:14px/1.55 Inter,ui-sans-serif,system-ui,sans-serif!important;box-shadow:none!important}",
      "#vgChatWindow #vgChatInput::placeholder{color:#929292}",
      ".vg-ai-compose-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 9px 9px}",
      ".vg-ai-compose-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0}",
      ".vg-ai-control{display:inline-flex;align-items:center;gap:7px;max-width:210px;min-height:32px;padding:6px 10px;border:1px solid rgba(255,255,255,.08);border-radius:10px;background:#363636;color:#e1e1e1;font-size:11px;font-weight:650;white-space:nowrap;cursor:pointer;transition:background .15s,border-color .15s}",
      ".vg-ai-control:hover,.vg-ai-control[aria-expanded=true]{background:#414141;border-color:rgba(255,255,255,.16)}",
      ".vg-ai-control-icon{font-size:14px}.vg-ai-chevron{color:#999;font-size:12px}",
      ".vg-ai-active-tool{display:inline-flex;align-items:center;gap:5px;max-width:180px;padding:6px 8px;border:1px solid rgba(0,210,220,.22);border-radius:9px;background:rgba(0,190,200,.08);color:#9be7e9;font-size:10px;white-space:nowrap}",
      ".vg-ai-active-tool[hidden]{display:none}.vg-ai-active-tool span{overflow:hidden;text-overflow:ellipsis}",
      ".vg-ai-active-tool button{border:0;background:transparent;color:#9be7e9;font-size:14px;cursor:pointer}",
      "#vgChatWindow #vgSend{width:36px;height:36px;flex:0 0 36px;display:grid;place-items:center;border:0;border-radius:12px;background:#e8e8e8!important;color:#171717!important;font-size:22px!important;line-height:1;font-weight:800;box-shadow:none;transition:transform .16s,background .16s}",
      "#vgChatWindow #vgSend:hover{transform:translateY(-1px);background:#fff!important;box-shadow:none}",
      "#vgChatWindow #vgSend:disabled{opacity:.5;cursor:wait;transform:none}",
      ".vg-ai-disclaimer{padding:0 8px;color:#858585;text-align:center;font-size:9px;line-height:1.4}",
      ".vg-ai-popover{position:absolute;left:0;bottom:calc(100% + 11px);z-index:30;width:min(430px,calc(100vw - 60px));max-height:min(470px,58dvh);overflow:auto;padding:13px;border:1px solid rgba(255,255,255,.12);border-radius:16px;background:#252525;box-shadow:0 16px 55px rgba(0,0,0,.55);animation:vgAiPopoverIn .14s ease both}",
      ".vg-ai-popover[hidden]{display:none!important}",
      "@keyframes vgAiPopoverIn{from{opacity:0;transform:translateY(5px) scale(.99)}to{opacity:1;transform:translateY(0) scale(1)}}",
      ".vg-ai-popover-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:11px}",
      ".vg-ai-popover-heading strong{display:block;color:#f2f2f2;font-size:13px;font-weight:700}",
      ".vg-ai-popover-heading small{display:block;margin-top:3px;color:#969696;font-size:10px;line-height:1.4}",
      ".vg-ai-popover-close{width:25px;height:25px;border:0;border-radius:7px;background:#343434;color:#aaa;font-size:17px;line-height:1}",
      ".vg-ai-search{display:block;width:100%;height:36px;margin:0 0 10px;padding:0 11px;border:1px solid rgba(255,255,255,.1);border-radius:9px;background:#1b1b1b;color:#eee;font-size:11px;outline:none}",
      ".vg-ai-search:focus{border-color:rgba(0,210,220,.5)}.vg-ai-search::placeholder{color:#777}",
      ".vg-ai-mode-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}",
      ".vg-ai-mode-option{display:flex;align-items:center;gap:8px;min-width:0;padding:9px 8px;border:1px solid transparent;border-radius:10px;background:#2e2e2e;color:#ddd;text-align:left;cursor:pointer;transition:background .15s,border-color .15s}",
      ".vg-ai-mode-option:hover{background:#383838;border-color:rgba(255,255,255,.1)}.vg-ai-mode-option.is-active{background:rgba(0,190,200,.10);border-color:rgba(0,210,220,.35)}",
      ".vg-ai-mode-icon{width:27px;height:27px;flex:0 0 27px;display:grid;place-items:center;border-radius:8px;background:rgba(255,255,255,.06);font-size:15px}",
      ".vg-ai-mode-copy{display:block;min-width:0;flex:1}.vg-ai-mode-copy strong{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#eee;font-size:10px;font-weight:700}.vg-ai-mode-copy small{display:block;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#969696;font-size:9px}",
      ".vg-ai-mode-check{color:#7de2e5;font-size:12px}.vg-ai-tool-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}",
      ".vg-ai-tool-option{display:flex;align-items:center;gap:9px;min-width:0;padding:10px;border:1px solid rgba(255,255,255,.06);border-radius:10px;background:#2e2e2e;color:#e3e3e3;text-align:left;font-size:11px;font-weight:600;cursor:pointer;transition:background .15s,border-color .15s,transform .15s}",
      ".vg-ai-tool-option:hover{transform:translateY(-1px);background:#393939;border-color:rgba(0,210,220,.3)}",
      ".vg-ai-tool-icon{width:29px;height:29px;flex:0 0 29px;display:grid;place-items:center;border-radius:9px;background:rgba(255,255,255,.06);font-size:15px}",
      ".vg-ai-tool-arrow{margin-left:auto;color:#888}.vg-ai-empty{grid-column:1/-1;padding:16px;text-align:center;color:#888;font-size:11px}",
      ".vg-ai-typing{align-self:flex-start;padding:8px 0;color:#a5a5a5;font-size:12px}.vg-ai-typing:after{content:'•••';display:inline-block;margin-left:7px;letter-spacing:3px;color:#79dadd;animation:vgAiTyping 1.1s ease-in-out infinite}",
      "@keyframes vgAiTyping{0%,100%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-2px)}}",
      "@media(max-width:700px){#vgChatWindow{left:0!important;top:0!important;right:0!important;bottom:0!important;transform:none!important;width:100vw!important;height:100dvh!important;max-height:100dvh!important;border:0!important;border-radius:0!important;box-shadow:none!important}#vgChatWindow.open{animation:vgAiMobileEnter .22s ease both!important}@keyframes vgAiMobileEnter{from{opacity:0;transform:translateY(9px)}to{opacity:1;transform:none}}#vgChatWindow .vg-chat-head{height:56px;min-height:56px;flex-basis:56px;padding:0 11px!important}.vg-ai-layout.history-open .vg-ai-history{position:absolute;inset:0 auto 0 0;width:min(310px,86vw);max-width:86vw;flex-basis:min(310px,86vw);z-index:20;box-shadow:16px 0 36px rgba(0,0,0,.35)}#vgChatWindow #vgMessages{padding:23px 14px 18px!important}.vg-ai-welcome{padding:25px 4px}.vg-ai-suggestions{gap:7px}.vg-ai-suggestion{padding:11px}.vg-ai-composer{width:calc(100% - 20px);margin-bottom:max(10px,env(safe-area-inset-bottom))}.vg-ai-popover{position:fixed;left:10px;right:10px;bottom:76px;width:auto;max-height:65dvh}.vg-ai-mode-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.vg-ai-head-actions{gap:5px!important}.vg-ai-head-actions button{padding:7px 8px!important;font-size:10px!important}}",
      "@media(max-width:390px){.vg-ai-mode-grid,.vg-ai-tool-grid{grid-template-columns:1fr}.vg-ai-control{font-size:10px;padding:6px 8px}.vg-ai-history-open{padding:7px 5px}}",
      "@media(prefers-reduced-motion:reduce){#vgChatWindow *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}"
    ].join("\n");
    document.head.appendChild(style);

    const input = document.createElement("textarea");
    input.id = "vgChatInput";
    input.rows = 1;
    input.autocomplete = "off";
    input.placeholder = "Message V-GAMEING AI";
    input.setAttribute("aria-label", "Message V-GAMEING AI");
    oldInput.replaceWith(input);

    const send = oldSend.cloneNode(true);
    send.textContent = "↑";
    send.setAttribute("aria-label", "Send message");
    send.title = "Send message";
    oldSend.replaceWith(send);

    const head = win.querySelector(".vg-chat-head");
    const actions = document.createElement("div");
    actions.className = "vg-ai-head-actions";
    actions.innerHTML = '<button type="button" id="vgAiHistoryToggle" aria-expanded="false">☷ History</button><button type="button" id="vgAiNewChat">＋ New chat</button>';
    head.insertBefore(actions, close);

    const oldQuick = win.querySelector(".vg-quick");
    if (oldQuick) oldQuick.remove();
    const oldInputRow = win.querySelector(".vg-input");

    const layout = document.createElement("div");
    layout.className = "vg-ai-layout";
    const historyPanel = document.createElement("aside");
    historyPanel.className = "vg-ai-history";
    historyPanel.innerHTML =
      '<div class="vg-ai-history-top"><span>Recent chats</span><button type="button" id="vgAiHistoryClose" aria-label="Close chat history">×</button></div>' +
      '<div class="vg-ai-history-note">Chats are saved on this browser and device. They are not synced to other devices.</div>' +
      '<div id="vgAiHistoryList" class="vg-ai-history-list"></div>';

    const main = document.createElement("main");
    main.className = "vg-ai-main";
    main.appendChild(messages);

    const composer = document.createElement("section");
    composer.className = "vg-ai-composer";
    composer.innerHTML =
      '<section id="vgAiModeMenu" class="vg-ai-popover" hidden aria-label="Choose an assistant">' +
        '<div class="vg-ai-popover-heading"><div><strong>Choose an assistant</strong><small>Pick the kind of help you need.</small></div><button type="button" class="vg-ai-popover-close" data-close-popover="mode" aria-label="Close">×</button></div>' +
        '<input id="vgAiModeSearch" class="vg-ai-search" placeholder="Search assistants..." aria-label="Search assistants">' +
        '<div id="vgAiModes" class="vg-ai-mode-grid"></div></section>' +
      '<section id="vgAiToolsMenu" class="vg-ai-popover" hidden aria-label="Quick AI tools">' +
        '<div class="vg-ai-popover-heading"><div><strong>Quick tools</strong><small>Select a tool, then describe what you need.</small></div><button type="button" class="vg-ai-popover-close" data-close-popover="tools" aria-label="Close">×</button></div>' +
        '<input id="vgAiToolSearch" class="vg-ai-search" placeholder="Find a tool..." aria-label="Search quick tools">' +
        '<div id="vgAiTools" class="vg-ai-tool-grid"></div></section>' +
      '<div class="vg-ai-compose-box"><textarea id="vgAiComposerInput" rows="1" placeholder="Message V-GAMEING AI" aria-label="Message V-GAMEING AI"></textarea>' +
        '<div class="vg-ai-compose-footer"><div class="vg-ai-compose-actions">' +
          '<button type="button" id="vgAiModeButton" class="vg-ai-control" aria-haspopup="dialog" aria-expanded="false"><span id="vgAiModeIcon" class="vg-ai-control-icon">✨</span><span id="vgAiModeLabel">General</span><span class="vg-ai-chevron">⌄</span></button>' +
          '<button type="button" id="vgAiToolsButton" class="vg-ai-control" aria-haspopup="dialog" aria-expanded="false"><span class="vg-ai-control-icon">＋</span> Tools <span class="vg-ai-chevron">⌄</span></button>' +
          '<span id="vgAiActiveTool" class="vg-ai-active-tool" hidden><span id="vgAiActiveToolName"></span><button id="vgAiClearTool" type="button" aria-label="Clear selected tool">×</button></span>' +
        '</div></div></div>' +
      '<div class="vg-ai-disclaimer">V-GAMEING AI can make mistakes. Check important information.</div>';

    const composerInput = composer.querySelector("#vgAiComposerInput");
    composerInput.replaceWith(input);
    const footer = composer.querySelector(".vg-ai-compose-footer");
    footer.querySelector(".vg-ai-compose-actions").appendChild(send);

    main.appendChild(composer);
    layout.appendChild(historyPanel);
    layout.appendChild(main);
    if (oldInputRow) oldInputRow.replaceWith(layout);
    else win.appendChild(layout);
    win.classList.add("vg-ai-v3");

    const historyToggle = head.querySelector("#vgAiHistoryToggle");
    const historyClose = historyPanel.querySelector("#vgAiHistoryClose");
    const historyList = historyPanel.querySelector("#vgAiHistoryList");
    const newChatButton = head.querySelector("#vgAiNewChat");
    const modeButton = composer.querySelector("#vgAiModeButton");
    const modeIcon = composer.querySelector("#vgAiModeIcon");
    const modeLabel = composer.querySelector("#vgAiModeLabel");
    const modeMenu = composer.querySelector("#vgAiModeMenu");
    const modeSearch = composer.querySelector("#vgAiModeSearch");
    const modeGrid = composer.querySelector("#vgAiModes");
    const toolsButton = composer.querySelector("#vgAiToolsButton");
    const toolsMenu = composer.querySelector("#vgAiToolsMenu");
    const toolSearch = composer.querySelector("#vgAiToolSearch");
    const toolGrid = composer.querySelector("#vgAiTools");
    const activeToolPill = composer.querySelector("#vgAiActiveTool");
    const activeToolName = composer.querySelector("#vgAiActiveToolName");
    const clearToolButton = composer.querySelector("#vgAiClearTool");

    let busy = false;
    let activeMode = "general";
    let activeTool = null;
    let activeConversationId = null;
    let conversations = [];

    const makeId = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ("vg-" + Date.now() + "-" + Math.random().toString(36).slice(2,9));
    const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
    const modeFor = id => modes.find(item => item[0] === id) || modes[0];
    const truncate = (value, count) => String(value || "").length > count ? String(value).slice(0, count - 1) + "…" : String(value || "");
    const currentConversation = () => conversations.find(item => item.id === activeConversationId) || null;

    // Local V-GAMEING easter eggs. These intentionally bypass the AI API.
    const getVgIdentityReply = message => {
      // Normalize punctuation/spacing so names match whether typed alone or in a sentence.
      const q = String(message || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (q.includes("viaan dokrimare")) {
        return "Viaan Dokrimare is the owner of V-Gaming Hub. 👑";
      }
      if (q.split(" ").includes("hussain")) {
        return "Hussain is the owner's friend. 🤝";
      }
      const asksIdentity = ["are you","you are","r u","who are you","what are you","your name","which ai","what ai","is this"].some(part => q.includes(part));
      const mentionsOtherAi = ["chatgpt","chat gpt","gemini","google ai","copilot","claude","deepseek","grok","meta ai","llama"].some(part => q.includes(part));
      if (mentionsOtherAi && (asksIdentity || ["chatgpt","chat gpt","gemini","google ai","copilot","claude","deepseek","grok","meta ai","llama"].includes(q))) {
        return "No — I'm V-Gaming AI, the AI assistant of V-Gaming Hub. 🎮";
      }
      if (["what is your name","whats your name","who are you"].some(part => q.includes(part))) {
        return "I'm V-Gaming AI, the official AI assistant of V-Gaming Hub. 🎮";
      }
      return null;
    };

    const save = () => {
      try {
        conversations = conversations.slice(-50);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
      } catch (_) {
        const note = historyPanel.querySelector(".vg-ai-history-note");
        if (note) note.textContent = "Browser storage is full or unavailable. Older chats may not save.";
      }
    };

    const loadSavedChats = () => {
      try {
        const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
        if (Array.isArray(current)) {
          conversations = current.filter(item => item && item.id && Array.isArray(item.messages)).slice(-50);
          return;
        }
      } catch (_) {}
      // Migrate the earlier flat turn list into one conversation without deleting the old data.
      try {
        const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]");
        if (Array.isArray(legacy) && legacy.length) {
          const migratedMessages = legacy.filter(turn => turn && turn.question).map(turn => ({
            question: String(turn.question),
            answer: String(turn.answer || ""),
            mode: turn.mode || "general",
            at: Number(turn.at) || Date.now()
          }));
          if (migratedMessages.length) {
            const first = migratedMessages[0].question;
            conversations = [{
              id: makeId(),
              title: truncate(first, 42) || "Previous conversation",
              createdAt: migratedMessages[0].at,
              updatedAt: migratedMessages[migratedMessages.length - 1].at,
              messages: migratedMessages
            }];
            save();
          }
        }
      } catch (_) {}
    };

    const renderHistory = () => {
      historyList.innerHTML = "";
      const sorted = conversations.slice().sort((a,b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      if (!sorted.length) {
        const empty = document.createElement("div");
        empty.className = "vg-ai-history-empty";
        empty.textContent = "Your saved chats will appear here.";
        historyList.appendChild(empty);
        return;
      }
      sorted.forEach(conversation => {
        const row = document.createElement("div");
        row.className = "vg-ai-history-item" + (conversation.id === activeConversationId ? " is-active" : "");
        const openButton = document.createElement("button");
        openButton.type = "button";
        openButton.className = "vg-ai-history-open";
        openButton.dataset.chatId = conversation.id;
        const title = document.createElement("span");
        title.className = "vg-ai-history-title";
        title.textContent = conversation.title || "New chat";
        const last = conversation.messages[conversation.messages.length - 1] || {};
        const preview = document.createElement("span");
        preview.className = "vg-ai-history-preview";
        preview.textContent = truncate(last.answer || last.question || "Conversation", 56);
        openButton.append(title, preview);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "vg-ai-history-delete";
        remove.dataset.deleteChat = conversation.id;
        remove.setAttribute("aria-label", "Delete chat");
        remove.title = "Delete chat";
        remove.textContent = "×";
        row.append(openButton, remove);
        historyList.appendChild(row);
      });
    };

    const addMessage = (value, type) => {
      const node = document.createElement("div");
      node.className = "vg-msg " + (type === "user" ? "vg-user" : "vg-bot");
      node.textContent = value;
      messages.appendChild(node);
      messages.scrollTop = messages.scrollHeight;
      return node;
    };

    const renderWelcome = () => {
      messages.innerHTML = "";
      const welcome = document.createElement("section");
      welcome.className = "vg-ai-welcome";
      welcome.innerHTML =
        '<div class="vg-ai-welcome-mark">✦</div><h2>What can I help with?</h2>' +
        '<p>Your V-GAMEING assistant for gaming, coding, learning, creating and everyday questions.</p>' +
        '<div class="vg-ai-suggestions">' +
        '<button class="vg-ai-suggestion" type="button" data-prompt="Tell me 5 fun Roblox games to try"><strong>🎮 Find Roblox games</strong>Discover something fun to play</button>' +
        '<button class="vg-ai-suggestion" type="button" data-prompt="Help me improve FPS in my game"><strong>⚡ Gaming help</strong>Improve game settings and FPS</button>' +
        '<button class="vg-ai-suggestion" type="button" data-prompt="Help me build a website with HTML, CSS and JavaScript"><strong>💻 Build something</strong>Create or debug a project</button>' +
        '<button class="vg-ai-suggestion" type="button" data-prompt="Explain this topic in simple words"><strong>📚 Learn something</strong>Get a clear explanation</button></div>';
      messages.appendChild(welcome);
    };

    const renderConversation = conversation => {
      messages.innerHTML = "";
      if (!conversation || !conversation.messages.length) {
        renderWelcome();
        return;
      }
      conversation.messages.forEach(turn => {
        addMessage(turn.question, "user");
        if (turn.answer) addMessage(turn.answer, "bot");
      });
      messages.scrollTop = messages.scrollHeight;
    };

    const renderModes = (query = "") => {
      const filtered = modes.filter(item => (item[2] + " " + item[3]).toLowerCase().includes(query.toLowerCase()));
      modeGrid.innerHTML = filtered.map(item =>
        '<button type="button" class="vg-ai-mode-option' + (item[0] === activeMode ? " is-active" : "") + '" data-mode="' + item[0] + '">' +
        '<span class="vg-ai-mode-icon">' + item[1] + '</span><span class="vg-ai-mode-copy"><strong>' + escapeHtml(item[2]) +
        '</strong><small>' + escapeHtml(item[3]) + '</small></span><span class="vg-ai-mode-check">' + (item[0] === activeMode ? "✓" : "") +
        '</span></button>'
      ).join("") || '<div class="vg-ai-empty">No assistants found.</div>';
    };

    const renderTools = (query = "") => {
      const filtered = tools.filter(item => (item[2] + " " + item[3]).toLowerCase().includes(query.toLowerCase()));
      toolGrid.innerHTML = filtered.map(item =>
        '<button type="button" class="vg-ai-tool-option" data-tool="' + item[0] + '">' +
        '<span class="vg-ai-tool-icon">' + item[1] + '</span><span>' + escapeHtml(item[2]) + '</span><span class="vg-ai-tool-arrow">↗</span></button>'
      ).join("") || '<div class="vg-ai-empty">No tools found.</div>';
    };

    const closePopovers = () => {
      modeMenu.hidden = true;
      toolsMenu.hidden = true;
      modeButton.setAttribute("aria-expanded", "false");
      toolsButton.setAttribute("aria-expanded", "false");
    };

    const updateMode = () => {
      const selected = modeFor(activeMode);
      modeIcon.textContent = selected[1];
      modeLabel.textContent = activeMode === "general" ? "Assistant" : selected[2];
      renderModes(modeSearch.value);
    };

    const setActiveTool = tool => {
      activeTool = tool || null;
      activeToolPill.hidden = !activeTool;
      activeToolName.textContent = activeTool ? activeTool[1] + " " + activeTool[2] : "";
      input.placeholder = activeTool ? "Describe what you want to " + activeTool[2].toLowerCase() + "..." : "Message V-GAMEING AI";
    };

    const createConversation = firstQuestion => {
      const now = Date.now();
      const conversation = {
        id: makeId(),
        title: truncate(firstQuestion, 42) || "New chat",
        createdAt: now,
        updatedAt: now,
        messages: []
      };
      conversations.push(conversation);
      activeConversationId = conversation.id;
      return conversation;
    };

    const openConversation = id => {
      const conversation = conversations.find(item => item.id === id);
      if (!conversation) return;
      activeConversationId = id;
      const lastTurn = conversation.messages[conversation.messages.length - 1];
      activeMode = lastTurn && lastTurn.mode ? lastTurn.mode : "general";
      setActiveTool(null);
      updateMode();
      renderConversation(conversation);
      renderHistory();
      layout.classList.remove("history-open");
      historyToggle.setAttribute("aria-expanded", "false");
      input.focus();
    };

    const sendMessage = async preset => {
      const visibleText = String(preset || input.value || "").trim();
      if (!visibleText || busy) return;
      const selectedMode = modeFor(activeMode);
      const selectedTool = activeTool;
      const requestText = selectedTool ? selectedTool[3] + visibleText : visibleText;
      let conversation = currentConversation();
      if (!conversation) conversation = createConversation(visibleText);
      const record = { question: visibleText, mode: activeMode, tool: selectedTool ? selectedTool[2] : "", answer: "", at: Date.now() };
      conversation.messages.push(record);
      conversation.updatedAt = Date.now();
      addMessage(visibleText, "user");
      save();
      renderHistory();
      input.value = "";
      input.style.height = "auto";
      setActiveTool(null);
      closePopovers();

      const identityReply = getVgIdentityReply(visibleText);
      if (identityReply) {
        record.answer = identityReply;
        conversation.updatedAt = Date.now();
        addMessage(identityReply, "bot");
        save();
        renderHistory();
        return;
      }
      input.style.height = "auto";
      setActiveTool(null);
      closePopovers();

      busy = true;
      send.disabled = true;
      send.textContent = "…";
      newChatButton.disabled = true;
      const typing = document.createElement("div");
      typing.className = "vg-ai-typing";
      typing.textContent = "V-GAMEING AI is thinking";
      messages.appendChild(typing);
      messages.scrollTop = messages.scrollHeight;

      const previousTurns = conversation.messages.slice(-7, -1).filter(turn => turn.answer).map(turn =>
        "User: " + turn.question + "\nV-GAMEING AI: " + turn.answer
      ).join("\n\n");
      const toolInstruction = selectedTool ? "Use the " + selectedTool[2] + " workflow for this request. " : "";
      const modeInstruction =
        "You are V-GAMEING AI, a fast, accurate, friendly multi-domain assistant. Current specialist mode: " +
        selectedMode[2] + ". " + selectedMode[3] + " " + toolInstruction +
        " If General Assistant is selected, automatically identify the best domain for the question and answer as that specialist without asking the user to switch modes. " +
        "Answer directly. Simple questions should get a quick 1-3 sentence answer. Avoid long introductions and repetition. " +
        "Use a few relevant emojis naturally, not in every sentence. Understand typos, informal wording and Hinglish; match the user's language. " +
        "Be accurate, age-appropriate and honest about uncertainty. Never invent live research, citations or completed actions. " +
        "Use the recent conversation below when helpful.\n\nRecent conversation:\n" +
        (previousTurns || "No earlier turns in this conversation.") + "\n\nUser request: " + requestText;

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
          body: JSON.stringify({ message: modeInstruction, userMessage: requestText })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || data.message || ("HTTP " + response.status));
        const answer = data.answer || "The AI returned an empty response. Please try again.";
        typing.remove();
        addMessage(answer, "bot");
        record.answer = answer;
      } catch (error) {
        typing.remove();
        const detail = String(error && error.message || "").trim();
        record.answer = error && error.name === "AbortError"
          ? "⚠️ Gemini took too long to answer this time. Your message is saved — try again in a moment."
          : detail && detail.length <= 280 && !/^(failed to fetch|networkerror|load failed)$/i.test(detail)
            ? "⚠️ " + detail
            : "⚠️ Couldn't connect to Gemini right now. Check your connection and try again.";
        addMessage(record.answer, "bot");
      } finally {
        conversation.updatedAt = Date.now();
        save();
        renderHistory();
        if (requestTimer) clearTimeout(requestTimer);
        busy = false;
        send.disabled = false;
        send.textContent = "↑";
        newChatButton.disabled = false;
        input.focus();
      }
    };

    historyToggle.addEventListener("click", () => {
      const isOpen = layout.classList.toggle("history-open");
      historyToggle.setAttribute("aria-expanded", String(isOpen));
      closePopovers();
    });
    historyClose.addEventListener("click", () => {
      layout.classList.remove("history-open");
      historyToggle.setAttribute("aria-expanded", "false");
    });
    newChatButton.addEventListener("click", () => {
      if (busy) return;
      activeConversationId = null;
      activeMode = "general";
      setActiveTool(null);
      updateMode();
      renderWelcome();
      renderHistory();
      layout.classList.remove("history-open");
      historyToggle.setAttribute("aria-expanded", "false");
      closePopovers();
      input.focus();
    });

    historyList.addEventListener("click", event => {
      const deleteButton = event.target.closest("[data-delete-chat]");
      if (deleteButton) {
        event.stopPropagation();
        const id = deleteButton.dataset.deleteChat;
        conversations = conversations.filter(item => item.id !== id);
        if (activeConversationId === id) {
          activeConversationId = null;
          renderWelcome();
        }
        save();
        renderHistory();
        return;
      }
      const openButton = event.target.closest("[data-chat-id]");
      if (openButton) openConversation(openButton.dataset.chatId);
    });

    modeButton.addEventListener("click", () => {
      const shouldOpen = modeMenu.hidden;
      closePopovers();
      modeMenu.hidden = !shouldOpen;
      modeButton.setAttribute("aria-expanded", String(shouldOpen));
      if (shouldOpen) {
        modeSearch.value = "";
        renderModes();
        modeSearch.focus();
      }
    });

    toolsButton.addEventListener("click", () => {
      const shouldOpen = toolsMenu.hidden;
      closePopovers();
      toolsMenu.hidden = !shouldOpen;
      toolsButton.setAttribute("aria-expanded", String(shouldOpen));
      if (shouldOpen) {
        toolSearch.value = "";
        renderTools();
        toolSearch.focus();
      }
    });

    modeSearch.addEventListener("input", () => renderModes(modeSearch.value));
    modeGrid.addEventListener("click", event => {
      const button = event.target.closest("[data-mode]");
      if (!button) return;
      activeMode = button.dataset.mode;
      updateMode();
      closePopovers();
    });

    toolSearch.addEventListener("input", () => renderTools(toolSearch.value));
    toolGrid.addEventListener("click", event => {
      const button = event.target.closest("[data-tool]");
      if (!button) return;
      const tool = tools.find(item => item[0] === button.dataset.tool);
      if (!tool) return;
      setActiveTool(tool);
      closePopovers();
      input.focus();
    });

    clearToolButton.addEventListener("click", () => setActiveTool(null));
    composer.querySelectorAll("[data-close-popover]").forEach(button => button.addEventListener("click", closePopovers));
    messages.addEventListener("click", event => {
      const item = event.target.closest("[data-prompt]");
      if (item) sendMessage(item.getAttribute("data-prompt"));
    });

    send.addEventListener("click", () => sendMessage());
    input.addEventListener("input", () => {
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 190) + "px";
    });
    input.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
      }
      if (event.key === "Escape") closePopovers();
    });
    document.addEventListener("click", event => {
      if (!composer.contains(event.target)) closePopovers();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && layout.classList.contains("history-open")) {
        layout.classList.remove("history-open");
        historyToggle.setAttribute("aria-expanded", "false");
      }
    });

    loadSavedChats();
    renderHistory();
    renderWelcome();
    updateMode();
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();