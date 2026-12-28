/* V-GAMEING notification sounds: synthesized with Web Audio (no downloads, works offline).
   Types: message, request, general, call (looping ringtone). */
(function(){
'use strict';
var ON_KEY='vg-sound-enabled',VOL_KEY='vg-sound-volume',SEEN_KEY='vg-sound-played',RING_KEY='vg-sound-ringer';
var TAB=Math.random().toString(36).slice(2),BOOST=2; /* loudness: peaks about half of full scale at the default volume */
var ctx=null,out=null,current=null,ringTimer=null,ringNext=0,lastPlayed={},panels=[];
var PRIORITY={general:1,message:2,request:3,call:4},COOLDOWN={general:5000,message:2500,request:3000,call:0};
/* [frequency Hz, start s, length s] */
var TUNES={
 message:[[987.8,0,.18],[1318.5,.11,.34]],
 request:[[659.3,0,.3],[830.6,.15,.3],[987.8,.3,.3],[1318.5,.45,.55],[987.8,.85,.25],[1318.5,1.05,.75]],
 general:[[880,0,.22],[1174.7,.09,.4]],
 call:[[659.3,0,.22],[830.6,.14,.22],[987.8,.28,.22],[1318.5,.42,.5],[987.8,.72,.35],[659.3,1.1,.22],[830.6,1.24,.22],[987.8,1.38,.22],[1318.5,1.52,.75]]
};
/* choosable ringtones; 'premium' is the original call tune above */
TUNES.ring_classic=(function(){var n=[];[0,.6].forEach(function(at){for(var i=0;i<12;i++)n.push([i%2?1320:1040,at+i*.033,.033])});return n})();
TUNES.ring_digital=[[523,0,.12],[659,.14,.12],[784,.28,.12],[1047,.42,.24],[523,.9,.12],[1047,1.04,.3]];
TUNES.ring_bell=[[880,0,1.2],[660,.5,1.4]];
TUNES.ring_cyber=[[220,0,.18],[440,.2,.18],[880,.4,.18],[660,.62,.35],[880,1.1,.45]];
TUNES.ring_minimal=[[740,0,.15],[988,.2,.3]];
var ringTune='call';
function tune(type){return type==='call'?ringTune:type}
function chooseRing(id){ringTune=TUNES['ring_'+id]?'ring_'+id:'call'}
function read(k){try{return localStorage.getItem(k)}catch(e){return null}}
function write(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function enabled(){return read(ON_KEY)!=='off'}
function volume(){var v=parseFloat(read(VOL_KEY));return isFinite(v)?Math.min(1,Math.max(0,v)):0.7}
function length(type){return Math.max.apply(null,TUNES[tune(type)].map(function(n){return n[1]+n[2]}))}

/* Bell-like voice: fundamental plus two quiet harmonics so it carries on small phone speakers. */
function schedule(c,dest,type,t0){
 TUNES[tune(type)].forEach(function(n){
  [[1,.34,'sine'],[2,.1,'sine'],[3,.035,'triangle']].forEach(function(h){
   var o=c.createOscillator(),g=c.createGain(),s=t0+n[1],e=s+n[2];
   o.type=h[2];o.frequency.value=n[0]*h[0];
   g.gain.setValueAtTime(.0001,s);
   g.gain.exponentialRampToValueAtTime(h[1],s+.012);
   g.gain.exponentialRampToValueAtTime(.0001,e);
   o.connect(g);g.connect(dest);o.start(s);o.stop(e+.03);
  });
 });
}
function context(){
 var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
 if(!ctx||ctx.state==='closed'){
  ctx=new AC();
  out=ctx.createDynamicsCompressor();out.threshold.value=-10;out.ratio.value=6;out.connect(ctx.destination);
  ctx.onstatechange=refreshPanels;
 }
 return ctx;
}
function ready(){return !!ctx&&ctx.state==='running'}
/* Browsers only allow audio after a user gesture; iOS can also suspend it again later. */
function unlock(){
 var c=context();if(!c||c.state==='running')return;
 c.resume().then(refreshPanels).catch(function(){});
 try{var s=c.createBufferSource();s.buffer=c.createBuffer(1,1,22050);s.connect(c.destination);s.start(0)}catch(e){}
}
['pointerdown','pointerup','touchend','click','keydown'].forEach(function(n){document.addEventListener(n,unlock,{capture:true,passive:true})});
document.addEventListener('visibilitychange',function(){if(!document.hidden&&ctx&&ctx.state!=='running')ctx.resume().catch(function(){})});

function silence(){
 if(!current)return;
 try{current.gain.disconnect()}catch(e){}
 current=null;
}
function emit(type){
 silence();
 var gain=ctx.createGain(),inCall=!!document.querySelector('#activeCall:not([hidden])');
 gain.gain.value=volume()*BOOST*(inCall?.35:1);gain.connect(out);
 current={type:type,gain:gain,until:Date.now()+length(type)*1000};
 schedule(ctx,gain,type,ctx.currentTime+.03);
}
/* One event makes one sound, even with several V-GAMEING tabs open. */
function claim(id){
 var list=[];try{list=JSON.parse(read(SEEN_KEY))||[]}catch(e){}
 if(list.indexOf(id)>=0)return false;
 list.push(id);write(SEEN_KEY,JSON.stringify(list.slice(-80)));return true;
}
function play(type,eventId){
 if(!TUNES[type]||!enabled()||!volume())return false;
 if(window.VGRing&&window.VGRing.quiet())return false;
 if(!ready())return false; /* never queue stale beeps for later */
 var now=Date.now();
 if(ringTimer)return false;
 if(current&&now<current.until&&PRIORITY[type]<=PRIORITY[current.type])return false;
 if(now-(lastPlayed[type]||0)<COOLDOWN[type])return false;
 if(eventId&&!claim(type+':'+eventId))return false;
 lastPlayed[type]=now;emit(type);return true;
}
function preview(type){
 var c=context();if(!c)return;
 var go=function(){if(!ringTimer&&c.state==='running')emit(type)};
 if(c.state==='running')go();else c.resume().then(go).catch(function(){});
}
function ringLease(){
 var v=null;try{v=JSON.parse(read(RING_KEY))}catch(e){}
 if(v&&v.tab!==TAB&&Date.now()-v.at<4000)return false;
 write(RING_KEY,JSON.stringify({tab:TAB,at:Date.now()}));return true;
}
function ringTick(){
 if(!enabled()||!volume()){silence();return}
 if(!ready()){if(ctx)ctx.resume().catch(function(){});return}
 if(!ringLease()||Date.now()<ringNext)return;
 ringNext=Date.now()+3200;emit('call');
 if(navigator.vibrate&&navigator.userActivation&&navigator.userActivation.hasBeenActive)navigator.vibrate([350,120,350]);
}
function previewRing(id){if(ringTimer)return;chooseRing(id);preview('call')}
function startRing(id){
 if(ringTimer)return;chooseRing(id);
 context();silence();ringNext=0;
 ringTimer=setInterval(ringTick,500);ringTick();
}
function stopRing(){
 if(!ringTimer)return;
 clearInterval(ringTimer);ringTimer=null;silence();
 try{if(JSON.parse(read(RING_KEY)).tab===TAB)localStorage.removeItem(RING_KEY)}catch(e){}
 if(navigator.vibrate&&navigator.userActivation&&navigator.userActivation.hasBeenActive)navigator.vibrate(0);
}
window.addEventListener('pagehide',stopRing);

/* ---- Settings controls: any element with data-vg-sound-settings ---- */
function refreshPanels(){
 panels.forEach(function(p){
  var on=enabled(),v=Math.round(volume()*100);
  p.toggle.textContent=on?'🔊 SOUND ON':'🔇 SOUND OFF';p.toggle.setAttribute('aria-pressed',String(on));
  p.range.value=v;p.label.textContent=v+'%';
  p.status.textContent=!on?'Notification sounds are off on this device.':ready()?'Sounds are ready.':'Tap anywhere on the page to allow sound.';
 });
}
function mount(el){
 if(el.dataset.vgMounted)return;el.dataset.vgMounted='1';
 var css='font:700 11px system-ui,sans-serif;color:#e8f4ff;background:#182236;border:1px solid #35445b;border-radius:10px;padding:10px 12px;cursor:pointer';
 el.innerHTML='<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;font:700 11px system-ui,sans-serif;color:#9eafc3">'
  +'<button type="button" data-sound="silent" data-s="toggle" style="'+css+';border-color:#00f3ff88"></button>'
  +'<label style="display:flex;gap:8px;align-items:center;flex:1;min-width:190px">Volume <input type="range" min="0" max="100" step="5" data-s="range" style="flex:1;min-width:0;width:100%;accent-color:#00f3ff"><span data-s="label" style="min-width:34px"></span></label></div>'
  +'<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:9px">'
  +[['message','💬 Test message'],['request','👥 Test friend request'],['call','📞 Test call'],['general','🔔 Test alert']].map(function(x){return '<button type="button" data-sound="silent" data-test="'+x[0]+'" style="'+css+'">'+x[1]+'</button>'}).join('')
  +'</div><div data-s="status" aria-live="polite" style="font:11px system-ui,sans-serif;color:#8b9ab0;margin-top:8px"></div>';
 var q=function(n){return el.querySelector('[data-s="'+n+'"]')};
 var p={toggle:q('toggle'),range:q('range'),label:q('label'),status:q('status')};
 p.toggle.addEventListener('click',function(){write(ON_KEY,enabled()?'off':'on');if(!enabled())silence();refreshPanels()});
 p.range.addEventListener('input',function(){write(VOL_KEY,String(p.range.value/100));if(current)current.gain.gain.value=volume()*BOOST;refreshPanels()});
 p.range.addEventListener('change',function(){preview('message')});
 el.addEventListener('click',function(e){var b=e.target.closest('[data-test]');if(b)preview(b.dataset.test)});
 panels.push(p);refreshPanels();
}
function mountAll(){document.querySelectorAll('[data-vg-sound-settings]').forEach(mount)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountAll);else mountAll();
window.addEventListener('storage',function(e){if(e.key===ON_KEY||e.key===VOL_KEY){if(!enabled())silence();refreshPanels()}});

/* ---- Watch for new messages, friend requests and squad activity ---- */
var client=null,me=null,seen={},channels=[],polling=false,again=false,pushOn=false;
async function checkPush(){
 try{var r=await navigator.serviceWorker.getRegistration();pushOn=!!(r&&Notification.permission==='granted'&&await r.pushManager.getSubscription())}catch(e){pushOn=false}
}
/* First successful load of each list is a silent baseline. */
function fresh(key,rows){
 var ids=(rows||[]).map(function(r){return String(r.id)}),known=seen[key];
 if(!known){seen[key]=new Set(ids);return []}
 var list=ids.filter(function(id){return !known.has(id)});list.forEach(function(id){known.add(id)});return list;
}
function alertFor(type,ids){
 if(!ids.length)return;
 /* A hidden tab with push enabled already gets the system notification sound. */
 if(document.hidden&&pushOn)return;
 play(type,ids[0]);
}
async function poll(){
 if(!me)return;
 if(polling){again=true;return}
 polling=true;var uid=me;
 try{
  var r=await Promise.all([
   client.from('vg_friend_messages').select('id').eq('receiver_id',uid).order('created_at',{ascending:false}).limit(20),
   client.from('vg_friend_requests').select('id').eq('addressee_id',uid).eq('status','pending').order('created_at',{ascending:false}).limit(20),
   client.from('vg_friend_requests').select('id').eq('requester_id',uid).eq('status','accepted').limit(500),
   client.from('vg_lfg_rooms').select('id').eq('owner_id',uid).eq('status','open').limit(20),
   client.from('vg_lfg_join_requests').select('id').eq('requester_id',uid).eq('status','accepted').limit(100)
  ]);
  var joins=null;
  if(!r[3].error){
   var rooms=(r[3].data||[]).map(function(x){return x.id});
   joins=rooms.length?await client.from('vg_lfg_join_requests').select('id').in('room_id',rooms).eq('status','pending').limit(50):{data:[]};
  }
  if(uid!==me)return;
  if(!r[1].error)alertFor('request',fresh('request',r[1].data));
  if(!r[0].error)alertFor('message',fresh('message',r[0].data));
  var other=[];
  if(!r[2].error)other=other.concat(fresh('accepted',r[2].data));
  if(joins&&!joins.error)other=other.concat(fresh('join',joins.data));
  if(!r[4].error)other=other.concat(fresh('squad',r[4].data));
  alertFor('general',other);
 }catch(e){console.warn('Notification sound check failed:',e)}
 finally{polling=false;if(again){again=false;poll()}}
}
function setUser(u){
 var id=u?u.id:null;if(id===me)return;me=id;seen={};
 channels.forEach(function(c){client.removeChannel(c)});channels=[];
 if(!me){stopRing();return}
 [['vg_friend_messages','receiver_id'],['vg_friend_requests','addressee_id']].forEach(function(t){
  channels.push(client.channel('vg-sound-'+t[0]+'-'+me).on('postgres_changes',{event:'INSERT',schema:'public',table:t[0],filter:t[1]+'=eq.'+me},function(){poll()}).subscribe());
 });
 checkPush();poll();
}
function watch(c){
 if(client||!c)return;client=c;
 client.auth.getSession().then(function(r){setUser(r.data&&r.data.session&&r.data.session.user)});
 client.auth.onAuthStateChange(function(e,s){setTimeout(function(){setUser(s&&s.user)},0)});
 setInterval(poll,10000);
 setInterval(checkPush,60000);
}
/* The Hub page exposes its client as window.vgSupabase; friends.html calls watch() itself. */
var tries=0,wait=setInterval(function(){if(window.vgSupabase)watch(window.vgSupabase);if(client||++tries>100)clearInterval(wait)},200);

window.VGSound={play:play,preview:preview,previewRing:previewRing,startRing:startRing,stopRing:stopRing,watch:watch,mount:mount,schedule:schedule,length:length};
})();
