'use strict';
const splash=document.getElementById('splash'),msg=document.getElementById('message'),restart=document.getElementById('again'),movie=document.getElementById('movie'),skip=document.getElementById('skip');
let waitingInputs=[];
let crashed=false,busy=false,last=0,stopped=false,ready=false,cinema=false;
function fail(e){
 console.error(e);crashed=true;splash.hidden=false;movie.hidden=skip.hidden=true;
 msg.textContent='The game stopped. '+(e?.message||String(e)).slice(0,170)+' (frame '+frame+', '+hx(R[14])+')';
 restart.hidden=false;restart.onclick=()=>location.reload();pauseMedia()
}
const active=new Map(),paused=new Set();let serial=2,bgm=1,sfx=1;
function playSound(a){
 if(!a||crashed)return;
 if(stopped){paused.add(a);return}
 a.play().catch(e=>{
  if(a.loop&&e?.name==='NotAllowedError'&&[...active.values()].includes(a))paused.add(a)
 })
}
function stopTrack(id){let a=active.get(id);if(a){a.pause();a.removeAttribute('src');a.load();paused.delete(a);active.delete(id)}return 0}
function playTrack(id,p,loop){
 let path=str(p);
 if(!/^Extra\/Audio\/[a-zA-Z0-9_ .\-/]+\.(mp3|mp4|m4a)$/i.test(path)||path.includes('..'))return 0;
 if(id===1&&active.get(1)?.getAttribute('src')===path){playSound(active.get(1));return id}
 stopTrack(id);
 const a=new Audio(path);a.volume=id===1?bgm:sfx;a.loop=!!loop;active.set(id,a);
 a.onended=a.onerror=()=>{if(active.get(id)===a){active.delete(id);paused.delete(a)}};
 playSound(a);return id
}
let movieAttempt=0;
function playMovie(){
 if(!cinema||stopped||crashed)return;
 const attempt=++movieAttempt;
 movie.play().catch(()=>{if(attempt===movieAttempt&&cinema&&!stopped&&!crashed)endMovie()})
}
function pauseMedia(){
 for(let a of active.values())if(!a.paused){a.pause();paused.add(a)}
 if(cinema){movieAttempt++;movie.pause()}
}
function resumeMedia(){
 if(stopped||crashed)return;
 for(let a of paused)playSound(a);paused.clear();
 if(cinema)playMovie()
}
function audioPorts(){
 let level=()=>Math.min(1,Math.max(0,F[0]||0));
 on('playBackgroundMusicJNI',(p,loop)=>playTrack(1,p,loop));on('stopBackgroundMusicJNI',()=>stopTrack(1));on('isBackgroundMusicPlayingJNI',()=>+active.has(1));
 on('pauseBackgroundMusicJNI',()=>active.get(1)?.pause());on('resumeBackgroundMusicJNI',()=>playSound(active.get(1)));
 on('rewindBackgroundMusicJNI',()=>{if(active.get(1))active.get(1).currentTime=0});
 on('setBackgroundMusicVolumeJNI',()=>{bgm=level();if(active.get(1))active.get(1).volume=bgm});on('getBackgroundMusicVolumeJNI',()=>bits(bgm));
 on('playEffectJNI',(p,loop)=>playTrack(serial++,p,loop));on('stopEffectJNI',id=>stopTrack(id));on('stopAllEffectsJNI',()=>{for(let id of active.keys())if(id!==1)stopTrack(id)});
 on('setEffectsVolumeJNI',()=>{sfx=level();for(let [id,a] of active)if(id!==1)a.volume=sfx});on('getEffectsVolumeJNI',()=>bits(sfx));
 on('pauseEffectJNI',id=>active.get(id)?.pause());on('resumeEffectJNI',id=>playSound(active.get(id)));
 on('pauseAllEffectsJNI',()=>{for(let [id,a] of active)if(id!==1)a.pause()});on('resumeAllEffectsJNI',()=>{for(let [id,a] of active)if(id!==1)playSound(a)});
 on('terminateProcessJNI',()=>{setTimeout(()=>location.reload(),25);return 0})
}
function endMovie(){
 if(!cinema||crashed)return;cinema=false;movieAttempt++;movie.onended=movie.onerror=skip.onclick=null;movie.pause();movie.removeAttribute('src');movie.load();movie.hidden=skip.hidden=true;last=0;
 try{call('Video_onVideoCompleted',0,0)}catch(e){fail(e)}
}
function openMovie(){
 let path=nextVid;nextVid=null;releaseTouches();cinema=true;movie.hidden=skip.hidden=false;
 movie.onended=movie.onerror=endMovie;skip.onclick=endMovie;
 movie.src='Extra/Video/High/'+path.split('/').pop();movie.volume=bgm;playMovie()
}
const touch=new Map(),env=0x60000,tab=env+8;
m[env>>2]=tab;
for(let n of [171,203,205]){let addr=0x90000+n*4;m[(tab>>2)+n]=addr;hook(addr,n===171?one:(a,b,c,d)=>copy(arg(4),b+c*4,d*4))}
function input(kind,id,x,y){
 if(busy){if(waitingInputs.length<20||kind!=='Move')waitingInputs.push([kind,id,x,y]);return}
 if(kind==='Move'){m[0x63000>>2]=id;f32[0x63004>>2]=x;f32[0x63008>>2]=y;call('Renderer_nativeTouchesMove',env,0,0x63000,0x63004,0x63008)}
 else call('Renderer_nativeTouches'+kind,env,0,id,bits(x),bits(y))
}
function releaseTouches(){
 for(let t of touch.values())input('End',t.id,t.x,t.y);
 touch.clear()
}
function pointer(e){
 e.preventDefault();if(!ready||stopped||crashed||cinema)return;
 let rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.x)*960/rect.width,y=(e.clientY-rect.y)*576/rect.height;
 let t=touch.get(e.pointerId),kind='End';
 if(e.type==='pointerdown'){
  if(t||touch.size>=5)return;
  resumeMedia();let free=[0,1,2,3,4].find(i=>![...touch.values()].some(t=>t.id===i));
  t={id:free};touch.set(e.pointerId,t);canvas.setPointerCapture(e.pointerId);kind='Begin'
 }else if(!t)return;
 else if(e.type==='pointermove')kind='Move';else touch.delete(e.pointerId);
 if(e.type==='lostpointercapture'||e.type==='pointercancel'){x=t.x;y=t.y}
 t.x=x;t.y=y;
 try{input(kind,t.id,x,y)}catch(err){fail(err)}
}
for(let s of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(s,pointer,{passive:false});
document.oncontextmenu=e=>e.preventDefault();
let activityPaused=false;
function suspend(b){activityPaused=b;syncPause()}
function syncPause(){
 const b=activityPaused||!!document.hidden;
 if(crashed||b===stopped)return;stopped=b;last=0;
 if(!ready)return;
 try{if(b){releaseTouches();pauseMedia();persist()}else {resumeMedia();if(busy&&pendingPC)setTimeout(continueFrame,0)}}catch(e){fail(e)}
}
document.addEventListener('visibilitychange',syncPause);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('The graphics context was lost.'))});
let savedR=null,savedFlags=null,slices=0;
function continueFrame(){
 try{
 if(stopped||crashed||!busy||!pendingPC)return;
 let pc=pendingPC;pendingPC=0;
 run(pc,1200001);
 if(pendingPC){if(++slices>1300)throw Error('Loading timed out');setTimeout(continueFrame,0);return}
 R.set(savedR);[N,Z,C,V]=savedFlags;busy=false;
 let q=waitingInputs;waitingInputs=[];for(let e of q)input(...e);
 if(nextVid!=null)openMovie();
 }catch(e){fail(e)}
}
function tickGame(dt){
 timeMs+=dt;frame++;busy=true;slices=0;savedR=R.slice();savedFlags=[N,Z,C,V];
 R[13]=(R[13]-64)&~7;R[0]=R[1]=0;R[14]=end;pendingPC=renderAddr;continueFrame()
}
function animate(t){
 if(crashed)return;
 requestAnimationFrame(animate);
 if(!ready||busy||stopped||cinema||document.hidden)return;
 if(last&&t-last<14.9)return;
 try{
 let dt=last?Math.max(8,Math.min(50,t-last)):1000/60;last=t;tickGame(dt);
 }catch(e){fail(e)}
}
async function boot(){
 try{
 await Promise.allSettled([document.fonts.load('20px PrinceSerif'),document.fonts.load('20px PrinceSans')]);
 syncPause();setupGL();startGame();ready=true;splash.hidden=true;
 requestAnimationFrame(animate)
 }catch(e){fail(e)}
}
boot();
