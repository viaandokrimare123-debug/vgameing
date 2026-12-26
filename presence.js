/* V-GAMEING presence: heartbeat plus friends' online / idle / in-game status. */
(function(){
'use strict';
var client=null,me=null,others=new Map(),listeners=[],lastInput=Date.now(),lastSent='',ready=false;
['pointerdown','keydown','pointermove','touchstart'].forEach(function(n){window.addEventListener(n,function(){var was=Date.now()-lastInput>300000;lastInput=Date.now();if(was)beat()},{passive:true})});
function myState(){
 var game=document.getElementById('gameplayContainer');
 if(document.hidden||Date.now()-lastInput>300000)return 'idle';
 return game&&!game.classList.contains('hidden')&&game.offsetParent!==null?'ingame':'online';
}
async function beat(){
 if(!me)return;lastSent=myState();
 var r=await client.from('vg_presence').upsert({user_id:me,state:lastSent},{onConflict:'user_id'});
 if(r.error)console.warn('Presence update failed:',r.error.message);
}
async function refresh(){
 if(!me)return;
 var r=await client.rpc('vg_presence_for_friends');if(r.error){console.warn('Presence load failed:',r.error.message);return}
 var now=Date.now();others=new Map((r.data||[]).map(function(p){return [p.user_id,{state:p.state,at:now-p.seconds_ago*1000}]}));
 ready=true;listeners.forEach(function(f){f()});
}
function ago(ms){var m=Math.floor(ms/60000);if(m<60)return Math.max(1,m)+' min ago';var h=Math.floor(m/60);if(h<24)return h+' h ago';var d=Math.floor(h/24);return d+(d===1?' day ago':' days ago')}
function get(id){
 var p=others.get(id);
 if(!p)return {key:'offline',rank:3,label:'Offline',color:'#64748b',at:0};
 var age=Date.now()-p.at;
 if(age<90000&&p.state!=='offline'){
  if(p.state==='ingame')return {key:'ingame',rank:0,label:'In game',color:'#a855f7',at:p.at};
  if(p.state==='idle')return {key:'idle',rank:2,label:'Idle',color:'#facc15',at:p.at};
  return {key:'online',rank:1,label:'Online',color:'#00ff88',at:p.at};
 }
 return {key:'offline',rank:3,label:'Last active '+ago(age),color:'#64748b',at:p.at};
}
async function setUser(u){
 var id=u?u.id:null;if(id===me)return;me=id;others.clear();ready=false;
 if(me){await beat();await refresh()}
}
function init(c){
 if(client||!c)return;client=c;
 client.auth.getSession().then(function(r){setUser(r.data&&r.data.session&&r.data.session.user)});
 client.auth.onAuthStateChange(function(e,s){setTimeout(function(){setUser(s&&s.user)},0)});
 setInterval(function(){beat();if(!document.hidden)refresh()},30000);
 setInterval(function(){if(me&&myState()!==lastSent)beat()},5000);
 document.addEventListener('visibilitychange',function(){beat();if(!document.hidden)refresh()});
}
async function hidden(){var r=await client.from('vg_presence').select('hidden').eq('user_id',me).maybeSingle();if(r.error)throw r.error;return !!(r.data&&r.data.hidden)}
async function setHidden(v){var r=await client.from('vg_presence').upsert({user_id:me,hidden:!!v,state:myState()},{onConflict:'user_id'});if(r.error)throw r.error}
window.VGPresence={init:init,get:get,refresh:refresh,onChange:function(f){listeners.push(f)},hidden:hidden,setHidden:setHidden};
var tries=0,wait=setInterval(function(){if(window.vgSupabase)init(window.vgSupabase);if(client||++tries>100)clearInterval(wait)},200);
})();
