/* V-GAMEING profile pictures: circular avatars, gallery, upload + live preview/crop, inline editor, report modal, live sync. */
(function(){
'use strict';
const SUPABASE_ORIGIN='https://xtmjivldcwyajgyhmygk.supabase.co';
const BUCKET='vg-avatars';
const MAX_SOURCE_BYTES=5*1024*1024;
const MAX_UPLOAD_BYTES=1048576; // Matches Supabase bucket file_size_limit (1 MB)
const UPLOAD_URL_RE=new RegExp('^https://xtmjivldcwyajgyhmygk\\.supabase\\.co/storage/v1/object/public/vg-avatars/[0-9a-f-]{36}/\\d+\\.(webp|jpg|png)$','i');
const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

function injectStyles(){
 if(document.getElementById('vg-avatar-styles'))return;
 var st=document.createElement('style');
 st.id='vg-avatar-styles';
 st.textContent=[
  '.vg-av{display:inline-flex;align-items:center;justify-content:center;border-radius:50%!important;overflow:hidden;vertical-align:middle;background:#161b26;border:1px solid rgba(245,158,11,.35);flex-shrink:0;position:relative}',
  '.vg-av>img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}',
  '.vg-av[data-vg-avatar-clickable="1"]{cursor:pointer;transition:transform .16s ease,border-color .16s ease,box-shadow .16s ease}',
  '.vg-av[data-vg-avatar-clickable="1"]:hover{transform:scale(1.06);border-color:#fbbf24;box-shadow:0 0 0 3px rgba(245,158,11,.20)}',
  '.vg-av-btn{border:1px solid rgba(245,158,11,.38);background:rgba(245,158,11,.13);color:#fbbf24;border-radius:10px;padding:9px 13px;font:800 11px/1.1 Inter,system-ui,sans-serif;letter-spacing:.04em;cursor:pointer;transition:background .15s,color .15s,border-color .15s}',
  '.vg-av-btn:hover:not(:disabled){background:#f59e0b;color:#0b0d12;border-color:#f59e0b}',
  '.vg-av-btn:disabled{opacity:.5;cursor:not-allowed}',
  '.vg-av-btn-primary{background:#f59e0b;color:#0b0d12;border-color:#f59e0b;font-weight:900}',
  '.vg-av-btn-primary:hover:not(:disabled){background:#fbbf24;border-color:#fbbf24;color:#0b0d12}',
  '.vg-av-btn-ghost{background:#161b26;color:#d2dae5;border-color:rgba(255,255,255,.16)}',
  '.vg-av-btn-ghost:hover:not(:disabled){background:rgba(245,158,11,.13);color:#fbbf24;border-color:rgba(245,158,11,.38)}',
  '.vg-av-btn-danger{background:rgba(220,38,38,.12);color:#fca5a5;border-color:rgba(239,68,68,.40)}',
  '.vg-av-btn-danger:hover:not(:disabled){background:#dc2626;color:#fff;border-color:#ef4444}',
  '.vg-av-report-pill{display:inline-flex;align-items:center;gap:4px;border:1px solid rgba(239,68,68,.38);background:rgba(220,38,38,.10);color:#fca5a5;border-radius:8px;padding:5px 8px;font:800 10px/1 Inter,system-ui,sans-serif;cursor:pointer;transition:background .15s,color .15s}',
  '.vg-av-report-pill:hover{background:#dc2626;color:#fff}',
  '.vg-av-overlay{position:fixed;inset:0;z-index:2147483500;background:rgba(9,11,16,.86);backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:Inter,system-ui,sans-serif}',
  '.vg-av-dialog{width:min(460px,100%);max-height:92vh;overflow:auto;background:#11151d;color:#f4f6f9;border:1px solid rgba(255,255,255,.14);border-radius:20px;padding:20px;box-shadow:0 28px 72px rgba(0,0,0,.62)}',
  '.vg-av-head{display:flex;justify-content:space-between;align-items:center;gap:10px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,.10);margin-bottom:14px}',
  '.vg-av-head b{font-size:15px;font-weight:900;color:#f4f6f9}',
  '.vg-av-inline{display:flex;flex-direction:column;gap:12px;padding:14px;border-radius:14px;background:#090b10;border:1px solid rgba(255,255,255,.10)}',
  '.vg-av-inline-top{display:flex;align-items:center;gap:14px;flex-wrap:wrap}',
  '.vg-av-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:center}',
  '.vg-av-inline .vg-av-actions{justify-content:flex-start}',
  '.vg-av-crop-box{margin-top:8px;padding:14px;border-radius:14px;background:#161b26;border:1px solid rgba(245,158,11,.35);text-align:center}',
  '.vg-av-crop-canvas{display:block;width:220px;height:220px;max-width:100%;margin:8px auto 12px;border-radius:50%;background:#090b10;border:2px solid #f59e0b;box-shadow:0 0 0 4px rgba(245,158,11,.15),0 14px 32px rgba(0,0,0,.45);touch-action:none;cursor:grab}',
  '.vg-av-crop-canvas:active{cursor:grabbing}',
  '.vg-av-gallery{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px;margin-top:8px}',
  '.vg-av-preset{padding:0;border:1px solid rgba(255,255,255,.12);border-radius:50%;overflow:hidden;background:#090b10;cursor:pointer;aspect-ratio:1;transition:transform .14s,border-color .14s}',
  '.vg-av-preset:hover{transform:scale(1.06);border-color:#fbbf24}',
  '.vg-av-preset.is-active{border:2px solid #f59e0b;box-shadow:0 0 0 3px rgba(245,158,11,.22)}',
  '.vg-av-preset img{width:100%;height:100%;object-fit:cover;display:block;border-radius:50%}',
  '.vg-av-status{font-size:12px;color:#d2dae5;min-height:18px;line-height:1.45}',
  '.vg-av-status.is-error{color:#fca5a5}',
  '.vg-av-status.is-ok{color:#fbbf24}',
  '.vg-av-meta{font-size:11px;color:#a3adbd;line-height:1.5}',
  '.vg-av-confirm{margin-top:10px;padding:11px 12px;border-radius:12px;background:rgba(220,38,38,.10);border:1px solid rgba(239,68,68,.38);display:flex;flex-direction:column;gap:8px}',
  '.vg-av-confirm p{margin:0;font-size:12px;color:#f4f6f9;line-height:1.45}',
  '.vg-av-range{width:min(220px,100%);accent-color:#f59e0b;vertical-align:middle}',
  '@media(max-width:460px){.vg-av-gallery{grid-template-columns:repeat(4,minmax(0,1fr))}}'
 ].join('\n');
 document.head.appendChild(st);
}

var ready=null,client=null,me=null,cache=new Map(),pending=new Set(),timer=null,realtimeChannel=null,listeners=new Set();

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function presetSrc(i){
 var item=avatars[i]||avatars[0];
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgFor(item).replace('viewBox="0 0 160 200"','viewBox="0 10 160 160" width="160" height="160"'));
}
function fallbackIndex(id){
 var h=0,s=String(id||'');
 for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;
 return h%avatars.length;
}
function isSafeUploadUrl(v){
 return typeof v==='string'&&UPLOAD_URL_RE.test(v);
}
function isUploadValue(v){
 return isSafeUploadUrl(v);
}
function isUploadForUser(id){
 return !!(id&&isSafeUploadUrl(cache.get(id)));
}
function getUrl(id){
 return id?srcFor(id):presetSrc(0);
}
function srcFor(id){
 var v=cache.get(id);
 var m=/^preset:([0-9]|1[0-9]|2[0-3])$/.exec(v||'');
 if(m&&avatars[+m[1]])return presetSrc(+m[1]);
 if(isSafeUploadUrl(v))return v;
 return presetSrc(fallbackIndex(id));
}
function notify(userId){
 listeners.forEach(function(fn){try{fn(userId,userId?cache.get(userId):null)}catch(e){console.warn(e)}});
 try{window.dispatchEvent(new CustomEvent('vg-avatar-updated',{detail:{userId:userId,url:userId?cache.get(userId):null}}))}catch(e){}
}
function onChange(fn){
 if(typeof fn==='function')listeners.add(fn);
 return function(){listeners.delete(fn)};
}
function paint(el){
 if(!el)return;
 var id=el.getAttribute('data-vg-avatar')||'';
 var src=id?srcFor(id):presetSrc(0);
 var img=el.firstElementChild;
 if(!img||img.tagName!=='IMG'){
  el.textContent='';
  img=document.createElement('img');
  img.loading='lazy';
  img.decoding='async';
  img.alt=el.getAttribute('aria-label')||'Profile picture';
  img.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:50%;display:block';
  img.onerror=function(){img.onerror=null;img.src=presetSrc(fallbackIndex(id))};
  el.appendChild(img);
 }
 if(img.getAttribute('src')!==src)img.src=src;
 if(id&&me&&id!==me&&isUploadForUser(id)&&!el.closest('#vgAvEditor,#vgAvViewer,button')){
  el.setAttribute('data-vg-avatar-clickable','1');
  el.title='View or report profile picture';
 }else{
  el.removeAttribute('data-vg-avatar-clickable');
  if(!el.getAttribute('data-vg-avatar-keep-title'))el.removeAttribute('title');
 }
}
function paintAll(){
 document.querySelectorAll('[data-vg-avatar]').forEach(paint);
}
function want(id){
 if(!id||!UUID_RE.test(id))return;
 if(!cache.has(id)){pending.add(id);clearTimeout(timer);timer=setTimeout(load,60)}
}
async function load(ids){
 if(!client||!me)return;
 var list=Array.isArray(ids)?ids:Array.from(pending);
 list=list.filter(function(x){return x&&UUID_RE.test(x)});
 pending.clear();
 if(!list.length)return;
 var unique=Array.from(new Set(list));
 for(var i=0;i<unique.length;i+=100){
  var r=await client.from('vg_profiles').select('user_id,avatar_url').in('user_id',unique.slice(i,i+100));
  if(!r.error)(r.data||[]).forEach(function(p){cache.set(p.user_id,p.avatar_url)});
 }
 paintAll();
 unique.forEach(notify);
}
function scan(){
 document.querySelectorAll('[data-vg-avatar]').forEach(function(el){
  want(el.getAttribute('data-vg-avatar'));
  paint(el);
 });
}
function html(id,name,size){
 size=size||40;
 return '<span class="vg-av" data-vg-avatar="'+esc(id||'')+'" role="img" aria-label="'+esc(name||'Player')+' profile picture" style="display:inline-flex;flex:0 0 '+size+'px;width:'+size+'px;height:'+size+'px;border-radius:50%;overflow:hidden;vertical-align:middle"></span>';
}
function set(el,id,name){
 if(!el)return;
 el.setAttribute('data-vg-avatar',id||'');
 if(name)el.setAttribute('aria-label',String(name)+' profile picture');
 el.classList.add('vg-av');
 el.style.borderRadius='50%';
 want(id);
 paint(el);
}
async function setUser(user){
 var id=(user&&!user.is_anonymous&&UUID_RE.test(user.id))?user.id:null;
 if(id===me){if(id)scan();return}
 me=id;
 cache.clear();
 pending.clear();
 if(!me){paintAll();notify(null);return}
 scan();
 var r=await client.from('vg_profiles').select('avatar_url').eq('user_id',me).maybeSingle();
 if(!r.error&&r.data){
  cache.set(me,r.data.avatar_url);
  if(!r.data.avatar_url){
   var old=null;
   try{
    if(!localStorage.getItem('vg-avatar-migrated-'+me))old=localStorage.getItem('vg-friends-avatar-v1');
    localStorage.setItem('vg-avatar-migrated-'+me,'1');
   }catch(e){}
   if(old!==null&&avatars[+old])await save('preset:'+(+old)).catch(function(err){console.warn(err)});
  }
 }
 paintAll();
 notify(me);
}
function init(c){
 injectStyles();
 if(client||!c)return ready;
 client=c;
 ready=client.auth.getSession().then(function(r){
  return setUser(r.data&&r.data.session&&r.data.session.user);
 }).catch(function(err){console.warn('Avatar init failed:',err)});
 client.auth.onAuthStateChange(function(e,s){
  setTimeout(function(){setUser(s&&s.user)},0);
 });
 try{
  realtimeChannel=client.channel('vg-avatar-changes')
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'vg_profiles'},function(p){
    if(p&&p.new&&p.new.user_id){
     cache.set(p.new.user_id,p.new.avatar_url);
     paintAll();
     notify(p.new.user_id);
    }
   }).subscribe();
 }catch(e){console.warn('Avatar realtime skipped:',e)}
 setInterval(function(){if(me&&!document.hidden&&cache.size)load(Array.from(cache.keys()))},60000);
 return ready;
}
async function save(value){
 if(!client||!me)throw new Error('Sign in first to save your profile picture.');
 if(value!==null&&!/^preset:([0-9]|1[0-9]|2[0-3])$/.test(value)&&!isSafeUploadUrl(value)){
  throw new Error('Invalid profile picture value.');
 }
 var r=await client.from('vg_profiles')
  .update({avatar_url:value,updated_at:new Date().toISOString()})
  .eq('user_id',me)
  .select('user_id,avatar_url')
  .maybeSingle();
 if(r.error)throw r.error;
 if(!r.data)throw new Error('Create your Gamer Tag first, then save your picture.');
 cache.set(me,r.data.avatar_url);
 paintAll();
 notify(me);
 return r.data.avatar_url;
}
async function removeOldFiles(keep){
 if(!client||!me||!UUID_RE.test(me))return;
 var l=await client.storage.from(BUCKET).list(me);
 if(l.error)return;
 var paths=(l.data||[])
  .map(function(f){return me+'/'+f.name})
  .filter(function(p){return p!==keep});
 if(paths.length)await client.storage.from(BUCKET).remove(paths);
}
function checkFile(f){
 if(!f)return 'Choose an image file.';
 if(['image/jpeg','image/png','image/webp'].indexOf(f.type)<0)return 'Only JPG, PNG, or WEBP images are allowed.';
 if(f.size>MAX_SOURCE_BYTES)return 'The image must be 5 MB or smaller.';
 return '';
}
function canvasToUploadBlob(canvas){
 return new Promise(function(resolve,reject){
  var tryFormat=function(type,quality,fallback){
   canvas.toBlob(function(blob){
    if(blob&&blob.type===type&&blob.size<=MAX_UPLOAD_BYTES){resolve(blob);return}
    if(fallback){fallback();return}
    if(blob&&blob.size>MAX_UPLOAD_BYTES){reject(new Error('Image is still larger than 1 MB after compression. Try a simpler image.'));return}
    reject(new Error('Could not process the selected image.'));
   },type,quality);
  };
  tryFormat('image/webp',0.85,function(){
   tryFormat('image/jpeg',0.84,function(){
    tryFormat('image/png',undefined,null);
   });
  });
 });
}
async function upload(blob){
 if(!client||!me||!UUID_RE.test(me))throw new Error('Sign in first to upload a profile picture.');
 if(!blob||['image/webp','image/jpeg','image/png'].indexOf(blob.type)<0)throw new Error('Only JPG, PNG, or WEBP images are allowed.');
 if(blob.size>MAX_UPLOAD_BYTES)throw new Error('The processed image must be 1 MB or smaller.');
 var ext=blob.type==='image/webp'?'webp':blob.type==='image/jpeg'?'jpg':'png';
 var path=me+'/'+Date.now()+'.'+ext;
 var up=await client.storage.from(BUCKET).upload(path,blob,{contentType:blob.type,cacheControl:'31536000',upsert:false});
 if(up.error)throw up.error;
 var pub=client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
 if(!isSafeUploadUrl(pub)){
  await client.storage.from(BUCKET).remove([path]).catch(function(){});
  throw new Error('Generated image URL failed validation.');
 }
 try{
  await save(pub);
 }catch(e){
  await client.storage.from(BUCKET).remove([path]).catch(function(){});
  throw e;
 }
 await removeOldFiles(path).catch(function(err){console.warn(err)});
 return pub;
}

