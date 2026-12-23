
'use strict';

const CAMPUS_W=1200,CAMPUS_H=675;
const classrooms={
 ride:{room:'L103',name:'李世忠老師',course:'數位音訊編輯與實習',color:'#a9e5b8',folder:'lee',map:'L103_lee_classroom.png',
  door:[438,461],approach:[438,429],sign:[452,512],npc:[634,272],spawn:[344,578],
  paths:[[[344,578],[350,530],[497,550],[553,481],[625,385],[665,331],[634,272]],[[497,550],[630,608],[755,608]],[[350,530],[290,496]]],width:21},
 swim:{room:'L105',name:'陳慶帆老師',course:'程式設計',color:'#89dcff',folder:'chen',map:'L105_chen_classroom.png',
  door:[439,382],approach:[437,408],sign:[442,343],npc:[650,249],spawn:[344,578],
  paths:[[[344,578],[354,526],[387,483],[456,395],[529,307],[569,246],[650,249]],[[354,526],[518,582],[630,617],[754,613]]],width:20},
 run:{room:'L110',name:'顧大維老師',course:'教育科技概論',color:'#ffd16d',folder:'david',map:'L110_david_classroom.png',
  door:[913,251],approach:[907,282],sign:[917,202],npc:[315,356],spawn:[314,586],
  paths:[[[314,586],[324,574],[365,579],[425,591],[464,570],[459,538],[450,494],[416,459],[384,431],[350,399],[322,370],[315,356]],[[425,591],[510,608],[608,606]],[[464,570],[532,561]]],width:12}
};

// L110 地板及家具碰撞範圍
const L110_FLOOR=[[119,448],[548,220],[965,418],[1007,439],[789,609],[768,622],[466,622],[385,588],[366,565],[340,578],[340,636],[297,613],[297,542],[235,509],[119,448]];

const L110_OBSTACLES=[
 {name:'equipment',points:[[242,360],[298,339],[320,350],[318,361],[252,381],[242,373]]},
 {name:'lectern',points:[[316,345],[384,316],[406,326],[403,337],[326,364],[316,356]]},
 {name:'desk-1',points:[[484,311],[587,273],[609,287],[608,307],[531,338],[502,331]]},
 {name:'desk-2',points:[[554,350],[657,312],[680,325],[679,345],[600,379],[572,372]]},
 {name:'desk-3',points:[[631,390],[735,351],[757,365],[756,387],[679,419],[647,412]]},
 {name:'desk-4',points:[[707,427],[811,390],[837,403],[835,425],[755,459],[723,452]]},
 {name:'desk-5',points:[[782,466],[896,423],[920,439],[921,457],[836,501],[804,495]]},
 {name:'desk-6',points:[[331,396],[435,361],[460,373],[459,395],[380,425],[349,417]]},
 {name:'desk-7',points:[[400,438],[501,400],[524,414],[523,435],[453,468],[420,459]]},
 {name:'desk-8',points:[[476,482],[578,444],[602,457],[601,479],[528,513],[495,506]]},
 {name:'desk-9',points:[[550,526],[659,483],[684,497],[683,519],[603,562],[570,555]]},
 {name:'desk-10',points:[[628,570],[739,526],[768,542],[767,562],[684,606],[649,599]]},
 {name:'desk-11',points:[[193,461],[287,423],[310,437],[309,458],[235,486],[210,480]]},
 {name:'desk-12',points:[[258,504],[351,469],[376,483],[375,503],[301,533],[273,526]]},
 {name:'desk-13',points:[[328,548],[419,512],[444,528],[443,548],[371,578],[341,570]]},
 {name:'stairs',points:[[965,396],[1018,363],[1085,395],[1010,442],[965,424]]}
];

const L110_BOUNDS=L110_OBSTACLES.map(o=>({
 ...o,
 minX:Math.min(...o.points.map(p=>p[0])),
 maxX:Math.max(...o.points.map(p=>p[0])),
 minY:Math.min(...o.points.map(p=>p[1])),
 maxY:Math.max(...o.points.map(p=>p[1]))
}));

const L110_FOOT=[[0,0],[-8,0],[8,0],[0,-4],[0,4],[-5,-3],[5,-3],[-5,3],[5,3]];
const L110_STEP=4;
const L110_COLS=Math.floor(CAMPUS_W/L110_STEP)+1;
const L110_ROWS=Math.floor(CAMPUS_H/L110_STEP)+1;

let l110Nav=null,l110Connections=null;
let collisionDebug=typeof location!=='undefined'&&new URLSearchParams(location.search).get('collision')==='1';

const isL110=()=>phase==='classroom'&&campusState.room==='run';

function polygonContains(x,y,poly){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [ax,ay]=poly[i],[bx,by]=poly[j];
  if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
 }
 return inside;
}

function l110Walkable(x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y)||campDist(x,y,classrooms.run.npc)<21)return false;
 if(!polygonContains(x,y,L110_FLOOR))return false;
 const nearby=L110_BOUNDS.filter(o=>x+8>=o.minX&&x-8<=o.maxX&&y+4>=o.minY&&y-4<=o.maxY);
 return L110_FOOT.every(([dx,dy])=>{
  const px=x+dx,py=y+dy;
  return polygonContains(px,py,L110_FLOOR)&&!nearby.some(o=>polygonContains(px,py,o.points));
 });
}

function l110SegmentClear(a,b){
 const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5));
 for(let i=0;i<=count;i++){
  const t=i/count;
  if(!l110Walkable(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))return false;
 }
 return true;
}

function getL110Grid(){
 if(l110Nav)return l110Nav;
 const pass=new Uint8Array(L110_COLS*L110_ROWS);
 for(let gy=0;gy<L110_ROWS;gy++)
  for(let gx=0;gx<L110_COLS;gx++)
   pass[gy*L110_COLS+gx]=Number(l110Walkable(gx*L110_STEP,gy*L110_STEP));
 l110Nav=pass;
 return pass;
}

const L110_DIRECTIONS=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];

function l110CellPoint(i){
 return [(i%L110_COLS)*L110_STEP,Math.floor(i/L110_COLS)*L110_STEP];
}

