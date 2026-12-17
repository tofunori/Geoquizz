// Banque privée des questionnaires. Seul le Durable Object QBANK exécute ces opérations.
const calendar = [2,3,4,5,6,9,10,11,12,13];
const scheduled = quiz => /^quiz([1-9]|10)$/.test(quiz) ? calendar[Number(quiz.slice(4))-1] : null;
const valid = quiz => typeof quiz==="string" && /^[a-z0-9]{1,20}$/.test(quiz)
  && !Object.hasOwn(Object.prototype,quiz) && quiz!=="essai";
const json = (body,status=200) => Response.json(body,{status});
const length = value => new TextEncoder().encode(JSON.stringify(value)).length;
export const details = (quiz,v) => ({
  quiz, title:v?.title || quiz, revision:v ? v.revision || 1 : 0,
  seance:v?.seance ?? scheduled(quiz), minutes:v?.minutes ?? 10, poids:v?.poids ?? 2,
  n:v?.questions.length || 0, at:v?.at ?? null, auteur:v?.auteur || "Version initiale", motif:v?.motif || ""
});
const oldKey = (quiz,revision) => "history:"+quiz+":"+revision;
async function current(store,quiz,original) {
  const item=await store.get("item:"+quiz);
  const value=item===undefined ? (await store.get("bank"))?.[quiz] : item;
  return value || original || null;
}
export async function handleBank(store,path,data,originals) {
  if(path==="/all"){
    const all=(await store.get("bank"))||{};
    for(const [key,value] of await store.list({prefix:"item:"})){
      if(value) all[key.slice(5)]=value; else delete all[key.slice(5)];
    }
    return json(all);
  }
  const {quiz,revision}=data;
  if(!valid(quiz))return json({error:"Identifiant de questionnaire invalide."},400);
  const original=originals[quiz];
  if(path==="/set"){
    const result=await store.transaction(async tx=>{
      const prev=await current(tx,quiz,original);
      const rev=details(quiz,prev).revision;
      if((revision ?? 0)!==rev)return [{error:"Version périmée. Relis le questionnaire avant de modifier.",revision:rev},409];
      if(data.restore && (!prev || data.restore>=rev))return [{error:"Version antérieure requise."},400];
      if(data.reset && !original)return [{error:"Aucune version d’origine. Utilise l’historique."},400];
      const v=data.restore ? await tx.get(oldKey(quiz,data.restore)) : data.reset ? original : data.v;
      if(!v)return [{error:"Questionnaire introuvable."},404];
      // Ne jamais modifier l'objet importé depuis la banque de référence.
      const next={...v,revision:rev+1,at:Date.now(),auteur:data.auteur,motif:data.motif,
        reset:!!data.reset, title:v.title || original?.title || quiz};
      if(!next.questions?.length || length(next)>110000)return [{error:"Questionnaire vide ou trop volumineux."},413];
      if(prev)await tx.put(oldKey(quiz,rev),prev);
      await tx.put("item:"+quiz,next);
      return [{ok:true,...details(quiz,next)}];
    });
    return json(...result);
  }
  const v=await current(store,quiz,original);
  if(!v)return json({error:"Questionnaire introuvable."},404);
  const head=details(quiz,v);
  if(path==="/history"){
    const top=Math.min(data.avant ? data.avant-1 : head.revision,head.revision);
    const keys=[];
    for(let n=top;n>=1 && n>top-20;n--)if(n!==head.revision)keys.push(oldKey(quiz,n));
    const history=keys.length ? await store.get(keys) : new Map();
    const versions=top===head.revision ? [head] : [];
    for(const k of keys)if(history.has(k))versions.push(details(quiz,history.get(k)));
    return json({quiz,revision:head.revision,versions,avant:top>20 ? top-19 : null});
  }
  if(path==="/get"){
    const item=revision && revision!==head.revision ? await store.get(oldKey(quiz,revision)) : v;
    return item ? json(item) : json({error:"Version introuvable."},404);
  }
  return json({error:"Opération inconnue."},400);
}

