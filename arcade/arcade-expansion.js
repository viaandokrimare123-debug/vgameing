/* V-GAMEING Arcade Zone 2.0 — 36 additional mini-games.
   Uses the existing gameplay container and score pipeline; no existing game is replaced. */
(function () {
  'use strict';
  const games = [
    ["color-rush","Color Rush","🎨","Tap the color named at the top before time runs out.","reflex","cyan"],
    ["dodge-master","Dodge Master","🧱","Move left and right to avoid incoming blocks.","keyboard","pink"],
    ["beat-tap","Beat Tap","🎵","Tap when the pulse reaches the target zone.","rhythm","purple"],
    ["target-smash","Target Smash","🎯","Hit as many moving targets as you can.","reflex","green"],
    ["whack-a-block","Whack-a-Block","🔨","Smash blocks as they pop up.","reflex","yellow"],
    ["lightning-reflex","Lightning Reflex","⚡","Wait for GO, then react as quickly as possible.","reaction","cyan"],
    ["number-merge","Number Merge","🔢","Choose matching number tiles to build your score.","grid","purple"],
    ["sudoku-rush","Sudoku Rush","🧩","Complete the 4×4 number grid without repeating rows or columns.","grid","green"],
    ["slide-puzzle","Slide Puzzle","🔀","Arrange the numbered tiles in order.","sliding","cyan"],
    ["word-hunter","Word Hunter","🔤","Find the hidden word in the letter board.","word","pink"],
    ["maze-escape","Maze Escape","🌀","Navigate the maze to reach the exit.","maze","purple"],
    ["pattern-master","Pattern Master","🧠","Watch the sequence and repeat it correctly.","memory","yellow"],
    ["mini-kart","Mini Kart","🏎️","Steer through traffic and collect points.","keyboard","pink"],
    ["hoop-hero","Hoop Hero","🏀","Time your shots and score baskets.","timing","orange"],
    ["penalty-king","Penalty King","⚽","Pick your shot direction and beat the keeper.","timing","green"],
    ["bowling-blitz","Bowling Blitz","🎳","Set your aim and knock down the pins.","timing","purple"],
    ["mini-golf","Mini Golf","⛳","Choose your power and putt into the hole.","timing","green"],
    ["snow-dash","Snow Dash","❄️","Dodge snow obstacles for as long as possible.","keyboard","cyan"],
    ["neon-pong","Neon Pong","🏓","Keep the ball bouncing with your paddle.","pong","cyan"],
    ["asteroid-storm","Asteroid Storm","☄️","Clear the asteroid field by tapping asteroids.","reflex","pink"],
    ["road-hopper","Road Hopper","🐸","Cross the busy road without getting hit.","keyboard","green"],
    ["sky-jumper","Sky Jumper","🪂","Jump between platforms and climb higher.","keyboard","purple"],
    ["pixel-fishing","Pixel Fishing","🎣","Tap to cast, then reel in when the signal appears.","reaction","cyan"],
    ["tower-stack","Tower Stack","🏗️","Drop moving blocks and build the tallest tower.","timing","yellow"],
    ["ragdoll-bounce","Ragdoll Bounce","🤸","Launch, bounce and collect stars.","timing","pink"],
    ["gravity-flip","Gravity Flip","🪐","Flip gravity to pass through the gates.","keyboard","purple"],
    ["bubble-pop","Bubble Pop","🫧","Pop matching bubbles before they float away.","reflex","cyan"],
    ["monster-grow","Monster Grow","👾","Collect energy orbs and grow your monster.","reflex","green"],
    ["catch-it","Catch It","🧺","Catch falling objects and avoid the junk.","catch","yellow"],
    ["mini-tower-defense","Mini Tower Defense","🛡️","Place defenders along the path and stop the creeps.","defense","purple"]
  ];
  const extra = [
    ["space-defender","Space Defender","🚀","Defend your ship from incoming waves.","reflex","cyan"],
    ["neon-runner","Neon Runner","🏃","Dodge obstacles and keep running.","keyboard","pink"],
    ["snake-evolution","Snake Evolution","🐍","Collect food and grow without hitting yourself.","snake","green"],
    ["brick-breaker","Brick Breaker","🧱","Break the wall with your bouncing ball.","pong","yellow"],
    ["memory-master","Memory Master","🃏","Remember and match the hidden pairs.","pairs","purple"],
    ["pixel-racer","Pixel Racer","🏁","Race through traffic and beat your distance record.","keyboard","cyan"]
  ];
  const all = games.concat(extra);
  const $ = id => document.getElementById(id);
  let timer = null, timeout = null, keyHandler = null, score = 0, ended = false, gameStart = 0;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function clearRun() {
    clearInterval(timer); clearTimeout(timeout);
    if (keyHandler) window.removeEventListener('keydown', keyHandler);
    keyHandler = null; timer = timeout = null;
  }
  function setScore(n) { score = n; const el=$('activeGameScore'); if(el) el.textContent='Score: '+score; }
  function finish() {
    if (ended) return; ended = true; clearRun();
    const arena=$('gameArena');
    if (arena) arena.insertAdjacentHTML('beforeend','<div class="vgx-result"><b>ROUND COMPLETE</b><strong>'+esc(score)+'</strong><span>Final score</span><button type="button" id="vgxAgain">PLAY AGAIN</button></div>');
    const again=$('vgxAgain'); if(again) again.onclick=()=>launch(window.vgArcadeCurrentGame);
    if (typeof window.submitScore === 'function') {
      try { window.submitScore('arcade_'+window.vgArcadeCurrentGame, score, {game:window.vgArcadeCurrentGame, duration:Math.round((Date.now()-gameStart)/1000)}); }
      catch(e) { console.warn('[Arcade 2.0] Score submission unavailable',e); }
    }
  }
  function base(id, title, instructions) {
    clearRun(); ended=false; setScore(0); gameStart=Date.now(); window.vgArcadeCurrentGame=id;
    const menu=$('arcadeMenu'), box=$('gameplayContainer'), arena=$('gameArena');
    if(menu) menu.classList.add('hidden'); if(box) box.classList.remove('hidden');
    if($('activeGameTitle')) $('activeGameTitle').textContent=title.toUpperCase();
    if($('gameInstructions')) $('gameInstructions').textContent=instructions;
    if(arena) { arena.className='vgx-arena'; arena.innerHTML=''; arena.onclick=null; }
    return arena;
  }
  function countdown(seconds, label) {
    const arena=$('gameArena'); let left=seconds;
    const badge=document.createElement('div'); badge.className='vgx-clock'; badge.textContent=label+' '+left+'s'; arena.appendChild(badge);
    timer=setInterval(()=>{left--;badge.textContent=label+' '+left+'s';if(left<=0)finish();},1000);
  }
  function button(arena,text,fn,cls='') {
    const b=document.createElement('button'); b.type='button'; b.className='vgx-action '+cls; b.textContent=text; b.onclick=fn; arena.appendChild(b); return b;
  }
  function randomTarget(arena, emoji='✦') {
    const b=button(arena,emoji,()=>{if(ended)return;setScore(score+1);b.remove();spawn();},'vgx-target');
    b.style.left=(5+Math.random()*82)+'%'; b.style.top=(12+Math.random()*70)+'%';
  }
  function spawn() { const a=$('gameArena'); if(!ended) randomTarget(a); }
  function runReflex(id) {
    const a=base(id,all.find(g=>g[0]===id)[1],'Tap targets as they appear. Each hit earns one point.'); countdown(20,'TIME');
    a.insertAdjacentHTML('afterbegin','<div class="vgx-hint">TAP THE TARGETS!</div>'); spawn();
  }
  function runReaction(id) {
    const a=base(id,all.find(g=>g[0]===id)[1],'Wait until the panel turns green, then tap it.'); let ready=false, started=0;
    a.innerHTML='<div class="vgx-big">WAIT FOR GREEN…</div>';
    timeout=setTimeout(()=>{if(ended)return;ready=true;started=performance.now();a.innerHTML='<button class="vgx-greenpad">TAP NOW!</button>';a.querySelector('button').onclick=()=>{if(!ready||ended)return;const ms=Math.round(performance.now()-started);setScore(Math.max(0,1000-ms));a.innerHTML='<div class="vgx-big">'+ms+' ms</div>';timeout=setTimeout(finish,1200);};},1200+Math.random()*2600);
  }
  function runMemory(id) {
    const a=base(id,all.find(g=>g[0]===id)[1],'Memorize the pattern: 1 note, then 2, then 3… up to 100. Repeat each full sequence.');
    const colors=['CYAN','PINK','GREEN','GOLD'];
    const seq=[Math.floor(Math.random()*colors.length)];
    let inputPos=0, locked=true, flashIndex=0, roundToken=0;
    a.innerHTML='<div class="vgx-hint" id="vgxMemHint">STEP 1 / 100 · WATCH</div><div class="vgx-pads">'+colors.map((c,i)=>'<button class="vgx-pad vgx-'+c.toLowerCase()+'" data-i="'+i+'">'+c+'</button>').join('')+'</div><div class="vgx-hint" id="vgxMemProgress">Repeat the 1 note</div>';
    const pads=[...a.querySelectorAll('.vgx-pad')];
    function showRound(){
      if(ended)return;
      locked=true;inputPos=0;flashIndex=0;const token=++roundToken;
      $('vgxMemHint').textContent='STEP '+seq.length+' / 100 · WATCH';
      $('vgxMemProgress').textContent='Memorize '+seq.length+' '+(seq.length===1?'note':'notes');
      function flashNext(){
        if(ended||token!==roundToken)return;
        if(flashIndex>=seq.length){
          locked=false;
          $('vgxMemHint').textContent='STEP '+seq.length+' / 100 · YOUR TURN';
          $('vgxMemProgress').textContent='Repeat all '+seq.length+' notes in order';
          return;
        }
        const pad=pads[seq[flashIndex++]];
        pad.classList.add('lit');
        timeout=setTimeout(()=>{pad.classList.remove('lit');timeout=setTimeout(flashNext,Math.max(120,300-seq.length));},Math.max(220,520-seq.length*2));
      }
      timeout=setTimeout(flashNext,350);
    }
    pads.forEach((pad,index)=>pad.onclick=()=>{
      if(locked||ended)return;
      if(seq[inputPos]!==index){finish();return;}
      inputPos++;
      if(inputPos===seq.length){
        setScore(seq.length);
        if(seq.length>=100){
          $('vgxMemHint').textContent='PERFECT · 100 / 100';
          $('vgxMemProgress').textContent='You completed all 100 steps!';
          finish();
          return;
        }
        seq.push(Math.floor(Math.random()*colors.length));
        showRound();
      } else {
        $('vgxMemProgress').textContent='Correct: '+inputPos+' / '+seq.length;
      }
    });
    showRound();
  }
  function runGrid(id) {
    const g=all.find(x=>x[0]===id), a=base(id,g[1],g[3]); const nums=[1,2,3,4,5,6,7,8,9];
    if(id==='sudoku-rush'){
      const target=[1,2,3,4,3,4,1,2,2,1,4,3,4,3,2,1], given=new Set([0,2,5,7,8,10,13,15]), vals={};
      a.innerHTML='<div class="vgx-hint">COMPLETE THE 4×4 GRID</div><div class="vgx-grid four">'+target.map((v,i)=>'<button data-i="'+i+'" '+(given.has(i)?'disabled':'')+'>'+(given.has(i)?v:'?')+'</button>').join('')+'</div>';
      a.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{let i=+b.dataset.i, next=Number(b.textContent)+1;if(next>4)next=1;b.textContent=next;if(next===target[i]){b.classList.add('correct');setScore(score+25);if(a.querySelectorAll('.correct').length===12)finish();}else b.classList.remove('correct');});
    } else {
      const vals=Array.from({length:9},()=>2**(1+Math.floor(Math.random()*4)));
      a.innerHTML='<div class="vgx-hint">PICK TWO MATCHING TILES</div><div class="vgx-grid">'+vals.map((v,i)=>'<button data-i="'+i+'">'+v+'</button>').join('')+'</div>';
      let chosen=[];a.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{if(ended||b.classList.contains('used'))return;b.classList.add('selected');chosen.push(b);if(chosen.length===2){if(chosen[0].textContent===chosen[1].textContent){chosen.forEach(x=>{x.classList.add('correct','used');x.disabled=true;});setScore(score+100);}else{chosen.forEach(x=>x.classList.remove('selected'));}chosen=[];}});
      button(a,'FINISH ROUND',finish);
    }
  }
  function runSliding(id) {
    const a=base(id,'Slide Puzzle','Click a tile next to the empty space to solve the board.');
    let arr=[1,2,3,4,5,6,7,8,0]; arr=[1,2,3,4,5,0,7,8,6];
    function draw(){a.innerHTML='<div class="vgx-hint">ORDER: 1 → 8</div><div class="vgx-grid three">'+arr.map((v,i)=>'<button data-i="'+i+'" class="'+(!v?'empty':'')+'">'+(v||'')+'</button>').join('')+'</div>';a.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{let i=+b.dataset.i,z=arr.indexOf(0);if(Math.abs((i%3)-(z%3))+Math.abs(Math.floor(i/3)-Math.floor(z/3))===1){[arr[i],arr[z]]=[arr[z],arr[i]];setScore(score+5);draw();if(arr.join(',')==='1,2,3,4,5,6,7,8,0')finish();}});}
    draw();
  }
  function runWord(id) {
    const a=base(id,'Word Hunter','Click the letters in order to find the word NEON.');
    const letters=['N','E','O','N','A','R','C','D','E']; let picked='';
    a.innerHTML='<div class="vgx-hint">FIND: N E O N</div><div class="vgx-grid three">'+letters.map((v,i)=>'<button data-i="'+i+'">'+v+'</button>').join('')+'</div><div class="vgx-hint" id="vgxWord"></div>';
    a.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{if(ended)return;picked+=b.textContent;b.disabled=true;$('vgxWord').textContent=picked;if(picked==='NEON'){setScore(500);finish();}else if(!'NEON'.startsWith(picked)){picked='';a.querySelectorAll('button').forEach(x=>x.disabled=false);$('vgxWord').textContent='TRY AGAIN';}});
  }
  function runMaze(id) {
    const a=base(id,'Maze Escape','Use arrow keys or the buttons to reach the green exit.');
    let x=0,y=0;const walls=new Set(['1,0','1,1','3,1','3,2','0,3','2,3']); const goal='4,4';
    a.innerHTML='<div class="vgx-hint">REACH THE GREEN EXIT</div><div class="vgx-maze" id="vgxMaze"></div><div class="vgx-controls"><button data-d="up">↑</button><button data-d="left">←</button><button data-d="down">↓</button><button data-d="right">→</button></div>';
    function draw(){const m=$('vgxMaze');m.innerHTML=Array.from({length:25},(_,i)=>{let xx=i%5,yy=Math.floor(i/5),key=xx+','+yy;return '<span class="'+(walls.has(key)?'wall ':'')+(xx===x&&yy===y?'player ':'')+(key===goal?'goal':'')+'">'+(xx===x&&yy===y?'●':key===goal?'★':'')+'</span>';}).join('');}
    function move(d){let nx=x+(d==='left'?-1:d==='right'?1:0),ny=y+(d==='up'?-1:d==='down'?1:0);if(nx<0||nx>4||ny<0||ny>4||walls.has(nx+','+ny))return;x=nx;y=ny;setScore(score+10);draw();if(x===4&&y===4)finish();}
    a.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>move(b.dataset.d));keyHandler=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(({ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'})[e.key]);}};window.addEventListener('keydown',keyHandler);draw();
  }
  function runKeyboard(id) {
    const g=all.find(x=>x[0]===id), a=base(id,g[1],g[3]+' Use arrow keys or the on-screen controls.');
    let lane=1, ticks=0;const lanes=['LEFT','CENTER','RIGHT'];
    a.innerHTML='<div class="vgx-hint" id="vgxLane">LANE: CENTER</div><div class="vgx-track"><span id="vgxPlayer">🚗</span><span id="vgxHazard">⬇️</span></div><div class="vgx-controls"><button data-m="-1">←</button><button data-m="1">→</button></div>';
    function move(d){lane=Math.max(0,Math.min(2,lane+d));$('vgxLane').textContent='LANE: '+lanes[lane];$('vgxPlayer').style.left=(lane*42+8)+'%';setScore(score+1);}
    a.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>move(+b.dataset.m));
    keyHandler=e=>{if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1);};window.addEventListener('keydown',keyHandler);
    timer=setInterval(()=>{ticks++;let h=Math.floor(Math.random()*3);$('vgxHazard').style.left=(h*42+8)+'%';if(h===lane){finish();}else setScore(score+5);if(ticks>=18)finish();},850);
  }
  function runTiming(id) {
    const g=all.find(x=>x[0]===id),a=base(id,g[1],g[3]);let power=0,dir=1;
    a.innerHTML='<div class="vgx-hint">STOP THE POWER METER IN THE GREEN ZONE</div><div class="vgx-meter"><span id="vgxPower"></span></div><button class="vgx-greenpad" id="vgxStop">RELEASE / SHOOT</button>';
    const bar=$('vgxPower');timer=setInterval(()=>{power+=dir*4;if(power>=100||power<=0)dir*=-1;bar.style.width=power+'%';},35);
    $('vgxStop').onclick=()=>{clearInterval(timer);setScore(Math.max(0,1000-Math.abs(power-75)*18));a.insertAdjacentHTML('beforeend','<div class="vgx-hint">POWER: '+Math.round(power)+'%</div>');timeout=setTimeout(finish,1000);};
  }
  function runRhythm(id) {
    const a=base(id,'Beat Tap','Tap the pad when the moving pulse enters the target zone.');let hits=0;
    a.innerHTML='<div class="vgx-hint">TAP ON THE BEAT</div><div class="vgx-rhythm"><span id="vgxPulse"></span><i></i></div><button class="vgx-greenpad">TAP TO THE BEAT</button>';
    let phase=0;timer=setInterval(()=>{phase=(phase+5)%100;$('vgxPulse').style.left=phase+'%';},35);
    a.querySelector('button').onclick=()=>{if(ended)return;let accuracy=100-Math.abs(phase-50);if(accuracy>75){hits++;setScore(score+100);}else setScore(Math.max(0,score-20));if(hits>=8)finish();};
  }
  function runPong(id) {
    const a=base(id,all.find(x=>x[0]===id)[1],'Keep the ball in play. Click the paddle zone to return it.');let y=50,ball=50,dir=1;
    a.innerHTML='<div class="vgx-hint">CLICK THE PADDLE ZONE</div><div class="vgx-pong"><span id="vgxBall">●</span><span id="vgxPaddle"></span></div>';
    const field=a.querySelector('.vgx-pong');field.onclick=()=>{if(Math.abs(ball-y)<24){setScore(score+10);dir*=-1;}else setScore(Math.max(0,score-5));};
    timer=setInterval(()=>{ball+=dir*7;if(ball>95||ball<5){dir*=-1;if(Math.abs(ball-y)>24)finish();}y+=(50-y)*.2;$('vgxBall').style.top=ball+'%';$('vgxPaddle').style.top=y+'%';},100);
    timeout=setTimeout(finish,20000);
  }
  function runSnake(id) {
    const a=base(id,'Snake Evolution','Use arrow keys or buttons to collect the food.');let x=2,y=2,foodX=4,foodY=1,dir='right',steps=0;
    a.innerHTML='<div class="vgx-hint">COLLECT THE FOOD ●</div><div class="vgx-snake" id="vgxSnake"></div><div class="vgx-controls"><button data-dir="up">↑</button><button data-dir="left">←</button><button data-dir="down">↓</button><button data-dir="right">→</button></div>';
    function draw(){let m=$('vgxSnake');m.innerHTML=Array.from({length:36},(_,i)=>{let xx=i%6,yy=Math.floor(i/6);return '<span class="'+(xx===x&&yy===y?'player':xx===foodX&&yy===foodY?'food':'')+'"></span>';}).join('');}
    function turn(d){dir=d;}a.querySelectorAll('[data-dir]').forEach(b=>b.onclick=()=>turn(b.dataset.dir));
    keyHandler=e=>{if(e.key.startsWith('Arrow'))turn(({ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'})[e.key]);};window.addEventListener('keydown',keyHandler);
    timer=setInterval(()=>{if(dir==='up')y--;if(dir==='down')y++;if(dir==='left')x--;if(dir==='right')x++;steps++;if(x<0||x>5||y<0||y>5){finish();return;}if(x===foodX&&y===foodY){setScore(score+100);foodX=Math.floor(Math.random()*6);foodY=Math.floor(Math.random()*6);}draw();if(steps>35)finish();},450);draw();
  }
  function runPairs(id) {
    const a=base(id,'Memory Master','Reveal two cards at a time and find every matching pair.');const vals=['★','●','◆','▲','★','●','◆','▲'].sort(()=>Math.random()-.5);let open=[],matched=0;
    a.innerHTML='<div class="vgx-hint">FIND ALL FOUR PAIRS</div><div class="vgx-grid four">'+vals.map((v,i)=>'<button data-i="'+i+'">?</button>').join('')+'</div>';
    a.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{if(b.disabled||open.length===2)return;let i=+b.dataset.i;b.textContent=vals[i];open.push({b,v:vals[i]});if(open.length===2){if(open[0].v===open[1].v){open.forEach(x=>{x.b.disabled=true;x.b.classList.add('correct');});matched++;setScore(score+100);open=[];if(matched===4)finish();}else{let pair=open;open=[];timeout=setTimeout(()=>pair.forEach(x=>x.b.textContent='?'),650);}}});
  }
  function runCatch(id) {
    const a=base(id,'Catch It','Click falling stars. Avoid the trash icons.');
    let left=20;const clock=document.createElement('div');clock.className='vgx-clock';clock.textContent='TIME 20s';a.appendChild(clock);timeout=setTimeout(finish,20000);
    let tick=0;timer=setInterval(()=>{if(ended)return;tick++;const bad=Math.random()<.25,b=button(a,bad?'🗑️':'⭐',()=>{if(ended)return;if(bad){finish();return;}setScore(score+10);b.remove();},'vgx-fall');b.style.left=(5+Math.random()*85)+'%';b.style.top='10%';b.style.animationDuration=(1.2+Math.random())+'s';timeout=setTimeout(()=>b.remove(),2200);},650);
  }
  function runDefense(id) {
    const a=base(id,'Mini Tower Defense','Place towers on the board. Stop the red creeps reaching the exit.');let coins=3,waves=0;
    a.innerHTML='<div class="vgx-hint">PLACE DEFENDERS · TOWERS: <b id="vgxCoins">3</b></div><div class="vgx-grid three" id="vgxDefense">'+Array.from({length:9},(_,i)=>'<button data-i="'+i+'">'+(i===4?'🏁':'＋')+'</button>').join('')+'</div>';
    a.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{if(coins<=0||b.disabled)return;coins--;b.textContent='🗼';b.disabled=true;$('vgxCoins').textContent=coins;setScore(score+50);});
    timer=setInterval(()=>{waves++;const defended=a.querySelectorAll('button:disabled').length;setScore(score+Math.max(0,defended*5));if(waves>=8)finish();},1200);
  }
  function launch(id) {
    const g=all.find(x=>x[0]===id);if(!g)return;
    switch(g[4]){
      case'reflex':runReflex(id);break;case'reaction':runReaction(id);break;case'memory':runMemory(id);break;case'grid':runGrid(id);break;case'sliding':runSliding(id);break;case'word':runWord(id);break;case'maze':runMaze(id);break;case'keyboard':runKeyboard(id);break;case'timing':runTiming(id);break;case'rhythm':runRhythm(id);break;case'pong':runPong(id);break;case'snake':runSnake(id);break;case'pairs':runPairs(id);break;case'catch':runCatch(id);break;case'defense':runDefense(id);break;default:runReflex(id);
    }
  }
  function render() {
    const menu=$('arcadeMenu');if(!menu||$('vgxArcadeGrid'))return;
    const style=document.createElement('style');style.textContent=`
      #vgxArcadePanel{margin-top:28px;padding:20px;border:1px solid #00f3ff44;border-radius:20px;background:linear-gradient(140deg,#101827,#0b0b16)}
      #vgxArcadePanel h3{font-size:22px;font-weight:900;color:#00f3ff;margin-bottom:5px}
      #vgxArcadePanel .vgx-sub{font-size:12px;color:#9ca3af;margin-bottom:16px}
      #vgxArcadeSearch{width:100%;background:#080b13;border:1px solid #334155;border-radius:10px;padding:12px;color:#fff;margin-bottom:12px}
      #vgxArcadeGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}
      .vgx-card{border:1px solid #ffffff20;border-radius:14px;padding:15px;background:#121827;display:flex;flex-direction:column;min-height:160px}
      .vgx-card:hover{border-color:#00f3ff;transform:translateY(-2px);transition:.18s}
      .vgx-card .emoji{font-size:26px}.vgx-card h4{font-weight:900;color:#f8fafc;margin:7px 0 4px}.vgx-card p{font-size:11px;color:#9ca3af;flex:1}
      .vgx-card button{margin-top:12px;padding:9px;border-radius:8px;background:#00f3ff;color:#05070c;font-size:11px;font-weight:900}
      .vgx-arena{min-height:320px;background:radial-gradient(circle at 50% 20%,#192b40,#070a12 70%);border:1px solid #00f3ff44;border-radius:14px;position:relative;overflow:hidden;padding:18px;color:#fff;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px}
      .vgx-hint{font-size:12px;font-weight:900;letter-spacing:.12em;color:#9befff;text-align:center}
      .vgx-big{font-size:30px;font-weight:1000;color:#00f3ff;text-align:center}
      .vgx-action{border:0;border-radius:12px;padding:13px 18px;background:#00f3ff;color:#061018;font-weight:1000}
      .vgx-target{position:absolute;font-size:22px;width:48px;height:48px;border-radius:50%;padding:0;background:#ff2d8a;color:#fff;box-shadow:0 0 20px #ff2d8a88}
      .vgx-clock{position:absolute;top:10px;right:12px;color:#fff;font:900 12px monospace}
      .vgx-greenpad{padding:22px 28px;border-radius:14px;background:#00ff77;color:#061018;font-weight:1000;font-size:18px}
      .vgx-result{position:absolute;inset:0;background:#050914ed;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;z-index:20}
      .vgx-result b{color:#00f3ff;letter-spacing:.2em}.vgx-result strong{font-size:54px;color:#fff}.vgx-result span{color:#9ca3af}.vgx-result button{padding:12px 20px;background:#00f3ff;color:#05070c;border-radius:9px;font-weight:900}
      .vgx-grid{display:grid;grid-template-columns:repeat(3,minmax(55px,75px));gap:7px;justify-content:center}.vgx-grid.four{grid-template-columns:repeat(4,minmax(48px,65px))}.vgx-grid button{height:58px;border-radius:9px;background:#18283a;border:1px solid #00f3ff55;color:white;font-weight:900;font-size:18px}.vgx-grid button.correct{background:#075b42;border-color:#00ff77}.vgx-grid button.selected{outline:2px solid #ff2d8a}.vgx-grid button.empty{background:transparent;border:1px dashed #64748b}
      .vgx-pads{display:grid;grid-template-columns:repeat(2,100px);gap:12px}.vgx-pad{height:80px;border-radius:14px;opacity:.75;font-weight:900}.vgx-pad.lit{opacity:1;filter:brightness(1.8);box-shadow:0 0 25px white}.vgx-cyan{background:#00d9ff}.vgx-pink{background:#ff2d8a}.vgx-green{background:#00d879}.vgx-gold{background:#facc15}
      .vgx-maze{display:grid;grid-template-columns:repeat(5,42px);gap:3px}.vgx-maze span{height:42px;background:#162334;border-radius:5px;display:grid;place-items:center}.vgx-maze .wall{background:#05070b}.vgx-maze .player{background:#00a9d6}.vgx-maze .goal{background:#087a4a}
      .vgx-controls{display:flex;gap:8px;justify-content:center}.vgx-controls button{padding:10px 18px;background:#172b40;color:#fff;border:1px solid #00f3ff55;border-radius:8px;font-weight:900}
      .vgx-track{width:100%;height:190px;position:relative;background:repeating-linear-gradient(0deg,#121b2a 0 22px,#1b2a3d 23px 25px);border-radius:12px}.vgx-track span{position:absolute;font-size:26px;top:48%;transition:left .1s}.vgx-meter{width:85%;height:22px;background:#263346;border-radius:20px;overflow:hidden}.vgx-meter span{display:block;height:100%;width:0;background:linear-gradient(90deg,#ff4d6d,#facc15,#00ff77)}
      .vgx-rhythm{width:90%;height:28px;background:#253246;border-radius:20px;position:relative}.vgx-rhythm:after{content:'';position:absolute;left:50%;top:-5px;height:38px;width:3px;background:#00ff77}.vgx-rhythm span{position:absolute;top:0;width:14px;height:28px;border-radius:20px;background:#ff2d8a}
      .vgx-pong{height:240px;width:100%;position:relative;background:#07111e;border:1px solid #00f3ff55;border-radius:12px}.vgx-pong #vgxBall{position:absolute;left:50%;transform:translate(-50%,-50%);color:#00f3ff;font-size:22px}.vgx-pong #vgxPaddle{position:absolute;right:8px;width:10px;height:60px;background:#00ff77;border-radius:8px;transform:translateY(-50%)}
      .vgx-snake{display:grid;grid-template-columns:repeat(6,36px);gap:3px}.vgx-snake span{height:36px;background:#172334;border-radius:4px}.vgx-snake .player{background:#00d9ff}.vgx-snake .food{background:#ff2d8a}
      .vgx-fall{position:absolute;animation:vgxFall 2s linear forwards}@keyframes vgxFall{to{transform:translateY(260px)}}
      @media(max-width:480px){.vgx-arena{min-height:280px;padding:12px}.vgx-grid.four{grid-template-columns:repeat(4,48px)}}
    `;
    document.head.appendChild(style);
    const panel=document.createElement('section');panel.id='vgxArcadePanel';
    panel.innerHTML='<h3>⚡ ARCADE EXPANSION · 36 NEW GAMES</h3><p class="vgx-sub">More ways to play. Every game has its own score entry. Search and pick your next challenge.</p><input id="vgxArcadeSearch" type="search" placeholder="Search 36 mini-games…" aria-label="Search mini-games"><div id="vgxArcadeGrid"></div>';
    menu.appendChild(panel);
    const grid=$('vgxArcadeGrid');
    function paint(q=''){grid.innerHTML='';all.filter(g=>(g[1]+' '+g[3]).toLowerCase().includes(q.toLowerCase())).forEach(g=>{const card=document.createElement('article');card.className='vgx-card';card.innerHTML='<div class="emoji">'+g[2]+'</div><h4>'+esc(g[1])+'</h4><p>'+esc(g[3])+'</p><button type="button">PLAY NOW</button>';card.querySelector('button').onclick=()=>launch(g[0]);grid.appendChild(card);});}
    $('vgxArcadeSearch').addEventListener('input',e=>paint(e.target.value));paint();
  }
  window.launchArcadeExpansion=launch;
  window.stopArcadeExpansion=clearRun;
  const oldStop=window.stopActiveGame;
  if(typeof oldStop==='function'){window.stopActiveGame=function(){clearRun();return oldStop.apply(this,arguments);};}
  window.addEventListener('DOMContentLoaded',render);
  if(document.readyState!=='loading')render();
  document.addEventListener('click',e=>{if(e.target.closest('#gameplayContainer [onclick*="exitGame"]'))clearRun();});
})();