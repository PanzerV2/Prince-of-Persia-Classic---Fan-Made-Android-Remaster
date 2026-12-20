'use strict';
const canvas=document.getElementById('game'),tc=document.createElement('canvas'),ctx=tc.getContext('2d',{willReadFrequently:true});
function drawLabel(self,text,w,h,size,align,font){
 size=Math.min(120,Math.max(size,1));
 const face=font.toLowerCase().includes("msmincho")?'PrinceSerif,serif':'PrinceSans,sans-serif';
 let lines=text.split(/\r?\n/);while(lines.length>1&&!lines.at(-1)) lines.pop();
 ctx.font=size+'px '+face;
 if(w){
  let ls=[];for(let s of lines){let cur='';if(ctx.measureText(s).width>w*1.04&&s.includes(' ')){for(let t of s.split(' ')){if(cur&&ctx.measureText(cur+' '+t).width>w){ls.push(cur);cur=t}else cur+=cur?' '+t:t}ls.push(cur)}else ls.push(s)}lines=ls
 }
 let lineH=Math.ceil(size*1.19);w=w||Math.ceil(Math.max(1,...lines.map(s=>ctx.measureText(s).width)))+3;
 h=h||lineH*lines.length+1;if(w>4096||h>4096||w<=0||h<=0)throw Error('Label dimensions '+w+' × '+h);
 if(h<lineH*lines.length){lineH=h/lines.length;size=Math.min(size,lineH*.91)}
 tc.width=w;tc.height=h;ctx.font=size+'px '+face;ctx.textBaseline='middle';ctx.fillStyle='#fff';
 let side=align&15;ctx.textAlign=side===1?'left':side===2?'right':'center';
 for(let i=0;i<lines.length;i++)ctx.fillText(lines[i],side===1?1:side===2?w-1:w/2,h/2+lineH*(i-(lines.length-1)/2)+size*.046,w);
 let rgba=ctx.getImageData(0,0,w,h).data,p=malloc(w*h*4);
 for(let i=0;i<rgba.length;i+=4)m[(p+i)>>2]=rgba[i+3]*0x01010101;
 return setImage(self,w,h,p)
}
let gl;
function setupGL(){
 gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true,depth:true,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL unavailable. Please update Android System WebView.');
 function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 const prog=gl.createProgram();
 gl.attachShader(prog,shader(gl.VERTEX_SHADER,'attribute vec3 v; attribute vec2 t; attribute vec4 c; uniform mat4 mv,pr; varying vec2 uv; varying vec4 color; void main(){gl_Position=pr*(mv*vec4(v,1.0)); uv=t; color=c;}'));
 gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,'precision mediump float; uniform sampler2D s; uniform bool textured; uniform float cut; varying vec2 uv; varying vec4 color; void main(){vec4 a=color; if(textured)a*=texture2D(s,uv); if(a.a<=cut)discard; gl_FragColor=a;}'));
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
 const uniform=k=>gl.getUniformLocation(prog,k),mv=uniform('mv'),pr=uniform('pr'),textured=uniform('textured'),cut=uniform('cut');
 const textures=new Map(),fbos=new Map(),stack=[[],[]],identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),mat=[identity(),identity()];
 let mode=0,tex=true,alpha=false,threshold=0,bound=0,color=[1,1,1,1],pointers={},enabled={},vp=[0,0,960,576];
 function multiply(b){let a=mat[mode],out=new Float32Array(16);for(let j=0;j<16;j+=4)for(let i=0;i<4;i++)out[i+j]=a[i]*b[j]+a[i+4]*b[j+1]+a[i+8]*b[j+2]+a[i+12]*b[j+3];mat[mode]=out}
 function projection(l,r,b,t,n,f,ortho){
 let a=r-l,h=t-b,d=f-n;
 multiply(ortho?[2/a,0,0,0,0,2/h,0,0,0,0,-2/d,0,-(r+l)/a,-(t+b)/h,-(f+n)/d,1]:[2*n/a,0,0,0,0,2*n/h,0,0,(r+l)/a,(t+b)/h,-(f+n)/d,-1,0,0,-2*f*n/d,0])
 }
 function cap(k,val){if(k===3553)tex=val;else if(k===3008)alpha=val;else if([2884,2929,3042,3089,3024,2960].includes(k)){val?gl.enable(k):gl.disable(k)}}
 const vb=gl.createBuffer(),eb=gl.createBuffer(),attr=['v','c','t'].map(s=>gl.getAttribLocation(prog,s));
 gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);
 let bufNext=1,bindIDs={34962:0,34963:0},storage=new Map();
 function bufptr(t){return storage.get(bindIDs[t])?.p||0}
 function pointerFor(j,a){a[3]+=bufptr(34962);pointers[j]=a}
 function draw(kind,first,n,type,idx){
 draws++;
 if(!n)return;
 let count=n+first;
 if(idx){
 let ids=type===5123?u16.subarray(idx>>1,(idx>>1)+n):u8.subarray(idx,idx+n);count=0;
 for(let i=0;i<n;i++)if(ids[i]>=count)count=ids[i]+1;
 gl.bufferData(34963,ids,35040)
 }
 let lo=buffer.byteLength,hi=0;
 for(let j=0;j<3;j++){let v=pointers[j];if(!enabled[j]||!v)continue;
 let [size,ty,stride,p]=v,b=size*(ty===5126?4:ty===5121?1:2);
 lo=Math.min(lo,p);hi=Math.max(hi,p+(count-1)*(stride||b)+b)}
 if(lo>hi)return;lo&=~3;
 if(hi-lo>8388608){
  let packs=[],len=0;for(let j=0;j<3;j++){let v=pointers[j];if(!enabled[j]||!v)continue;let [size,ty,stride,p]=v,b=size*(ty===5126?4:ty===5121?1:2),l=(count-1)*(stride||b)+b;
  packs.push([p,l,len]);len=(len+l+3)&~3;gl.enableVertexAttribArray(attr[j]);gl.vertexAttribPointer(attr[j],size,ty,j===1,stride,len-((l+3)&~3))}
  gl.bufferData(34962,len,35040);for(let [p,l,off] of packs)gl.bufferSubData(34962,off,u8.subarray(p,p+l))
 }else{
 gl.bufferData(34962,u8.subarray(lo,hi),35040);
 for(let j=0;j<3;j++)if(enabled[j]&&pointers[j]){let [size,ty,stride,p]=pointers[j];gl.enableVertexAttribArray(attr[j]);gl.vertexAttribPointer(attr[j],size,ty,j===1,stride,p-lo)}
 }
 if(!enabled[1]){gl.disableVertexAttribArray(attr[1]);gl.vertexAttrib4fv(attr[1],color)}
 if(!enabled[2]){gl.disableVertexAttribArray(attr[2]);gl.vertexAttrib2f(attr[2],0,0)}
 gl.uniform1i(textured,tex&&bound?1:0);gl.uniform1f(cut,alpha?threshold:-1);
 gl.uniformMatrix4fv(mv,false,mat[0]);gl.uniformMatrix4fv(pr,false,mat[1]);
 if(idx)gl.drawElements(kind,n,type,0);else gl.drawArrays(kind,first,n)
 }
 function bind(t,id){if(id&&!textures.has(id))textures.set(id,gl.createTexture());bound=id;gl.bindTexture(t,textures.get(id)||null)}
 const wasGet=lib.glGetIntegerv;
 Object.assign(lib,{
 glGetIntegerv:(a,b)=>{if(a===2978)m.set(vp,b>>2);else if(a===36006)m[b>>2]=0;else wasGet(a,b)},
 glGetFloatv:(a,b)=>{if(a===2982||a===2983)f32.set(mat[a-2982],b>>2);else if(a===2816)f32.set(color,b>>2)},
 glViewport:(x,y,w,h)=>{vp=[x,y,w,h];gl.viewport(x,y,w,h)},glClear:a=>gl.clear(a),glClearColor:()=>gl.clearColor(...F.subarray(0,4)),glClearDepthf:()=>gl.clearDepth(F[0]),
 glMatrixMode:k=>{mode=k===5889?1:0},glLoadIdentity:()=>{mat[mode]=identity()},glPushMatrix:()=>{stack[mode].push(mat[mode])},glPopMatrix:()=>{mat[mode]=stack[mode].pop()||identity()},
 glMultMatrixf:p=>multiply(f32.subarray(p>>2,(p>>2)+16)),glTranslatef:()=>{let b=identity();b.set(F.subarray(0,3),12);multiply(b)},
 glRotatef:()=>{let a=F[0]*Math.PI/180,x=F[1],y=F[2],z=F[3],s=Math.sin(a),c=Math.cos(a),q=1-c;multiply([x*x*q+c,y*x*q+z*s,x*z*q-y*s,0,x*y*q-z*s,y*y*q+c,y*z*q+x*s,0,x*z*q+y*s,y*z*q-x*s,z*z*q+c,0,0,0,0,1])},
 glFrustumf:()=>projection(F[0],F[1],F[2],F[3],flt(arg(4)),flt(arg(5)),false),glOrthof:()=>projection(F[0],F[1],F[2],F[3],flt(arg(4)),flt(arg(5)),true),
 glEnable:k=>cap(k,true),glDisable:k=>cap(k,false),glBlendFunc:(a,b)=>gl.blendFunc(a,b),glDepthFunc:k=>gl.depthFunc(k),glDepthMask:a=>gl.depthMask(!!(a&255)),glAlphaFunc:()=>{threshold=F[1]},glColorMask:(a,b,c,d)=>gl.colorMask(a&1,b&1,c&1,d&1),
 glScissor:(x,y,w,h)=>gl.scissor(x,y,w,h),glEnableClientState:k=>{enabled[(k-32884)/2]=true},glDisableClientState:k=>{enabled[(k-32884)/2]=false},
 glGenBuffers:(n,p)=>{while(n-->0){m[p>>2]=bufNext++;p+=4}},glBindBuffer:(t,id)=>{bindIDs[t]=id},
 glBufferData:(t,n,p)=>{let id=bindIDs[t],buf=storage.get(id);if(!buf||buf.n<n){if(buf)free(buf.p);buf={n,p:malloc(n)};storage.set(id,buf)}if(p)copy(buf.p,p,n)},
 glBufferSubData:(t,off,n,p)=>{let dst=bufptr(t);if(dst&&p)copy(dst+off,p,n)},
 glDeleteBuffers:(n,p)=>{for(let i=0;i<n;i++){let id=m[(p>>2)+i],buf=storage.get(id);if(buf){free(buf.p);storage.delete(id)}}},
 glColor4f:()=>{color=Array.from(F.subarray(0,4))},glVertexPointer:(...args)=>{pointerFor(0,args)},glColorPointer:(...args)=>{pointerFor(1,args)},glTexCoordPointer:(...args)=>{pointerFor(2,args)},
 glDrawArrays:(k,f,n)=>draw(k,f,n,0,0),glDrawElements:(k,n,t,p)=>draw(k,0,n,t,p+bufptr(34963)),
 glBindTexture:bind,glPixelStorei:(a,b)=>gl.pixelStorei(a,b),glTexParameteri:(a,b,c)=>gl.texParameteri(a,b,c),
 glDeleteTextures:(n,p)=>{for(let i=0;i<n;i++){let id=m[(p>>2)+i];if(textures.has(id)){gl.deleteTexture(textures.get(id));textures.delete(id)}}},
 glTexImage2D:(target,lv,format,w)=>{let h=arg(4),fmt=arg(6),type=arg(7),p=arg(8),data=!p?null:type===5121?u8.subarray(p,p+w*h*(fmt===6408?4:fmt===6407?3:1)):u16.subarray(p>>1,(p>>1)+w*h);gl.texImage2D(target,lv,fmt,w,h,0,fmt,type,data)},
 glGenerateMipmapOES:t=>gl.generateMipmap(t),glGenFramebuffersOES:lib.glGenTextures,glBindFramebufferOES:(t,id)=>{if(id&&!fbos.has(id))fbos.set(id,gl.createFramebuffer());gl.bindFramebuffer(t,fbos.get(id)||null)},
 glFramebufferTexture2DOES:(t,a,tt,id)=>gl.framebufferTexture2D(t,a,tt,textures.get(id)||null,arg(4)),glCheckFramebufferStatusOES:t=>gl.checkFramebufferStatus(t),glReadPixels:(x,y,w,h)=>gl.readPixels(x,y,w,h,arg(4),arg(5),u8.subarray(arg(6),arg(6)+w*h*4)),
 glDeleteFramebuffersOES:(n,p)=>{for(let i=0;i<n;i++){let id=m[(p>>2)+i];if(fbos.has(id)){gl.deleteFramebuffer(fbos.get(id));fbos.delete(id)}}}
 })
}