function l110GetConnections(pass){
 if(l110Connections)return l110Connections;
 const links=new Uint8Array(pass.length);
 for(let u=0;u<pass.length;u++){
  if(!pass[u])continue;
  const ux=u%L110_COLS,uy=Math.floor(u/L110_COLS),up=l110CellPoint(u);
  for(const k of [0,2,4,6]){
   const [dx,dy]=L110_DIRECTIONS[k],x=ux+dx,y=uy+dy;
   if(x<0||x>=L110_COLS||y<0||y>=L110_ROWS)continue;
   const v=y*L110_COLS+x;
   if(!pass[v]||(dx&&dy&&(!pass[uy*L110_COLS+x]||!pass[y*L110_COLS+ux])))continue;
   if(!l110SegmentClear(up,l110CellPoint(v)))continue;
   links[u]|=1<<k;
   links[v]|=1<<(k^1);
  }
 }
 l110Connections=links;
 return links;
}

function l110NearestCell(pt,pass,allowed=()=>true){
 let best=-1,d=Infinity;
 for(let i=0;i<pass.length;i++){
  if(!pass[i]||!allowed(i))continue;
  const [x,y]=l110CellPoint(i),v=(pt[0]-x)**2+(pt[1]-y)**2;
  if(v<d){best=i;d=v}
 }
 return best;
}

function l110Route(from,to){
 if(!l110Walkable(...from))return [];
 if(l110Walkable(...to)&&l110SegmentClear(from,to))return [to];

 const pass=getL110Grid(),size=pass.length,links=l110GetConnections(pass);

 let start=l110NearestCell(from,pass,i=>
  Math.abs(l110CellPoint(i)[0]-from[0])<=12&&
  Math.abs(l110CellPoint(i)[1]-from[1])<=12&&
  l110SegmentClear(from,l110CellPoint(i))
 );

 if(start<0)return [];

 const prev=new Int32Array(size);
 prev.fill(-2);
 prev[start]=-1;

 const queue=new Int32Array(size);
 let head=0,tail=0;
 queue[tail++]=start;

 while(head<tail){
  const u=queue[head++],ux=u%L110_COLS,uy=Math.floor(u/L110_COLS);
  for(let k=0;k<8;k++){
   if(!(links[u]&(1<<k)))continue;
   const [dx,dy]=L110_DIRECTIONS[k],v=(uy+dy)*L110_COLS+ux+dx;
   if(prev[v]!==-2)continue;
   prev[v]=u;
   queue[tail++]=v;
  }
 }

 const end=l110NearestCell(to,pass,i=>prev[i]!==-2);
 if(end<0)return [];

 const points=[];
 for(let i=end;i!==-1;i=prev[i])points.unshift(l110CellPoint(i));

 if(l110Walkable(...to)&&l110SegmentClear(points.at(-1),to))points.push(to);

 const result=[];
 let anchor=from,index=0;

 while(index<points.length){
  let far=index;
  for(let j=index+1;j<points.length;j++){
   if(l110SegmentClear(anchor,points[j]))far=j;
   else break;
  }
  if(!l110SegmentClear(anchor,points[far]))return [];
  if(campDist(...anchor,points[far])>.1)result.push(points[far]);
  anchor=points[far];
  index=far+1;
 }
 return result;
}

function moveL110(pos,mx,my){
 const steps=Math.max(1,Math.ceil(Math.hypot(mx,my)/1.5));
 mx/=steps;
 my/=steps;
 for(let i=0;i<steps;i++){
  const nx=pos.x+mx,ny=pos.y+my;
  if(l110Walkable(nx,ny)){
   pos.x=nx;
   pos.y=ny;
   continue;
  }
  if(campusState.route.length){
   campusState.route=[];
   break;
  }
  if(l110Walkable(nx,pos.y))pos.x=nx;
  if(l110Walkable(pos.x,ny))pos.y=ny;
 }
}

// 家具前景遮擋
const L110_DEPTH=[
 [[480,259],[584,221],[611,231],[610,309],[531,338],[502,331],[484,322]],
 [[550,299],[656,261],[681,271],[680,346],[600,379],[572,372],[554,362]],
 [[626,338],[733,299],[759,311],[758,388],[679,419],[647,412],[631,405]],
 [[701,376],[810,336],[837,349],[836,425],[755,459],[723,452],[707,444]],
 [[776,417],[895,375],[923,389],[921,457],[836,501],[804,495],[782,484]],
 [[330,350],[434,311],[461,324],[459,395],[380,425],[349,417],[333,411]],
 [[398,391],[500,351],[526,365],[523,435],[453,468],[420,459],[400,447]],
 [[473,435],[576,396],[604,409],[601,479],[528,513],[495,506],[476,496]],
 [[547,478],[657,437],[685,450],[683,519],[603,562],[570,555],[550,544]],
 [[623,521],[739,481],[769,493],[767,562],[684,606],[649,599],[628,589]],
 [[189,414],[285,375],[312,387],[309,458],[235,486],[210,480],[193,474]],
 [[254,459],[349,422],[377,435],[375,503],[301,533],[273,526],[258,519]],
 [[324,504],[417,467],[445,480],[443,548],[371,578],[341,570],[328,560]]
];

function drawL110Depth(im,x,y){
 for(let i=0;i<L110_DEPTH.length;i++){
  const obstacle=L110_BOUNDS[i+2];
  if(x<obstacle.minX-28||x>obstacle.maxX+28||y<obstacle.minY-70||y>obstacle.maxY+6)continue;
  const px=Math.max(obstacle.minX+.1,Math.min(obstacle.maxX-.1,x));
  const ys=[];
  for(let j=0,k=obstacle.points.length-1;j<obstacle.points.length;k=j++){
   const a=obstacle.points[k],b=obstacle.points[j];
   if((a[0]>px)!==(b[0]>px))ys.push(a[1]+(b[1]-a[1])*(px-a[0])/(b[0]-a[0]));
  }
  if(!ys.length||y>=Math.min(...ys)+2)continue;
  g.save();
  g.beginPath();
  g.rect(x-30,y-70,60,77);
  g.clip();
  g.beginPath();
  L110_DEPTH[i].forEach(([vx,vy],n)=>n?g.lineTo(vx,vy):g.moveTo(vx,vy));
  g.closePath();
  g.clip();
  g.drawImage(im,0,0,CAMPUS_W,CAMPUS_H);
  g.restore();
 }
}

