import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
const mime = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webmanifest":"application/manifest+json"};
const server = createServer(async (req,res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    let file = path.resolve(root, "." + decodeURIComponent(url.pathname));
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); res.end("Forbidden"); return; }
    try { if ((await stat(file)).isDirectory()) file = path.join(file, "index.html"); } catch {}
    const body = await readFile(file);
    res.writeHead(200, {"content-type":mime[path.extname(file)] || "application/octet-stream","cache-control":"no-store"});
    res.end(body);
  } catch { res.writeHead(404); res.end("Not found"); }
});
await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
const address = server.address();
const base = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch({headless:true});
const page = await browser.newPage({viewport:{width:390,height:844}});
await page.route("https://**.supabase.co/**", route => route.abort());
const pages = ["/","/creator-tools/","/minecraft-skin-maker/","/python-lab.html","/offline.html","/creator-tools/about.html","/creator-tools/contact.html","/creator-tools/privacy.html","/creator-tools/terms.html"];
try {
  for (const route of pages) {
    await page.goto(base + route,{waitUntil:"domcontentloaded",timeout:45000});
    const hasTheme = await page.locator('link[href*="vgameing-ui.css"]').count() === 1;
    if (!hasTheme) throw new Error(`Shared theme missing on ${route}`);
    for (const width of [390,768,1280]) {
      await page.setViewportSize({width,height:900});
      await page.waitForTimeout(80);
      const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth,document.body.scrollWidth) - window.innerWidth);
      if (overflow > 2) throw new Error(`Horizontal overflow on ${route} at ${width}px: ${overflow}px`);
    }
    console.log(`Responsive check passed: ${route}`);
  }

  await page.goto(base + "/",{waitUntil:"domcontentloaded"});
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{
    let button=document.getElementById("vgOwnerQuickAccess");
    if(!button){button=document.createElement("button");button.id="vgOwnerQuickAccess";button.textContent="OWNER HQ";document.body.appendChild(button);}
    button.classList.add("vg-owner-ready");
  });
  for (const width of [390,768,1280]) {
    await page.setViewportSize({width,height:844});
    const collisions = await page.evaluate(() => {
      const ids=["vgTaskbar","vgCoinLauncher","vgChatButton","vgQuestWidget","vgEliteBtn","vgOwnerQuickAccess"];
      const boxes=ids.map(id=>{const el=document.getElementById(id);if(!el)return null;const style=getComputedStyle(el),r=el.getBoundingClientRect();if(style.display==="none"||style.visibility==="hidden"||!r.width||!r.height)return null;return {id,left:r.left,right:r.right,top:r.top,bottom:r.bottom};}).filter(Boolean);
      const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
      return {pairs:boxes.flatMap((a,i)=>boxes.slice(i+1).filter(b=>overlap(a,b)).map(b=>a.id+" / "+b.id)),boxes};
    });
    if(collisions.pairs.length) throw new Error("Mobile dock controls overlap at "+width+"px: "+collisions.pairs.join(", ")+"; "+JSON.stringify(collisions.boxes));
  }
  const hubTabs=["settings","home","challenges","quiz","arcade","seeds","boss-fight","tools","community","leaderboard","youtube","shorts"];
  for (const width of [390,768,1280]) {
    await page.setViewportSize({width,height:844});
    for (const tab of hubTabs) {
      await page.evaluate(tab=>window.switchTab(tab),tab);
      await page.waitForTimeout(60);
      const layout=await page.evaluate(tab=>{
        const section=document.getElementById("tab-"+tab);
        return {visible:!!section&&section.getAttribute("aria-hidden")==="false",width:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)};
      },tab);
      if(!layout.visible) throw new Error("Hub section did not open: "+tab);
      if(layout.width>width+2) throw new Error("Hub section overflows at "+width+"px: "+tab+" ("+layout.width+"px)");
    }
  }
