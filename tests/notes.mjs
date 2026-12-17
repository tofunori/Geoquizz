// Uniquement sur une instance locale isolée, avec la banque exemple.
import assert from "node:assert/strict";
const base="http://127.0.0.1:8787",pin="prof:test";
const post=async (path,b,status=200)=>{
  const r=await fetch(base+"/api/"+path,{method:"POST",body:JSON.stringify(b)});
  assert.equal(r.status,status,path);
  return r.json();
};
const api=(op,...args)=>post("eval/"+op,...args);
const quiz="test"+Date.now().toString(36),questions=Array.from({length:10},(_,i)=>({
  type:"qcm",kind:"Test",q:"Question "+i,choices:["A","B","C","D"],ans:0,why:"Simulation",dur:20
}));
await post("bank/save",{quiz,pin,questions,title:"Simulation du barème"});
await api("new",{quiz,pin,weight:0},400);
await api("new",{quiz,pin,weight:101},400);
await api("new",{quiz,pin,extra:{TEST00000000:60}},400);
await api("new",{quiz,pin,weight:2.5,allow:["BAD"]},400);
const identity=(i)=>({sid:"TEST"+String(i).padStart(8,"0"),first:"Test",last:"Classe"+i});
const join=async (host,i)=>{
  const data={...identity(i),code:host.code};
  const {tok}=await api("join",data);
  return {...data,tok};
};
const rules=questions.map(()=>null);
const timed=await api("new",{pin,quiz,mins:1,weight:2.5});
const a=await join(timed,0),b=await join(timed,1);
await api("extra",{...timed,sid:b.sid,percent:50});
const clock=await api("start",timed);
assert.equal(clock.weight,2.5);
assert.equal((await api("poll",b)).ends-clock.ends,30000);
await api("answer",{...a,qi:0,v:"B",seq:2});
await api("answer",{...a,qi:0,v:"A",seq:1},409);
assert.equal((await api("poll",{...a,full:true})).ans[0],"B");
for(const size of [25,50,100]){
  const start=Date.now(),ids=Array.from({length:size},(_,i)=>i);
  const allow=ids.map(i=>identity(i).sid);
  const host=await api("new",{quiz,pin,allow,mins:10,extra:{[allow[0]]:25,[allow[1]]:33}});
  const all=fn=>Promise.all(ids.map(fn));
  const users=await all(i=>join(host,i));
  await api("join",{...identity(size),code:host.code},403);
  await api("join",{...identity(0),code:host.code},409);
  await api("export",{code:host.code},403);
  await api("recover",{code:host.code,pin:"invalid"},403);
  assert.equal((await api("recover",{code:host.code,pin})).key,host.key);
  const state=await api("start",host);
  assert.equal(state.weight,2);
  assert.equal(state.list.length,size);
  assert.equal((await api("poll",users[0])).ends-state.ends,150000);
  assert.equal((await api("poll",users[1])).ends-state.ends,198000);
  await api("extra",{...host,sid:allow[0],percent:50},409);
  const receipts=await all(async i=>{
    const user=users[i],data=await api("poll",{...user,full:true});
    assert(!data.qs.some(q=>Object.hasOwn(q,"ans")));
    const answers=data.qs.map(q=>Number(q.q.split(" ")[1])<8?"A":"B");
    for(const [qi,v] of answers.entries())await api("answer",{...user,qi,v,seq:1});
    const r=await api("submit",{...user,answers});
    assert(r.done&&r.confirmed&&r.receipt&&r.at);
    const dup=await api("submit",{...user,answers:answers.map(()=>null)});
    assert.equal(dup.receipt,r.receipt);
    return r.receipt;
  });
  assert.equal(new Set(receipts).size,size);
  await api("close",host);
  const x=await api("export",host);
  assert.equal(x.rows.length,size);
  assert(x.rows.every(r=>r.mark===1.6&&r.total===8&&r.nans===10));
  const revise={...host,version:0,reason:"Correction du test"};
  await api("revise",{...revise,rules:rules.map(()=>"omit")},400);
  const r2=await api("revise",{...revise,rules:[...rules.slice(0,8),1,"omit"]});
  assert.equal(r2.n,9);
  assert(r2.rows.every(r=>r.mark===2&&r.original[8]===0&&r.answers[8]==="B"));
  await api("revise",{...revise,rules},409);
  const r3=await api("revise",{...revise,version:1,rules});
  assert(r3.rows.every(r=>r.mark===1.6));
  await api("wipe",host);
  console.log(size+" copies, "+size*10+" sauvegardes, reçus, recalcul et restauration OK en "+(Date.now()-start)+" ms");
}
if(process.env.TEST_CLOCK){
  await new Promise(r=>setTimeout(r,Math.max(0,clock.ends+5400-Date.now())));
  const normal=await api("poll",a),extra=await api("poll",b);
  assert(normal.done&&!normal.confirmed&&normal.receipt);
  assert(!extra.done);
  assert((await api("submit",{...b,answers:questions.map(()=>"A")})).confirmed);
  console.log("À 65 s, copie normale fermée et remise avec +50 % acceptée");
}
await api("wipe",timed);
await post("bank/reset",{pin,quiz,revision:1},400);
