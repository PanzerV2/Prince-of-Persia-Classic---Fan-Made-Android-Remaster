'use strict';
const buffer=new ArrayBuffer(256*1024*1024),u8=new Uint8Array(buffer),i8=new Int8Array(buffer),u16=new Uint16Array(buffer),i16=new Int16Array(buffer),m=new Int32Array(buffer),u32=new Uint32Array(buffer),f32=new Float32Array(buffer),dv=new DataView(buffer);
const R=new Int32Array(16),F=new Float32Array(R.buffer),D=new Float64Array(R.buffer);
const hx=x=>'0x'+(x>>>0).toString(16),debug=typeof window==='undefined',log=(...a)=>{if(debug) console.log(...a)};
function unpack(b){let s=atob(b),a=new Uint8Array(s.length);for(let i=0;i<a.length;i++)a[i]=s.charCodeAt(i);return a}
u8.set(pako.inflate(unpack(binary)));
const hooks=[],hot=new Uint8Array(0x600000),redirect=new Uint32Array(0x600000>>2);
for(let k in plt) {redirect[k>>2]=plt[k];hot[k]=2;}
let N=0,Z=0,C=0,V=0,total=0,calls=0,here=0;
const trace=new Int32Array(128);let ti=0;
function hook(addr,fn){hot[addr]=1;hooks[addr]=fn}
const end=0x10000;
function cond(c){switch(c){case 0:return Z;case 1:return !Z;case 2:return C;case 3:return !C;case 4:return N;case 5:return !N;case 6:return V;case 7:return !V;case 8:return C&&!Z;case 9:return !C||Z;case 10:return N===V;case 11:return N!==V;case 12:return !Z&&N===V;case 13:return Z||N!==V;case 14:return 1;default:return 0}}
function nz(x){N=x>>>31;Z=+(x===0);return x}
function add(a,b,c=0){let x=(a+b+c)|0;C=+((a>>>0)+(b>>>0)+c>=4294967296);V=((a^x)&(b^x))>>>31;return nz(x)}
function sub(a,b){let x=(a-b)|0;C=+((a>>>0)>=(b>>>0));V=((a^b)&(a^x))>>>31;return nz(x)}
function shift(x,kind,s,flag,imm){
 if(!s){if(!imm||!kind)return x;if(kind===3){let y=(x>>>1)|(C<<31);if(flag)C=x&1;return y}s=32}
 switch(kind){
 case 0:if(flag)C=s>32?0:(x>>>(32-s))&1;return s>31?0:x<<s;
 case 1:if(flag)C=s>32?0:(x>>>(s-1))&1;return s>31?0:x>>>s;
 case 2:if(flag)C=(x>>Math.min(s-1,31))&1;return x>>Math.min(s,31);
 default:if(flag)C=(x>>>((s-1)&31))&1;return (x>>>s)|(x<<(32-s));}
}
function arm(pc){
 let o=m[pc>>2],p=pc+4,a,b,d=o>>>12&15,n=o>>>16&15,t=o>>>25&7,flag=o&0x100000,idx;
 if((o>>>25)==125||(o>>>25)==124){R[14]=p;return (pc+8+((o<<8)>>6)+((o>>23)&2))|1}
 if(!cond(o>>>28))return p;
 R[15]=pc+8;
 if(t==5){if(o&0x1000000)R[14]=p;return pc+8+((o<<8)>>6)}
 if((o&0xfffffd0)==0x12fff10){a=R[o&15];if(o&32)R[14]=p;return a}
 if(t===4){
  let mask=o&65535,cnt=0;for(let j=mask;j;j&=j-1)cnt+=4;
  a=R[n];let up=!!(o&0x800000);
  b=up?a:a-cnt;if(up===!!(o&0x1000000))b+=4;
  for(let j=0;j<16;j++)if(mask&(1<<j)){if(flag)R[j]=m[b>>2];else m[b>>2]=R[j];b+=4}
  if(o&0x200000)R[n]=up?a+cnt:a-cnt;
  return flag&&(mask&32768)?R[15]:p
 }
 if((o&0xfff0ff0)===0x16f0f10){R[d]=Math.clz32(R[o&15]);return p}
 if((o&0xfc000f0)===0x90){a=(Math.imul(R[o&15],R[o>>>8&15])+((o&0x200000)?R[d]:0))|0;R[n]=flag?nz(a):a;return p}
 if((o&0xf8000f0)===0x800090){let x=R[o&15],y=R[o>>>8&15];if(!(o&0x400000)){x>>>=0;y>>>=0}let q=BigInt(x)*BigInt(y);if(o&0x200000)q+=(BigInt(R[n])<<32n)+BigInt(R[d]>>>0);R[d]=Number(q&4294967295n);R[n]=Number(q>>32n);if(flag){N=R[n]>>>31;Z=+(!(R[d]|R[n]))}return p}
 if(t===2||t===3||(t===0&&(o&0x90)===0x90)){
  let delta=t===2?o&4095:t===3?shift(R[o&15],o>>>5&3,o>>>7&31,0,1):(o&0x400000)?(o&15)|((o>>>4)&240):R[o&15];
  a=R[n];b=a+((o&0x800000)?delta:-delta)|0;idx=o&0x1000000?b:a;
  if(!(o&0x1000000)||o&0x200000)R[n]=b;
  if(!t){let sh=o>>>5&3;if(flag)R[d]=sh===1?u16[idx>>1]:sh===2?i8[idx]:i16[idx>>1];else if(sh===1)u16[idx>>1]=R[d];else if(sh===2){R[d]=m[idx>>2];R[d+1]=m[(idx+4)>>2]}else {m[idx>>2]=R[d];m[(idx+4)>>2]=R[d+1]}}
  else if(o&0x400000){if(flag)R[d]=u8[idx];else u8[idx]=R[d]}
  else if(flag)R[d]=m[idx>>2];else m[idx>>2]=R[d];
  return flag&&d===15?R[15]:p
 }
 if(t<2){
  let k=o>>>21&15,logical=k<2||k===8||k===9||k>=12,s=flag&&logical;
  a=R[n];b=t===1?shift(o&255,3,(o>>>7)&30,s,0):shift(R[o&15],o>>>5&3,(o&16)?R[o>>>8&15]&255:o>>>7&31,s,!(o&16));
  let v=0;
  switch(k){
  case 0:v=a&b;break;case 1:v=a^b;break;case 2:v=flag?sub(a,b):a-b;break;case 3:v=flag?sub(b,a):b-a;break;case 4:v=flag?add(a,b):a+b;break;case 5:v=flag?add(a,b,C):a+b+C;break;
  case 6:v=flag?add(a,~b,C):a-b+C-1;break;case 7:v=flag?add(b,~a,C):b-a+C-1;break;case 8:nz(a&b);return p;case 9:nz(a^b);return p;case 10:sub(a,b);return p;case 11:add(a,b);return p;
  case 12:v=a|b;break;case 13:v=b;break;case 14:v=a&~b;break;case 15:v=~b;break}
  R[d]=s?nz(v):v;return d===15?R[d]&~3:p
 }
 throw Error('ARM '+hx(o)+' at '+hx(pc))
}
R[13]=0xfff0000;
let pendingPC=0;
function run(pc,slice=0){
 let tick=0;
 for(;;){
  if(++tick===(slice||400000000)){if(slice){pendingPC=pc;total+=tick-1;return}throw Error('Execution timeout at '+hx(pc))}
  if(hot[pc]){
   if(hot[pc]===2){pc=redirect[pc>>2];continue}
   here=pc;calls++;let ret=hooks[pc](R[0],R[1],R[2],R[3]);if(ret!==undefined)R[0]=ret;pc=R[14];continue
  }
  if(!(pc&1)){
   if(pc===end){total+=tick;return R[0]}
   if(pc<0x100000||pc>=0x600000)throw Error('Invalid address '+hx(pc));
   pc=arm(pc);continue
  }
  let o=u16[pc>>1],k=o>>10,d=o&7,s=(o>>3)&7,b=(o>>6)&7,a=R[s],x=R[d],p=pc+2,idx;
  switch(k){
   case 0:case 1:b=(o>>6)&31;if(b)C=(a>>>(32-b))&1;R[d]=nz(a<<b);break;
   case 2:case 3:b=(o>>6)&31;C=(a>>>(b-1))&1;R[d]=nz(b?a>>>b:0);break;
   case 4:case 5:b=(o>>6)&31||32;C=(a>>>(b-1))&1;R[d]=nz(a>>Math.min(b,31));break;
   case 6:case 7:if(!(o&1024))b=R[b];R[d]=(o&512)?sub(a,b):add(a,b);break;
   case 8:case 9:R[(o>>8)&7]=nz(o&255);break;
   case 10:case 11:sub(R[(o>>8)&7],o&255);break;
   case 12:case 13:d=o>>8&7;R[d]=add(R[d],o&255);break;
   case 14:case 15:d=o>>8&7;R[d]=sub(R[d],o&255);break;
   case 16:switch(o>>6&15){
    case 0:R[d]=nz(x&a);break;case 1:R[d]=nz(x^a);break;case 2:case 3:case 4:R[d]=nz(shift(x,((o>>6)&15)-2,a&255,1,0));break;
    case 5:R[d]=add(x,a,C);break;case 6:R[d]=add(x,~a,C);break;case 7:R[d]=nz(shift(x,3,a&255,1,0));break;
    case 8:nz(x&a);break;case 9:R[d]=sub(0,a);break;case 10:sub(x,a);break;case 11:add(x,a);break;case 12:R[d]=nz(x|a);break;
    case 13:R[d]=nz(Math.imul(x,a));break;case 14:R[d]=nz(x&~a);break;case 15:R[d]=nz(~a);break
   }break;
   case 17:
    R[15]=pc+3;d|=(o>>4)&8;a=R[(o>>3)&15];
    switch(o>>8&3){case 0:R[d]+=a;if(d===15)p=R[15]|1;break;case 1:sub(R[d],a);break;case 2:R[d]=a;if(d===15)p=a|1;break;case 3:if(o&128)R[14]=p;p=a;break}break;
   case 18:case 19:R[o>>8&7]=m[((pc+3)>>2)+(o&255)];break;
   case 20:case 21:case 22:case 23:idx=a+R[b]|0;
    switch(o>>9&7){case 0:m[idx>>2]=x;break;case 1:u16[idx>>1]=x;break;case 2:u8[idx]=x;break;case 3:R[d]=i8[idx];break;case 4:R[d]=m[idx>>2];break;case 5:R[d]=u16[idx>>1];break;case 6:R[d]=u8[idx];break;case 7:R[d]=i16[idx>>1];break}break;
   case 24:case 25:m[(a>>2)+(o>>6&31)]=x;break;case 26:case 27:R[d]=m[(a>>2)+(o>>6&31)];break;
   case 28:case 29:u8[a+(o>>6&31)]=x;break;case 30:case 31:R[d]=u8[a+(o>>6&31)];break;
   case 32:case 33:u16[(a>>1)+(o>>6&31)]=x;break;case 34:case 35:R[d]=u16[(a>>1)+(o>>6&31)];break;
   case 36:case 37:m[(R[13]>>2)+(o&255)]=R[o>>8&7];break;case 38:case 39:R[o>>8&7]=m[(R[13]>>2)+(o&255)];break;
   case 40:case 41:case 42:case 43:R[o>>8&7]=((o&2048)?R[13]:(pc+3)&~3)+(o&255)*4;break;
   case 44:R[13]+=(o&128?-4:4)*(o&127);break;
   case 45:idx=R[13]>>2;if(o&256)m[--idx]=R[14];for(let j=7;j>=0;j--)if(o&(1<<j))m[--idx]=R[j];R[13]=idx<<2;break;
   case 47:idx=R[13]>>2;for(let j=0;j<8;j++)if(o&(1<<j))R[j]=m[idx++];if(o&256)p=m[idx++];R[13]=idx<<2;break;
   case 48:case 49:case 50:case 51:d=o>>8&7;idx=R[d]>>2;for(let j=0;j<8;j++)if(o&(1<<j)){if(o&2048)R[j]=m[idx++];else m[idx++]=R[j]}if(!(o&2048)||!(o&(1<<d)))R[d]=idx<<2;break;
   case 52:case 53:case 54:case 55:if(cond(o>>8&15))p=pc+4+((o<<24)>>23);break;
   case 56:case 57:p=pc+4+((o<<21)>>20);break;
   case 60:case 61:b=u16[(pc>>1)+1];R[14]=pc+4;p=pc+4+((o<<21)>>9)+((b&2047)<<1);if(!(b&4096))p&=~3;break;
   default:throw Error('Thumb '+hx(o)+' at '+hx(pc))
  }
  if(debug&&R[14]===pc+4)trace[ti++&127]=p;
  if(p<0x80000&&p!==end||p>=0x600000)throw Error('Bad branch '+hx(pc)+' -> '+hx(p));
  pc=p
 }
}
function invoke(addr,...args){if(!addr)throw Error('Missing function');let old=R.slice(),flags=[N,Z,C,V];R[13]-=64;R[13]&=~7;for(let i=0;i<args.length;i++)if(i<4)R[i]=args[i];else m[(R[13]>>2)+i-4]=args[i];R[14]=end;let ret=run(addr);R.set(old);[N,Z,C,V]=flags;return ret}