function setStatusEl(el,msg,kind){
 if(!el)return;
 el.textContent=msg||'';
 el.classList.remove('is-error','is-ok');
 if(kind==='error')el.classList.add('is-error');
 else if(kind==='ok')el.classList.add('is-ok');
}

function openViewer(id,displayName){
 injectStyles();
 if(!client||!me){return}
 if(!id||!UUID_RE.test(id))return;
 var url=cache.get(id);
 var uploaded=isSafeUploadUrl(url);
 var shownSrc=uploaded?url:srcFor(id);
 var isSelf=(id===me);
 if(document.getElementById('vgAvViewer'))document.getElementById('vgAvViewer').remove();
 var d=document.createElement('div');
 d.id='vgAvViewer';
 d.className='vg-av-overlay';
 var canReport=(!isSelf&&uploaded);
 d.innerHTML='<div class="vg-av-dialog" role="dialog" aria-modal="true" aria-label="Profile picture">'+
  '<div class="vg-av-head"><b>'+esc(displayName||'Player')+'</b><button type="button" data-a="close" class="vg-av-btn vg-av-btn-ghost" aria-label="Close">✕</button></div>'+
  '<div style="text-align:center">'+
   '<img alt="'+esc(displayName||'Player')+' profile picture" src="'+esc(shownSrc)+'" style="width:200px;height:200px;object-fit:cover;border-radius:50%;border:2px solid rgba(245,158,11,.45);display:block;margin:8px auto 14px;background:#090b10">'+
   '<div class="vg-av-meta" style="margin-bottom:14px">'+(uploaded?'Uploaded profile picture':'Default V-GAMEING avatar')+'</div>'+
   '<div class="vg-av-actions">'+
    (isSelf?'<button type="button" data-a="edit" class="vg-av-btn vg-av-btn-primary">✎ CHANGE PICTURE</button>':'')+
    (canReport?'<button type="button" data-a="ask-report" class="vg-av-btn vg-av-btn-danger">🚩 REPORT PICTURE</button>':'')+
    '<button type="button" data-a="close" class="vg-av-btn vg-av-btn-ghost">CLOSE</button>'+
   '</div>'+
   '<div class="vg-av-confirm" data-a="confirm" hidden>'+
    '<p>Report this uploaded picture as unsafe or inappropriate for admin review?</p>'+
    '<div class="vg-av-actions">'+
     '<button type="button" data-a="report" class="vg-av-btn vg-av-btn-danger">CONFIRM REPORT</button>'+
     '<button type="button" data-a="cancel-report" class="vg-av-btn vg-av-btn-ghost">CANCEL</button>'+
    '</div>'+
   '</div>'+
   '<div data-a="status" class="vg-av-status" role="status" aria-live="polite" style="margin-top:10px"></div>'+
  '</div>'+
 '</div>';
 document.body.appendChild(d);
 d.addEventListener('click',async function(e){
  if(e.target===d){d.remove();return}
  var b=e.target.closest('button');if(!b)return;
  var act=b.dataset.a;
  if(act==='close'){d.remove();return}
  if(act==='edit'){d.remove();openEditor();return}
  if(act==='ask-report'){d.querySelector('[data-a=confirm]').hidden=false;return}
  if(act==='cancel-report'){d.querySelector('[data-a=confirm]').hidden=true;return}
  if(act==='report'){
   b.disabled=true;
   var st=d.querySelector('[data-a=status]');
   setStatusEl(st,'Submitting report…');
   var r=await client.from('vg_avatar_reports').insert({reported_user_id:id,reporter_id:me,avatar_url:url});
   var ok=!r.error||r.error.code==='23505';
   d.querySelector('[data-a=confirm]').hidden=true;
   if(ok){
    var askBtn=d.querySelector('[data-a=ask-report]');if(askBtn)askBtn.disabled=true;
    setStatusEl(st,'✓ Report submitted. An admin will review this picture.','ok');
   }else{
    b.disabled=false;
    setStatusEl(st,'Could not submit report: '+(r.error.message||'try again later'),'error');
   }
  }
 });
}

