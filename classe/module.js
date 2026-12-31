import regionalAtlas from "./regions.txt";
import backdrops from "./fonds.txt";
import relief from "./terre.txt";
import typefaces from "./polices.txt";
const fonts=JSON.parse(typefaces);
import province from "./lambert7.txt";
import valley from "./lambert9.txt";
import html from "./page.html";
import ui from "./ui.txt";
import css from "./theme.txt";
import locations from "./lieux.txt";
import libs from "./lib.txt";
import earcut from "./earcut.txt";
import plane from "./plan.txt";
import engine from "./moteur.txt";
import tiler from "./tuiles.txt";
const end=Date.parse('2027-05-01T00:00:00-04:00');
const reply=(body,status=200,type='application/json')=>new Response(type==='application/json'?JSON.stringify(body):body,{status,headers:{
 'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
 'Content-Security-Policy':"default-src 'self'; img-src 'self' data: https://tiles.maps.eox.at; script-src 'self' https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.2/dist/maplibre-gl.js; worker-src 'self' blob:; connect-src 'self' https://tiles.maps.eox.at https://tiles.openfreemap.org; object-src 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
 'X-Robots-Tag':'noindex, nofollow','Permissions-Policy':'geolocation=(),camera=(),microphone=()'}});
function asset(b64,type){
 const buf=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
 return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')),{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}})
}
// Altitudes publiques (Terrain Tiles, AWS), relayées et gardées en cache : le navigateur ne contacte pas AWS.
async function elevation(path){
 const [,z,x,y]=path.match(/^\/classe\/relief\/(\d{1,2})\/(\d{1,4})\/(\d{1,4})$/)||[];
 if(!z||+z>11||+x>=2**z||+y>=2**z)return fail('Tuile inconnue.',404);
 const r=await fetch('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+(+z)+'/'+(+x)+'/'+(+y)+'.png',{cf:{cacheEverything:true,cacheTtlByStatus:{'200-299':2592000,'400-599':0}}}).catch(()=>null);
 if(!r?.ok)return fail('Relief indisponible.',502);
 return new Response(r.body,{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=2592000, immutable','X-Content-Type-Options':'nosniff'}})
}
const fail=(message,status=400)=>reply({error:message},status);
const text=(s,max)=>typeof s==='string'?s.normalize('NFC').replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g,' ').trim().replace(/\s+/g,' ').slice(0,max):'';
function place(p){
 if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>180||Math.abs(p.y)>90)return null;
 const name=text(p.name,60);if(!name)return null;
 return {name,x:Math.round(p.x*10)/10,y:Math.round(p.y*10)/10};
}
export async function classPage(req,env,refuse,invite){
 const u=new URL(req.url),p=u.pathname;
 if(p==='/classe'||p==='/classe/'||p==='/classe/prof')return reply(html,200,'text/html');
 if(p==='/classe/regions-1.json')return asset(regionalAtlas,'application/json');
 if(p==='/classe/fonds-1.json')return asset(backdrops,'application/json');
 if(p==='/classe/polices-licence')return reply(fonts.license,200,'text/plain');
 const font=p.match(/^\/classe\/(inter|bricolage|mono)\.woff2$/);
 if(font)return new Response(Uint8Array.from(atob(fonts[font[1]]),c=>c.charCodeAt(0)),{headers:{'Content-Type':'font/woff2','Cache-Control':'public, max-age=2592000'}});
 if(p==='/classe/terre-1.webp'||p==='/classe/quebec-1.webp'||p==='/classe/vallee-1.webp'){
  const buf=Uint8Array.from(atob(p.includes('terre')?relief:p.includes('quebec')?province:valley),c=>c.charCodeAt(0));
  return new Response(buf,{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=604800','X-Content-Type-Options':'nosniff'}});
 }
 if(p==='/classe/app.js')return reply(ui,200,'text/javascript');
 if(p==='/classe/moteur.js')return reply(plane+engine,200,'text/javascript');
 if(p==='/classe/tuiles.js')return reply(earcut+plane+tiler,200,'text/javascript');
 if(p.startsWith('/classe/relief/'))return elevation(p);
 if(p==='/classe/app.css')return reply(css,200,'text/css');
 if(p==='/classe/donnees')return asset(locations,'application/json');
 if(p==='/classe/cartes.js')return asset(libs,'text/javascript');
 if(p!=='/classe/api'||req.method!=='POST')return fail('Page inconnue.',404);
 if((req.headers.get('origin')&&req.headers.get('origin')!==u.origin)||!req.headers.get('content-type')?.startsWith('application/json'))return fail('Accès refusé.',403);
 if(+req.headers.get('content-length')>4500)return fail('Envoi trop long.',413);
 const b=await req.json().catch(()=>null);if(!b||typeof b!=='object')return fail('Envoi incomplet.');
 const {op}=b,prof=['count','read','close','open','hide','show'].includes(op);
 if(prof){const no=await refuse(b.pin);if(no)return fail(no.error||'Connexion prof requise.',no.status)}
 // Même format que dans ui.txt : sans lui, le code QR mènerait les étudiants à une page fermée.
 if(op==='count'&&!/^[a-zA-Z0-9_-]{20,64}$/.test(invite||''))return fail('Le secret INVITE_CLASSE est absent ou mal formé. Voir docs/guide.md.',503);
 if(!prof&&(!invite||b.invite!==invite))return fail('Utilise le lien ou le code QR du cours.',403);
 if(!prof&&!['status','save','withdraw','own','summary'].includes(op))return fail('Action inconnue.');
 if(Date.now()>=end)return fail('Activité terminée.',410);
 const data={op};
 if(prof){data.id=text(b.id,50)}
 else if(op!=='status'){
  if(!/^[a-f0-9]{32}$/.test(b.key||''))return fail('Identifiant manquant.');
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(b.key));
  data.identifier=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  if(op==='save'){
   const alias=text(b.alias,23),why=text(b.why,170),program=text(b.program,80),vocation=text(b.vocation,200),from=place(b.from),to=place(b.to);
   if(!alias||!why||!from||!to||b.agree!==true)return fail('Vérifie les lieux, le prénom ou pseudonyme, ta phrase sur la destination et le consentement.');
   // Une page ouverte avant l’ajout de ces deux questions ne les envoie pas.
   if(!program||!vocation)return fail('Indique ton programme d’études et ta motivation. Si ces questions n’apparaissent pas, recharge la page.');
   data.record={alias,why,program,vocation,from,to};
   // Only region codes and indices in the fixed world atlas v1 are shared.
   if(b.groupV1===true){
    if(!['from','to'].every(k=>Number.isInteger(b.zones?.[k])&&b.zones[k]>=-17&&b.zones[k]<=241))return fail('Zone géographique invalide.');
    data.zones={from:b.zones.from,to:b.zones.to}
   }
  }
 }
 const res=await env.ROOM.get(env.ROOM.idFromName('GEO1118-H2027-CARTE-S01')).fetch('https://classe/op',{method:'POST',body:JSON.stringify(data)});
 if(op==='count'&&res.ok)return reply({...await res.json(),invite});
 return res;
}
export async function classStore(store,b){
 return store.transaction(async tx=>{
  const state=await tx.get('collective')||{open:true,rows:{}};
  const {rows}=state,own=rows[b.identifier];
  const all=()=>Object.values(rows);
  switch(b.op){
   case 'status':return reply({open:state.open});
   case 'own':return reply({open:state.open,record:own?.record||null});
   case 'summary':{
    if(!own)return fail('Envoie ta réponse pour voir la carte du groupe.',403);
    const shared=all().filter(r=>!r.hidden&&r.zones);
    function counts(field){
     const groups=new Map();
     for(const r of shared){const id=r.zones[field];groups.set(id,(groups.get(id)||0)+1)}
     return [...groups].sort((a,b)=>a[0]-b[0])
    }
    return reply({count:shared.length,from:counts('from'),to:counts('to'),open:state.open})
   }
   case 'withdraw':delete rows[b.identifier];break;
   case 'save':
    if(!state.open)return fail('La collecte est fermée.',409);
    if(!own&&all().length>=60)return fail('Le groupe est complet. Préviens ton enseignant.',409);
    rows[b.identifier]={id:own?.id||crypto.randomUUID(),record:b.record,zones:b.zones||null,hidden:own?.hidden||false};break;
   case 'open':case 'close':state.open=b.op==='open';break;
   case 'hide':case 'show':{
    let r=all().find(v=>v.id===b.id);if(!r)return fail('Participation absente.',404);
    r.hidden=b.op==='hide';break;
   }
   case 'count':return reply({count:all().length,open:state.open});
   case 'read':return reply({rows:all(),open:state.open});
   default:return fail('Action inconnue.');
  }
  if(JSON.stringify(state).length>105000)return fail('Capacité atteinte.',409);
  await tx.put('collective',state);
  await tx.setAlarm(end);
  return reply({ok:true,open:state.open})
 })
}
