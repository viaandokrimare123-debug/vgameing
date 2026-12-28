/* V-GAMEING call settings (saved to the account). All sound comes from vg-sounds.js. */
(function(){
'use strict';
var DEFAULTS={ringing:true,voice_tone:'premium',video_tone:'premium',push_calls:true,dnd:false,quiet_on:false,quiet_start:1320,quiet_end:420,time_zone:'Asia/Kolkata'};
var client=null,me=null,ready=null,settings=Object.assign({},DEFAULTS);
function quietNow(){
 if(settings.dnd)return true;
 if(!settings.quiet_on)return false;
 var d=new Date(),m=d.getHours()*60+d.getMinutes(),a=settings.quiet_start,b=settings.quiet_end;
 return a<=b?(m>=a&&m<b):(m>=a||m<b);
}
function stop(){if(window.VGSound)VGSound.stopRing()}
function ring(type){
 if(!window.VGSound)return;
 if(!settings.ringing||quietNow()){stop();return}
 VGSound.startRing(type==='voice'?settings.voice_tone:settings.video_tone);
}
async function load(userId){
 me=userId;settings=Object.assign({},DEFAULTS);if(!me)return settings;
 var r=await client.from('vg_call_settings').select('*').eq('user_id',me).maybeSingle();
 if(r.error)throw r.error;if(r.data&&userId===me)settings=Object.assign(settings,r.data);
 return settings;
}
async function save(changes){
 if(!me)throw new Error('Sign in first.');
 var next=Object.assign({},settings,changes,{user_id:me,updated_at:new Date().toISOString()});
 try{next.time_zone=Intl.DateTimeFormat().resolvedOptions().timeZone||next.time_zone}catch(e){}
 var r=await client.from('vg_call_settings').upsert(next,{onConflict:'user_id'});
 if(r.error)throw r.error;settings=next;return settings;
}
function init(c){
 if(client||!c)return;client=c;
 function follow(s){var id=s&&s.user?s.user.id:null;if(id!==me)load(id).catch(function(e){console.warn('Call settings:',e)})}
 client.auth.getSession().then(function(r){follow(r.data&&r.data.session)});
 client.auth.onAuthStateChange(function(e,s){setTimeout(function(){follow(s)},0)});
}
var tries=0,wait=setInterval(function(){if(window.vgSupabase)init(window.vgSupabase);if(client||++tries>100)clearInterval(wait)},200);
window.VGRing={init:init,load:load,save:save,ring:ring,stop:stop,quiet:quietNow,get:function(){return settings}};
})();