function openReport(id,displayName){
 if(!client||!me)return;
 if(!id||id===me)return;
 if(!isUploadForUser(id)){
  openViewer(id,displayName);
  return;
 }
 openViewer(id,displayName);
 setTimeout(function(){
  var box=document.querySelector('#vgAvViewer [data-a=confirm]');
  if(box)box.hidden=false;
 },20);
}

async function adminReports(box){
 if(!box||!client||!me)return;
 var a=await client.rpc('vg_is_daily_mission_admin');
 if(a.error||a.data!==true){box.innerHTML='';return}
 var r=await client.from('vg_avatar_reports').select('id,reported_user_id,avatar_url').eq('status','open').order('created_at').limit(50);
 if(r.error){box.textContent='Could not load reports: '+r.error.message;return}
 var seen={},rows=(r.data||[]).filter(function(x){
  if(!isSafeUploadUrl(x.avatar_url))return false;
  if(seen[x.avatar_url])return false;
  return seen[x.avatar_url]=true;
 });
 box.innerHTML='<div style="margin:18px 0 8px;padding-top:14px;border-top:1px solid rgba(255,255,255,.10);font-size:10px;font-weight:900;letter-spacing:.14em;color:#fca5a5">ADMIN · PICTURE REPORTS ('+rows.length+')</div>'+
  (rows.length?rows.map(function(x){
   return '<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;margin-bottom:8px;padding:8px;border-radius:12px;background:#090b10;border:1px solid rgba(255,255,255,.10)">'+
    '<img alt="Reported picture" src="'+esc(x.avatar_url)+'" style="width:48px;height:48px;border-radius:50%;object-fit:cover;flex-shrink:0">'+
    '<div style="display:flex;gap:6px;flex-wrap:wrap">'+
     '<button type="button" class="vg-av-btn vg-av-btn-danger" data-report="'+esc(x.id)+'" data-remove="1" data-url="'+esc(x.avatar_url)+'">REMOVE</button>'+
     '<button type="button" class="vg-av-btn vg-av-btn-ghost" data-report="'+esc(x.id)+'">KEEP</button>'+
    '</div></div>';
  }).join(''):'<div class="vg-av-meta">No open picture reports.</div>');
}

