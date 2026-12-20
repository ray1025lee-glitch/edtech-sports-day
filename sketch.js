'use strict';
// 教科運動會三關：游泳、賽跑、淡江大橋單車競速。
const $=id=>document.getElementById(id), c=$('game'),g=c.getContext('2d'),H=675;
// 畫布填滿視窗，依螢幕比例動態計算可見寬度；角色不被拉寬。
let W=1200;
const images={}, missing=[];
function load(name,path){
  const im=new Image();images[name]=im;
  im.onerror=()=>{missing.push(path);$('status').textContent='找不到素材：'+missing.join('、')};
  im.src=path;
}
const swimFrames={idle:4,swim:8,boost:8,tired:4,win:4,lose:4};
const swimFps={idle:4,swim:10,boost:16,tired:5,win:6,lose:6};
for(const n of Object.keys(swimFrames))load('chen_'+n,'teacher/chen/'+n+'.png');
for(let i=1;i<=4;i++)load('pool'+i,'background/swim_pool_'+i+'.png');
load('run','teacher/david/run.png');
load('run_tired','teacher/david/run_tired.png');
load('run_back','background/run_back.png');
load('run_front','background/run_2.png');
load('ride','teacher/lee/ride.png');
load('ride_tired','teacher/lee/ride_tired.png');
load('ride_back','background/ride_back.png');
load('ride_front','background/ride_2.png');
load('main','ui/main_background.png');
load('logo','ui/sport_logo.png');

