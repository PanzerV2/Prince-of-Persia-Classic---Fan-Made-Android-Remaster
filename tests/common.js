function finger(x,y,kind="down",id=1){pointer({preventDefault:()=>{},clientX:x,clientY:y,pointerId:id,type:"pointer"+kind})}
function tap(x,y){finger(x,y);stepN(2);finger(x,y,"up")}
let metrics=[],reads=[],bcount=0,pr=0;let origRead=readData;readData=function(n,s){reads.push(str(n));return origRead(n,s)};
const bfunc=hooks[externals.bsearch];hook(externals.bsearch,(...a)=>{bcount++;return bfunc(...a)});
function stepN(count,dt=1000/60){
 for(let j=0;j<count;j++){
 let t=performance.now(),b=total,d=draws,bc=bcount;reads=[];stats={sound:[],bytes:0,tex:0,storage:0};
 tickGame(dt);while(busy&&!crashed)continueFrame();if(crashed)throw Error(msg.textContent);if(cinema)endMovie();
 let ms=performance.now()-t,ops=total-b,ds=draws-d,sl=slices;
 if(pr){let pp=invoke(0x4b3bd5,pr)>>2,st=invoke(0x4b3c11,pr);
 metrics.push({f:frame,x:Math.round(f32[pp]),y:Math.round(f32[pp+1]),st,ops,ds,ms:+ms.toFixed(2),sl,b:bcount-bc,...stats,reads})}
 }}
let level=Number(cfg.L||2),out=cfg.OUT||'old';
const w=p=>m[p>>2],fp=p=>f32[p>>2];
function init(){
 stepN(234);tap(740,209);stepN(75);tap(500,260);stepN(190);
 const sg=invoke(0x4ba6c1);invoke(0x4ba7a5,sg,level);tap(832,519);
 stepN(360);pr=w(invoke(0x4c2fdd)+248);if(!pr||invoke(0x4ba7c9,sg)!==level)throw Error('wrong scene');
 stepN(45);
}
function inputRun(x,n,pause=0){finger(x,420);stepN(n);finger(x,420,'up');stepN(pause)}
function report(id){
 let big=metrics.filter(v=>v.ops>1000000),max=metrics.reduce((a,b)=>a.ops>b.ops?a:b),avg=metrics.reduce((t,v)=>t+v.ops,0)/metrics.length;
 console.log(level,id,metrics.length,'frames',big.length,'>1m, peak',max.ops,max.f,'avg',Math.round(avg),'from',metrics[0].x,metrics[0].y,'to',metrics.at(-1).x,metrics.at(-1).y,metrics.at(-1).st);
 save(out+'/'+id+level+'.json',JSON.stringify(metrics))
}