function drawL110Collision(){
 const polygon=(points,fill,stroke)=>{
  g.beginPath();
  points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  g.closePath();
  g.fillStyle=fill;
  g.fill();
  g.strokeStyle=stroke;
  g.lineWidth=1.5;
  g.stroke();
 };
 polygon(L110_FLOOR,'#41d77b18','#39ef85');
 for(const o of L110_OBSTACLES)polygon(o.points,'#fa49434d','#fa4943');
 g.beginPath();
 g.ellipse(campusState.pos.x,campusState.pos.y,8,4,0,0,Math.PI*2);
 g.strokeStyle='#46dcff';
 g.lineWidth=2;
 g.stroke();
 g.beginPath();
 g.arc(...classrooms.run.npc,21,0,Math.PI*2);
 g.strokeStyle='#ffbb42';
 g.stroke();
}

const hallPaths=[
 [[163,320],[270,360],[354,392],[437,423],[593,475],[678,381],[749,304],[817,242],[907,282],[986,335]],
 [[316,438],[322,409],[354,392]],
 [[437,423],[437,408]],
 [[437,423],[438,429]],
 [[907,282],[907,274]]
];

const frogPortraits=[
 '01_listen','02_think','03_surprise',
 '04_answer','05_confused','06_confident'
];

const portraitFiles={
 swim:['chen_01_teaching','chen_02_qrcode','chen_03_gemini','chen_04_wrist_pain','chen_05_swimming_idea','chen_06_rules','chen_07_ready'],
 run:['david_01_game','david_02_reflection','david_03_recycle','david_04_wilderness','david_05_mountain','david_06_rules','david_07_ready'],
 ride:['lee_01_headphones','lee_02_microphone','lee_03_listen','lee_04_cycling_idea','lee_05_recorder','lee_06_rules','lee_07_ready']
};

// 教授與玩家的課堂對話
const classroomDialogue={
 swim:[
 [0,0,'同學，今天要來製作一個電動玩具小遊戲！先安裝 VS Code、Git 和 Node.js，再登入 HackMD，記錄你的製作過程。','……老師，這幾個都要裝好嗎？'],
 [1,4,'好，我們先來點個名。手機拿出來，掃一下 QR Code。','（默默拿出手機）'],
 [2,1,'接下來遇到不會的程式問題，我們可以先想一想，再來問 Gemini，記得自己理解程式碼。','原來不是直接複製答案就好！'],
 [3,2,'等等……今天手腕怎麼有點痛？一直打程式也該活動一下了。','老師，您還好嗎？'],
 [4,2,'不如換個地方上課吧！我們去游泳一下，把程式設計知識帶到泳池裡。','蛤？現在要去游泳？！'],
 [5,1,'游泳的時候會出現程式設計題目。答對就能加速，答錯會減速休息。','所以一邊划水，一邊動腦！'],
 [6,5,'來吧，準備好了嗎？看看誰能先游到終點！','好！接受挑戰！']
 ],
 run:[
 [0,3,'同學，今天的教育科技概論，我們先用一個遊戲來體驗學習！','太好了，今天不用只聽講！'],
 [1,1,'玩完遊戲可不是結束喔！請大家寫一份反思，想想剛才的體驗和學習有什麼關係。','要從自己的經驗中整理出學到的東西！'],
 [2,0,'還有，遊戲結束後，大家記得把用過的紙張回收。','收到，我會把紙整理好！'],
 [3,2,'我平常也會帶荒野戶外活動。很多學習並不一定要在教室裡發生。','老師，這次要到戶外活動嗎？'],
 [4,2,'沒錯！我們到學校附近的山走走，來一場結合教育科技知識的登山賽跑！','等等，真的要用跑的嗎？！'],
 [5,4,'路上會遇到問題。答對可以加速，答錯就要原地喘口氣，休息三秒才能繼續。','知道了，先想清楚再回答！'],
 [6,5,'準備好了嗎？出發之前想想，你希望從這場遊戲學到什麼？','我要一邊跑、一邊學，最後再好好反思！']
 ],
 ride:[
 [0,0,'同學，今天的數位音訊編輯與實習，先把耳機戴好，我們來聽聽不同的聲音。','老師，我已經準備好耳機了！'],
 [1,1,'錄音不只是按下錄音鍵。麥克風的位置、收音距離和環境噪音都會影響成果。','所以錄音前要先觀察周圍的環境。'],
 [2,0,'仔細聽看看，聲音的音量、音色和空間感有什麼不同？','好像每一種聲音都有自己的特色！'],
 [3,2,'既然要認識環境聲音，不如走出教室。我們去淡江大橋騎腳踏車！','騎車也能上音訊課嗎？'],
 [4,3,'當然！想像沿途的風聲、輪胎聲與環境聲，都是可以觀察的音訊素材。','原來生活中到處都是聲音素材！'],
 [5,4,'途中會有數位音訊的知識問答。答對就加速，答錯則要下車休息三秒。','那我可要仔細聽清楚每一題！'],
 [6,5,'安全第一！現在準備好你的單車，我們出發吧！','沒問題，淡江大橋見！']
 ]
};

const campusState={
 pos:{x:316,y:438},
 dir:'down',
 moving:false,
 walkClock:0,
 room:null,
 dialogue:0,
 keys:new Set(),
 touch:new Set(),
 route:[],
 completed:new Set(),
 hint:null,
 transform:{x:0,y:0,s:1},
 view:null
};

const campusPhases=['hall','classroom','dialogue'];
let campusReady=false,campusDialogueLines=[];
const campDist=(x,y,p)=>Math.hypot(x-p[0],y-p[1]);