// 角色每格的實際裁切區域 [x,y,width,height]，依 ZIP 內 2172×724 原始素材校準。
const runNormal=[[44,169,208,375],[301,168,203,376],[561,165,202,379],[795,163,245,381],[1069,162,226,367],[1345,162,235,375],[1612,162,207,385],[1890,164,203,380]];
const runTired=[[36,171,229,346],[288,170,236,351],[560,166,194,360],[812,166,208,356],[1072,170,249,356],[1337,169,216,357],[1612,211,241,319],[1895,230,238,300]];
// 單車正常 8 幀；疲憊素材 5 幀全為下車喘氣。
const rideNormal=[[14,202,250,310],[286,202,249,310],[558,202,248,310],[828,202,249,310],[1101,202,249,310],[1372,202,249,310],[1643,202,250,310],[1916,202,249,310]];
const rideTired=[[23,171,395,320],[450,175,389,316],[871,180,393,311],[1295,181,408,310],[1721,176,379,315]];
const stages={
 swim:{name:'陳慶帆老師・游泳',sport:'游泳',place:'游泳池',teacher:'陳慶帆老師',topic:'程式設計',action:'划水',distance:100,base:2.15},
 run:{name:'顧大維老師・賽跑',sport:'賽跑',place:'學校附近的山',teacher:'顧大維老師',topic:'教育科技概論',action:'跑步',distance:100,base:2.15},
 ride:{name:'李世忠老師・騎車',sport:'騎車',place:'淡江大橋',teacher:'李世忠老師',topic:'數位音訊編輯與實習',action:'踩踏',distance:100,base:2.45}
};
const levels={easy:[.5,4,9,.85],normal:[.75,2,7,1],hard:[.9,1,5,1.15]};
const rand=(x,y)=>x+Math.random()*(y-x);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const racer=()=>({x:0,v:0,m:1,effect:0,state:'idle',since:0,energy:100,burst:0});
let phase='home',kind='swim',difficulty='normal',p=racer(),a=racer(),deck=[],history=[],elapsed=0,nextQ=0,question,deadline,aiAt,playerAnswer,aiAnswer,resultUntil,countUntil,winner,held=false,last=performance.now(),clock=0,cam=0;
const scene=()=>stages[kind];
// 勝利彩帶：抵達終點時先凍結競賽 10 秒，再開啟成績結算。
const celebrationDuration=10000;
let celebrationStart=0,confetti=[];
const confettiColors=['#ffce4c','#ff596c','#70ddff','#a7f06e','#b8a4ff','#ff92d8','#f4f7ff','#ffa64c'];
function makeConfetti(){
 return Array.from({length:720},(_,i)=>{
  // 10 秒多波：兩側每 0.9 秒重新噴發，上方始終落下彩帶。
  const burst=i<400,left=i%2===0;
  const wave=Math.floor(i/40);
  return {start:burst?wave*.88+rand(0,.28):rand(0,9.6),
   x:burst?(left?.10:.90):rand(.03,.97),y:burst?rand(.72,.88):rand(-.12,-.025),
   vx:burst?(left?1:-1)*rand(.08,.35):rand(-.045,.045),
   vy:burst?rand(-1.08,-.62):rand(.02,.17),
   gravity:burst?rand(.51,.72):rand(.06,.20),
   size:rand(6,13),length:rand(9,21),rotation:rand(0,Math.PI*2),spin:rand(-5,5),flip:rand(2,6),
   color:confettiColors[i%confettiColors.length]};
 });
}
function drawConfetti(now){
 const t=Math.max(0,(now-celebrationStart)/1000);
 for(const f of confetti){
  const age=t-f.start;if(age<0)continue;
  const x=(f.x+f.vx*age)*W,y=(f.y+f.vy*age+f.gravity*age*age/2)*H;
  if(x<-40||x>W+40||y>H+40||y<-60)continue;
  g.save();g.translate(x,y);g.rotate(f.rotation+f.spin*age);
  g.fillStyle=f.color;const flip=Math.cos(age*f.flip+f.rotation);
  const wid=Math.max(2,f.size*Math.abs(flip));
  g.fillRect(-wid/2,-f.length/2,wid,f.length);
  if(flip>0){g.fillStyle='#ffffff55';g.fillRect(-wid/2,-f.length/2,wid,Math.min(3,f.length))}
  g.restore();
 }
}
// 賽跑答錯為完全停止（倍率 0），與游泳答錯減速（倍率 0.6）分開。
const isResting=r=>kind!=='swim'&&r.m===0&&r.effect>0;
const loaded=im=>im&&im.complete&&im.naturalWidth>0;
function show(html,screen='panel'){
 $('overlay').dataset.screen=screen;$('stage').dataset.sport=kind;$('panel').innerHTML=html;$('overlay').hidden=false;$('stroke').hidden=true;
}
function hide(){ $('overlay').hidden=true;$('stroke').hidden=phase!=='race';$('stroke').disabled=isResting(p); }
function home(){
 hideCampus();gameAudio.leaveFinish();phase='home';$('celebration').hidden=true;confetti=[];held=false;cam=0;p=racer();a=racer();elapsed=0;$('home').hidden=true;$('hud').hidden=true;
 show('<img class="home-logo" src="ui/sport_logo.png" alt="教科運動會"><div class="home-actions"><button class="primary" id="choose">開始遊戲</button><button class="secondary" id="guide">遊戲說明</button></div>','home');
 $('choose').onclick=()=>enterCampus(true);$('guide').onclick=guide;
}
function guide(){
 hideCampus();phase='guide';$('home').hidden=false;$('hud').hidden=true;
 show('<div class="panel-head"><h2>遊戲說明</h2><button class="subtle" id="back">返回首頁</button></div><div class="guide-list"><div class="control-note"><span class="control-icon"><kbd>WASD</kbd></span><div><strong>校園探索</strong><p>使用 WASD、方向鍵或點擊地圖移動奶蛙；走到 L103、L105、L110 門口按 E 進入教室。接近教授再按 E 展開對談。</p></div></div><div class="control-note"><span class="control-icon"><kbd>SPACE</kbd></span><div><strong>實際運動</strong><p>反覆按下並放開 SPACE，或點擊畫面運動按鈕，持續加速。</p></div></div><div class="control-note"><span class="control-icon"><kbd>1–4</kbd></span><div><strong>限時知識問答</strong><p>10 秒內選擇答案。答對越快，加速倍率越高。</p></div></div><div class="control-note"><span class="control-icon">3 秒</span><div><strong>答錯或超時</strong><p>游泳減速；賽跑、騎車原地喘氣休息，不可前進。</p></div></div><div class="control-note"><span class="control-icon">100 m</span><div><strong>競賽目標</strong><p>搶先到達終點，完成競賽後可回顧錯題。</p></div></div></div>','guide');
 $('back').onclick=home;
}

