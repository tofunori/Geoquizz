// Run only against an isolated local Worker with HOST_USER=prof and HOST_PIN=test.
import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
const base="http://127.0.0.1:8787";
const resource=base+"/mcp";
const redirect_uri="https://chatgpt.com/connector_platform_oauth_redirect";
const post=(url, body, headers={})=>fetch(base+url,{method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(body)});
async function json(r){
  const body=await r.text();
  if(!r.ok)throw new Error(r.status+" "+body.slice(0,400));
  return JSON.parse(body);
}
const register=uri=>post("/register",{redirect_uris:[uri],client_name:"ChatGPT",token_endpoint_auth_method:"none",grant_types:["authorization_code","refresh_token"],response_types:["code"]});
assert.equal((await post("/mcp",{})).status,401);
assert.equal((await register("https://example.org/")).status,400);
const metadata=await json(await fetch(base+"/.well-known/oauth-protected-resource/mcp"));
assert.equal(metadata.resource,resource);
const {client_id}=await json(await register(redirect_uri));
const code_verifier=randomBytes(48).toString("base64url");
const code_challenge=createHash("sha256").update(code_verifier).digest("base64url");
const params=new URLSearchParams({response_type:"code",scope:"quiz",resource,client_id,redirect_uri,state:"xyz",code_challenge,code_challenge_method:"S256"});
const page=await fetch(base+"/authorize?"+params);
assert.equal(page.status,200);
const cookie=page.headers.getSetCookie().map(s=>s.split(";")[0]).join("; ");
const handle=(await page.text()).match(/name="handle" value="([^"]+)"/)[1];
function authorize(pin){
  return fetch(base+"/authorize",{method:"POST",headers:{cookie,Origin:base},redirect:"manual",body:new URLSearchParams({handle,user:"prof",pin,choice:"allow"})});
}
assert.equal((await authorize("wrong")).status,403);
const ok=await authorize("test");
assert.equal(ok.status,303);
const returned=new URL(ok.headers.get("location"));
assert.equal(returned.searchParams.get("state"),"xyz");
assert.equal(returned.searchParams.get("iss"),base);
const code=returned.searchParams.get("code");
const token=body=>fetch(base+"/token",{method:"POST",body:new URLSearchParams({client_id,resource,...body})}).then(json);
const auth=await token({code,redirect_uri,code_verifier,grant_type:"authorization_code"});
assert(auth.access_token);
console.log("OAuth, redirection, refus, consentement, PKCE OK");
let seq=0;
async function rpc(method,params={}){
  const r=await json(await post("/mcp",{jsonrpc:"2.0",method,params,id:++seq},{Authorization:"Bearer "+auth.access_token,Accept:"application/json, text/event-stream"}));
  assert(!r.error,JSON.stringify(r.error));
  return r.result;
}
await rpc("initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"test",version:"1"}});
assert.equal((await rpc("tools/list")).tools.length,7);
const uri=(await rpc("resources/list")).resources[0].uri;
assert.match((await rpc("resources/read",{uri})).contents[0].text,/ui\/initialize/);
async function tool(name,args={},fail=false){
  const result=await rpc("tools/call",{name,arguments:args});
  assert.equal(!!result.isError,fail,result.content[0].text.slice(0,500));
  return result.structuredContent;
}
const {integres}=await tool("lister_quiz");
assert(integres.some(q=>q.id==="bases"));
await tool("lire_quiz",{id:"essai"},true);
const q={type:"qcm",q:"Capitale du Canada ?",choices:["Québec","Toronto","Ottawa","Victoria"],ans:2,why:"Ottawa est la capitale fédérale."};
const data={title:"Test Geoquizz",questions:[q,
  {type:"num",q:"Combien de mètres dans 1 km ?",ans:1000,unit:"m",why:"Un kilomètre vaut mille mètres."},
  {type:"clic",q:"Où se trouve Quito ?",lat:-0.22,lon:-78.51,tol:100,max:2500,why:"Quito se situe en Équateur."},
  {type:"climat",q:"Quelle ville ?",ville:"Quito (Équateur)",why:"Faible amplitude thermique annuelle."},
  {type:"reference",quiz:"projections",numero:1}]};
for(const bad of [{...q,ans:4},{...q,choices:["A","a","B","C"]},{...data.questions[2],max:10},{...q,fig:"html"},{type:"reference",quiz:"essai",numero:1}])
  await tool("creer_quiz",{...data,questions:[bad]},true);
const privateQuiz=await tool("creer_evaluation_privee",{...data,title:"Évaluation de pratique"});
assert.match(privateQuiz.quiz,/^pr[a-f0-9]{18}$/);
assert(!privateQuiz.questions);
await tool("lire_quiz",{id:privateQuiz.quiz},true);
await tool("publier_quiz",{id:privateQuiz.quiz,revision:1},true);
assert(!(await json(await fetch(base+"/api/quizzes"))).some(z=>z.id===privateQuiz.quiz));
assert((await json(await post("/api/eval/quizzes",{pin:"prof:test"}))).some(z=>z.id===privateQuiz.quiz));
console.log("Dépôt MCP privé isolé du catalogue en direct OK");
const {id,revision}=await tool("creer_quiz",data);
const catalog=()=>fetch(base+"/api/quizzes").then(json);
assert(!(await catalog()).some(z=>z.id===id));
const start=()=>post("/api/new",{pin:"prof:test",quiz:id});
assert.equal((await start()).status,404);
assert.equal((await tool("dupliquer_quiz",{id:"topo",title:"Relief"})).questions.length,10);
assert.equal((await tool("lire_quiz",{id})).questions[2].proj.type,"geoEqualEarth");
const published=await tool("publier_quiz",{id,revision});
assert.equal(published.publishedRevision,revision);
const card=(await catalog()).find(z=>z.id===id);
assert(card && !card.questions && !card.source && !JSON.stringify(card).includes("Ottawa"));
const session=await json(await start());
const edited=await tool("modifier_quiz",{...data,id,revision,title:"Version 2",questions:[data.questions[1]]});
await tool("publier_quiz",{id,revision},true);
assert.equal((await catalog()).find(z=>z.id===id).title,data.title);
await tool("publier_quiz",{id,revision:edited.revision});
const solutions=await json(await post("/api/corrige",{pin:"prof:test"}));
assert.equal(solutions.find(z=>z.id===id).title,"Version 2");
assert(!(await json(await post("/api/eval/quizzes",{pin:"prof:test"}))).some(z=>z.id===id));
console.log("MCP, validation, catalogues, corrigé, versions OK");
function socket(suffix){
  const ws=new WebSocket(base.replace("http","ws")+"/ws?code="+session.code+suffix);
  ws.sendMsg=o=>ws.send(JSON.stringify(o));
  ws.wait=predicate=>new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error("WebSocket timeout")),4000);
    const handler=e=>{const msg=JSON.parse(e.data);if(predicate(msg)){clearTimeout(timeout);ws.removeEventListener("message",handler);resolve(msg)}};
    ws.addEventListener("message",handler);
  });
  return ws;
}
const host=socket("&role=host&key="+session.key);
const lobby=await host.wait(x=>x.phase==="lobby");
assert.equal(lobby.title,data.title);
assert.equal(lobby.n,5);
const player=socket("");
await new Promise(r=>player.onopen=r);
const joined=host.wait(x=>x.players?.length);
player.sendMsg({t:"join",name:"Équipe"});
await joined;
for(let i=0;i<5;i++){
  const shown=player.wait(x=>x.phase==="question"&&x.qi===i);
  host.sendMsg({t:i?"next":"start"});
  const state=await shown;
  assert(!state.sol && !("ans" in state.q) && !("why" in state.q) && !("lat" in state.q));
  const reveal=player.wait(x=>x.phase==="reveal"&&x.qi===i);
  if(i<4){
    player.sendMsg({t:"answer",v:["Ottawa",1000,{lat:-0.22,lon:-78.51},"Quito (Équateur)"][i]});
  }else host.sendMsg({t:"reveal"});
  const result=await reveal;
  if(i<4)assert.equal(result.players[0].last.p,1);
}
host.close();player.close();
console.log("Partie WebSocket figée, confidentialité et pointage OK");
if(process.env.TEST_UI){
  const {verifyUI}=await import("./preview.mjs");
  const html=(await rpc("resources/read",{uri})).contents[0].text;
  const draft=await tool("creer_quiz",data);
  await verifyUI({html,draft,tool,base});
  await (await import("./consent.mjs")).verifyConsent(base,params,redirect_uri);
}