// GitHub 原始 PNG 素材載入
function addCampAssets(){
 load('hall_map','campus/hallway.png');

 for(const [key,room] of Object.entries(classrooms)){
  load('room_'+key,'campus/'+room.map);
  load('npc_'+key,'campus/npc/'+room.folder+'.png');
  portraitFiles[key].forEach((name,i)=>
   load('portrait_'+key+'_'+i,'teacher/'+room.folder+'/dialogue/'+name+'.png')
  );
 }

 frogPortraits.forEach((name,i)=>
  load('frog_portrait_'+i,'player/dialogue/'+name+'.png')
 );

 for(const dir of ['up','down','left','right'])
  for(let i=1;i<=4;i++)
   load('walk_'+dir+'_'+i,'player/walk/player_'+dir+'_'+i+'.png');

 for(const sport of ['swim','run','ride'])
  for(const [mode,n] of [['move',4],['tired',2]])
   for(let i=1;i<=n;i++)
    load('frog_'+sport+'_'+mode+'_'+i,'player/sports/'+sport+'/'+sport+'_'+mode+'_'+i+'.png');

 load('frog_victory','player/victory/victory.png');

 const info=$('campus-info'),controls=$('campus-controls');

 controls.querySelectorAll('[data-dir]').forEach(b=>{
  const clear=()=>campusState.touch.delete(b.dataset.dir);
  b.addEventListener('pointerdown',e=>{
   e.preventDefault();
   b.setPointerCapture?.(e.pointerId);
   campusState.touch.add(b.dataset.dir);
   campusState.route=[];
  });
  b.addEventListener('pointerup',clear);
  b.addEventListener('pointercancel',clear);
  b.addEventListener('lostpointercapture',clear);
 });

 $('camp-interact').onclick=campusInteract;

 const directions={
  ArrowUp:'up',KeyW:'up',
  ArrowDown:'down',KeyS:'down',
  ArrowLeft:'left',KeyA:'left',
  ArrowRight:'right',KeyD:'right'
 };

 window.addEventListener('keydown',e=>{
  if(!campusPhases.includes(phase)||e.target?.closest?.('#audio-panel'))return;

  if(e.code==='F2'&&isL110()){
   e.preventDefault();
   if(!e.repeat)collisionDebug=!collisionDebug;
   return;
  }

  if(phase==='dialogue'){
   if(e.code==='KeyE'||(['Enter','Space'].includes(e.code)&&e.target?.tagName!=='BUTTON')){
    e.preventDefault();
    if(!e.repeat)nextDialogue();
   }else if(e.code==='Escape'){
    e.preventDefault();
    closeDialogue();
   }
   return;
  }

  if(directions[e.code]){
   e.preventDefault();
   campusState.keys.add(directions[e.code]);
   campusState.route=[];
  }

  if(e.code==='KeyE'){
   e.preventDefault();
   if(!e.repeat)campusInteract();
  }

  if(e.code==='Escape'&&phase==='classroom'){
   e.preventDefault();
   enterCampus(false);
  }
 });

 window.addEventListener('keyup',e=>{
  if(directions[e.code])campusState.keys.delete(directions[e.code]);
 });

 window.addEventListener('blur',resetCampusMove);

 c.addEventListener('pointerdown',e=>{
  if(!['hall','classroom'].includes(phase)||!$('audio-panel').hidden)return;
  const rect=c.getBoundingClientRect(),t=campusState.transform;
  const x=((e.clientX-rect.left)*W/rect.width-t.x)/t.s;
  const y=((e.clientY-rect.top)*H/rect.height-t.y)/t.s;

  if(phase==='hall'){
   for(const r of Object.values(classrooms)){
    if(Math.abs(x-r.sign[0])<76&&Math.abs(y-r.sign[1])<32){
     navigateTo(r.approach);
     return;
    }
   }
  }else{
   const room=classrooms[campusState.room];
   if(campDist(x,y,room.npc)<88){
    navigateTo(teacherApproach(room));
    return;
   }
  }
  navigateTo([x,y]);
 });

 campusReady=true;
}

function resetCampusMove(){
 campusState.keys.clear();
 campusState.touch.clear();
 campusState.route=[];
 campusState.moving=false;
}

function hideCampus(){
 if(!campusReady)return;
 resetCampusMove();
 $('campus-info').hidden=true;
 $('campus-controls').hidden=true;
}

function updateCampusUI(){
 const hall=phase==='hall',room=classrooms[campusState.room];

 $('campus-info').hidden=false;
 $('campus-controls').hidden=phase==='dialogue';
 $('campus-location').textContent=hall?'文學館・一樓':room.room+' 教室';
 $('campus-task').textContent=hall?'走到教室門口，按 E 進入':'走到教授前方，按 E 對談';
 $('campus-progress').textContent='已挑戰 '+campusState.completed.size+' / 3';
 $('campus-rooms').hidden=!hall;

 if(hall){
  $('campus-rooms').innerHTML=Object.entries(classrooms).map(([k,r])=>
   '<button type="button" class="room-route" id="camp-route-'+k+'" style="--room-color:'+r.color+'" title="走向'+r.room+'門口"><b>'+r.room+'</b>'+(campusState.completed.has(k)?' ✓':'')+' <span aria-hidden="true">›</span></button>'
  ).join('');

  for(const [k,r] of Object.entries(classrooms))
   $('camp-route-'+k).onclick=()=>navigateTo(r.approach);
 }
}

function enterCampus(fresh=false){
 gameAudio.leaveFinish();
 phase='hall';
 $('celebration').hidden=true;
 confetti=[];
 held=false;

 $('home').hidden=false;
 $('hud').hidden=true;
 $('overlay').hidden=true;
 $('stroke').hidden=true;

 if(fresh){
  campusState.completed.clear();
  campusState.room=null;
 }

 const approach=classrooms[campusState.room]?.approach;
 campusState.pos=fresh||!approach
  ?{x:316,y:438}
  :{x:approach[0],y:approach[1]};

 campusState.dir='down';
 campusState.view=null;
 resetCampusMove();
 updateCampusUI();
 updateHint();
}

function enterClassroom(k,fromDialogue=false){
 phase='classroom';
 kind=k;
 campusState.room=k;

 $('overlay').hidden=true;
 $('hud').hidden=true;
 $('stroke').hidden=true;
 $('home').hidden=false;

 const r=classrooms[k],point=fromDialogue?teacherApproach(r):r.spawn;
 campusState.pos={x:point[0],y:point[1]};
 campusState.dir='up';
 campusState.view=null;

 resetCampusMove();
 updateCampusUI();
 updateHint();
}

function teacherApproach(r){
 if(r.room==='L110')return [320,391];
 const path=r.paths[0],a=path.at(-2),b=r.npc,d=campDist(...a,b)||1;
 return [
  b[0]+(a[0]-b[0])*Math.min(34,d)/d,
  b[1]+(a[1]-b[1])*Math.min(34,d)/d
 ];
}

function campusTarget(){
 const {x,y}=campusState.pos;

 if(phase==='hall'){
  let nearest=null;
  for(const [k,r] of Object.entries(classrooms)){
   const d=campDist(x,y,r.approach);
   if(d<=42&&(!nearest||d<nearest.d))
    nearest={type:'door',key:k,d,text:r.room+'・進入教室'};
  }
  return nearest;
 }

 if(phase==='classroom'){
  const r=classrooms[campusState.room];

  if(campDist(x,y,r.npc)<54&&
   (r.room!=='L110'||(
    campDist(x,y,teacherApproach(r))<28&&
    l110SegmentClear([x,y],teacherApproach(r))
   )))return {type:'teacher',text:'與'+r.name+'對談'};

  if(campDist(x,y,r.spawn)<40)
   return {type:'exit',text:'返回走廊'};
 }
 return null;
}