async function resolveReport(b,box,statusEl){
 var remove=b.dataset.remove==='1';
 if(remove&&!b.dataset.armed){
  b.dataset.armed='1';
  b.textContent='CONFIRM REMOVE';
  setStatusEl(statusEl,'Click CONFIRM REMOVE again to delete this picture for everyone.');
  return;
 }
 b.disabled=true;
 var r=await client.rpc('vg_admin_resolve_avatar_report',{report_id:b.dataset.report,remove_picture:remove});
 if(r.error){
  setStatusEl(statusEl,'Could not resolve report: '+r.error.message,'error');
  b.disabled=false;
  return;
 }
 if(remove&&isSafeUploadUrl(b.dataset.url)){
  var path=b.dataset.url.split('/public/'+BUCKET+'/')[1];
  if(path){
   var del=await client.storage.from(BUCKET).remove([path]);
   if(del.error)setStatusEl(statusEl,'Picture hidden, but storage cleanup failed: '+del.error.message,'error');
   else setStatusEl(statusEl,'✓ Reported picture removed.','ok');
  }
 }else{
  setStatusEl(statusEl,'✓ Report dismissed.','ok');
 }
 load(Array.from(cache.keys()));
 adminReports(box);
}

function buildEditorMarkup(opts){
 opts=opts||{};
 var currentVal=me?cache.get(me):null;
 var activePreset=/^preset:(\d+)$/.exec(currentVal||'');
 var activeIdx=activePreset?+activePreset[1]:-1;
 var hasUpload=isSafeUploadUrl(currentVal);
 var uid=me||'';
 return '<div class="'+(opts.inline?'vg-av-inline':'')+'" data-av-root>'+
  (opts.inline
   ? '<div class="vg-av-inline-top">'+html(uid,'Your',72)+
     '<div style="flex:1;min-width:170px">'+
      '<div style="font-size:12px;font-weight:900;color:#f4f6f9;margin-bottom:3px">'+esc(opts.heading||'Profile Picture')+'</div>'+
      '<div class="vg-av-meta" style="margin-bottom:10px">JPG, PNG or WEBP · max 5 MB · preview before saving</div>'+
      '<div class="vg-av-actions">'+
       '<label class="vg-av-btn vg-av-btn-primary" style="display:inline-flex;align-items:center;gap:5px;cursor:pointer">📁 '+(hasUpload?'CHANGE PHOTO':'UPLOAD PHOTO')+'<input type="file" accept="image/jpeg,image/png,image/webp" hidden></label>'+
       '<button type="button" data-a="toggle-gallery" class="vg-av-btn vg-av-btn-ghost">AVATARS</button>'+
       '<button type="button" data-a="ask-remove" class="vg-av-btn vg-av-btn-danger" '+(currentVal?'':'hidden')+'>REMOVE</button>'+
      '</div>'+
     '</div></div>'
   : '<div style="margin:6px 0 14px">'+html(uid,'Your',104)+'</div>'+
     '<div class="vg-av-meta" style="margin-bottom:12px">Circular avatar · JPG, PNG or WEBP · up to 5 MB</div>'+
     '<div class="vg-av-actions">'+
      '<label class="vg-av-btn vg-av-btn-primary" style="display:inline-flex;align-items:center;gap:5px;cursor:pointer">📁 '+(hasUpload?'CHANGE PHOTO':'UPLOAD PHOTO')+'<input type="file" accept="image/jpeg,image/png,image/webp" hidden></label>'+
      '<button type="button" data-a="ask-remove" class="vg-av-btn vg-av-btn-danger" '+(currentVal?'':'hidden')+'>REMOVE PICTURE</button>'+
     '</div>')+
  '<div class="vg-av-crop-box" data-a="crop" hidden>'+
   '<div style="font-size:11px;font-weight:900;letter-spacing:.12em;color:#fbbf24">LIVE PREVIEW — DRAG TO POSITION</div>'+
   '<canvas class="vg-av-crop-canvas" width="256" height="256"></canvas>'+
   '<div style="margin:6px 0 12px"><label class="vg-av-meta" style="display:inline-flex;align-items:center;gap:8px">ZOOM <input class="vg-av-range" type="range" min="1" max="4" step="0.01" value="1"></label></div>'+
   '<div class="vg-av-actions">'+
    '<button type="button" data-a="save" class="vg-av-btn vg-av-btn-primary">✓ SAVE PICTURE</button>'+
    '<button type="button" data-a="cancel-crop" class="vg-av-btn vg-av-btn-ghost">CANCEL</button>'+
   '</div>'+
  '</div>'+
  '<div class="vg-av-confirm" data-a="remove-confirm" hidden>'+
   '<p>Remove your current profile picture and switch back to a default avatar?</p>'+
   '<div class="vg-av-actions">'+
    '<button type="button" data-a="remove" class="vg-av-btn vg-av-btn-danger">YES, REMOVE</button>'+
    '<button type="button" data-a="cancel-remove" class="vg-av-btn vg-av-btn-ghost">CANCEL</button>'+
   '</div>'+
  '</div>'+
  '<div data-a="gallery-wrap" '+(opts.inline?'hidden':'')+'>'+
   '<div style="margin:14px 0 4px;font-size:10px;font-weight:900;letter-spacing:.14em;color:#a3adbd;text-align:'+(opts.inline?'left':'center')+'">DEFAULT AVATAR GALLERY</div>'+
   '<div class="vg-av-gallery" data-a="gallery">'+
    avatars.map(function(a,i){
     return '<button type="button" class="vg-av-preset'+(i===activeIdx?' is-active':'')+'" data-preset="'+i+'" title="'+esc(a.name+' · '+a.palette.name)+'" aria-label="'+esc(a.name+' '+a.palette.name)+'"><img loading="lazy" alt="" src="'+presetSrc(i)+'"></button>';
    }).join('')+
   '</div>'+
  '</div>'+
  '<div data-a="status" class="vg-av-status" role="status" aria-live="polite" style="margin-top:8px;text-align:'+(opts.inline?'left':'center')+'"></div>'+
  (opts.showAdmin?'<div data-a="admin"></div>':'')+
 '</div>';
}

