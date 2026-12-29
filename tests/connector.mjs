// Run only against an isolated local Worker with HOST_USER=prof and HOST_PIN=test.
import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
const base=process.env.BASE || "http://127.0.0.1:8787";
const resource=base+"/mcp";
const CHATGPT={nom:"ChatGPT",redirect_uri:"https://chatgpt.com/connector_platform_oauth_redirect"};
const CLAUDE={nom:"Claude",redirect_uri:"https://claude.ai/api/mcp/auth_callback"};
const post=(url, body, headers={})=>fetch(base+url,{method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(body)});
async function json(r){
  const body=await r.text();
  if(!r.ok)throw new Error(r.status+" "+body.slice(0,400));
  return JSON.parse(body);
}
const register=(...uris)=>post("/register",{redirect_uris:uris,client_name:"Essai",token_endpoint_auth_method:"none",grant_types:["authorization_code","refresh_token"],response_types:["code"]});
assert.equal((await post("/mcp",{})).status,401);
for(const uri of ["https://example.org/","https://claude.ai/","https://claude.ai/api/mcp/auth_callback/","https://claude.ai/api/mcp/auth_callback?x=1",
  "http://claude.ai/api/mcp/auth_callback","https://claude.ai.example.org/api/mcp/auth_callback","https://faux.claude.ai/api/mcp/auth_callback",
  "https://chatgpt.com/api/mcp/auth_callback","http://localhost:3118/callback"])
  assert.equal((await register(uri)).status,400,uri);