function updateHint(){
 campusState.hint=campusTarget();
 const btn=$('camp-interact');
 const text=campusState.hint?.text||
  (phase==='hall'?'靠近教室門口':'靠近教授或出口');

 btn.disabled=!campusState.hint;
 if($('camp-interact-text').textContent!==text)
  $('camp-interact-text').textContent=text;
}

function campusInteract(){
 if(!['hall','classroom'].includes(phase))return;
 const target=campusTarget();
 if(!target)return;

 gameAudio.cue('click');

 if(target.type==='door')enterClassroom(target.key);
 else if(target.type==='exit')enterCampus(false);
 else openDialogue();
}

function pathsForScene(){
 return phase==='hall'
  ?{paths:hallPaths,width:24}
  :classrooms[campusState.room];
}

function segmentProjection(x,y,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1];
 const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
 const px=a[0]+dx*t,py=a[1]+dy*t;
 return {x:px,y:py,d:Math.hypot(x-px,y-py),dx,dy};
}

function nearestPath(x,y){
 const scene=pathsForScene();
 let best;
 for(const path of scene.paths)
  for(let i=1;i<path.length;i++){
   const p=segmentProjection(x,y,path[i-1],path[i]);
   if(!best||p.d<best.d)best=p;
  }
 return best;
}

function walkable(x,y){
 if(isL110())return l110Walkable(x,y);
 return nearestPath(x,y).d<=pathsForScene().width&&
  (phase==='hall'||campDist(x,y,classrooms[campusState.room].npc)>=19);
}

// 自動尋路
function navigateTo(pt){
 if(!['hall','classroom'].includes(phase))return;

 if(isL110()){
  campusState.route=l110Route([campusState.pos.x,campusState.pos.y],pt);
  return;
 }

 const {paths}=pathsForScene(),nodes=[],links=[];

 function node(p){
  let i=nodes.findIndex(n=>n[0]===p[0]&&n[1]===p[1]);
  if(i<0){
   i=nodes.length;
   nodes.push(p);
   links.push([]);
  }
  return i;
 }

 function edge(a,b){
  const d=campDist(...nodes[a],nodes[b]);
  links[a].push([b,d]);
  links[b].push([a,d]);
 }

 const segments=[];

 for(const path of paths){
  for(let j=1;j<path.length;j++){
   const a=node(path[j-1]),b=node(path[j]);
   segments.push([a,b]);
   edge(a,b);
  }
 }

 function attach(p){
  let best=null;
  for(const [a,b] of segments){
   const q=segmentProjection(p[0],p[1],nodes[a],nodes[b]);
   if(!best||q.d<best.d)best={...q,a,b};
  }
  const i=node([best.x,best.y]);
  edge(i,best.a);
  edge(i,best.b);
  return i;
 }

 const start=attach([campusState.pos.x,campusState.pos.y]),end=attach(pt);

 if(start===end){
  campusState.route=[nodes[end]];
  return;
 }

 if(walkable(...nodes[start])&&walkable(...nodes[end])){
  const direct=Array.from({length:13},(_,i)=>[
   nodes[start][0]+(nodes[end][0]-nodes[start][0])*i/12,
   nodes[start][1]+(nodes[end][1]-nodes[start][1])*i/12
  ]);
  if(direct.every(p=>walkable(...p)))edge(start,end);
 }

 const dist=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),seen=new Set();
 dist[start]=0;

 while(seen.size<nodes.length){
  let u=-1;
  for(let i=0;i<nodes.length;i++)
   if(!seen.has(i)&&(u<0||dist[i]<dist[u]))u=i;

  if(u<0||dist[u]===Infinity||u===end)break;
  seen.add(u);

  for(const [v,d] of links[u]){
   if(dist[u]+d<dist[v]){
    dist[v]=dist[u]+d;
    prev[v]=u;
   }
  }
 }

 if(!Number.isFinite(dist[end]))return;

 const route=[];
 for(let i=end;i>=0;i=prev[i]){
  route.unshift(nodes[i]);
  if(i===start)break;
 }

 campusState.route=route;
}

function updateCampus(dt){
 if(!['hall','classroom'].includes(phase))return;

 const {keys,touch,pos}=campusState,pressed=k=>keys.has(k)||touch.has(k);
 let dx=Number(pressed('right'))-Number(pressed('left'));
 let dy=Number(pressed('down'))-Number(pressed('up'));

 if(dx||dy)campusState.route=[];
 else if(campusState.route.length){
  let goal=campusState.route[0],d=campDist(pos.x,pos.y,goal);
  if(d<(isL110()?.5:4)){
   campusState.route.shift();
   goal=campusState.route[0];
  }
  if(goal){
   dx=goal[0]-pos.x;
   dy=goal[1]-pos.y;
  }
 }

 const len=Math.hypot(dx,dy);
 campusState.moving=false;

 if(len>.01){
  dx/=len;
  dy/=len;
  let step=142*dt;

  if(campusState.route.length)step=Math.min(step,len);

  const nx=pos.x+dx*step,ny=pos.y+dy*step;
  const ox=pos.x,oy=pos.y;

  if(isL110())moveL110(pos,dx*step,dy*step);
  else if(walkable(nx,ny)){
   pos.x=nx;
   pos.y=ny;
  }else{
   if(walkable(nx,pos.y))pos.x=nx;
   if(walkable(pos.x,ny))pos.y=ny;

   if(Math.hypot(pos.x-ox,pos.y-oy)<.01){
    let pr=nearestPath(nx,ny);
    const d=Math.hypot(pr.dx,pr.dy)||1;
    const ax=pr.dx/d,ay=pr.dy/d,along=(dx*ax+dy*ay)*step;
    if(walkable(pos.x+ax*along,pos.y+ay*along)){
     pos.x+=ax*along;
     pos.y+=ay*along;
    }
   }
  }

  campusState.moving=Math.hypot(pos.x-ox,pos.y-oy)>.03;

  if(campusState.moving){
   campusState.dir=Math.abs(dx)>Math.abs(dy)
    ?(dx>0?'right':'left')
    :(dy>0?'down':'up');
   campusState.walkClock+=dt;
  }
 }
 updateHint();
}

