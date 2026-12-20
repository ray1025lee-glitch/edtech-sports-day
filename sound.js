'use strict';
// 音訊分為音樂、環境、動作與一次性音效。所有資源均在 sound/。
const gameAudio=(()=>{
 const paths={
  menu:'01_Campus_Sports_Day.mp3',swimMusic:'02_Swimming_Splash.mp3',
  runMusic:'03_Forest_Run.mp3',rideMusic:'04_Sunset_Cycling.mp3',
  swim:'swim.mp3',run:'run.mp3',ride:'bike.mp3',breath:'breath.mp3',
  birds:'bird_sound.mp3',wind:'wind.mp3',click:'click.mp3',
  victory:'victory.mp3',lose:'lose.mp3',correct:'correct.mp3',wrong:'wrong.mp3',confetti:'confetti.mp3'
 };
 const musicKeys=new Set(['menu','swimMusic','runMusic','rideMusic','victory']);
 let settings={music:.55,effects:.70,muted:false};
 try{
  const raw=JSON.parse(localStorage.getItem('edtechSportsAudio')||'null');
  if(raw){for(const key of ['music','effects'])if(Number.isFinite(raw[key]))settings[key]=Math.max(0,Math.min(1,raw[key]));settings.muted=raw.muted===true}
 }catch(_){}
 const clips=new Map(),continuous=new Map();
 let unlocked=false,visible=true,lastScene=null,lastSplash=-Infinity,duck=1;
 const scale={menu:.8,swimMusic:.74,runMusic:.74,rideMusic:.74,victory:.85,
  swim:.48,run:.43,ride:.38,breath:.5,birds:.38,wind:.35,click:.32,
  correct:.55,wrong:.55,lose:.65,confetti:.42};
 function get(key){
  if(!clips.has(key)){
   const audio=new Audio('sound/'+paths[key]);audio.preload='auto';
   const item={audio,key,pending:false,blocked:false,failed:false};
   audio.addEventListener('error',()=>{item.failed=true;console.warn('無法播放音檔：sound/'+paths[key])});
   clips.set(key,item);
  }
  return clips.get(key);
 }
 function setVolume(item){
  const k=item.key,music=musicKeys.has(k);
  const volume=(music?settings.music:settings.effects)*(scale[k]||.5)
     *(music&&k!=='victory'?duck:1)*(!music&&['birds','wind'].includes(k)&&duck<1?.62:1);
  item.audio.volume=settings.muted||!visible?0:Math.min(1,volume);
 }
 function stop(key){
  const item=clips.get(key);if(!item)return;
  item.audio.pause();try{if(item.audio.currentTime!==0)item.audio.currentTime=0}catch(_){}
 }
 function play(key,loop=false,restart=false){
  if(!unlocked||!visible||settings.muted)return;
  const item=get(key),a=item.audio;
  setVolume(item);a.loop=loop;
  if(item.failed||item.pending||item.blocked||a.volume===0)return;
  if(restart){a.pause();try{a.currentTime=0}catch(_){}}
  if(!a.paused&&!a.ended)return;
  try{
   const promise=a.play();
   if(promise&&typeof promise.then==='function'){
    item.pending=true;
    promise.then(()=>{item.pending=false}).catch(error=>{
     item.pending=false;if(error?.name==='NotAllowedError')item.blocked=true;
     else if(error?.name!=='AbortError'){item.failed=true;console.warn('音效播放失敗：'+key,error)}
    });
   }
  }catch(error){item.blocked=true}
 }
 function setLoop(group,key){
  const old=continuous.get(group);
  if(old&&old!==key){stop(old);continuous.delete(group)}
  if(key){continuous.set(group,key);play(key,true)}
 }
 function sync(phase,sport,player){
  lastScene={phase,sport,player};
  const inStage=['setup','count','race','quiz','result'].includes(phase);
  const activeRace=['count','race','quiz','result'].includes(phase);
  duck=phase==='quiz'?.25:phase==='result'?.43:1;
  setLoop('music',inStage?sport+'Music':(['home','guide','select','end','hall','classroom','dialogue'].includes(phase)?'menu':null));
  setLoop('ambient',activeRace?(sport==='run'?'birds':sport==='ride'?'wind':null):null);
  const resting=phase==='race'&&sport!=='swim'&&player.m===0&&player.effect>0;
  const moving=phase==='race'&&!resting&&player.v>.12&&player.m>0;
  setLoop('movement',moving&&sport!=='swim'?sport:null);
  setLoop('breathing',resting?'breath':null);
  if(phase!=='race'||sport!=='swim')stop('swim');
  for(const item of clips.values())setVolume(item);
 }
 function cue(key){play(key,false,true)}
 function splash(now){
  if(now-lastSplash<350)return;
  lastSplash=now;play('swim',false);
 }
 function unlock(){
  unlocked=true;visible=!document.hidden;
  for(const item of clips.values())item.blocked=false;
  if(lastScene)sync(lastScene.phase,lastScene.sport,lastScene.player);
 }
 function finish(w,celebrating){
  for(const g of ['music','ambient','movement','breathing'])setLoop(g,null);
  for(const k of ['swim','run','ride','breath','correct','wrong','victory','lose','confetti'])stop(k);
  cue(w==='player'?'victory':'lose');
  if(celebrating)cue('confetti');
 }
 function leaveFinish(){stop('victory');stop('lose');stop('confetti')}
 function save(values){
  Object.assign(settings,values);
  try{localStorage.setItem('edtechSportsAudio',JSON.stringify(settings))}catch(_){}
  for(const item of clips.values()){setVolume(item);if(settings.muted)item.audio.pause()}
  if(lastScene)sync(lastScene.phase,lastScene.sport,lastScene.player);
 }
 function onVisibility(){
  visible=!document.hidden;
  for(const item of clips.values()){setVolume(item);if(!visible)item.audio.pause()}
  if(visible&&lastScene)sync(lastScene.phase,lastScene.sport,lastScene.player);
 }
 document.addEventListener('visibilitychange',onVisibility);
 // 瀏覽器限制自動播放：等首次互動後啟用。
 document.addEventListener('pointerdown',unlock,true);
 document.addEventListener('keydown',unlock,true);
 document.addEventListener('click',e=>{
  const button=e.target.closest?.('button');
  if(button&&button.id!=='stroke'&&!button.disabled){unlock();cue('click')}
 },true);
 return {sync,cue,splash,unlock,finish,leaveFinish,save,getSettings:()=>({...settings})};
})();