console.log("All accessible hub sections opened without horizontal overflow at 390px, 768px and 1280px");
  await page.setViewportSize({width:390,height:844});
  const mobileDialogs=[
    {id:"loginModal",panel:""},
    {id:"gamerTagModal",panel:""},
    {id:"vgFriendChatModal",panel:""},
    {id:"vgSeedModal",panel:".vg-seed-window"}
  ];
  for(const dialog of mobileDialogs){
    const bounds=await page.locator("#"+dialog.id).evaluate((overlay,{panelSelector})=>{
      overlay.classList.remove("hidden");
      overlay.classList.add("open");
      overlay.style.display="flex";
      const panel=panelSelector?overlay.querySelector(panelSelector):overlay.firstElementChild;
      const box=panel.getBoundingClientRect();
      return {align:getComputedStyle(overlay).alignItems,left:box.left,right:box.right,top:box.top,bottom:box.bottom};
    },{panelSelector:dialog.panel});
    if(bounds.align!=="flex-end"||bounds.left<0||bounds.right>391||bounds.top<0||bounds.bottom>845) throw new Error("Mobile dialog does not fit the bottom-sheet layout: "+dialog.id+" "+JSON.stringify(bounds));
    await page.locator("#"+dialog.id).evaluate(el=>{el.classList.add("hidden");el.classList.remove("open");el.style.display="";});
  }
  console.log("Login, Gamer Tag, friend chat and seed preview fit the mobile bottom-sheet layout without backend actions");

  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>window.switchTab("settings"));
  const originalLight=await page.locator("body").evaluate(el=>el.classList.contains("vg-light"));
  await page.locator("#setThemeBtn").click();
  if(await page.locator("body").evaluate(el=>el.classList.contains("vg-light"))===originalLight) throw new Error("Account theme control did not change appearance");
  await page.evaluate(()=>window.switchTab("home"));
  await page.evaluate(()=>window.switchTab("settings"));
  if(await page.locator("body").evaluate(el=>el.classList.contains("vg-light"))===originalLight) throw new Error("Theme preference did not persist across hub navigation");
  await page.locator("#setThemeBtn").click();
  if(await page.locator("body").evaluate(el=>el.classList.contains("vg-light"))!==originalLight) throw new Error("Theme control did not restore its initial appearance");
  await page.evaluate(()=>window.switchTab("home"));
  console.log("Account appearance preference changed, persisted and restored");
  await page.locator("#vgMobileMenuButton").click();
  if (await page.locator("#vgMobileMenuButton").getAttribute("aria-expanded") !== "true") throw new Error("Mobile menu did not announce its open state");
  await page.locator('#navLinks button[data-tab="arcade"]').click();
  if (await page.locator("#tab-arcade").getAttribute("aria-hidden") !== "false") throw new Error("Arcade navigation failed");
  if (await page.locator('#vgTaskbar .vg-task-btn[data-tab="arcade"]').getAttribute("aria-current") !== "page") throw new Error("Quick dock active state did not follow Arcade");
  await page.locator('#tab-arcade button[onclick*="launchGame"]').first().click();
  if (!(await page.locator("#gameplayContainer").isVisible())) throw new Error("Reaction game did not open");
  await page.locator('#gameplayContainer button[onclick="exitGame()"]').click();
  for (const width of [390,768,1280]) {
    await page.setViewportSize({width,height:844});
    await page.locator("#vgCoinLauncher").click();
    if (!(await page.locator("#vgCoinOverlay").getAttribute("class")).includes("vg-open")) throw new Error("V-Coin economy did not open");
    const coinBounds=await page.locator("#vgCoinPanel").boundingBox();
    if(!coinBounds||coinBounds.x<0||coinBounds.y<0||coinBounds.x+coinBounds.width>width+1||coinBounds.y+coinBounds.height>844+1) throw new Error("V-Coin panel escaped the viewport at "+width+"px");
    await page.locator("#vgCoinClose").click();
    if ((await page.locator("#vgCoinOverlay").getAttribute("class")).includes("vg-open")) throw new Error("V-Coin economy did not close");
    if(width<=1024) await page.locator('#vgTaskbar button[onclick*="vgEliteBtn"]').click();
    else await page.locator("#vgEliteBtn").click();
    if (!(await page.locator("#vgElitePanel").getAttribute("class")).includes("open")) throw new Error("Player Core did not open at "+width+"px");
    const coreBounds=await page.locator(".vg-elite-wrap").boundingBox();
    if(!coreBounds||coreBounds.x<0||coreBounds.x+coreBounds.width>width+1) throw new Error("Player Core escaped the viewport at "+width+"px");
    await page.locator("#vgEliteClose").click();
    await page.locator("#vgQuestToggle").click();
    if(await page.locator("#vgQuestToggle").getAttribute("aria-expanded")!=="true"||!(await page.locator("#vgQuestBody").isVisible())) throw new Error("Quest panel did not expand at "+width+"px");
    await page.locator("#vgQuestToggle").click();
    if(await page.locator("#vgQuestToggle").getAttribute("aria-expanded")!=="false") throw new Error("Quest panel did not collapse at "+width+"px");
  }
  console.log("V-Coin, Player Core and quest controls opened, fit and closed at 390px, 768px and 1280px");
  await page.setViewportSize({width:390,height:844});
  await page.locator("#vgMobileMenuButton").click();
  await page.locator('#navLinks button[data-tab="tools"]').click();
  await page.locator("#tab-tools .vg-tool-card button").first().click();
  if (!(await page.locator("#toolXpResult").textContent()).trim()) throw new Error("Minecraft XP calculator did not return a result");
  await page.locator("#vgMobileMenuButton").click();
  await page.locator('#navLinks button[data-tab="challenges"]').click();
  await page.locator('#tab-challenges button[onclick="generateChallenge()"]').click();
  if ((await page.locator("#challengeText").textContent()).includes("Click generate")) throw new Error("Challenge generator did not produce a challenge");

  await page.locator("#vgMobileMenuButton").click();
  await page.locator('#navLinks button[data-tab="community"]').click();
  const communityNames=await page.locator("#tab-community .community-tab").evaluateAll(buttons=>buttons.map(button=>button.getAttribute("onclick")?.match(/showCommunityPanel\('([^']+)'\)/)?.[1]).filter(Boolean));
  if(communityNames.length!==4) throw new Error("Expected four Community panels, found "+communityNames.length);
  for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:844});
    for(let index=0;index<communityNames.length;index++){
      const name=communityNames[index];
      await page.locator("#tab-community .community-tab").nth(index).click();
      await page.waitForTimeout(60);
      if(!(await page.locator("#community-panel-"+name).isVisible())) throw new Error("Community panel did not open: "+name);
      if(await page.locator("#tab-community .community-panel:not(.hidden)").count()!==1) throw new Error("Community panel visibility state is inconsistent: "+name);
      const pageWidth=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth));
      if(pageWidth>width+2) throw new Error("Community panel overflows at "+width+"px: "+name);
      if(name==="redstone"&&!(await page.locator("#rsResult").textContent()).trim()) throw new Error("Redstone Lab did not calculate");
    }
  }
  console.log("Community seed, redstone, mob wiki and squad panels opened without overflow at 390px, 768px and 1280px");
  await page.setViewportSize({width:390,height:844});
  console.log("Hub navigation, mobile menu, Arcade, XP calculator, challenge generator and Redstone Lab interactions passed");

  await page.goto(base + "/creator-tools/",{waitUntil:"domcontentloaded"});
  await page.locator("#hookTopic").fill("V-GAMEING test");
  await page.locator('button[onclick="makeHook()"]').click();
  if ((await page.locator("#hookResult").textContent()).includes("Your hooks will appear here")) throw new Error("Creator hook generator did not produce a result");

  await page.goto(base + "/minecraft-skin-maker/",{waitUntil:"domcontentloaded"});
  await page.locator('[data-preset="ninja"]').click();
  if (!(await page.locator("#status").textContent()).includes("Shadow Ninja")) throw new Error("Skin Maker preset selection failed");
  await page.locator("#vgPremiumSearch").fill("Shadow Dragon");
  const dragonMatches=await page.locator("#vgPremiumSkinGrid .vg-premium-card").count();
  if(dragonMatches!==10||!(await page.locator("#vgPremiumCount").textContent()).includes("10 of 10")) throw new Error("Premium skin search did not filter the catalog correctly");
  await page.locator("#vgPremiumSearch").fill("");
  await page.locator("#vgPremiumCategoryFilter").selectOption("Tech");
  const techTags=await page.locator("#vgPremiumSkinGrid .vg-premium-tag").allTextContents();
  if(!techTags.length||techTags.some(tag=>!tag.startsWith("TECH"))) throw new Error("Premium skin category filter did not restrict results to Tech");
  await page.locator("#vgPremiumCategoryFilter").selectOption("all");
  console.log("Premium skin catalog search and category filtering passed without purchases");
  console.log("Creator hook generation and Skin Maker preset selection passed");

  await page.goto(base + "/python-lab.html",{waitUntil:"domcontentloaded"});
  await page.locator('[data-example="hello"]').click();
  if (!(await page.locator("#code").inputValue()).includes("Hello, V-Gaming")) throw new Error("Python example selection failed");
  console.log("Python Lab example interaction passed");

  const touchPage=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await touchPage.route("https://**.supabase.co/**",route=>route.abort());
  await touchPage.goto(base + "/",{waitUntil:"domcontentloaded"});
  await touchPage.locator("#vgMobileMenuButton").tap();
  if(await touchPage.locator("#vgMobileMenuButton").getAttribute("aria-expanded")!=="true") throw new Error("Touch navigation menu did not open");
  await touchPage.locator('#navLinks button[data-tab="tools"]').tap();
  if(await touchPage.locator("#tab-tools").getAttribute("aria-hidden")!=="false") throw new Error("Touch navigation did not open Tools");
  await touchPage.locator('#vgTaskbar button[data-tab="seeds"]').tap();
  if(await touchPage.locator("#tab-seeds").getAttribute("aria-hidden")!=="false"||await touchPage.locator('#vgTaskbar button[data-tab="seeds"]').getAttribute("aria-current")!=="page") throw new Error("Touch quick dock did not open Seeds");
  await touchPage.locator("#vgCoinLauncher").tap();
  if(!(await touchPage.locator("#vgCoinOverlay").getAttribute("class")).includes("vg-open")) throw new Error("Touch wallet launcher did not open");
  await touchPage.locator("#vgCoinClose").tap();
  if((await touchPage.locator("#vgCoinOverlay").getAttribute("class")).includes("vg-open")) throw new Error("Touch wallet close did not work");
  console.log("Real touch emulation passed for menu, dock and wallet controls");
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}