// 角色精靈圖裁切範圍
const spriteBounds={
 'walk_down_1':[76,14,189,289],
 'walk_down_2':[65,13,193,289],
 'walk_down_3':[54,13,195,291],
 'walk_down_4':[50,13,185,291],
 'walk_left_1':[94,11,148,286],
 'walk_left_2':[65,11,169,280],
 'walk_left_3':[66,11,157,286],
 'walk_left_4':[52,11,164,280],
 'walk_right_1':[93,4,149,288],
 'walk_right_2':[80,4,170,285],
 'walk_right_3':[72,4,155,288],
 'walk_right_4':[62,4,166,287],
 'walk_up_1':[76,11,186,287],
 'walk_up_2':[65,11,190,287],
 'walk_up_3':[54,11,190,287],
 'walk_up_4':[47,10,191,288],
 'frog_ride_move_1':[24,25,247,253],
 'frog_ride_move_2':[26,25,245,253],
 'frog_ride_move_3':[24,25,247,253],
 'frog_ride_move_4':[25,25,246,253],
 'frog_ride_tired_1':[20,48,252,233],
 'frog_ride_tired_2':[21,44,251,237],
 'frog_run_move_1':[47,41,175,228],
 'frog_run_move_2':[65,39,137,228],
 'frog_run_move_3':[34,41,186,224],
 'frog_run_move_4':[53,41,141,228],
 'frog_run_tired_1':[47,80,165,193],
 'frog_run_tired_2':[46,75,163,200],
 'frog_swim_move_1':[21,71,274,154],
 'frog_swim_move_2':[25,71,211,156],
 'frog_swim_move_3':[22,71,211,148],
 'frog_swim_move_4':[14,74,269,159],
 'frog_swim_tired_1':[31,80,215,156],
 'frog_swim_tired_2':[28,80,219,161],
 'npc_swim':[220,53,346,634],
 'npc_run':[144,42,383,646],
 'npc_ride':[119,42,340,645]
};

function spriteAt(key,x,y,scale){
 const im=images[key],bounds=spriteBounds[key];
 if(!loaded(im)||!bounds)return 0;
 const [sx,sy,sw,sh]=bounds,w=sw*scale,h=sh*scale;
 g.drawImage(im,sx,sy,sw,sh,Math.round(x-w/2),Math.round(y-h),Math.round(w),Math.round(h));
 return h;
}

function mapLabel(text,x,y,color='#fff',fontSize=16){
 const markerScale=Math.min(1,1.25/campusState.transform.s);

 g.save();
 g.translate(x,y);
 g.scale(markerScale,markerScale);
 g.font='900 '+fontSize+'px "Microsoft JhengHei","Noto Sans TC","Noto Sans CJK TC",system-ui,sans-serif';
 g.textAlign='center';
 g.textBaseline='middle';

 const w=g.measureText(text).width+20;
 g.fillStyle='#132237ed';
 g.fillRect(-w/2,-14,w,28);
 g.strokeStyle=color;
 g.lineWidth=2;
 g.strokeRect(-w/2,-14,w,28);
 g.fillStyle=color;
 g.fillText(text,0,0);
 g.restore();
}

function campRing(x,y,color,active=false){
 const pulse=active?Math.sin(clock*6)*2:0;
 g.beginPath();
 g.ellipse(x,y,active?20+pulse:14,active?9:6,0,0,Math.PI*2);
 g.fillStyle=color+'40';
 g.fill();
 g.lineWidth=active?3:2;
 g.strokeStyle=color;
 g.stroke();
}

// 校園鏡頭與場景
function renderCampus(dt=.016){
 const hall=phase==='hall',r=classrooms[campusState.room];
 const im=images[hall?'hall_map':'room_'+campusState.room];

 g.fillStyle='#9a9a9d';
 g.fillRect(0,0,W,H);
 if(!loaded(im))return;

 const zoom=hall?2.45:1.23;
 const scale=Math.max(W/CAMPUS_W,H/CAMPUS_H)*zoom;
 const vw=W/scale,vh=H/scale;

 const maxX=Math.max(0,CAMPUS_W-vw);
 const maxY=Math.max(0,CAMPUS_H-vh);
 const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 const roomKey=hall?'hall':campusState.room;

 let view=campusState.view;
 const fresh=!view||view.room!==roomKey||
  Math.abs(view.w-vw)>.01||Math.abs(view.h-vh)>.01;

 if(fresh)view={room:roomKey,w:vw,h:vh,x:maxX/2,y:maxY/2};

 const p=campusState.pos;
 const tx=clamp(p.x-vw*.50,0,maxX),ty=clamp(p.y-vh*.57,0,maxY);
 const blend=fresh?1:1-Math.exp(-Math.max(0,dt)*12);

 view.x=clamp(view.x+(tx-view.x)*blend,0,maxX);
 view.y=clamp(view.y+(ty-view.y)*blend,0,maxY);
 campusState.view=view;

 const s=scale,ox=-view.x*s,oy=-view.y*s;

 campusState.transform={x:ox,y:oy,s};

 g.save();
 g.translate(ox,oy);
 g.scale(s,s);
 g.drawImage(im,0,0,CAMPUS_W,CAMPUS_H);

 const {x,y}=campusState.pos;

 if(hall){
  for(const [k,room] of Object.entries(classrooms)){
   const active=campusState.hint?.key===k;
   campRing(...room.approach,room.color,active);
   g.strokeStyle=room.color;
   g.lineWidth=2;
   g.beginPath();
   g.moveTo(room.door[0],room.door[1]);
   g.lineTo(room.sign[0],room.sign[1]);
   g.stroke();
   mapLabel(room.room+(campusState.completed.has(k)?' ✓':''),...room.sign,room.color,15);
  }
 }else{
  campRing(...r.spawn,'#a6c8ed',campusState.hint?.type==='exit');
  mapLabel('出口',r.spawn[0]-30,r.spawn[1]+31,'#c9e1ff',14);
  campRing(...r.npc,r.color,campusState.hint?.type==='teacher');
 }

 if(campusState.route.length){
  const dst=campusState.route.at(-1);
  campRing(...dst,'#fff0a0',true);
 }

 function drawFrog(){
  g.fillStyle='#17213455';
  g.beginPath();
  g.ellipse(x,y,14,5,0,0,Math.PI*2);
  g.fill();

  const frame=campusState.moving?Math.floor(campusState.walkClock*8)%4+1:1;
  spriteAt('walk_'+campusState.dir+'_'+frame,x,y,hall?.19:.225);
 }

 function drawNpc(){
  g.fillStyle='#17213455';
  g.beginPath();
  g.ellipse(...r.npc,16,6,0,0,Math.PI*2);
  g.fill();

  spriteAt('npc_'+campusState.room,...r.npc,.132);
  if(phase!=='dialogue')mapLabel(r.name,r.npc[0],r.npc[1]-100,r.color,15);
 }

 if(hall)drawFrog();
 else if(y<r.npc[1]){
  drawFrog();
  if(campusState.room==='run')drawL110Depth(im,x,y);
  drawNpc();
 }else{
  drawNpc();
  drawFrog();
  if(campusState.room==='run')drawL110Depth(im,x,y);
 }

 if(!hall&&campusState.room==='run'&&x>315&&x<402&&y<602&&y>540){
  g.save();
  g.beginPath();
  g.moveTo(339,574);
  g.lineTo(366,560);
  g.lineTo(391,574);
  g.lineTo(391,632);
  g.lineTo(366,653);
  g.lineTo(340,649);
  g.closePath();
  g.clip();
  g.drawImage(im,0,0,CAMPUS_W,CAMPUS_H);
  g.restore();
 }

 if(isL110()&&collisionDebug)drawL110Collision();
 g.restore();
}