function wireEditor(root,opts){
 opts=opts||{};
 var q=function(s){return root.querySelector(s)};
 var canvas=q('canvas'),ctx=canvas.getContext('2d'),range=q('input[type=range]');
 var image=null,x=0,y=0,zoom=1,drag=null,busy=false;
 var statusEl=q('[data-a=status]');
 function status(m,k){setStatusEl(statusEl,m,k)}
 function draw(){
  if(!image)return;
  var s=Math.max(256/image.naturalWidth,256/image.naturalHeight)*Number(range.value);
  var w=image.naturalWidth*s,h=image.naturalHeight*s;
  x=Math.min(0,Math.max(256-w,x));
  y=Math.min(0,Math.max(256-h,y));
  ctx.clearRect(0,0,256,256);
  ctx.drawImage(image,x,y,w,h);
 }
 function syncControls(){
  var val=me?cache.get(me):null;
  var rmBtn=q('[data-a=ask-remove]');
  if(rmBtn)rmBtn.hidden=!val;
  var label=q('label input[type=file]');
  if(label&&label.parentElement){
   var txt=label.parentElement.firstChild;
   if(txt&&txt.nodeType===3)txt.nodeValue='📁 '+(isSafeUploadUrl(val)?'CHANGE PHOTO':'UPLOAD PHOTO');
  }
  var m=/^preset:(\d+)$/.exec(val||'');
  var idx=m?+m[1]:-1;
  root.querySelectorAll('.vg-av-preset').forEach(function(btn){
   btn.classList.toggle('is-active',Number(btn.dataset.preset)===idx);
  });
  var avSpan=root.querySelector('[data-vg-avatar]');
  if(avSpan&&me){set(avSpan,me,'Your');}
 }
 range.addEventListener('input',function(){
  var z=Number(range.value),k=z/zoom;
  x=128-(128-x)*k;y=128-(128-y)*k;zoom=z;draw();
 });
 canvas.addEventListener('pointerdown',function(e){drag={x:e.clientX-x,y:e.clientY-y};canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',function(e){if(drag){x=e.clientX-drag.x;y=e.clientY-drag.y;draw()}});
 canvas.addEventListener('pointerup',function(){drag=null});
 canvas.addEventListener('pointercancel',function(){drag=null});
 q('input[type=file]').addEventListener('change',function(e){
  var f=e.target.files&&e.target.files[0];
  e.target.value='';
  var bad=checkFile(f);
  if(bad){status(bad,'error');return}
  var url=URL.createObjectURL(f),i=new Image();
  i.onload=function(){
   URL.revokeObjectURL(url);
   image=i;range.value=1;zoom=1;
   var s=Math.max(256/i.naturalWidth,256/i.naturalHeight);
   x=(256-i.naturalWidth*s)/2;y=(256-i.naturalHeight*s)/2;
   q('[data-a=crop]').hidden=false;
   q('[data-a=remove-confirm]').hidden=true;
   draw();
   status('Preview ready. Drag to adjust, then click Save Picture.','ok');
  };
  i.onerror=function(){URL.revokeObjectURL(url);status('That file could not be read as an image.','error')};
  i.src=url;
 });
 async function run(task,done){
  if(busy)return;busy=true;status('Saving…');
  try{await task();status(done,'ok');syncControls()}
  catch(e){status('Could not save: '+(e&&e.message?e.message:'unknown error'),'error')}
  finally{busy=false}
 }
 root.addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.report){resolveReport(b,q('[data-a=admin]'),statusEl);return}
  var act=b.dataset.a;
  if(act==='cancel-crop'){image=null;q('[data-a=crop]').hidden=true;status('');return}
  if(act==='toggle-gallery'){var gw=q('[data-a=gallery-wrap]');if(gw)gw.hidden=!gw.hidden;return}
  if(act==='ask-remove'){q('[data-a=remove-confirm]').hidden=false;return}
  if(act==='cancel-remove'){q('[data-a=remove-confirm]').hidden=true;return}
  if(b.dataset.preset){
   run(async function(){
    await save('preset:'+b.dataset.preset);
    await removeOldFiles();
   },'✓ Default avatar saved across V-GAMEING.');
  }else if(act==='remove'){
   q('[data-a=remove-confirm]').hidden=true;
   run(async function(){
    await save(null);
    await removeOldFiles();
    try{localStorage.removeItem('vg-friends-avatar-v1')}catch(err){}
   },'✓ Profile picture removed. Switched back to default avatar.');
  }else if(act==='save'){
   if(!image){status('Choose an image first.','error');return}
   run(async function(){
    var blob=await canvasToUploadBlob(canvas);
    await upload(blob);
    image=null;
    q('[data-a=crop]').hidden=true;
   },'✓ Profile picture saved and synced to your account.');
  }
 });
 if(opts.showAdmin)adminReports(q('[data-a=admin]')).catch(function(err){console.warn(err)});
 syncControls();
 return {sync:syncControls};
}

