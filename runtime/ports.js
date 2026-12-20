const glIds={},glStr={7936:'Mobile',7937:'WebGL',7938:'OpenGL ES-CM 1.1',7939:'GL_OES_framebuffer_object GL_OES_mapbuffer GL_OES_blend_subtract GL_OES_texture_npot GL_OES_rgb8_rgba8'};
let nextID=1;
Object.assign(lib,{glGetIntegerv:(a,b)=>{m[b>>2]=a===0xd33?4096:a===0xd3a?4096:8},glGetString:a=>glIds[a]??=cstr(glStr[a]||''),glGetError:zero,glGenTextures:(a,b)=>{while(a-->0){m[b>>2]=nextID++;b+=4}},glDrawArrays:()=>{draws++},glDrawElements:()=>{draws++},glTexImage2D:(a,b,c,d)=>log('texture',d,arg(4),arg(6),arg(7))});
function setImage(self,w,h,p){
 u16[(self+4)>>1]=w;u16[(self+6)>>1]=h;m[(self+8)>>2]=8;m[(self+12)>>2]=p;u8[self+16]=u8[self+17]=1;return 1
}
// Some embedded particle textures are single-strip, big-endian RGBA TIFFs.
// The original engine passes them through the same entry point as PNGs.
function particleTiff(self,p,len){
 const view=new DataView(buffer,p,len),u=i=>view.getUint32(i),s=i=>view.getUint16(i);
 const dir=u(4),entries=s(dir),tags={};
 if(dir+2+entries*12>len)return 0;
 for(let i=0;i<entries;i++){
  const at=dir+2+i*12,key=s(at),type=s(at+2),count=u(at+4);
  if(type===3||type===4)tags[key]=count===1&&type===3?s(at+8):u(at+8)
 }
 const w=tags[256],h=tags[257],off=tags[273],n=w*h*4;
 if(!(w>0&&w<=4096&&h>0&&h<=4096&&off>=8&&off+n<=len)||
    tags[259]!==1||tags[262]!==2||tags[277]!==4||tags[279]!==n||
    tags[284]!==1||tags[274]!==1||tags[338]!==2||u(tags[258])!==0x00080008||u(tags[258]+4)!==0x00080008)return 0;
 const dst=malloc(n);
 for(let i=0;i<n;i+=4){
  const q=p+off+i,a=u8[q+3];
  for(let c=0;c<3;c++)u8[dst+i+c]=u8[q+c]*(a+1)>>8;
  u8[dst+i+3]=a
 }
 return setImage(self,w,h,dst)
}
function png(self,p,len){
 if(len<8)return 0;
 if(dv.getUint32(p)===0x4d4d002a)return particleTiff(self,p,len);
 if(len<33||dv.getUint32(p)!==0x89504e47||dv.getUint32(p+4)!==0x0d0a1a0a)return 0;
 let U=i=>dv.getUint32(p+i,false),w=U(16),h=U(20),depth=u8[p+24],type=u8[p+25],ch=[1,0,3,1,2,0,4][type],bpp=Math.ceil(ch*depth/8),buf=new Uint8Array(len),pal=0,tr=0,tn=0,at=0;
 if(w>4096||h>4096||!ch)throw Error('PNG '+w+' x '+h);
 for(let i=8;i<len;){let n=U(i),k=U(i+4),addr=p+i+8;
 if(k===0x49444154){buf.set(u8.subarray(addr,addr+n),at);at+=n}
 if(k===0x504c5445)pal=addr;if(k===0x74524e53){tr=addr;tn=n}i+=n+12}
 let raw=pako.inflate(buf.subarray(0,at)),off=0,dest=malloc(w*h*4);
 function pass(x0,y0,dx,dy){if(x0>=w||y0>=h)return;let width=Math.ceil((w-x0)/dx),bpl=Math.ceil(width*ch*depth/8),prev=new Uint8Array(bpl);
 for(let y=y0;y<h;y+=dy){let filter=raw[off++],row=raw.subarray(off,off+bpl);off+=bpl;
 if(filter)for(let i=0;i<bpl;i++){let a=i<bpp?0:row[i-bpp],b=prev[i],c=i<bpp?0:prev[i-bpp],val;
 if(filter===1)val=a;else if(filter===2)val=b;else if(filter===3)val=(a+b)>>1;else{let pa=Math.abs(b-c),pb=Math.abs(a-c),pc=Math.abs(a+b-c-c);val=pa<=pb&&pa<=pc?a:pb<=pc?b:c}row[i]+=val}
 let dst=dest+4*(w*y+x0);
 for(let i=0;i<width;i++,dst+=dx*4){
 let k=i*ch,r=row[k],g=row[k+1],b=row[k+2],a=255;
 if(type===6)a=row[k+3];else if(type===3){let j=depth===8?row[i]:(row[(i*depth)>>3]>>(8-depth-(i*depth%8)))&((1<<depth)-1);
 r=u8[pal+3*j];g=u8[pal+3*j+1];b=u8[pal+3*j+2];a=j<tn?u8[tr+j]:255}
 else if(type===4){a=g;g=b=r}else if(type===0)g=b=r;
 u8[dst]=r*(a+1)>>8;u8[dst+1]=g*(a+1)>>8;u8[dst+2]=b*(a+1)>>8;u8[dst+3]=a
 }prev=row}}
 if(u8[p+28])for(let t of [[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]])pass(...t);else pass(0,0,1,1);
 return setImage(self,w,h,dest)
}
function ports(){
 hook(0x1ac381,(p,n,o)=>{let buf=pako.inflate(u8.subarray(p,p+n)),q=malloc(buf.length);u8.set(buf,q);m[o>>2]=q;return buf.length});
 on('CCImage::_initWithPngData',png);
 on('CCImage::initWithString',(self,text,w,h)=>{let size=arg(6);log('text',str(text),size,w,h,str(arg(5)),arg(4));if(!debug)return drawLabel(self,str(text),w,h,size,arg(4),str(arg(5)));w=w||Math.max(1,size*str(text).length>>1);h=h||size+3;return setImage(self,w,h,malloc(w*h*4))});
}