// 課堂對話
function openDialogue(){
 resetCampusMove();
 phase='dialogue';
 campusState.dialogue=0;

 campusDialogueLines=classroomDialogue[campusState.room].flatMap(
  ([teacher,frog,line,reply])=>[
   {teacher,frog,speaker:'teacher',text:line},
   {teacher,frog,speaker:'frog',text:reply}
  ]
 );

 $('campus-controls').hidden=true;
 $('campus-info').hidden=true;

 show('<div class="dialogue-portraits"><img id="teacher-portrait" alt="教授"><img id="frog-portrait" alt="奶蛙"></div><div class="dialogue-box"><div class="dialogue-top"><strong id="dialogue-speaker"></strong><span id="dialogue-counter"></span></div><p id="dialogue-text" aria-live="polite"></p><div class="dialogue-buttons"><button id="dialogue-exit" class="subtle">離開對話</button><button id="dialogue-prev" class="secondary">上一句</button><button id="dialogue-next" class="primary">下一句 <kbd>E</kbd></button></div></div>','dialogue');

 $('dialogue-next').onclick=nextDialogue;

 $('dialogue-prev').onclick=()=>{
  if(campusState.dialogue>0){
   campusState.dialogue--;
   renderDialogue();
  }
 };

 $('dialogue-exit').onclick=closeDialogue;
 renderDialogue();
}

function renderDialogue(){
 const k=campusState.room,i=campusState.dialogue;
 const line=campusDialogueLines[i],room=classrooms[k];

 $('teacher-portrait').src=images['portrait_'+k+'_'+line.teacher].src;
 $('frog-portrait').src=images['frog_portrait_'+line.frog].src;

 $('teacher-portrait').classList.toggle('inactive',line.speaker!=='teacher');
 $('frog-portrait').classList.toggle('inactive',line.speaker!=='frog');

 $('dialogue-speaker').textContent=line.speaker==='teacher'?room.name:'奶蛙';
 $('dialogue-speaker').style.color=line.speaker==='teacher'?room.color:'#ffdb72';
 $('dialogue-counter').textContent=(i+1)+' / '+campusDialogueLines.length;
 $('dialogue-text').textContent=line.text;
 $('dialogue-prev').disabled=i===0;

 $('dialogue-next').innerHTML=i===campusDialogueLines.length-1
  ?'前往運動關卡 <kbd>E</kbd>'
  :'下一句 <kbd>E</kbd>';
}

function nextDialogue(){
 if(phase!=='dialogue')return;

 if(campusState.dialogue+1>=campusDialogueLines.length){
  hideCampus();
  setup(campusState.room);
  return;
 }

 campusState.dialogue++;
 renderDialogue();
}

function closeDialogue(){
 if(phase==='dialogue')enterClassroom(campusState.room,true);
}

function markCampusComplete(k){
 campusState.completed.add(k);
}

// 游泳動畫與水花效果
function drawFrogSwim(key,x,y,scale,moving,tired){
 const bounds=spriteBounds[key],im=images[key];
 if(!bounds||!loaded(im))return 0;

 const [sx,sy,sw,sh]=bounds,w=sw*scale,h=sh*scale;
 const left=x-w/2,top=y-h;
 const surface=y-h*(tired?.34:.28);
 const wave=clock*(tired?2.2:8);

 g.save();
 g.fillStyle='#2a81bd28';
 g.beginPath();
 g.ellipse(x,surface+9,w*.48,Math.max(3,h*.11),0,0,Math.PI*2);
 g.fill();

 for(let i=0;i<(moving?7:4);i++){
  const shift=(clock*(moving?36:9)+i*13)%42;
  let xx=left-7-shift-i*3,yy=surface+10+Math.sin(wave*.9+i)*5+i%3*5;
  g.globalAlpha=.24+.10*(i%3);
  g.fillStyle=i%2?'#c0f4fb':'#72c9e9';
  g.fillRect(Math.round(xx),Math.round(yy),Math.max(4,14-i),2);
 }
 g.restore();

 g.save();
 g.beginPath();
 g.rect(left-2,surface,w+4,y-surface+3);
 g.clip();
 g.globalAlpha=.48;
 g.drawImage(im,sx,sy,sw,sh,Math.round(left),Math.round(top),Math.round(w),Math.round(h));
 g.restore();

 g.save();
 g.beginPath();
 g.rect(left-2,top-2,w+4,surface-top+1);
 g.clip();
 g.drawImage(im,sx,sy,sw,sh,Math.round(left),Math.round(top),Math.round(w),Math.round(h));
 g.restore();

 g.save();
 for(let i=0;i<7;i++){
  const xx=left+((i*31+wave*4)%(w+6))-3;
  const yy=surface+Math.sin(wave+i*1.7)*3.5;
  g.fillStyle=i%3===0?'#d8fbff':'#8fdcf3';
  g.globalAlpha=.45+i%3*.13;
  g.fillRect(Math.round(xx),Math.round(yy),9+i%3*4,2);
 }

 if(moving&&!tired){
  for(let i=0;i<6;i++){
   const f=(clock*3.4+i*.18)%1;
   const xx=left+w*.62+i*10+f*13;
   const yy=surface-4-Math.sin(f*Math.PI)*(8+i%3*4);
   g.globalAlpha=1-f;
   g.fillStyle=i%2?'#e2faff':'#a1e4fc';
   g.fillRect(Math.round(xx),Math.round(yy),i%2?3:4,3);
  }
 }
 g.restore();
 return h;
}