// 工具列音量設定：獨立音樂與音效、靜音及記憶設定。
(()=>{
 const button=document.getElementById('audio-settings'),panel=document.getElementById('audio-panel');
 const music=document.getElementById('music-volume'),effects=document.getElementById('effect-volume'),mute=document.getElementById('audio-mute');
 function refresh(){
  const s=gameAudio.getSettings();music.value=Math.round(s.music*100);effects.value=Math.round(s.effects*100);
  document.getElementById('music-value').textContent=music.value+'%';
  document.getElementById('effect-value').textContent=effects.value+'%';
  mute.textContent=s.muted?'解除靜音':'全部靜音';mute.setAttribute('aria-pressed',String(s.muted));
  button.textContent=s.muted?'音效：關':'音效';button.setAttribute('aria-expanded',String(!panel.hidden));
 }
 function close(){panel.hidden=true;refresh()}
 button.onclick=()=>{panel.hidden=!panel.hidden;refresh()};
 document.getElementById('audio-close').onclick=close;
 music.addEventListener('input',()=>{gameAudio.save({music:Number(music.value)/100});refresh()});
 effects.addEventListener('input',()=>{gameAudio.save({effects:Number(effects.value)/100});refresh()});
 mute.onclick=()=>{gameAudio.save({muted:!gameAudio.getSettings().muted});refresh()};
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&e.target!==button&&!panel.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){close();button.focus()}});
 refresh();
})();
