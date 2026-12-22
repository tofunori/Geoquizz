import html from "./page.html";
import css from "./theme.txt";
import client from "./ui.txt";

const site = "https://www.davidrumsey.com";
const send = (obj,status=200,kind="application/json") => new Response(kind==="application/json"?JSON.stringify(obj):obj,{status,headers:{
 "Content-Type":kind+"; charset=utf-8","Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff",
 "X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'self'; connect-src 'self' https://www.davidrumsey.com; img-src 'self' https://www.davidrumsey.com data:; object-src 'none'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
 "Permissions-Policy":"camera=(),microphone=(),geolocation=()"
}});
const fail=(error,status=400)=>send({error},status);
const clean=(v,n)=>typeof v==="string"?v.normalize("NFC").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim().slice(0,n):"";
const idOK=v=>typeof v==="string"&&/^\d{1,10}~\d{1,10}$/.test(v);
const room=(env,body)=>env.ROOM.get(env.ROOM.idFromName("GEO1118-H2027-ATELIER-50")).fetch("https://atelier/op",{method:"POST",body:JSON.stringify(body)});
async function identify(raw){
 let u=new URL(raw);
 for(let i=0;i<4;i++){
  if(!["http:","https:"].includes(u.protocol)||!["www.davidrumsey.com","davidrumsey.com"].includes(u.hostname)||u.username||u.password||u.port)return;
  const p=decodeURIComponent(u.pathname),old=p.match(/^\/maps(\d{1,10})-(\d{1,10})\.html$/);
  if(old)return old[2]+"~"+old[1];
  let m=p.match(/^\/luna\/servlet\/(?:detail|iiif(?:\/m)?)\/RUMSEY~8~1~(\d{1,10}~\d{1,10})(?:[:/]|$)/i);
  if(m)return m[1];
  if(!/^\/luna\/servlet\/s\/[\w-]{2,32}$/.test(p))return;
  const res=await fetch(site+p,{redirect:"manual",signal:AbortSignal.timeout(5000)});
  const loc=res.headers.get("location");await res.body?.cancel();
  if(!loc)return;
  u=new URL(loc,site);
 }
}
async function metadata(id){
 const out={id,title:"",author:"",year:""};
 try{
  const r=await fetch(site+"/luna/servlet/iiif/m/RUMSEY~8~1~"+id+"/manifest",{redirect:"error",signal:AbortSignal.timeout(5500),cf:{cacheEverything:true,cacheTtl:86400}});
  if(!r.ok)return out;
  const j=await r.json(),fields=j.sequences[0].canvases[0].metadata;
  const value=k=>fields.filter(f=>f.label===k).map(f=>f.value).join(", ");
  out.title=clean(value("Short Title")||j.label,110);
  out.author=clean(value("Author"),90);
  out.year=value("Date").match(/\b[12]\d{3}\b/)?.[0]||"";
 }catch{}
 return out;
}
export async function atelierPage(req,env,refuse,invite){
 const url=new URL(req.url),p=url.pathname;
 if(["/atelier","/atelier/","/atelier/prof"].includes(p))return send(html,200,"text/html");
 if(p==="/atelier/theme.css")return send(css,200,"text/css");
 if(p==="/atelier/ui.js")return send(client,200,"text/javascript");
 if(p!=="/atelier/api"||req.method!=="POST")return fail("Page inconnue.",404);
 if((req.headers.get("origin")&&req.headers.get("origin")!==url.origin)||!req.headers.get("content-type")?.startsWith("application/json"))return fail("Accès refusé.",403);
 if(!+req.headers.get("content-length")||+req.headers.get("content-length")>12000)return fail("Format ou taille de l’envoi incorrect.",413);
 const b=await req.json().catch(()=>null);
 if(!b||typeof b.op!=="string")return fail("Requête invalide.");
 const {op,team}=b;
 if(["read","open","close","release","hide","show","clear"].includes(op)){
  const no=await refuse(b.pin);if(no)return fail(no.error||"Vérifiez vos identifiants prof.",no.status);
  // Même format que dans ui.txt : sans lui, le code QR mènerait les équipes à une page fermée.
  if(op==="read"&&!/^[a-f0-9]{32}$/.test(invite||""))return fail("Le secret INVITE_ATELIER est absent ou mal formé. Voir docs/guide.md.",503);
  const res=await room(env,{op,team,revision:b.revision});
  if(op==="read"&&res.ok)return send({...await res.json(),invite});
  return res;
 }
 if(!invite||invite!==b.invite)return fail("Utilisez le code QR du cours.",403);
 if(typeof b.key!=="string"||!/^[a-f0-9]{32}$/.test(b.key))return fail("Identifiant manquant.");
 const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(b.key));
 const owner=Array.from(new Uint8Array(hash)).join(".");
 if(op==="lookup"){
  const status=await room(env,{op:"status",owner});
  if(!(await status.json()).open)return fail("L’atelier est fermé.",409);
  const id=await identify(clean(b.url,1800)).catch(()=>null);
  if(!idOK(id))return fail("Ouvrez une carte dans David Rumsey et copiez l’adresse de sa fiche (detail/RUMSEY…).");
  return send(await metadata(id));
 }
 if(op==="status")return room(env,{op,owner});
 if(op!=="save")return fail("Action inconnue.");
 const rec=b.record||{},year=Number(rec.year);
 const item={team,id:rec.id,year,title:clean(rec.title,110),author:clean(rec.author,90),answers:Array.isArray(rec.answers)?rec.answers.map(a=>clean(a,270)):[]};
 if(!idOK(item.id)||!item.title||!item.author||!Number.isInteger(year)||year<1||year>=1950||item.answers.length!==5||item.answers.some(a=>!a))return fail("Vérifiez la notice, la date avant 1950 et les cinq réponses.");
 return room(env,{op,owner,team,item,revision:b.revision});
}
export async function atelierStore(store,b){
 return store.transaction(async tx=>{
  const state=await tx.get("atelier")||{open:false,rows:{},revision:0};
  const rows=state.rows,own=Object.values(rows).find(r=>r.owner===b.owner);
  if(b.op==="read")return send({open:state.open,revision:state.revision,expires:state.expires,rows:Object.values(rows).map(r=>({...r.item,hidden:r.hidden}))});
  if(b.op==="status")return send({open:state.open,taken:Object.keys(rows).map(Number),mine:own?.item,revision:state.revision});
  if(["save","release","hide","show"].includes(b.op)&&(!Number.isInteger(b.team)||b.team<1||b.team>8))return fail("Équipe invalide.");
  const row=rows[b.team];
  switch(b.op){
   case "save":
    if(!state.open)return fail("Les envois sont fermés.",409);
    if(b.revision!==state.revision)return fail("La séance a changé. Rechargez la page.",409);
    if(row&&row!==own)return fail("Ce numéro d’équipe est déjà utilisé. Choisissez un numéro libre.",409);
    if(own&&own!==row)return fail("Cet appareil a déjà envoyé la carte d’une autre équipe.",409);
    rows[b.team]={owner:b.owner,item:b.item,hidden:row?.hidden||false};break;
   case "open":state.open=true;if(!state.expires){state.expires=Date.now()+48*3600000;await tx.setAlarm(state.expires)}break;
   case "close":state.open=false;break;
   case "hide":case "show":case "release":
    if(!row||b.revision!==state.revision)return fail("Actualisez la galerie.",409);
    if(b.op==="release")delete rows[b.team];else row.hidden=b.op==="hide";break;
   case "clear":
    if(b.revision!==state.revision)return fail("Actualisez la galerie.",409);
    state.rows={};state.open=false;state.expires=0;state.revision++;await tx.deleteAlarm();break;
   default:return fail("Action non reconnue.");
  }
  await tx.put("atelier",state);
  return send({ok:true});
 })
}