// 奶蛙獲勝動畫
const victoryBounds=[
 [131,39,279,434],
 [628,87,285,386],
 [1124,34,308,439],
 [115,539,322,452],
 [621,572,305,417],
 [1145,533,279,458]
];

const victoryPoseHeight=458;

function victoryMotion(seconds,settled=false){
 if(settled)return {frame:5,jump:0};
 const t=Math.max(0,seconds)%1.8;
 const jump=t>=.40&&t<=1.05?Math.sin((t-.40)/.65*Math.PI)*37:0;
 const frame=t<.18?0:t<.40?1:t<.54?2:t<.94?3:t<1.12?4:5;
 return {frame,jump};
}

function drawParkedVictoryBike(x,y){
 g.save();
 g.translate(Math.round(x),Math.round(y));
 g.lineJoin='round';
 g.lineCap='round';

 for(const wx of [-38,38]){
  g.beginPath();
  g.arc(wx,-22,21,0,Math.PI*2);
  g.strokeStyle='#18232d';
  g.lineWidth=7;
  g.stroke();
  g.strokeStyle='#7e8a8f';
  g.lineWidth=2;
  g.stroke();

  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   g.beginPath();
   g.moveTo(wx,-22);
   g.lineTo(wx+Math.cos(a)*18,-22+Math.sin(a)*18);
   g.strokeStyle='#7a878a';
   g.lineWidth=1.5;
   g.stroke();
  }

  g.fillStyle='#c2c8ca';
  g.fillRect(wx-3,-25,6,6);
 }

 const lines=[
  [-38,-22,-15,-55],
  [-15,-55,20,-55],
  [20,-55,38,-22],
  [-38,-22,0,-22],
  [0,-22,-15,-55],
  [0,-22,20,-55],
  [20,-55,16,-67]
 ];

 for(const [a,b,c,d] of lines){
  g.beginPath();
  g.moveTo(a,b);
  g.lineTo(c,d);
  g.strokeStyle='#16313e';
  g.lineWidth=7;
  g.stroke();
  g.strokeStyle='#4d8298';
  g.lineWidth=3;
  g.stroke();
 }

 g.fillStyle='#26303c';
 g.fillRect(-29,-62,24,6);
 g.fillRect(13,-69,17,5);
 g.fillRect(-7,-25,14,7);
 g.fillStyle='#c2c8ca';
 g.fillRect(-3,-23,6,6);
 g.restore();
}

function drawFrogVictory(x,y,name,color){
 const im=images.frog_victory;
 if(!loaded(im)||victoryBounds.length!==6)return false;

 const t=Math.max(0,(performance.now()-celebrationStart)/1000);
 const motion=victoryMotion(t,phase==='end');

 const [sx,sy,sw,sh]=victoryBounds[motion.frame];
 const scale=(kind==='swim'?134:kind==='ride'?153:151)/victoryPoseHeight;
 const w=sw*scale,h=sh*scale;
 const swim=kind==='swim',jump=motion.jump*(swim?.24:1),surface=y-1;
 const foot=swim?surface+58-jump:y-jump;
 const top=foot-h,left=x-w/2;

 if(!swim){
  g.fillStyle='#19263455';
  g.beginPath();
  g.ellipse(x,y-1,Math.max(14,w*.32-jump*.1),4,0,0,Math.PI*2);
  g.fill();

  if(kind==='ride'){
   const bikeX=Math.max(56,x-88);
   drawParkedVictoryBike(bikeX,y);
  }
 }

 const paint=()=>g.drawImage(im,sx,sy,sw,sh,Math.round(left),Math.round(top),Math.round(w),Math.round(h));

 if(swim){
  g.save();
  g.beginPath();
  g.rect(left-1,top-2,w+2,Math.max(0,surface-top+2));
  g.clip();
  paint();
  g.restore();

  g.save();
  g.beginPath();
  g.rect(left-1,surface,w+2,Math.max(0,foot-surface+1));
  g.clip();
  g.globalAlpha=.30;
  paint();
  g.restore();

  g.save();
  g.fillStyle='#bdedfb';
  g.globalAlpha=.80;

  for(let i=0;i<7;i++){
   const xx=x-48+i*15,yy=surface+Math.sin(t*9+i*1.8)*3;
   g.fillRect(Math.round(xx),Math.round(yy),9,2);
  }
  g.restore();
 }else paint();

 label(name,x,top-9,color);
 return true;
}

// 運動關卡角色繪製
function drawFrogRacer(r,y,name,color,laneOffset=0){
 const x=worldX(r)-cam+laneOffset,t=Math.max(0,clock-r.since);

 if(r.state==='win'&&winner==='player'&&['celebrate','end'].includes(phase)&&drawFrogVictory(x,y,name,color))return;

 const fatigue=r.state==='tired'||r.state==='lose'||isResting(r);
 const still=['idle','win'].includes(r.state)||phase==='count'||r.v<.15&&!fatigue;

 const mode=fatigue?'tired':'move';
 const frame=still?1:Math.floor(t*(fatigue?3.125:r.state==='boost'?12:8.5))%(fatigue?2:4)+1;
 const key='frog_'+kind+'_'+mode+'_'+frame;
 const scale=kind==='swim'?.64:kind==='run'?.51:.50;
 const bounds=spriteBounds[key];

 if(kind!=='swim'){
  g.fillStyle='#19263455';
  g.beginPath();
  g.ellipse(x,y-1,(bounds?.[2]||150)*scale*.38,4,0,0,Math.PI*2);
  g.fill();
 }

 const baseY=kind==='swim'?y+17+Math.sin(clock*5)*1.4:y;
 const dh=kind==='swim'
  ?drawFrogSwim(key,x,baseY,scale,!still&&r.v>.15,fatigue)
  :spriteAt(key,x,baseY,scale);

 label(name,x,baseY-dh-9,color);

 if(isResting(r))
  label('休息 '+Math.ceil(r.effect)+'s',x,baseY-dh-32,color);
 else if(r.m!==1)
  label('×'+r.m,x,baseY-dh-32,color);
}
