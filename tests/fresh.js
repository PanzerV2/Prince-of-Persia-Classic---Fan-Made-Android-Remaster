(()=>{
 stepN(234);tap(740,209);stepN(75);tap(500,260);stepN(190);
 const sg=invoke(0x4ba6c1);console.log('level before tap',invoke(0x4ba7c9,sg));tap(832,519);
 stepN(360);pr=w(invoke(0x4c2fdd)+248);if(!pr||invoke(0x4ba7c9,sg)!==1)throw Error('wrong starting level');
 stepN(45);inputRun(w(pr+248)?55:198,195,70);report('fresh');
})();
