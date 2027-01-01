/* Five-section navigation and profile menu. Uses the site's existing tabs and pages. */
(function(){
  const $=id=>document.getElementById(id);
  const tab=(name,target)=>()=>{
    if(window.switchTab(name)===false)return;
    if(target)setTimeout(()=>document.querySelector(target)?.scrollIntoView({behavior:'smooth',block:'center'}),350);
  };
  const page=url=>()=>{location.href=url};
  const sections={
    home:['Home',[]],
    play:['Play',[['Arcade',tab('arcade'),'arcade'],['Drive',page('./v-gaming-drive-render.html')],['Quiz',tab('quiz'),'quiz'],['Challenges',tab('challenges'),'challenges'],['Boss Raid',tab('boss-fight'),'boss-fight'],['Leaderboard',tab('leaderboard'),'leaderboard']]],
    friends:['Friends',[['Friends Hub',page('./friends.html')],['Chat',page('./friends.html')],['Calls',page('./friends.html#calls')],['LFG',page('./friends.html#lfg')],['Community',tab('community'),'community'],['1v1 & Gamer Tag',tab('friends'),'friends']]],
    create:['Create',[['Creator Studio',page('./creator-tools/')],['Skin Maker',page('./minecraft-skin-maker/')],['Python Lab',page('./python-lab.html')]]],
    minecraft:['Minecraft',[['Seed Vault',tab('seeds'),'seeds'],['Calculators',tab('tools','#tab-tools .vg-tool-card'),'tools'],['Redstone Lab',tab('tools','#vgRedGrid')],['Guides',tab('community','#mobSearch')]]]
  };
  const sectionOf={home:'home',arcade:'play',quiz:'play',challenges:'play','boss-fight':'play',leaderboard:'play',friends:'friends',community:'friends',youtube:'create',shorts:'create',seeds:'minecraft',tools:'minecraft'};
  function button(label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',action);return b}
  function init(){
    const row=document.querySelector('body>header>div');if(!row||$('vgpNav'))return;
    const nav=document.createElement('nav');nav.id='vgpNav';nav.setAttribute('aria-label','Main sections');
    const sub=document.createElement('div');sub.id='vgpSub';sub.hidden=true;
    let current='home';
    function show(key,activeTab){
      current=key;
      nav.querySelectorAll('button').forEach(b=>b.dataset.section===key?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
      const items=key&&sections[key]?sections[key][1]:[];
      sub.replaceChildren(...items.map(([label,action,t])=>{const b=button(label,action);if(t&&t===activeTab)b.setAttribute('aria-current','page');return b}));
      sub.hidden=!items.length;
    }
    Object.entries(sections).forEach(([key,[label]])=>{
      const first={home:'home',play:'arcade',friends:'community',create:null,minecraft:'seeds'}[key];
      const b=button(label,()=>{if(first)window.switchTab(first);else{show(key);window.scrollTo({top:0})}});
      b.dataset.section=key;nav.appendChild(b);
    });

    const profile=document.createElement('div');profile.id='vgpProfile';
    const me=button('👤',e=>{e.stopPropagation();draw();menu.hidden=!menu.hidden;me.setAttribute('aria-expanded',String(!menu.hidden))});
    me.id='vgpMe';me.setAttribute('aria-label','Profile menu');me.setAttribute('aria-expanded','false');
    const menu=document.createElement('div');menu.id='vgpMenu';menu.hidden=true;
    const click=id=>()=>$(id)?.click();
    function draw(){
      const name=document.createElement('p');name.textContent=$('displayUserTag')?.textContent||'Player';
      const items=[['👤 Profile',tab('settings')],['🪙 V-Coins & Wallet',click('vgCoinLauncher')],['💠 V-Core & Rewards',click('vgEliteBtn')],['⚙️ Settings',tab('settings')],['🎵 Music',()=>window.vgToggleMusicPanel?.()],['❓ Quick tour',()=>window.openVgTutorial?.()]];
      if($('adminNavBtn'))items.push(['♜ Admin',click('adminNavBtn')]);
      items.push(window.vgAuthUser?['↪ Log out',()=>window.signOut?.()]:['🔑 Log in',()=>window.openLogin?.()]);
      menu.replaceChildren(name,...items.map(([label,action])=>button(label,e=>{e.stopPropagation();menu.hidden=true;action()})));
    }
    document.addEventListener('click',e=>{if(!profile.contains(e.target))menu.hidden=true});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.hidden=true});
    profile.append(me,menu);
    row.append(nav,profile);
    row.parentElement.appendChild(sub);

    const original=window.switchTab;
    window.switchTab=function(name){
      const result=original.apply(this,arguments);
      if(result!==false){const t=window.vgActiveTab||name;show(sectionOf[t]||null,t)}
      return result;
    };
    show('home');
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
