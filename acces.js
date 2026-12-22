// Limite les essais du mot de passe du prof. Les compteurs vivent dans leur propre Durable Object,
// à part des parties, des copies et des banques de questions.
const ESSAIS = 10, ATTENTE = 5 * 60000, APPAREIL = 180 * 86400, COOKIE = "geoquizz_prof";

// Une connexion IPv6 dispose d'un réseau /64 entier : on compte par réseau, pas par adresse.
function origine(ip) {
  if (!ip.includes(":")) return ip;
  const [debut, fin] = ip.split("::").map(s => s ? s.split(":") : []);
  const zeros = fin ? Array(Math.max(0, 8 - debut.length - fin.length)).fill("0") : [];
  return [...debut, ...zeros, ...(fin || [])].slice(0, 4).join(":");
}

// Retourne null si le prof peut entrer, sinon la réponse de refus. « remember » reconnaît l'appareil :
// en classe, tout le monde partage souvent la même adresse, et les essais d'un autre ne doivent pas bloquer le prof.
export async function refusal(req, env, pin, ok, remember) {
  const deny = (body, status, headers) => Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
  // Une page ouverte sans mot de passe n'est pas un essai.
  if (!/^[^:]+:./.test(String(pin || ""))) return deny({ error: "pin" }, 403);
  const device = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|; )${COOKIE}=([A-Z]{24})(?:;|$)`))?.[1];
  const stub = env.ROOM.get(env.ROOM.idFromName("ACCES-v1"));
  const r = await (await stub.fetch("https://acces/essai", { method: "POST",
    body: JSON.stringify({ ip: origine(req.headers.get("cf-connecting-ip") || "local"), device, ok, remember: !!remember }) })).json();
  if (r.wait) return deny({ error: "attente", wait: r.wait }, 429, { "retry-after": String(r.wait) });
  if (!ok) return deny({ error: "pin" }, 403);
  if (r.device) remember(`${COOKIE}=${r.device}; Path=/; Max-Age=${APPAREIL}; HttpOnly; SameSite=Strict${new URL(req.url).protocol === "https:" ? "; Secure" : ""}`);
  return null;
}

// Pendant l'attente, le bon mot de passe est refusé aussi : la réponse n'apprend rien à celui qui devine.
export async function handleAccess(storage, { ip, device, ok, remember }, newId) {
  return storage.transaction(async tx => {
    const now = Date.now();
    const known = !!device && now - (await tx.get("appareil:" + device) || 0) < APPAREIL * 1000;
    const key = "essais:" + (known ? device : ip), saved = await tx.get(key);
    const tries = saved?.until > now ? saved : { n: 0, until: now + ATTENTE };
    if (tries.n >= ESSAIS) return { wait: Math.ceil((tries.until - now) / 1000) };
    if (!ok) {
      for (const [k, v] of await tx.list({ prefix: "essais:", limit: 100 })) if (v.until <= now) await tx.delete(k);
      await tx.put(key, { n: tries.n + 1, until: tries.until });
      return {};
    }
    if (!remember || known) return {};
    for (const [k, since] of await tx.list({ prefix: "appareil:" })) if (now - since >= APPAREIL * 1000) await tx.delete(k);
    const id = newId();
    await tx.put("appareil:" + id, now);
    return { device: id };
  });
}