// 關卡預覽直接用現有遊戲素材繪製，不依賴外部圖片。
function paintStagePreview(k){
 const can=$('preview-'+k);if(!can||typeof can.getContext!=='function'||can.dataset.ready==='true')return;
 const assets=k==='swim'?['pool1','chen_swim']:k==='run'?['run_back','run_front','run']:['ride_back','ride_front','ride'];
 if(assets.some(n=>!loaded(images[n])))return;
 const pg=can.getContext('2d'),w=can.width,h=can.height;pg.imageSmoothingEnabled=false;
 function fit(im){const ratio=Math.max(w/im.naturalWidth,h/im.naturalHeight);const dw=im.naturalWidth*ratio,dh=im.naturalHeight*ratio;pg.drawImage(im,(w-dw)/2,(h-dh)/2,dw,dh)}
 pg.fillStyle='#629db8';pg.fillRect(0,0,w,h);
 if(k==='swim'){
  pg.drawImage(images.pool1,0,0,w,h);
  const im=images.chen_swim,sw=im.naturalWidth/8,sh=im.naturalHeight;
  const dw=w*.31,dh=dw*sh/sw;
  pg.drawImage(im,Math.floor(sw*2),0,Math.floor(sw),sh,w*.69-dw/2,h*.82-dh*.75,dw,dh);
 }else{
  fit(images[k==='run'?'run_back':'ride_back']);
  fit(images[k==='run'?'run_front':'ride_front']);
  const im=images[k==='run'?'run':'ride'],rect=k==='run'?runNormal[3]:rideNormal[2];
  const [sx,sy,sw,sh]=rect,dh=h*.36,dw=sw*dh/sh;
  pg.drawImage(im,sx,sy,sw,sh,w*.73-dw/2,h*(k==='run'?.946:.985)-dh,dw,dh);
 }
 can.dataset.ready='true';
}
function stageMenu(){
 hideCampus();gameAudio.leaveFinish();phase='select';$('celebration').hidden=true;confetti=[];$('home').hidden=false;$('hud').hidden=true;
 const cards=Object.entries(stages).map(([key,st])=>'<button class="stage-choice '+key+'" id="'+key+'"><canvas class="stage-preview" id="preview-'+key+'" width="480" height="270" aria-hidden="true"></canvas><span class="stage-info"><span class="stage-title">'+st.sport+'</span><span class="stage-person">'+st.teacher+'</span><span class="stage-place">'+st.place+'</span><span class="stage-topic">'+st.topic+'</span><span class="stage-enter">進入關卡 <b>›</b></span></span></button>').join('');
 show('<div class="panel-head"><div><h2>選擇運動關卡</h2></div><button class="subtle" id="back">返回首頁</button></div><div class="stage-list">'+cards+'</div>','select');
 for(const key of Object.keys(stages)){$(key).onclick=()=>setup(key);paintStagePreview(key)}
 $('back').onclick=home;
}
function setup(k){
 hideCampus();gameAudio.leaveFinish();kind=k;phase='setup';cam=0;p=racer();a=racer();elapsed=0;$('home').hidden=false;$('hud').hidden=true;
 const penalty=kind==='ride'?'下車原地休息 3 秒':kind==='run'?'原地喘氣休息 3 秒':'疲憊減速 3 秒';
 const descriptions={easy:'輕鬆挑戰',normal:'標準競賽',hard:'高手挑戰'};
 const difficultyLabels={easy:'簡單',normal:'普通',hard:'困難'};
 let chosen=difficulty;
 const options=Object.keys(levels).map(l=>'<button class="difficulty-option" id="level_'+l+'" aria-pressed="'+(l===chosen)+'"><strong>'+difficultyLabels[l]+'</strong><small>'+descriptions[l]+'</small></button>').join('');
 show('<div class="panel-head"><h2>'+scene().name+'</h2><button class="subtle" id="back">返回教室</button></div><div class="setup-place"><span>'+scene().place+'<small>'+scene().topic+'</small></span><b>'+scene().distance+' m</b></div><span class="section-label">選擇難度</span><div class="difficulty-list">'+options+'</div><div class="screen-divider"></div><div class="control-note"><span class="control-icon"><kbd>SPACE</kbd></span><div><strong>連續按壓加速</strong><p>答對知識題可加速。</p></div></div><div class="control-note"><span class="control-icon">答錯</span><p class="penalty-note">'+penalty+'</p></div><div class="foot-actions"><button class="primary" id="start">開始比賽</button></div>','setup');
 for(const l of Object.keys(levels))$('level_'+l).onclick=()=>{chosen=l;for(const x of Object.keys(levels))$('level_'+x).setAttribute('aria-pressed',String(x===chosen))};
 $('start').onclick=()=>start(chosen);$('back').onclick=()=>enterClassroom(kind,true);
}
function start(level){
 hideCampus();difficulty=level;p=racer();a=racer();deck=shuffle(questionBanks[kind]);history=[];elapsed=0;nextQ=rand(6,11);cam=0;held=false;winner=null;phase='count';countUntil=performance.now()+3000;
 $('hud').hidden=false;$('stroke-text').textContent='點擊'+scene().action;
 show('<div class="ready-label">準備開始</div><h2 id="count">3</h2>','count');
}
function stroke(){if(phase==='race'&&!isResting(p)){if(kind==='swim')gameAudio.splash(performance.now());p.v=Math.min(kind==='ride'?4.4:3.8,p.v+(kind==='ride'?.60:.48))}}
window.addEventListener('keydown',e=>{
 // 音量設定內的鍵盤操作不觸發競賽按鍵。
 if(e.target?.closest?.('#audio-panel')||e.target?.id==='audio-settings'&&!$('audio-panel').hidden)return;
 if(e.code==='Space'&&['race','quiz','result','count'].includes(phase)){e.preventDefault();if(!held&&!e.repeat){held=true;stroke()}}
 if(phase==='quiz'&&['1','2','3','4'].includes(e.key)&&!e.repeat)answer(Number(e.key)-1);
});
window.addEventListener('keyup',e=>{if(e.code==='Space')held=false});
window.addEventListener('blur',()=>held=false);
$('stroke').addEventListener('pointerdown',e=>{e.preventDefault();stroke()});
$('stroke').addEventListener('click',e=>{if(e.detail===0)stroke()}); // 鍵盤/無障礙啟動
$('home').onclick=home;
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()}catch(e){$('status').textContent='請使用瀏覽器全螢幕功能。'}};
document.addEventListener('fullscreenchange',()=>$('fullscreen').textContent=document.fullscreenElement?'退出全螢幕':'⛶ 全螢幕');