function mountProfileEditor(container,opts){
 injectStyles();
 if(!container)return null;
 opts=opts||{};
 if(!client||!me){
  container.innerHTML='<div class="vg-av-inline"><div class="vg-av-meta">Sign in with your V-GAMEING account to upload, preview, change, or remove your profile picture.</div></div>';
  return null;
 }
 container.innerHTML=buildEditorMarkup({inline:true,heading:opts.heading||'Profile Picture',showAdmin:!!opts.showAdmin});
 var ctrl=wireEditor(container.firstElementChild,{inline:true,showAdmin:!!opts.showAdmin});
 scan();
 return ctrl;
}

function openEditor(){
 injectStyles();
 if(!client||!me){
  var existing=document.getElementById('vgAvEditor');if(existing)existing.remove();
  var notice=document.createElement('div');
  notice.id='vgAvEditor';
  notice.className='vg-av-overlay';
  notice.innerHTML='<div class="vg-av-dialog" role="dialog" aria-modal="true" aria-label="Sign in required">'+
   '<div class="vg-av-head"><b>Profile Picture</b><button type="button" data-a="close" class="vg-av-btn vg-av-btn-ghost">✕</button></div>'+
   '<div class="vg-av-meta" style="margin-bottom:16px">Sign in with your V-GAMEING account to upload, change, or remove your profile picture.</div>'+
   '<div class="vg-av-actions"><button type="button" data-a="close" class="vg-av-btn vg-av-btn-primary">GOT IT</button></div></div>';
  document.body.appendChild(notice);
  notice.addEventListener('click',function(e){if(e.target===notice||e.target.closest('[data-a=close]'))notice.remove()});
  return;
 }
 if(document.getElementById('vgAvEditor'))return;
 var d=document.createElement('div');
 d.id='vgAvEditor';
 d.className='vg-av-overlay';
 d.innerHTML='<div class="vg-av-dialog" role="dialog" aria-modal="true" aria-label="Edit profile picture" style="text-align:center">'+
  '<div class="vg-av-head"><b>Profile Picture</b><button type="button" data-a="close" class="vg-av-btn vg-av-btn-ghost" aria-label="Close">✕</button></div>'+
  buildEditorMarkup({inline:false,showAdmin:true})+
 '</div>';
 document.body.appendChild(d);
 wireEditor(d.querySelector('[data-av-root]'),{inline:false,showAdmin:true});
 d.addEventListener('click',function(e){
  if(e.target===d||e.target.closest('.vg-av-head [data-a=close]'))d.remove();
 });
 scan();
}

