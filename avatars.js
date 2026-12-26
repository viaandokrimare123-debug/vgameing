/* V-GAMEING profile pictures: defaults, gallery, upload + crop, live sync. */
(function(){
'use strict';
const palettes=[
 {name:'Violet Pulse',a:'#a855f7',b:'#ec4899',c:'#2e1065'},
 {name:'Arctic Blue',a:'#38bdf8',b:'#818cf8',c:'#172554'},
 {name:'Emerald Core',a:'#34d399',b:'#a3e635',c:'#064e3b'},
 {name:'Solar Flare',a:'#fb923c',b:'#facc15',c:'#7c2d12'}
];
const types=[
 {name:'Nova Sentinel',kind:'cyber',shape:0},{name:'Phantom Visor',kind:'stealth',shape:1},
 {name:'Orbit Ranger',kind:'cosmic',shape:2},{name:'Neon Ronin',kind:'cyber',shape:3},
 {name:'Ghost Circuit',kind:'stealth',shape:4},{name:'Stellar Pilot',kind:'cosmic',shape:5}
];
const avatars=types.flatMap((t,i)=>palettes.map((p,j)=>({id:i*4+j,name:t.name,kind:t.kind,shape:t.shape,palette:p})));
let selected=0,filter='all';
function svgFor(item){
 const p=item.palette, s=item.shape;
 const heads=[
  '<path d="M80 42C48 42 31 65 35 101L42 145Q80 176 118 145L125 101C129 65 112 42 80 42Z" fill="url(#metal)" stroke="#ffffff" stroke-opacity=".5" stroke-width="2"/><path d="M39 91Q80 65 121 91L113 119Q80 137 47 119Z" fill="#090812" stroke="url(#glow)" stroke-width="4"/><path d="M52 104L108 104" stroke="url(#glow)" stroke-width="5" stroke-linecap="round"/>',
  '<path d="M80 34L124 62L119 128Q80 169 41 128L36 62Z" fill="url(#metal)" stroke="#ffffff" stroke-opacity=".45" stroke-width="2"/><path d="M45 87Q80 65 115 87L108 116Q80 133 52 116Z" fill="#080711" stroke="url(#glow)" stroke-width="4"/><path d="M57 99L103 99" stroke="url(#glow)" stroke-width="5" stroke-linecap="round"/>',
  '<circle cx="80" cy="91" r="48" fill="url(#metal)" stroke="#ffffff" stroke-opacity=".45" stroke-width="2"/><path d="M35 88Q80 58 125 88L115 116Q80 136 45 116Z" fill="#080711" stroke="url(#glow)" stroke-width="4"/><path d="M55 99Q80 91 105 99" stroke="url(#glow)" stroke-width="5" stroke-linecap="round"/>',
  '<path d="M80 32L126 77L113 139L80 159L47 139L34 77Z" fill="url(#metal)" stroke="#ffffff" stroke-opacity=".45" stroke-width="2"/><path d="M43 90L117 90L108 119L80 131L52 119Z" fill="#080711" stroke="url(#glow)" stroke-width="4"/><path d="M58 101L102 101" stroke="url(#glow)" stroke-width="5" stroke-linecap="round"/>',
  '<path d="M80 37Q126 37 127 91L115 143Q80 163 45 143L33 91Q34 37 80 37Z" fill="url(#metal)" stroke="#ffffff" stroke-opacity=".45" stroke-width="2"/><path d="M39 87Q80 72 121 87L111 117Q80 131 49 117Z" fill="#080711" stroke="url(#glow)" stroke-width="4"/><path d="M57 100L103 100" stroke="url(#glow)" stroke-width="5" stroke-linecap="round"/>',
  '<circle cx="80" cy="88" r="47" fill="url(#metal)" stroke="#ffffff" stroke-opacity=".45" stroke-width="2"/><path d="M42 83Q80 61 118 83L111 112Q80 132 49 112Z" fill="#080711" stroke="url(#glow)" stroke-width="4"/><path d="M57 96L103 96" stroke="url(#glow)" stroke-width="5" stroke-linecap="round"/>'
 ];
 const shoulders='<path d="M20 174Q25 137 55 132L80 151L105 132Q135 137 140 174V190H20Z" fill="url(#armor)" stroke="#ffffff" stroke-opacity=".32" stroke-width="2"/><path d="M55 146L80 164L105 146" fill="none" stroke="url(#glow)" stroke-width="4" stroke-linecap="round"/>';
 const extra=s%2===0?'<path d="M24 72L11 54L16 94L34 103M136 72L149 54L144 94L126 103" fill="none" stroke="url(#glow)" stroke-width="5" stroke-linecap="round"/>':'<path d="M47 44L35 20L65 34M113 44L125 20L95 34" fill="none" stroke="url(#glow)" stroke-width="5" stroke-linecap="round"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+p.c+'"/><stop offset="1" stop-color="#090711"/></linearGradient><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f5eaff"/><stop offset=".28" stop-color="'+p.a+'"/><stop offset="1" stop-color="#171020"/></linearGradient><linearGradient id="armor" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+p.a+'"/><stop offset="1" stop-color="'+p.c+'"/></linearGradient><linearGradient id="glow"><stop stop-color="'+p.a+'"/><stop offset="1" stop-color="'+p.b+'"/></linearGradient><radialGradient id="halo"><stop stop-color="'+p.a+'" stop-opacity=".45"/><stop offset="1" stop-color="'+p.a+'" stop-opacity="0"/></radialGradient></defs><rect width="160" height="200" rx="25" fill="url(#bg)"/><circle cx="80" cy="89" r="72" fill="url(#halo)"/><circle cx="80" cy="89" r="64" fill="none" stroke="'+p.a+'" stroke-opacity=".42" stroke-width="1.5"/><circle cx="80" cy="89" r="57" fill="none" stroke="#ffffff" stroke-opacity=".14" stroke-dasharray="3 7"/>'+extra+shoulders+heads[s]+'<path d="M25 183H135" stroke="url(#glow)" stroke-width="2" stroke-linecap="round" opacity=".8"/></svg>';
}

var BUCKET='vg-avatars',ready=null,client=null,me=null,cache=new Map(),pending=new Set(),timer=null;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function presetSrc(i){return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgFor(avatars[i]).replace('viewBox="0 0 160 200"','viewBox="0 10 160 160" width="160" height="160"'))}
function fallbackIndex(id){var h=0,s=String(id||'');for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h%avatars.length}
function srcFor(id){var v=cache.get(id),m=/^preset:(\d+)$/.exec(v||'');if(m&&avatars[+m[1]])return presetSrc(+m[1]);if(v&&v.indexOf('/storage/v1/object/public/'+BUCKET+'/')>0)return v;return presetSrc(fallbackIndex(id))}
function paint(el){
 var id=el.getAttribute('data-vg-avatar'),src=id?srcFor(id):presetSrc(0),img=el.firstElementChild;
 if(!img||img.tagName!=='IMG'){el.textContent='';img=document.createElement('img');img.loading='lazy';img.decoding='async';img.alt='';img.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block';img.onerror=function(){img.onerror=null;img.src=presetSrc(fallbackIndex(id))};el.appendChild(img)}
 if(img.getAttribute('src')!==src)img.src=src;
}
function paintAll(){document.querySelectorAll('[data-vg-avatar]').forEach(paint)}
function want(id){if(id&&!cache.has(id)){pending.add(id);clearTimeout(timer);timer=setTimeout(load,60)}}
async function load(ids){
 if(!client||!me)return;
 var list=Array.isArray(ids)?ids:Array.from(pending);pending.clear();
 for(var i=0;i<list.length;i+=100){
  var r=await client.from('vg_profiles').select('user_id,avatar_url').in('user_id',list.slice(i,i+100));
  if(!r.error)(r.data||[]).forEach(function(p){cache.set(p.user_id,p.avatar_url)});
 }
 paintAll();
}
function scan(){document.querySelectorAll('[data-vg-avatar]').forEach(function(el){want(el.getAttribute('data-vg-avatar'));paint(el)})}
function html(id,name,size){size=size||40;return '<span class="vg-av" data-vg-avatar="'+esc(id)+'" role="img" aria-label="'+esc(name||'Player')+' profile picture" style="display:inline-block;flex:0 0 '+size+'px;width:'+size+'px;height:'+size+'px;border-radius:28%;overflow:hidden;vertical-align:middle"></span>'}
function set(el,id){el.setAttribute('data-vg-avatar',id||'');want(id);paint(el)}
async function setUser(user){
 var id=user?user.id:null;if(id===me)return;me=id;cache.clear();
 if(!me)return;
 scan();
 var r=await client.from('vg_profiles').select('avatar_url').eq('user_id',me).maybeSingle();
 if(r.error||!r.data)return;
 cache.set(me,r.data.avatar_url);
 /* keep the choice made in the old device-only Avatar Vault */
 if(!r.data.avatar_url){var old=null;try{if(!localStorage.getItem('vg-avatar-migrated-'+me))old=localStorage.getItem('vg-friends-avatar-v1');localStorage.setItem('vg-avatar-migrated-'+me,'1')}catch(e){}if(old!==null&&avatars[+old])await save('preset:'+(+old)).catch(console.warn)}
 paintAll();
}
function init(c){
 if(client||!c)return ready;client=c;
 ready=client.auth.getSession().then(function(r){return setUser(r.data&&r.data.session&&r.data.session.user)});
 client.auth.onAuthStateChange(function(e,s){setTimeout(function(){setUser(s&&s.user)},0)});
 client.channel('vg-avatar-changes').on('postgres_changes',{event:'UPDATE',schema:'public',table:'vg_profiles'},function(p){cache.set(p.new.user_id,p.new.avatar_url);paintAll()}).subscribe();
 setInterval(function(){if(me&&!document.hidden&&cache.size)load(Array.from(cache.keys()))},60000);
 return ready;
}
async function save(value){
 var r=await client.from('vg_profiles').update({avatar_url:value,updated_at:new Date().toISOString()}).eq('user_id',me).select('user_id').maybeSingle();
 if(r.error)throw r.error;
 if(!r.data)throw new Error('Create your Gamer Tag first.');
 cache.set(me,value);paintAll();
}
async function removeOldFiles(keep){
 var l=await client.storage.from(BUCKET).list(me);if(l.error)return;
 var paths=(l.data||[]).map(function(f){return me+'/'+f.name}).filter(function(p){return p!==keep});
 if(paths.length)await client.storage.from(BUCKET).remove(paths);
}
async function upload(blob){
 var ext=blob.type==='image/webp'?'webp':blob.type==='image/jpeg'?'jpg':'png';
 var path=me+'/'+Date.now()+'.'+ext;
 var up=await client.storage.from(BUCKET).upload(path,blob,{contentType:blob.type,cacheControl:'31536000'});
 if(up.error)throw up.error;
 try{await save(client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl)}catch(e){await client.storage.from(BUCKET).remove([path]);throw e}
 await removeOldFiles(path).catch(console.warn);
}
function checkFile(f){
 if(!f)return 'Choose an image.';
 if(['image/jpeg','image/png','image/webp'].indexOf(f.type)<0)return 'Only JPG, PNG or WEBP images are allowed.';
 if(f.size>5*1024*1024)return 'The image must be 5 MB or smaller.';
 return '';
}
function isUpload(v){return !!v&&v.indexOf('/storage/v1/object/public/'+BUCKET+'/')>0}
function openViewer(id){
 if(!client||!me||id===me||!isUpload(cache.get(id))||document.getElementById('vgAvViewer'))return;
 var url=cache.get(id),d=document.createElement('div');d.id='vgAvViewer';
 d.style.cssText='position:fixed;inset:0;z-index:2100;background:#02040be6;display:flex;align-items:center;justify-content:center;padding:14px;font-family:system-ui,sans-serif';
 var btn='border:1px solid #ff7390;background:#182236;color:#fff;border-radius:10px;padding:10px 13px;font-weight:800;font-size:12px;cursor:pointer;margin:6px';
 d.innerHTML='<div role="dialog" aria-modal="true" aria-label="Profile picture" style="background:#0c1220;color:#edf5ff;border:1px solid #00f3ff66;border-radius:20px;padding:18px;text-align:center;max-width:320px"><img alt="" src="'+esc(url)+'" style="width:100%;border-radius:18px;display:block"><button type="button" data-a="report" style="'+btn+'">🚩 REPORT PICTURE</button><button type="button" data-a="close" style="'+btn+';border-color:#35445b">CLOSE</button><div data-a="status" role="status" aria-live="polite" style="font-size:12px"></div></div>';
 document.body.appendChild(d);
 d.addEventListener('click',async function(e){
  var b=e.target.closest('button');
  if(e.target===d||(b&&b.dataset.a==='close')){d.remove();return}
  if(!b||b.dataset.a!=='report')return;
  if(!confirm('Report this picture as unsafe or inappropriate?'))return;
  b.disabled=true;
  var r=await client.from('vg_avatar_reports').insert({reported_user_id:id,reporter_id:me,avatar_url:url});
  var ok=!r.error||r.error.code==='23505';b.disabled=ok;
  d.querySelector('[data-a=status]').textContent=ok?'✓ Reported. An admin will review it.':'Could not report: '+r.error.message;
 });
}
async function adminReports(box){
 var a=await client.rpc('vg_is_daily_mission_admin');if(a.error||a.data!==true)return;
 var r=await client.from('vg_avatar_reports').select('id,reported_user_id,avatar_url').eq('status','open').order('created_at').limit(50);
 if(r.error){box.textContent='Could not load reports: '+r.error.message;return}
 var seen={},rows=(r.data||[]).filter(function(x){if(seen[x.avatar_url])return false;return seen[x.avatar_url]=true});
 box.innerHTML='<div style="margin:16px 0 8px;font-size:11px;letter-spacing:.12em;color:#ff9db1">ADMIN: PICTURE REPORTS ('+rows.length+')</div>'+(rows.length?rows.map(function(x){return '<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><img alt="Reported picture" src="'+esc(x.avatar_url)+'" style="width:64px;height:64px;border-radius:10px"><button type="button" data-report="'+x.id+'" data-remove="1" data-url="'+esc(x.avatar_url)+'">REMOVE</button><button type="button" data-report="'+x.id+'">KEEP</button></div>'}).join(''):'<div style="font-size:12px">No open reports.</div>');
}
async function resolveReport(b,box){
 var remove=b.dataset.remove==='1';
 if(remove&&!confirm('Remove this picture for everyone?'))return;
 b.disabled=true;
 var r=await client.rpc('vg_admin_resolve_avatar_report',{report_id:b.dataset.report,remove_picture:remove});
 if(r.error){alert(r.error.message);b.disabled=false;return}
 if(remove){var path=b.dataset.url.split('/public/'+BUCKET+'/')[1];var del=await client.storage.from(BUCKET).remove([path]);if(del.error)alert('Picture hidden, but the file was not deleted: '+del.error.message);load(Array.from(cache.keys()))}
 adminReports(box);
}
function openEditor(){
 if(!client||!me){alert('Sign in first to change your profile picture.');return}
 if(document.getElementById('vgAvEditor'))return;
 var d=document.createElement('div');d.id='vgAvEditor';
 d.style.cssText='position:fixed;inset:0;z-index:2000;background:#02040be6;display:flex;align-items:center;justify-content:center;padding:14px;font-family:system-ui,sans-serif';
 var btn='border:1px solid #00f3ff66;background:#182236;color:#fff;border-radius:10px;padding:10px 13px;font-weight:800;font-size:12px;cursor:pointer';
 d.innerHTML='<div role="dialog" aria-modal="true" aria-label="Edit profile picture" style="width:min(440px,100%);max-height:92vh;overflow:auto;background:#0c1220;color:#edf5ff;border:1px solid #00f3ff66;border-radius:20px;padding:18px;text-align:center">'+
 '<div style="display:flex;justify-content:space-between;align-items:center"><b>Profile picture</b><button type="button" data-a="close" aria-label="Close" style="'+btn+'">✕</button></div>'+
 '<div style="margin:12px 0">'+html(me,'Your',96)+'</div>'+
 '<label style="'+btn+';display:inline-block">📁 UPLOAD IMAGE<input type="file" accept="image/jpeg,image/png,image/webp" hidden></label>'+
 '<div data-a="crop" hidden><canvas width="256" height="256" style="margin:12px auto;display:block;width:256px;height:256px;border-radius:18px;background:#05080f;touch-action:none;cursor:grab"></canvas><label style="font-size:11px">ZOOM <input type="range" min="1" max="4" step="0.01" value="1" style="vertical-align:middle"></label><div style="font-size:11px;color:#8b9ab0;margin:6px">Drag the picture to reposition it.</div><button type="button" data-a="save" style="'+btn+';background:#00a9c2">SAVE PICTURE</button></div>'+
 '<div style="margin:16px 0 8px;font-size:11px;letter-spacing:.12em;color:#8b9ab0">AVATAR GALLERY</div><div data-a="gallery" style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px">'+avatars.map(function(a,i){return '<button type="button" data-preset="'+i+'" aria-label="'+esc(a.name+' '+a.palette.name)+'" style="padding:0;border:1px solid #2c3b50;border-radius:10px;overflow:hidden;background:none;cursor:pointer;aspect-ratio:1"><img loading="lazy" alt="" src="'+presetSrc(i)+'" style="width:100%;display:block"></button>'}).join('')+'</div>'+
 '<button type="button" data-a="remove" style="'+btn+';margin-top:14px;border-color:#ff7390">REMOVE PICTURE</button><div data-a="status" role="status" aria-live="polite" style="font-size:12px;margin-top:10px;min-height:16px"></div><div data-a="admin"></div></div>';
 document.body.appendChild(d);
 var q=function(s){return d.querySelector(s)},canvas=q('canvas'),ctx=canvas.getContext('2d'),range=q('input[type=range]'),image=null,x=0,y=0,drag=null,busy=false;
 function status(m){q('[data-a=status]').textContent=m}
 function draw(){
  if(!image)return;
  var s=Math.max(256/image.naturalWidth,256/image.naturalHeight)*Number(range.value),w=image.naturalWidth*s,h=image.naturalHeight*s;
  x=Math.min(0,Math.max(256-w,x));y=Math.min(0,Math.max(256-h,y));
  ctx.clearRect(0,0,256,256);ctx.drawImage(image,x,y,w,h);
 }
 var zoom=1;
 range.addEventListener('input',function(){var z=Number(range.value),k=z/zoom;x=128-(128-x)*k;y=128-(128-y)*k;zoom=z;draw()});
 canvas.addEventListener('pointerdown',function(e){drag={x:e.clientX-x,y:e.clientY-y};canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',function(e){if(drag){x=e.clientX-drag.x;y=e.clientY-drag.y;draw()}});
 canvas.addEventListener('pointerup',function(){drag=null});canvas.addEventListener('pointercancel',function(){drag=null});
 q('input[type=file]').addEventListener('change',function(e){
  var f=e.target.files[0],bad=checkFile(f);e.target.value='';if(bad){status(bad);return}
  var url=URL.createObjectURL(f),i=new Image();
  i.onload=function(){URL.revokeObjectURL(url);image=i;range.value=1;zoom=1;var s=Math.max(256/i.naturalWidth,256/i.naturalHeight);x=(256-i.naturalWidth*s)/2;y=(256-i.naturalHeight*s)/2;q('[data-a=crop]').hidden=false;draw();status('')};
  i.onerror=function(){URL.revokeObjectURL(url);status('That file is not a readable image.')};
  i.src=url;
 });
 async function run(task,done){if(busy)return;busy=true;status('Saving…');try{await task();status(done)}catch(e){status('Could not save: '+(e.message||'unknown error'))}finally{busy=false}}
 d.addEventListener('click',function(e){
  if(e.target===d){d.remove();return}
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.report){resolveReport(b,q('[data-a=admin]'));return}
  if(b.dataset.a==='close')d.remove();
  else if(b.dataset.preset)run(async function(){await save('preset:'+b.dataset.preset);await removeOldFiles()},'✓ Avatar updated.');
  else if(b.dataset.a==='remove')run(async function(){await save(null);await removeOldFiles();try{localStorage.removeItem('vg-friends-avatar-v1')}catch(e){}},'✓ Picture removed.');
  else if(b.dataset.a==='save')run(function(){return new Promise(function(ok,fail){canvas.toBlob(function(blob){if(!blob){fail(new Error('Could not process the image.'));return}upload(blob).then(ok,fail)},'image/webp',0.85)})},'✓ Profile picture saved.');
 });
 scan();
 adminReports(q('[data-a=admin]')).catch(console.warn);
}
new MutationObserver(function(m){if(m.some(function(r){return r.addedNodes.length}))  document.querySelectorAll('[data-vg-avatar]:empty').forEach(function(el){want(el.getAttribute('data-vg-avatar'));paint(el)})}).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('click',function(e){if(e.target.closest('[data-vg-avatar-edit]'))openEditor();var av=e.target.closest('[data-vg-avatar]');if(av&&!av.closest('#vgAvEditor,button'))openViewer(av.getAttribute('data-vg-avatar'))});
window.VGAvatar={init:init,html:html,set:set,open:openEditor,view:openViewer,save:save,checkFile:checkFile};
var tries=0,wait=setInterval(function(){if(window.vgSupabase)init(window.vgSupabase);if(client||++tries>100)clearInterval(wait)},200);
})();