// Projection volontairement limitée aux données pédagogiques.
function question(q,i){
  const item={numero:i+1};
  for(const key of ["type","kind","q","choices","ans","unit","prefix","why","dur","ville","lat","lon","tol","max"])
    if(q[key]!==undefined)item[key]=q[key];
  if(q.choices)item.bonneReponse=q.choices[q.ans];
  item.supports=["proj","fig","thema","topo","sat","chart","shape","point","reach"].filter(k=>q[k]!=null);
  return item;
}
function review(questions,minutes){
  const seen=new Map(), alertes=[], types={}, positions=[];
  let secondes=0;
  const normalize=s=>String(s).trim().normalize().toLowerCase().replace(/\s+/g," ");
  const estimation=questions.map((q,i)=>{
    const n=i+1, key=normalize(q.q), duree=Number(q.dur)||50;
    secondes+=duree;
    types[q.type]=(types[q.type]||0)+1;
    if(seen.has(key))alertes.push("Questions "+seen.get(key)+" et "+n+" identiques.");
    seen.set(key,n);
    if(!q.why || q.why.trim().length<20)alertes.push("Q"+n+" · Explication absente ou très courte.");
    if(q.type==="qcm"){
      const choices=q.choices||[];
      if(!choices[q.ans] || new Set(choices.map(normalize)).size!==choices.length)
        alertes.push("Q"+n+" · Corrigé ou choix à vérifier.");
      positions.push(q.ans);
    }
    const visuel=question(q,i).supports.length>0 || ["clic","climat"].includes(q.type);
    const charge=Number(visuel)+Number(duree>=60)+Number(key.length>150)+Number(q.type==="num");
    return {numero:n,chargeEstimee:charge>=2?"élevée":charge?"moyenne":"faible"};
  });
  if(positions.length>=4 && new Set(positions).size===1)alertes.push("Les QCM ont tous la même position de réponse avant mélange.");
  if(secondes>minutes*60)alertes.push("La somme des durées dépasse le temps disponible.");
  return {secondes,secondesDisponibles:minutes*60,types,alertes,estimation,
    methode:"Charge indicative selon support visuel, calcul, longueur et durée. La difficulté réelle, le corrigé, les distracteurs et l’adéquation aux objectifs restent à valider avec le prof. Aucune copie utilisée."};
}
export function privateTools(bank,all){
  const request=async(op,data)=>{
    const r=await bank.fetch("https://qbank/"+op,{method:"POST",body:JSON.stringify(data)});
    const result=await r.json();
    if(!r.ok)throw new Error(result.error);
    return result;
  };
  return {
    list:async({seance})=>({evaluations:Object.entries(await all()).filter(([id])=>valid(id))
      .map(([id,v])=>details(id,v)).filter(z=>!seance || z.seance===seance)
      .sort((a,b)=>(a.seance||99)-(b.seance||99)||a.quiz.localeCompare(b.quiz))}),
    read:async({quiz,revision},analyse=false)=>{
      const v=await request("get",{quiz,revision}), meta=details(quiz,v);
      return {...meta,desc:v.desc||"",...(analyse ? {analyse:review(v.questions,meta.minutes)} : {questions:v.questions.map(question)})};
    },
    history:a=>request("history",a),
    restore:({quiz,revision,cible,motif})=>request("set",{quiz,revision,restore:cible,auteur:"ChatGPT",motif:"Retour à v"+cible+" · "+motif}),
    save:async({quiz,revision,motif,questions,...props},compile)=>{
      const prev=quiz ? await request("get",{quiz}) : null;
      if(prev && details(quiz,prev).revision!==revision)throw new Error("Version périmée. Relis le questionnaire.");
      if(!quiz)quiz="pr"+crypto.randomUUID().replaceAll("-","").slice(0,18);
      if(prev && !questions && !Object.keys(props).length)throw new Error("Indique une modification.");
      const qs=questions ? questions.map((item,i)=>{
        if(item.type!=="conserver")return compile(item,i);
        const {numero,type,...edits}=item;
        const original=prev?.questions[numero-1];
        if(!original)throw new Error("Question "+numero+" introuvable.");
        if(edits.choices && (original.type!=="qcm" || edits.ans===undefined))
          throw new Error("Fournis les choix et la bonne réponse du QCM ensemble.");
        if(edits.ans!==undefined){
          if(original.type==="qcm"){
            const choices=edits.choices||original.choices;
            if(!Number.isInteger(edits.ans) || !choices[edits.ans] ||
              new Set(choices.map(c=>c.trim().normalize().toLowerCase())).size!==choices.length)
              throw new Error("Choix ou réponse du QCM invalides.");
          }else if(original.type!=="num")throw new Error("Remplace la question pour modifier ce corrigé.");
        }
        return {...original,...edits};
      }) : prev.questions;
      return request("set",{quiz,revision:revision||0,auteur:"ChatGPT",motif:motif||"Création",
        v:{...prev,...props,questions:qs}});
    }
  };
}
