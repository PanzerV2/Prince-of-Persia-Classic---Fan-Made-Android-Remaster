// Runs in a disposable process after the opening replay. Compare both exits
// of the game's combat scan using the same map, registers and float inputs.
(() => {
const curMap=invoke(0x4ab0f5),items=invoke(0x4919e1);
if(hot[0x4720af]!==1||fp(curMap+304)!==96||levelMap.w!==96*fp(curMap+296))throw Error('map');
const anchors=[];
for(const obj of levelMap.g.Enemy){
 const x=Number(obj.x)*.75,y=levelMap.h-Number(obj.y)*.75;
 anchors.push(['enemy',x,Math.round((y-88)/192)*192+88]);
}
for(let i=0;i<60;i++){
 const tile=w(w(items+280)+248+i*4);if(!tile)continue;
 const pt=R[13]-256;invoke(0x4a4865,pt,tile);
 anchors.push(['tile',fp(pt),fp(pt+4)+7]);
}
const testBlade=w(w(items+284)+248);
for(const obj of levelMap.g.game_objects)if(obj.name==='Slicer'){
 const x=Number(obj.x)*.75,y=levelMap.h-Number(obj.y)*.75;
 anchors.push(['blade',x,Math.round((y-88)/192)*192+88]);
}
const orig=R.slice(), origFlags=[N,Z,C,V];
hook(0x471f77,()=>{R[14]=end;return 0});
hook(0x4720c1,()=>{R[14]=end;return 1});
function pass(fast,x1,x2,y,y2){
 const sp=R[13]=(R[13]-256)&~7;
 R[8]=bits(x1);R[9]=bits(y);m[sp>>>2]=bits(x2);m[(sp>>>2)+1]=bits(y2);
 R[5]=sp+40;R[6]=sp+32;R[10]=sp+24;
 R[14]=end;hot[0x4720af]=fast;
 const before=total,ans=run(0x472005),lastX=F[8];
 R.set(orig);[N,Z,C,V]=origFlags;
 return [ans,total-before,lastX]
}
let tests=[];
function compare(kind,id,x1,x2,y,y2=y){
 x1=Math.max(0.25,x1);x2=Math.min(levelMap.w-.25,x2);
 if(x2<=x1)throw Error('range');
 let o=pass(0,x1,x2,y,y2),n=pass(1,x1,x2,y,y2);
 if(o[0]!==n[0] || (o[0] && o[2]!==n[2]))throw Error('mismatch '+JSON.stringify([kind,id,x1,x2,y,y2,o,n]));
 tests.push({kind,id,x1,x2,y,y2,result:n[0],old:o[1],fast:n[1]});
}
for(const [i,[kind,x,y]] of anchors.entries()){
 if(kind==='enemy'){
  for(const distance of [96,368,544.25,768]){
   compare(kind,i,x-distance,x,y);compare(kind,i,x,x+distance,y);
  }
  compare(kind,i,x-287.13,x+287.49,y,y+0.125);
 }else if(kind==='blade'){
  // Place an active blade at the map marker for direct collision tests.
  // Some markers are outside the current room, so their slots are dormant.
  if(!testBlade)throw Error('blade slot');
  let px=(testBlade+384)>>>2,py=px+1,xb=m[px],yb=m[py];
  f32[px]=x;f32[py]=y;
  for(let dx of [-144.125,-97,-32.25,-20,-19.5,-19.2,-19,-1,18.75,19.5,20.25]){
   compare(kind,i,x+dx,x+130,y);
  }
  m[px]=xb;m[py]=yb;
 }else{
  compare(kind,i,x-99.56,x+160.075,y);
  compare(kind,i,x-40.1,x+51.23,y);
  compare(kind,i,x-140,x+127.9,Math.round((y-88)/192)*192+88);
 }
}
for(const dx of [-.25,0,.25,1.37,32.01,95.99]){
 const x=Math.trunc(metrics[0].x/960)*960+dx;
 for(const len of [.75,1,1.05,31.9,32,32.01,95.99,193.5,535.86]){
  compare('edge',0,x,x+len,metrics[0].y)
 }
}
save(out+'/guards'+level+'.json',JSON.stringify({anchors,tests}));
let peak=k=>Math.max(...tests.map(v=>v[k]));
console.log(level,'matches',tests.length,'peak',peak('old'),'->',peak('fast'),'over 1.2m',tests.filter(v=>v.old>1200000).length,'->',tests.filter(v=>v.fast>1200000).length);
})();
