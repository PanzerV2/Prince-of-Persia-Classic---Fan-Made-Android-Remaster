'use strict';
const arg=i=>i<4?R[i]:m[(R[13]>>2)+i-4];
const tt=new Float32Array(1),ti32=new Int32Array(tt.buffer),bits=x=>(tt[0]=x,ti32[0]),flt=x=>(ti32[0]=x,tt[0]);
const zero=()=>0,one=()=>1;
const runtime={
 fadd:()=>{F[0]+=F[1]},fsub:()=>{F[0]-=F[1]},frsub:()=>{F[0]=F[1]-F[0]},fmul:()=>{F[0]*=F[1]},fdiv:()=>{F[0]/=F[1]},
 dadd:()=>{D[0]+=D[1]},dsub:()=>{D[0]-=D[1]},drsub:()=>{D[0]=D[1]-D[0]},dmul:()=>{D[0]*=D[1]},ddiv:()=>{D[0]/=D[1]},
 f2d:()=>{D[0]=F[0]},d2f:()=>{F[0]=D[0]},i2f:a=>{F[0]=a},i2d:a=>{D[0]=a},ui2f:a=>{F[0]=a>>>0},ui2d:a=>{D[0]=a>>>0},l2f:(a,b)=>{F[0]=b*4294967296+(a>>>0)},l2d:(a,b)=>{D[0]=b*4294967296+(a>>>0)},
 f2iz:()=>F[0]|0,d2iz:()=>D[0]|0,f2uiz:()=>Math.max(0,F[0])>>>0,d2uiz:()=>Math.max(0,D[0])>>>0,
 idiv:(a,b)=>a/b|0,uidiv:(a,b)=>(a>>>0)/(b>>>0)>>>0,idivmod:(a,b)=>{R[1]=a%b;return a/b|0},uidivmod:(a,b)=>{R[1]=(a>>>0)%(b>>>0);return(a>>>0)/(b>>>0)>>>0}
};
// Both typed views index operands. D[0] spans r0:r1 and D[1] spans r2:r3.
for(const [prefix,arr] of [['f',F],['d',D]]){
 for(const [cmp,fn] of Object.entries({eq:(x,y)=>x===y,le:(x,y)=>x<=y,lt:(x,y)=>x<y,ge:(x,y)=>x>=y,gt:(x,y)=>x>y,un:(x,y)=>isNaN(x)||isNaN(y)})) runtime[prefix+'cmp'+cmp]=()=>+fn(arr[0],arr[1]);
 for(const rev of [0,1])runtime['c'+prefix+(rev?'r':'')+'cmple']=()=>{
  const x=arr[rev],y=arr[1-rev];
  N=+(x<y);Z=+(x===y);C=1-N;V=0
 };
}
let heap=0x800000,used=0,peak=0;
const bins=new Map(),allocs=new Map(),ranges=[];
// Small objects use exact-size bins. Split and coalesce the larger buffers
// so loading differently sized scenes can reuse the same memory.
function takeRange(sz){
 let best=-1;
 for(let i=0;i<ranges.length;i++)if(ranges[i].size>=sz&&(best<0||ranges[i].size<ranges[best].size))best=i;
 if(best<0)return 0;
 const block=ranges[best],ptr=block.ptr;
 block.ptr+=sz;block.size-=sz;
 if(!block.size)ranges.splice(best,1);
 return ptr
}
function releaseRange(ptr,size){
 let i=0;
 while(i<ranges.length&&ranges[i].ptr<ptr)i++;
 if(i&&ranges[i-1].ptr+ranges[i-1].size===ptr){
  const prev=ranges.splice(--i,1)[0];ptr=prev.ptr;size+=prev.size
 }
 if(i<ranges.length&&ptr+size===ranges[i].ptr)size+=ranges.splice(i,1)[0].size;
 if(ptr+size===heap)heap=ptr;
 else ranges.splice(i,0,{ptr,size})
}
function malloc(n){
 if(n<0||n>0x8000000)throw Error('Invalid size '+n);
 let sz=Math.max(16,(n+15)&~15);if(sz>512){let unit=1<<(27-Math.clz32(sz));sz=(sz+unit-1)&-unit}
 let ptr=sz<4096?bins.get(sz)?.pop():takeRange(sz);
 if(!ptr){if(heap+sz>0xf000000)throw Error('Memory full '+used);ptr=heap;heap+=sz}
 allocs.set(ptr,sz);used+=sz;peak=Math.max(peak,used);return ptr
}
function free(p){if(!p)return;let n=allocs.get(p);if(!n){if(debug)throw Error('Unexpected free '+hx(p));return}used-=n;allocs.delete(p);if(n>=4096){releaseRange(p,n);return}if(!bins.has(n))bins.set(n,[]);bins.get(n).push(p)}
function copy(a,b,n){u8.copyWithin(a,b,b+n);return a}
function realloc(p,n){if(!p)return malloc(n);let sz=allocs.get(p);if(sz>=n)return p;let q=malloc(n);copy(q,p,sz);free(p);return q}
const enc=new TextEncoder(),dec=new TextDecoder();
function strlen(p){let e=u8.indexOf(0,p);return e-p}
function str(p,limit=262144){if(p<=0||p>=buffer.byteLength)return '';return dec.decode(u8.subarray(p,p+Math.min(limit,strlen(p))))}
function putStr(p,s,lim=0x7fffffff){let a=enc.encode(s),n=Math.min(lim-1,a.length);if(n>=0){u8.set(a.subarray(0,n),p);u8[p+n]=0}return a.length}
function cstr(s){let p=malloc(s.length*4+4);putStr(p,s);return p}
function cmp(a,b,n=1<<26){if(a===b)return 0;for(let i=0;i<n;i++){let x=u8[a+i],y=u8[b+i];if(x!==y)return x-y;if(!x)break}return 0}
function fmt(p,i,va=0){
 function next(){if(!va)return arg(i++);let a=m[va>>2];va+=4;return a}
 return str(p).replace(/%([-+ #0]*)(\d*|\*)?(?:\.(\d+|\*))?[hlzL]*([%sciduxXpfeEgG])/g,(_,flags,width,pr,k)=>{
 if(k==='%')return '%';if(width==='*')width=next();if(pr==='*')pr=next();let s='';
 if('feEgG'.includes(k)){if(va)va=(va+7)&~7;else if(i&1)i++;let tmp=new Int32Array([next(),next()]),val=new Float64Array(tmp.buffer)[0];s=k==='f'?val.toFixed(+(pr??6)):String(val)}
 else{let v=next();s=k==='s'?str(v,pr===undefined?262144:+pr):k==='c'?String.fromCharCode(v):k==='u'?String(v>>>0):'xXp'.includes(k)?(v>>>0).toString(16):String(v);if(k==='X')s=s.toUpperCase()}
 return flags.includes('-')?s.padEnd(+width||0):s.padStart(+width||0,flags.includes('0')?'0':' ')
 })
}
const tls={},packagePtr=cstr('org.ubisoft.premium.POPClassic'),devicePtr=cstr('Android'),pathPtr=cstr('/game/'),engPtr=cstr('en'),localePtr=cstr('C');
let keynum=1,timeMs=0,draws=0,frame=0;
let files={},handles={},hnext=0x700000;
const closedHandles=[];
// Keep the save format and key used by the earlier builds. A damaged record
// must not prevent unrelated levels and preferences from being restored.
let lastSave=null,saveWarning=false;
function readSave(key){
 try{
  let raw=localStorage.getItem(key),values=JSON.parse(raw);
  if(!values||Array.isArray(values)||typeof values!=='object')return null;
  let records=Object.create(null),bad=[];
  for(let [name,value] of Object.entries(values)){
   try{if(typeof value!=='string')throw Error('Save record');records[name]=unpack(value)}
   catch{bad.push(name)}
  }
  return {raw,records,bad}
 }catch{return null}
}
function restore(){
 let saved=readSave('pop-v1');
 let backup=(!saved||saved.bad.length)?readSave('pop-v1-backup'):null;
 if(!saved)saved=backup;
 if(!saved)return;
 files=saved.records;
 for(let name of saved.bad)if(backup?.records[name])files[name]=backup.records[name];
 lastSave=saved.bad.length?null:saved.raw
}
restore();
function persist(){
 if(debug)return;
 try{
  let saves=Object.create(null);
  for(let k in files){
   if(k.endsWith('/tempBuffer.txt'))continue;
   let a=files[k],s='';
   for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));
   saves[k]=btoa(s)
  }
  let raw=JSON.stringify(saves);
  if(raw===lastSave&&localStorage.getItem('pop-v1')===raw)return;
  localStorage.setItem('pop-v1',raw);
  try{localStorage.setItem('pop-v1-backup',lastSave||raw)}catch{}
  lastSave=raw
 }catch(e){
  if(!saveWarning&&typeof document!=='undefined'){
   saveWarning=true;let el=document.getElementById('save');
   if(el){el.hidden=false;setTimeout(()=>{el.hidden=true},8500)}
  }
 }
}
const simple=s=>s.replace(/.*?assets\//,'').replace(/^(?:.*\/)?Data(?:_\d+_\d+)?\//,'Data_960_576/').replace(/\/+/g,'/').replace(/^\//,'');
const byName=Object.fromEntries(Object.keys(bank).map(n=>[simple(n).toLowerCase(),n]));
function dataFor(path){
 let n=simple(path),k=byName[n.toLowerCase()];if(!k){if(!files[path])log('missing',path);return files[path]}
 let v=bank[k],b=unpack(v[1]);return v[0]?pako.inflate(b):b
}
function readData(name,size){let b=dataFor(str(name));if(debug)log('read',str(name),b?.length);if(size)m[size>>2]=b?.length||0;if(!b)return 0;let p=malloc(b.length+1);u8.set(b,p);u8[p+b.length]=0;return p}
function fopen(name,mode){
 let path=str(name),type=str(mode),write=/[wa+]/.test(type);log('fopen',path,type);
 let b=type.includes('w')?new Uint8Array():files[path]||dataFor(path);
 if(!b&&!write)return 0;
 let ptr=closedHandles.pop();if(!ptr){if(hnext>=0x800000)return 0;ptr=hnext;hnext+=128}
 handles[ptr]={path,write,b:b||new Uint8Array(),pos:type.includes('a')&&b?b.length:0};return ptr
}
function fwrite(p,l,n,h){let f=handles[h];if(!f)return 0;let end=f.pos+l*n;if(end>f.b.length){let b=new Uint8Array(end);b.set(f.b);f.b=b}f.b.set(u8.subarray(p,p+n*l),f.pos);f.pos=end;return n}
function fread(p,l,n,h){let f=handles[h];if(!f)return 0;let b=f.b.subarray(f.pos,f.pos+n*l);u8.set(b,p);f.pos+=b.length;return b.length/l|0}
// C bsearch receives its comparison function as the fifth ARM argument.
// The return value must point into the caller's array of tile indices.
function bsearch(key,base,count,width){
 const compare=arg(4);
 if(count<=0||width<=0)return 0;
 if(!compare||base<0||base+count*width>u8.length)throw Error('Invalid search table');
 let low=0,high=count;
 while(low<high){
  const mid=low+((high-low)>>>1),item=base+mid*width;
  const order=invoke(compare,key,item);
  if(order===0)return item;
  if(order<0)high=mid;else low=mid+1
 }
 return 0
}
const lib={malloc,free,realloc,bsearch,calloc:(a,b)=>{let p=malloc(a*b);u8.fill(0,p,p+a*b);return p},memcpy:copy,memmove:copy,memset:(a,b,n)=>{u8.fill(b,a,a+n);return a},
 memchr:(p,c,n)=>{let i=u8.subarray(p,p+n).indexOf(c&255);return i<0?0:p+i},
 memcmp:(a,b,n)=>{for(let i=0;i<n;i++){let r=u8[a+i]-u8[b+i];if(r)return r}return 0},
 strlen,strcmp:(a,b)=>cmp(a,b),strncmp:(a,b,n)=>cmp(a,b,n),strcoll:(a,b)=>cmp(a,b),
 strcpy:(a,b)=>copy(a,b,strlen(b)+1),strncpy:(a,b,n)=>{let l=Math.min(strlen(b),n);copy(a,b,l);u8.fill(0,a+l,a+n);return a},
 strcat:(a,b)=>{copy(a+strlen(a),b,strlen(b)+1);return a},
 strstr:(a,b)=>{let n=strlen(b);if(!n)return a;let last=a+strlen(a)-n;for(let p=a;p<=last;p++)if(u8[p]===u8[b]&&!cmp(p,b,n))return p;return 0},
 atoi:a=>parseInt(str(a),10)|0,strtod:(a,b)=>{let s=str(a).match(/^\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/)?.[0]||'';if(b)m[b>>2]=a+s.length;D[0]=+s},
 sprintf:(a,b)=>putStr(a,fmt(b,2)),vsprintf:(a,b,c)=>putStr(a,fmt(b,0,c)),snprintf:(a,b,c)=>putStr(a,fmt(c,3),b),vsnprintf:(a,b,c,d)=>putStr(a,fmt(c,0,d),b),
 __android_log_print:(a,b,c)=>{if(debug)log('game',str(b),fmt(c,3));return 0},puts:a=>{log(str(a));return 0},printf:a=>{log(fmt(a,1));return 0},
 fprintf:(h,p)=>{let s=fmt(p,2);if(!handles[h]){log(s);return s.length}let q=cstr(s),n=fwrite(q,1,strlen(q),h);free(q);return n},
 fopen,fread,fwrite,ftell:h=>handles[h]?.pos||0,fseek:(h,off,which)=>{let f=handles[h];if(!f)return -1;f.pos=off+(which===2?f.b.length:which===1?f.pos:0);return 0},
 fclose:h=>{let f=handles[h];if(!f)return -1;if(f.write){files[f.path]=f.b;persist()}delete handles[h];closedHandles.push(h);return 0},fflush:zero,remove:p=>{delete files[str(p)];persist();return 0},
 fputs:(p,h)=>fwrite(p,1,strlen(p),h),fputc:(a,h)=>{u8[0x71000]=a;return fwrite(0x71000,1,1,h)?a:-1},
 getc:h=>{let f=handles[h];return f&&f.pos<f.b.length?f.b[f.pos++]:-1},ungetc:(v,h)=>{handles[h].pos--;return v},
 fgets:(p,n,h)=>{let f=handles[h];if(!f||f.pos>=f.b.length)return 0;let i=0;while(i<n-1&&f.pos<f.b.length){let c=f.b[f.pos++];u8[p+i++]=c;if(c===10)break}u8[p+i]=0;return p},
 gettimeofday:p=>{let ts=1700000000000+timeMs;m[p>>2]=ts/1000|0;m[(p>>2)+1]=(ts%1000)*1000;return 0},lrand48:()=>Math.random()*2147483648|0,
 pthread_key_create:p=>{m[p>>2]=keynum++;return 0},pthread_setspecific:(a,b)=>{tls[a]=b;return 0},pthread_getspecific:a=>tls[a]||0,
 pthread_once:(p,func)=>{if(!m[p>>2]){m[p>>2]=1;invoke(func)}return 0},
 setlocale:()=>localePtr,__errno:()=>0x70100,getenv:zero,stat:()=>-1,
 uncompress:(dst,len,src,n)=>{let a=pako.inflate(u8.subarray(src,src+n));if(a.length>m[len>>2])return -5;u8.set(a,dst);m[len>>2]=a.length;return 0}
};
for(let s of 'pthread_mutex_init pthread_mutex_lock pthread_mutex_unlock pthread_key_delete __cxa_finalize __cxa_atexit sem_init sem_post pthread_cond_broadcast srand48 setvbuf'.split(' '))lib[s]=zero;
for(let s of 'sin cos tan sqrt ceil floor asin acos atan log log10 exp sinh cosh tanh pow atan2 fmod ldexp'.split(' '))lib[s]=()=>{D[0]=s==='fmod'?D[0]%D[1]:s==='ldexp'?D[0]*2**R[2]:Math[s](D[0],D[1])};
for(let name of ['_ctype_','_toupper_tab_','_tolower_tab_']){
 let p=malloc(2048);m[externals[name]>>2]=p;
 for(let i=0;i<256;i++){let x=String.fromCharCode(i);if(name==='_ctype_')u8[p+1+i]=(/[A-Z]/.test(x)?1:/[a-z]/.test(x)?2:/[0-9]/.test(x)?4:/[!-~]/.test(x)?16:0)|(/\s/.test(x)?8:0)|(/[A-Fa-f0-9]/.test(x)?64:0)|(x===' '?128:0);else i16[(p>>1)+1+i]=(name==='_toupper_tab_'?x.toUpperCase():x.toLowerCase()).charCodeAt(0)}
}
function address(name){let k=Object.keys(symbols).find(k=>symbols[k].includes(name));if(!k)throw Error('Unknown '+name);return +k}
function call(name,...args){return invoke(address(name),...args)}
function on(name,fn){hook(address(name),fn)}
let nextVid=null;
function setup(){
 for(let [s,p] of Object.entries(externals)){hook(p,lib[s]||(s.startsWith('gl')?zero:()=>{throw Error('external '+s+' @ '+hx(R[14]))}))}
 for(let k in symbols){let s=symbols[k];if(s.startsWith('__aeabi_')&&runtime[s.slice(8)])hook(+k,runtime[s.slice(8)]);if(s.endsWith('JNI'))hook(+k,(a,b,c)=>{if(debug)log('jni',s,(s.startsWith('play')||s.startsWith('preload'))?str(a):a,b,c);return 0})}
 on('getPackageNameJNI',()=>packagePtr);on('getDeviceNameJNI',()=>devicePtr);on('getCurrentLanguageJNI',()=>engPtr);
 // Let this engine convert the locale to its own one-based language ID.
 on('CCApplication::setAnimationInterval',zero);
 on('CCFileUtils::fullPathFromRelativePath',p=>p);
 on('CCFileUtils::getFileData(', (a,b,c)=>readData(a,c));on('CCFileUtils::getFileDataFromZip',(a,b,c)=>readData(b,c));
 on('CCFileUtils::getResourcePath',()=>pathPtr);on('CCFileUtils::getApkPath',()=>pathPtr);
 on('CCFileUtils::getPackageName',()=>packagePtr);
 on('JniHelper::getStaticMethodInfo',zero);
 on('playVideoJNI',a=>{m[2518596>>2]=R[3];m[2518600>>2]=arg(4);m[2518604>>2]=arg(5);m[2518608>>2]=arg(6);nextVid=str(a);log('video',nextVid);return 0});
}
// PoP 2.2, CombatHandler::isOnSameLedge. Replace only this loop's
// x += 1. Leave both exits and the actual collision queries in the game.
function advanceCombatProbe(){
 const x=F[0],right=f32[R[13]>>>2];
 R[14]=0x4720b3;
 let next=Math.fround(x+F[1]);
 if(F[1]===1 && x>0 && next<right && right<65536){
  const map=invoke(0x4ab0f5); // sharedMapManager
  if(map && f32[(map+304)>>>2]===96 && right<=96*f32[(map+296)>>>2]){
   // At fixed y, the floor test is constant or a single threshold in
   // each column. Keep the first AND last original x of every column,
   // screen and partial span. Within these bounds the only other hazards
   // are 96px loose tiles and 38.4px blades. No interval of that width
   // can hide between two probes at most 32px apart. Re-read all geometry
   // each pass, even for stationary characters on a moving floor.
   const cell=Math.trunc(Math.fround(x/96)),screen=Math.trunc(Math.fround(x/960));
   let p=x;
   for(let i=0;i<32;i++){
    p=Math.fround(p+1); // match repeated single-precision additions
    if(p>=right || Math.trunc(Math.fround(p/96))!==cell ||
       Math.trunc(Math.fround(p/960))!==screen)break;
    next=p;
   }
  }
 }
 F[0]=next;
}
function startGame(){
 setup();ports();
 if(typeof audioPorts==='function')audioPorts();
 for(let addr of ctors)invoke(addr);
 log('ctors done',total,used);
 call('CCFileUtils::setDevicePixelsPerInch',bits(240));call('CCFileUtils::setDensityScaleValue',bits(1.5));call('CCFileUtils::setNumOfCPUCores',4);
 call('CCFileUtils::setIsGoogleLauncherBuild',1);
 call('Renderer_nativeInit',0,0,960,576);log('init ok',total,used);
 if(invoke(0x185965,invoke(0x1863a1))===1)hook(0x4720af,advanceCombatProbe);
}
const renderAddr=address('Renderer_nativeRender');
function step(dt=33.3333){timeMs+=dt;frame++;invoke(renderAddr,0,0)}