// 原有 10 秒搶答、AI 機率與加減速倍率保留。
function quiz(now){
 phase='quiz';if(!deck.length)deck=shuffle(questionBanks[kind]);
 let q=deck.pop();question={text:q[0],options:shuffle(q.slice(1,5)),correct:q[1],why:q[5]};
 deadline=now+10000;let [prob,min,max]=levels[difficulty];aiAt=now+rand(min,max)*1000;aiAnswer=null;playerAnswer=null;
 show('<div class="quiz-top"><strong>'+scene().topic+' · 第 '+(history.length+1)+' 題</strong><div class="quiz-count">剩餘 <b id="seconds">10.0</b> 秒</div></div><progress id="timer" max="10" value="10" aria-label="答題剩餘時間"></progress><div id="quizStatus"><span id="quiz-player">玩家：思考中</span><span id="quiz-teacher">'+scene().teacher+'：思考中</span></div><h2 id="qtext"></h2><div id="answers"></div><p id="answer-hint">按數字鍵 1–4 或點擊答案作答</p>','quiz');
 $('qtext').textContent=question.text;
 question.options.forEach((o,i)=>{
  let b=document.createElement('button');b.className='answer-option';
  let key=document.createElement('kbd');key.textContent=String(i+1);
  let ans=document.createElement('span');ans.textContent=o;
  b.append(key,ans);b.onclick=()=>answer(i);$('answers').append(b)
 });
}
function answer(i){
 if(phase!=='quiz'||playerAnswer||performance.now()>=deadline||i<0||i>3)return;
 playerAnswer={value:question.options[i],time:Math.max(0,10-(deadline-performance.now())/1000)};
 for(const b of $('answers').children)b.disabled=true;
 $('answers').children[i].dataset.selected='true';
 $('answer-hint').textContent='已作答，等待對手完成';
}
function multiplier(r){if(r.value!==question.correct)return kind==='swim'?.6:0;return r.time<=2?2.5:r.time<=4?2:r.time<=6?1.6:r.time<=8?1.3:1.1}
function state(r,s){if(r.state!==s){r.state=s;r.since=clock}}
function resolve(now){
 phase='result';gameAudio.cue(playerAnswer.value===question.correct?'correct':'wrong');
 for(const [r,ans] of [[p,playerAnswer],[a,aiAnswer]]){
  r.m=multiplier(ans);r.effect=r.m>1?5:3;
  if(isResting(r)){r.v=0;r.burst=0}
  state(r,r.m>1?'boost':'tired')
 }
 history.push({q:question.text,correct:question.correct,why:question.why,player:playerAnswer,ai:aiAnswer});
 resultUntil=now+3000;
 const resultCard=(id,name)=>'<div class="result-card" id="result-'+id+'"><div class="result-person">'+name+'</div><strong class="result-verdict" id="verdict-'+id+'"></strong><div class="result-effect" id="effect-'+id+'"></div><p class="result-time" id="time-'+id+'"></p></div>';
 show('<h2>搶答結果</h2><div id="res" class="result-cards">'+resultCard('player','奶蛙')+resultCard('teacher',scene().teacher)+'</div><div class="answer-explanation"><span class="section-label">正確答案</span><div id="correct-answer"></div><p id="explain"></p></div><div class="continue-wrap"><div class="continue-meter"><div id="continue-progress"></div></div><span id="continue-seconds">3 秒後繼續比賽</span></div>','result');
 for(const [id,r,ans] of [['player',p,playerAnswer],['teacher',a,aiAnswer]]){
  const correct=ans.value===question.correct;
  $('result-'+id).dataset.correct=String(correct);
  $('verdict-'+id).textContent=correct?'答對':ans.value===null?'超時':'答錯';
  $('effect-'+id).textContent=isResting(r)?'原地休息 3 秒':r.m>1?'加速 ×'+r.m:'減速 ×'+r.m;
  $('time-'+id).textContent='作答時間 '+ans.time.toFixed(2)+' 秒';
 }
 $('correct-answer').textContent=question.correct;
 $('explain').textContent=question.why;
}
function finish(w){
 winner=w;state(p,w==='player'?'win':'lose');state(a,w==='ai'?'win':'lose');
 p.v=0;a.v=0;
 if(p.x>=100){
  gameAudio.finish(w,true);phase='celebrate';celebrationStart=performance.now();confetti=makeConfetti();
  $('overlay').hidden=true;$('stroke').hidden=true;
  $('celebration').innerHTML='<strong>'+(w==='player'?'奶蛙獲勝！':'抵達終點！')+'</strong>';$('celebration').hidden=false;
  return;
 }
 gameAudio.finish(w,false);showResults(w);
}
function showResults(w){
 if(phase==='celebrate')gameAudio.leaveFinish();
 markCampusComplete(kind);winner=w;phase='end';$('celebration').hidden=true;confetti=[];
 let correct=history.filter(h=>h.player.value===h.correct),wrong=history.filter(h=>h.player.value!==h.correct),avg=history.length?history.reduce((s,h)=>s+h.player.time,0)/history.length:0;
 const stat=(label,value,unit)=>'<div class="stat"><span>'+label+'</span><b>'+value+'</b><small>'+unit+'</small></div>';
 show('<div class="finish-head"><h2 class="finish-result">'+(w==='player'?'你贏了！':scene().teacher+'獲勝！')+'</h2><p class="finish-context">'+scene().place+'・'+scene().sport+'</p></div><div class="stats">'+stat('比賽時間',elapsed.toFixed(1),'秒')+stat('答對題數',correct.length+'/'+history.length,'題')+stat('平均作答',history.length?avg.toFixed(2):'—','秒')+'</div>'+(wrong.length?'<h3 class="review-title">錯題回顧</h3>':'<h3 class="review-title">'+(history.length?'全部答對！':'本場未觸發知識問答')+'</h3>')+'<div id="review"></div><div class="foot-actions"><button class="secondary" id="other">返回走廊</button><button class="primary" id="again">再玩一次</button></div>','end');
 for(const h of wrong){
  let d=document.createElement('article');d.className='review-item';let q=document.createElement('p');q.textContent=h.q;
  let answer=document.createElement('p');answer.className='review-correct';answer.textContent='正解：'+h.correct;
  let why=document.createElement('p');why.className='review-explain';why.textContent=h.why;
  d.append(q,answer,why);$('review').append(d);
 }
 $('again').onclick=()=>setup(kind);$('other').onclick=()=>enterCampus(false);
}
function update(now,dt){
 if(campusPhases.includes(phase)){updateCampus(dt);return}
 if(phase==='count'){if(now>=countUntil){phase='race';hide()}else $('count').textContent=Math.ceil((countUntil-now)/1000)}
 else if(phase==='quiz'){
  if(!aiAnswer&&now>=aiAt){let ok=Math.random()<levels[difficulty][0];aiAnswer={value:ok?question.correct:shuffle(question.options.filter(x=>x!==question.correct))[0],time:10-(deadline-aiAt)/1000}}
  const remaining=Math.max(0,(deadline-now)/1000);
  $('timer').value=remaining;$('timer').dataset.low=String(remaining<=3);
  $('seconds').textContent=remaining.toFixed(1);
  $('quiz-player').textContent='玩家：'+(playerAnswer?'已作答':'思考中');$('quiz-player').dataset.done=String(!!playerAnswer);
  $('quiz-teacher').textContent=scene().teacher+'：'+(aiAnswer?'已作答':'思考中');$('quiz-teacher').dataset.done=String(!!aiAnswer);
  if(now>=deadline||playerAnswer&&aiAnswer){playerAnswer??={value:null,time:10};aiAnswer??={value:null,time:10};resolve(now)}
 }else if(phase==='result'){
  const remaining=Math.max(0,resultUntil-now);
  $('continue-progress').style.width=(remaining/30)+'%';
  $('continue-seconds').textContent=Math.ceil(remaining/1000)+' 秒後繼續比賽';
  if(now>=resultUntil){phase='race';nextQ=elapsed+rand(6,11);hide()}
 }else if(phase==='celebrate'){
  if(now-celebrationStart>=celebrationDuration)showResults(winner);
 }else if(phase==='race'){
  elapsed+=dt;
  p.v=isResting(p)?0:Math.max(0,p.v-dt*(kind==='ride'?.95:1.25));
  if(isResting(a)){
   a.v=0;a.burst=0;a.energy=Math.min(100,a.energy+6*dt);
  }else{
   a.burst=Math.max(0,a.burst-dt);
   if(a.burst===0&&a.energy>35&&(Math.random()<dt*.13||a.x>85))a.burst=rand(1.5,3);
   a.energy=Math.max(0,Math.min(100,a.energy+dt*(a.burst?-15:6)));
   a.v=(a.energy<15?1.3:a.burst?3.1:scene().base)*levels[difficulty][3];
  }
  let oldP=p.x,oldA=a.x,ps=p.v*p.m,as=a.v*a.m;
  for(const r of [p,a]){
   // 休息時間不移動、不蓄力；另一名選手仍可照常前進。
   if(isResting(r)){r.v=0;state(r,'tired')}
   else{r.x=Math.min(100,r.x+r.v*r.m*dt)}
   r.effect=Math.max(0,r.effect-dt);if(r.effect<1e-8){r.effect=0;r.m=1}
   state(r,r.m<1||kind!=='ride'&&r===a&&a.energy<15?'tired':r.m>1||r===a&&a.burst?'boost':r.v<.5?(kind==='swim'?'tired':'idle'):'swim');
  }
  if(p.x>=100||a.x>=100){let tp=(100-oldP)/(ps||.0001),ta=(100-oldA)/(as||.0001);finish(p.x>=100&&(a.x<100||tp<=ta)?'player':'ai')}
  else if(elapsed>=nextQ)quiz(now);
 }
}
function cover(im){let ratio=Math.max(W/im.naturalWidth,H/im.naturalHeight),dw=im.naturalWidth*ratio,dh=im.naturalHeight*ratio;g.drawImage(im,(W-dw)/2,(H-dh)/2,dw,dh)}
function worldX(r){
 let finish=kind==='swim'?3*W+W*(r===p?.735:.665)-105:3*W+W*.77;
 const start=Math.min(180,W*.30);return start+r.x/100*(finish-start)
}
function drawLoop(im,offset,rate){
 if(!loaded(im))return;
 // 等比例縮放；原始圖左右邊緣不同，以交替鏡像拼接避免硬切接縫。
 let tileW=im.naturalWidth*H/im.naturalHeight,shift=offset*rate;
 let index=Math.floor(shift/tileW),x=index*tileW-shift;
 for(;x<W;x+=tileW,index++){
  let left=Math.round(x),right=Math.round(x+tileW),width=right-left;
  g.save();
  if(index%2!==0){g.translate(right,0);g.scale(-1,1);g.drawImage(im,0,0,width,H)}
  else g.drawImage(im,left,0,width,H);
  g.restore();
 }
}
function drawPool(){
 for(let i=0;i<4;i++){
  let x=i*W-cam,im=images['pool'+(i+1)];
  if(loaded(im))g.drawImage(im,Math.round(x),0,W+1,H);
  else{g.fillStyle='#a7d9e7';g.fillRect(x,0,W,H*.43);g.fillStyle='#168eb7';g.fillRect(x,H*.43,W,H*.57)}
 }
}
function drawForest(){
 g.fillStyle='#80c3ed';g.fillRect(0,0,W,H);
 drawLoop(images.run_back,cam+400,.2);
 drawLoop(images.run_front,cam+400,1);
}
function label(text,x,y,color){
 g.font='bold 19px "Microsoft JhengHei", "Noto Sans TC", "Noto Sans CJK TC", system-ui, sans-serif';g.textAlign='center';g.lineWidth=5;g.strokeStyle='#082238';g.strokeText(text,x,y);g.fillStyle=color;g.fillText(text,x,y);
}
function drawSwimmer(r,y,name,color){
 const x=worldX(r)-cam,stateName=r.state,im=images['chen_'+stateName],n=swimFrames[stateName];
 let f=Math.floor((clock-r.since)*swimFps[stateName]);f=['win','lose'].includes(stateName)?Math.min(n-1,f):f%n;
 if(loaded(im)){let sw=im.naturalWidth/n,sh=im.naturalHeight,scale=Math.min(210/sw,125/sh),dw=sw*scale,dh=sh*scale;g.drawImage(im,Math.floor(f*sw),0,Math.floor(sw),sh,x-dw/2,y-dh*.75,dw,dh)}
 else{g.fillStyle=color;g.fillRect(x-42,y-15,80,22)}
 label(name,x,y-75,color);if(r.m!==1)label('×'+r.m,x,y+40,color)
}
function drawRunner(r,y,name,color,scale,laneOffset=0){
 const x=worldX(r)-cam+laneOffset,t=clock-r.since,tired=r.state==='tired'||r.state==='lose';
 let im=images[tired?'run_tired':'run'],rects=tired?runTired:runNormal;
 // 疲憊動畫前六幀過渡，最後兩幀循環喘氣；正常跑步八幀循環。
 let frame=tired?(isResting(r)?6+Math.floor(Math.max(0,t)*4)%2:Math.floor(t*9)<6?Math.floor(t*9):6+Math.floor(Math.max(0,t-6/9)*4)%2):['idle','win'].includes(r.state)?0:Math.floor(t*(r.state==='boost'?15:10))%8;
 frame=Math.max(0,Math.min(7,frame));
 const [sx,sy,sw,sh]=rects[frame],dw=sw*scale,dh=sh*scale;
 g.fillStyle='#16232b44';g.beginPath();g.ellipse(x,y-1,dw*.38,5,0,0,Math.PI*2);g.fill();
 if(loaded(im))g.drawImage(im,sx,sy,sw,sh,x-dw/2,y-dh,dw,dh);else{g.fillStyle=color;g.fillRect(x-20,y-80,40,80)}
 label(name,x,y-dh-12,color);if(isResting(r))label('休息 '+Math.ceil(r.effect)+'s',x,y-dh-36,color);else if(r.m!==1)label('×'+r.m,x,y-dh-36,color);
}
// 單塔主橋只繪製一次；橋塔以外使用同張圖的兩端欄杆與路面延伸。
function drawBridge(){
 g.fillStyle='#79c9ed';g.fillRect(0,0,W,H);
 drawLoop(images.ride_back,cam+300,.2);
 const im=images.ride_front;
 if(!loaded(im)){g.fillStyle='#737b81';g.fillRect(0,H*.93,W,H*.07);return}
 const bh=H*.95,by=H-bh,scale=bh/im.naturalHeight,tileW=im.naturalWidth*scale;
 // 塔身放在賽程前中段；不做橋塔循環複製。
 const towerWorld=1.58*W;
 const left=towerWorld-tileW*.52-cam,right=left+tileW;
 const srcStrip=318,stripW=srcStrip*scale;
 // 左側、右側的延伸區域分開裁剪，避免兩層透明欄杆重疊。
 function extend(start,end,sx,origin){
  if(end<=start)return;
  g.save();g.beginPath();g.rect(start,0,end-start,H);g.clip();
  let x=origin+Math.floor((start-origin)/stripW)*stripW;
  for(;x<end;x+=stripW){
   let l=Math.round(x),r=Math.round(x+stripW);
   g.drawImage(im,sx,0,srcStrip,im.naturalHeight,l,by,r-l,bh);
  }
  g.restore();
 }
 if(left>0)extend(0,Math.min(W,left),0,left);
 if(right<W)extend(Math.max(0,right),W,im.naturalWidth-srcStrip,right);
 if(right>0&&left<W)g.drawImage(im,Math.round(left),by,Math.round(right)-Math.round(left),bh);
 // 細小的分道標線隨近景移動，兩人的輪胎位置都在橋面上。
 g.fillStyle='#e5e9ed88';
 let laneShift=((cam%100)+100)%100;
 for(let x=-laneShift;x<W;x+=100)g.fillRect(x,H*.964,41,2);
}
function drawCyclist(r,y,name,color,scale,laneOffset=0){
 const x=worldX(r)-cam+laneOffset,t=Math.max(0,clock-r.since);
 const tired=isResting(r)||r.state==='lose';
 const im=images[tired?'ride_tired':'ride'];
 const frames=tired?rideTired:rideNormal;
 const frame=tired?Math.floor(t*5)%frames.length:
  r.state==='idle'||r.state==='win'?0:Math.floor(t*(r.state==='boost'?15:10))%frames.length;
 const [sx,sy,sw,sh]=frames[frame],dw=sw*scale,dh=sh*scale;
 // 疲憊圖中單車在左、人物在右；以單車中心對齊正常騎乘圖。
 const anchor=tired?Math.min(125,sw/2)*scale:dw/2;
 g.fillStyle='#14232d55';g.beginPath();g.ellipse(x+(tired?dw/2-anchor:0),y-1,dw*.42,4,0,0,Math.PI*2);g.fill();
 if(loaded(im))g.drawImage(im,sx,sy,sw,sh,x-anchor,y-dh,dw,dh);
 else{g.fillStyle=color;g.fillRect(x-20,y-80,40,80)}
 const labelX=x+(tired?dw/2-anchor:0);
 label(name,labelX,y-dh-10,color);
 if(isResting(r))label('休息 '+Math.ceil(r.effect)+'s',labelX,y-dh-34,color);
 else if(r.m!==1)label('×'+r.m,labelX,y-dh-34,color);
}
function drawBikeFinish(x){
 if(x<-15||x>W+15)return;
 for(let i=0;i<5;i++){g.fillStyle=i%2?'#142333':'#f5f2e3';g.fillRect(x-8,H*.925+i*H*.014,16,H*.014)}
 g.fillStyle='#f4f8fa';g.fillRect(x-2,H*.785,5,H*.145);
 for(let j=0;j<3;j++)for(let i=0;i<4;i++){g.fillStyle=(i+j)%2?'#182633':'#f5f2e3';g.fillRect(x+3+i*11,H*.785+j*11,11,11)}
}
// HTML HUD：維持等比畫面與角色尺寸，介面文字不隨畫布拉伸。
function drawProgress(){
 $('hud-title').textContent=scene().name;
 $('hud-time').textContent=elapsed.toFixed(1)+' 秒';
 $('teacher-name').textContent=scene().teacher+' AI';
 $('hud-total').textContent='終點 '+scene().distance+' m';
 for(const [key,r] of [['player',p],['teacher',a]]){
  $(key+'-distance').textContent=r.x.toFixed(1)+' m';
  $(key+'-progress').style.width=Math.min(100,r.x)+'%';
  const status=$(key+'-status');
  status.dataset.state=r.state;
  status.textContent=isResting(r)?'休息 '+Math.ceil(r.effect)+' 秒':r.m>1?'加速 ×'+r.m:r.m<1?'疲憊 ×'+r.m:r.state==='tired'?'疲憊':r.state==='boost'?'衝刺':'';
 }
}
function render(dt){
 const dpr=Math.min(window.devicePixelRatio||1,2),cw=Math.max(1,Math.round(c.clientWidth*dpr)),ch=Math.max(1,Math.round(c.clientHeight*dpr));
 const oldW=W;W=H*cw/ch;
 if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch}
 // 視窗變動時同步調整相機，避免瞬間移到空白場景。
 if(Math.abs(W-oldW)>.01)cam=Math.max(0,Math.min(W*3,worldX(p)-W*.35));
 g.setTransform(cw/W,0,0,ch/H,0,0);g.imageSmoothingEnabled=false;g.clearRect(0,0,W,H);
 if(campusPhases.includes(phase)){renderCampus(dt);return}
 if(['home','guide','select'].includes(phase)){
  if(loaded(images.main))cover(images.main);else{g.fillStyle='#183d51';g.fillRect(0,0,W,H)}
  if(phase==='select')for(const key of Object.keys(stages))paintStagePreview(key);
  return;
 }
 let target=Math.max(0,Math.min(W*3,worldX(p)-W*.35));
 // 玩家休息期間相機完全固定，兩層背景也不再捲動。
 if(!isResting(p))cam+=(target-cam)*Math.min(1,dt*7);
 if(phase==='race'){
  $('stroke').disabled=isResting(p);
  $('stroke-text').textContent=isResting(p)?'休息中 '+Math.ceil(p.effect)+' 秒':'點擊'+scene().action;
 }else{$('stroke').disabled=false}
 if(kind==='swim'){
  drawPool();drawSwimmer(a,H*.65,scene().teacher+' AI','#ffb15e');drawFrogRacer(p,H*.83,'奶蛙','#ffe285');
 }else if(kind==='ride'){
  drawBridge();
  drawBikeFinish(worldX({...p,x:100})-cam);
  const gap=Math.min(60,W*.085);
  drawCyclist(a,H*.949,scene().teacher+' AI','#ffb15e',.32,-gap*(1-a.x/100));
  drawFrogRacer(p,H*.988,'奶蛙','#ffe285',gap*(1-p.x/100));
 }else{
  drawForest();
  const finishX=worldX({...p,x:100})-cam;
  if(finishX>-15&&finishX<W+15){
   for(let i=0;i<6;i++){g.fillStyle=i%2?'#142333':'#f5f2e3';g.fillRect(finishX-10,568+i*11,20,11)}
   g.fillStyle='#fff9df';g.fillRect(finishX-3,466,6,103);
   for(let j=0;j<3;j++)for(let i=0;i<4;i++){g.fillStyle=(i+j)%2?'#182633':'#f5f2e3';g.fillRect(finishX+3+i*13,466+j*13,13,13)}
  }
  // 前景道路在畫面底部，兩位選手的腳底均貼到道路。
  // 每條跑道的視覺偏移只依自己的進度決定；對手經過時不會讓休息中的角色滑動。
  const gap=Math.min(38,W*.075);
  drawRunner(a,H*.903,scene().teacher+' AI','#ffb15e',.30,-gap*(1-a.x/100));
  drawFrogRacer(p,H*.948,'奶蛙','#ffe285',gap*(1-p.x/100));
 }
 if(phase==='celebrate')drawConfetti(performance.now());
 if(phase!=='setup')drawProgress();
}
function loop(now){
 let dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
 if(!['quiz','result'].includes(phase))clock+=dt;
 update(now,dt);gameAudio.sync(phase,kind,p);render(dt);requestAnimationFrame(loop);
}
addCampAssets();home();gameAudio.sync(phase,kind,p);requestAnimationFrame(loop);
