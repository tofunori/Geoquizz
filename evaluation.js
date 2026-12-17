// Règles des évaluations individuelles. Aucune réponse ni identité dans le catalogue public.
export const extras = [0, 25, 33, 50];
export function settings(b, allow) {
  const weight = b.weight ?? 2, extra = {};
  if (!Number.isFinite(weight) || weight < 0.01 || weight > 100 ||
      Math.abs(weight*100-Math.round(weight*100)) > 1e-8) return null;
  if (b.extra != null && (typeof b.extra !== "object" || Array.isArray(b.extra))) return null;
  for (const [id, value] of Object.entries(b.extra ?? {})) {
    if (!/^[A-Z0-9]{6,14}$/.test(id) || !extras.includes(value) ||
        (allow.length && !allow.includes(id))) return null;
    extra[id] = value;
  }
  return {weight, extra};
}

export function deadline(e, id) {
  return e.ends + Math.round(e.mins * 60000 * (e.extra?.[id] || 0) / 100);
}

export function finish(s, at, manual) {
  s.done = true;
  s.at = at;
  s.manual = manual;
  s.receipt = crypto.randomUUID();
}

// Le corrigé révisé est distinct de la copie et du barème d'origine.
export function validRules(rules, questions) {
  if (!Array.isArray(rules) || rules.length !== questions.length || rules.every(r => r === "omit")) return false;
  return questions.every((q,i) => {
    const r = rules[i];
    if (r === "omit" || r === null) return true;
    if (q.type === "qcm") return Number.isInteger(r) && r >= 0 && r < q.choices.length;
    if (q.type === "num") return Number.isFinite(r);
    return false;
  });
}

export function report(e, questions, head, grade) {
  const rules = e.rules || questions.map(() => null);
  const n = rules.filter(v=>v!=="omit").length;
  const rows = Object.entries(e.st).map(([sid,s]) => {
    const original = questions.map((_,i)=>s.ans[i]?.p ?? 0);
    const pts = questions.map((q,i)=>{
      if (rules[i] === "omit") return null;
      if (!s.ans[i] || rules[i] === null) return original[i];
      return grade({...q, ans:rules[i]}, s.ans[i].v, 0, s.opts[i]).p;
    });
    const total = pts.reduce((a,v)=>a+(v ?? 0),0);
    return {sid, first:s.first, last:s.last, original, pts, total, mark:Math.round(total*head.weight*100/n)/100,
      answers:questions.map((_,i)=>s.ans[i]?.v ?? null), order:s.order, choices:s.opts,
      nans:Object.keys(s.ans).length, done:s.done, at:s.at, receipt:s.receipt, manual:s.manual, confirmed:!!s.confirmed};
  });
  return {...head, n, rules, history:e.history || [], questions, kinds:questions.map(q=>q.kind),rows,
    missing:e.allow.filter(id=>!e.st[id])};
}
