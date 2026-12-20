(()=>{
init();
const dt=[16.667,16.667,16.667,33.333,16.667,16.667,16.667,16.667,16.667,33.333,25,16.667,16.667,16.667];
let i=0;
function advance(n){for(let j=0;j<n;j++)stepN(1,dt[i++%dt.length])}
finger(55,420);advance(174);finger(55,420,'up');advance(60);finger(55,420);advance(107);finger(55,420,'up');advance(100);report('vary');
})();