assert.equal((await register(CLAUDE.redirect_uri,"https://example.org/")).status,400);
assert.equal((await register()).status,400);
assert.equal((await register("https://claude.com/api/mcp/auth_callback")).status,201);
const metadata=await json(await fetch(base+"/.well-known/oauth-protected-resource/mcp"));
assert.equal(metadata.resource,resource);
for(const c of [CHATGPT,CLAUDE])c.client_id=(await json(await register(c.redirect_uri))).client_id;
const code_verifier=randomBytes(48).toString("base64url");
const code_challenge=createHash("sha256").update(code_verifier).digest("base64url");
const request=({client_id,redirect_uri})=>new URLSearchParams({response_type:"code",scope:"quiz",resource,client_id,redirect_uri,state:"xyz",code_challenge,code_challenge_method:"S256"});
// Un client ne peut pas emprunter l'adresse de retour d'un autre, ni se passer de PKCE.
assert((await fetch(base+"/authorize?"+request({...CHATGPT,redirect_uri:CLAUDE.redirect_uri}))).status>=400);
{const sans=request(CLAUDE);sans.delete("code_challenge");sans.delete("code_challenge_method");
assert((await fetch(base+"/authorize?"+sans)).status>=400);}
async function connect(assessments,client=CHATGPT){
const {client_id,redirect_uri,nom}=client;
const page=await fetch(base+"/authorize?"+request(client));
assert.equal(page.status,200);
const site=new URL(redirect_uri).origin, autre=client===CLAUDE?CHATGPT:CLAUDE;
assert(page.headers.get("content-security-policy").includes("form-action 'self' "+site));
assert(!page.headers.get("content-security-policy").includes(new URL(autre.redirect_uri).origin));
const cookie=page.headers.getSetCookie().map(s=>s.split(";")[0]).join("; ");
const texte=await page.text();
assert(texte.includes("Relier Geoquizz à "+nom) && texte.includes("Retour vers <strong>"+new URL(site).host) && !texte.includes(autre.nom));
const handle=texte.match(/name="handle" value="([^"]+)"/)[1];
function authorize(pin){
  return fetch(base+"/authorize",{method:"POST",headers:{cookie,Origin:base},redirect:"manual",body:new URLSearchParams({handle,user:"prof",pin,choice:"allow",assessments})});
}
assert.equal((await authorize("wrong")).status,403);
const ok=await authorize("test");
assert.equal(ok.status,303);
const returned=new URL(ok.headers.get("location"));
assert.equal(returned.origin+returned.pathname,redirect_uri);
assert.equal(returned.searchParams.get("state"),"xyz");
assert.equal(returned.searchParams.get("iss"),base);
const code=returned.searchParams.get("code");
const token=body=>fetch(base+"/token",{method:"POST",body:new URLSearchParams({client_id,resource,...body})}).then(json);
const premier=await token({code,redirect_uri,code_verifier,grant_type:"authorization_code"});
return {...premier,...await token({refresh_token:premier.refresh_token,grant_type:"refresh_token"})};
}
let auth=await connect("no");
assert(auth.access_token);
console.log("OAuth, redirection, refus, consentement, PKCE, renouvellement OK");
let seq=0;
async function rpc(method,params={}){
  const r=await json(await post("/mcp",{jsonrpc:"2.0",method,params,id:++seq},{Authorization:"Bearer "+auth.access_token,Accept:"application/json, text/event-stream"}));
  assert(!r.error,JSON.stringify(r.error));
  return r.result;
}
await rpc("initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"test",version:"1"}});
assert.equal((await rpc("tools/list")).tools.length,13);
const uri=(await rpc("resources/list")).resources[0].uri;
assert.match((await rpc("resources/read",{uri})).contents[0].text,/ui\/initialize/);
async function tool(name,args={},fail=false){
  const result=await rpc("tools/call",{name,arguments:args});
  assert.equal(!!result.isError,fail,result.content[0].text.slice(0,500));
  return result.structuredContent;
}
await tool("lister_evaluations_privees",{},true);
await tool("lire_evaluation_privee",{quiz:"quiz1"},true);
await tool("modifier_evaluation_privee",{quiz:"quiz1",motif:"Essai",revision:1,title:"Essai"},true);
await tool("lister_quiz");
auth=await connect("yes");
const {integres}=await tool("lister_quiz");
const parChatGPT=auth;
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
{
  // Même parcours depuis Claude : l'accès aux évaluations dépend aussi de la case cochée, et l'historique nomme le bon client.
  auth=await connect("no",CLAUDE);
  assert((await tool("lister_quiz")).integres.length);
  await tool("lister_evaluations_privees",{},true);
  auth=await connect("yes",CLAUDE);
  const {quiz}=await tool("creer_evaluation_privee",{...data,title:"Depuis Claude"});
  await tool("modifier_evaluation_privee",{quiz,revision:1,motif:"Titre",title:"Encore Claude"});
  await tool("restaurer_evaluation_privee",{quiz,revision:2,cible:1,motif:"Retour"});
  const auteurs=async()=>(await tool("historique_evaluation_privee",{quiz})).versions.map(v=>v.auteur);
  assert.deepEqual(await auteurs(),["Claude","Claude","Claude"]);
  auth=parChatGPT;
  await tool("modifier_evaluation_privee",{quiz,revision:3,motif:"Titre",title:"Depuis ChatGPT"});
  assert.equal((await auteurs())[0],"ChatGPT");
  console.log("Claude — connexion, consentement, évaluations et historique OK ; ChatGPT reste connecté");
}
{
  const {quiz}=privateQuiz, pin="prof:test", motif="Test de révision";
  if(process.env.TEST_BASELINE){
    const key={quiz:"quiz10"};
    const first=await tool("lire_evaluation_privee",key);
    assert.equal(first.seance,13);
    await tool("modifier_evaluation_privee",{...key,revision:1,motif,title:"Édition",minutes:15});
    await json(await post("/api/bank/reset",{...key,pin,revision:2}));
    const reset=await tool("lire_evaluation_privee",key);
    assert.equal(reset.revision,3);
    assert.equal(reset.title,first.title);
    assert.equal(reset.minutes,10);
    assert.deepEqual(reset.questions,first.questions);
    assert.equal((await tool("lire_evaluation_privee",{...key,revision:2})).minutes,15);
    console.log("Banque initiale fictive, calendrier et retour à l’original OK");
  }
  const read=(revision)=>tool("lire_evaluation_privee",{quiz,revision});
  assert.equal(privateQuiz.revision,1);
  const original=await read();
  assert.equal(original.questions[0].bonneReponse,"Ottawa");
  assert.equal(original.questions[1].ans,1000);
  assert.equal(original.poids,2);
  for(const quiz of ["essai","constructor","invalid/room","inconnu"])await tool("lire_evaluation_privee",{quiz},true);
  const change={quiz,revision:1,motif,seance:3,minutes:1,poids:2.5,questions:[
    {type:"conserver",numero:5},{type:"conserver",numero:1,why:"À revoir."},q]};
  for(const extra of [{minutes:0},{poids:0.001},{seance:15},{questions:[{type:"conserver",numero:6}]},{sid:"FAKE"}])
    await tool("modifier_evaluation_privee",{...change,...extra},true);
  const race=await Promise.all([1,2].map(()=>rpc("tools/call",{name:"modifier_evaluation_privee",arguments:change})));
  assert.equal(race.filter(x=>!x.isError).length,1,JSON.stringify(race));
  const v2=await read();
  assert.equal(v2.revision,2);
  assert.deepEqual(v2.questions[0],{...original.questions[4],numero:1});
  assert.equal(v2.questions[1].why,"À revoir.");
  assert.deepEqual(await read(1),original);
  assert((await tool("lister_evaluations_privees",{seance:3})).evaluations.some(v=>v.quiz===quiz));
  const {analyse}=await tool("analyser_evaluation_privee",{quiz});
  assert(analyse.alertes.length>=3);
  assert.equal(analyse.secondesDisponibles,60);
  assert.equal((await post("/api/bank/save",{pin,quiz,revision:1,questions:[q]})).status,409);
  const room=await json(await post("/api/eval/new",{pin,quiz}));
  await json(await post("/api/eval/join",{code:room.code,first:"Test",last:"Fictif",sid:"DEMO12345678"}));
  await tool("restaurer_evaluation_privee",{quiz,revision:1,cible:1,motif},true);
  await tool("restaurer_evaluation_privee",{quiz,revision:2,cible:1,motif});
  const restored=await read(), history=await tool("historique_evaluation_privee",{quiz});
  assert.equal(restored.revision,3);
  assert.deepEqual(restored.questions,original.questions);
  assert.deepEqual(history.versions.map(v=>v.revision),[3,2,1]);
  assert(!JSON.stringify([history,restored,await tool("lister_evaluations_privees"),await tool("analyser_evaluation_privee",{quiz})]).includes("DEMO12345678"));
  const state=await json(await post("/api/eval/state",room));
  assert.equal(state.n,3);assert.equal(state.weight,2.5);assert.equal(state.mins,1);
  assert.equal((await post("/api/eval/new",{pin,quiz,revision:2})).status,409);
  await json(await post("/api/bank/save",{quiz,pin,revision:3,title:"Portail",questions:[q]}));
  assert.equal((await read()).revision,4);
  await tool("modifier_evaluation_privee",{quiz,revision:4,motif,title:"Après le portail"});
  assert.equal((await read()).questions.length,1);
  assert.equal((await read(4)).title,"Portail");
  const withMap={quiz,revision:5,motif,questions:[data.questions[4]]};
  await tool("modifier_evaluation_privee",withMap);
  const before=(await read()).questions[0];
  const update={...withMap,revision:6,questions:[{type:"conserver",numero:1,ans:99}]};
  await tool("modifier_evaluation_privee",update,true);
  update.questions[0].ans=1;
  await tool("modifier_evaluation_privee",update);
  const after=(await read()).questions[0];
  assert.equal(after.ans,1);
  assert.deepEqual(after.supports,before.supports);
  assert(after.supports.length>0);
  console.log("Consentement, versions, conflit, analyse, isolation et restauration OK");
}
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
  const {verifyConsent}=await import("./consent.mjs");
  for(const c of [CHATGPT,CLAUDE])await verifyConsent(base,request(c),c.redirect_uri);
}