new MutationObserver(function(m){
 if(m.some(function(r){return r.addedNodes.length})){
  document.querySelectorAll('[data-vg-avatar]:empty').forEach(function(el){
   want(el.getAttribute('data-vg-avatar'));
   paint(el);
  });
 }
}).observe(document.documentElement,{childList:true,subtree:true});

document.addEventListener('click',function(e){
 var rep=e.target.closest('[data-vg-avatar-report]');
 if(rep){
  e.stopPropagation();
  openReport(rep.getAttribute('data-vg-avatar-report'),rep.getAttribute('data-vg-avatar-name')||'Player');
  return;
 }
 if(e.target.closest('[data-vg-avatar-edit]')){
  openEditor();
  return;
 }
 var av=e.target.closest('[data-vg-avatar]');
 if(av&&!av.closest('#vgAvEditor,#vgAvViewer,button')){
  var targetId=av.getAttribute('data-vg-avatar');
  if(targetId&&me&&targetId!==me&&isUploadForUser(targetId)){
   openViewer(targetId,(av.getAttribute('aria-label')||'Player').replace(/\s+profile picture$/i,''));
  }
 }
});

window.VGAvatar={
 init:init,
 html:html,
 set:set,
 getUrl:getUrl,
 isUpload:isUploadForUser,
 open:openEditor,
 view:openViewer,
 report:openReport,
 save:save,
 checkFile:checkFile,
 mountProfileEditor:mountProfileEditor,
 onChange:onChange,
 refresh:function(ids){return ids?load(ids):load(Array.from(cache.keys()))}
};

var tries=0,wait=setInterval(function(){
 if(window.vgSupabase)init(window.vgSupabase);
 if(client||++tries>100)clearInterval(wait);
},200);
})();
