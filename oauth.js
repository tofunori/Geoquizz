import { OAuthProvider } from "@cloudflare/workers-oauth-provider";
import { serveMcp } from "./connector.js";

const scope = ["quiz"];
const escape = value => String(value).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const refused = () => new Response("Autorisation refusée. Relance la connexion depuis ChatGPT ou Claude.", {status:403});

// Adresses de retour exactes de Claude : claude.com/docs/connectors/building/authentication. Anthropic demande
// d'accepter aussi claude.com, prévu pour remplacer claude.ai : support.claude.com/en/articles/11503834.
const CLAUDE = ["https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback"];
// Le client se reconnaît à son adresse de retour, jamais au nom qu'il déclare. Toute autre adresse est refusée.
// « sites » limite les redirections du formulaire de consentement.
const clientOf = (uri, chatgpt) => uri === chatgpt ? {nom:"ChatGPT", sites:"https://chatgpt.com"}
  : CLAUDE.includes(uri) ? {nom:"Claude", sites:"https://claude.ai https://claude.com"} : null;

async function consent(req, env, refuse, callback) {
  const oauth = env.OAUTH_PROVIDER;
  try {
    if (req.method === "GET") {
      const auth = await oauth.parseAuthRequest(req);
      const client = clientOf(auth.redirectUri, callback);
      if (!client || auth.codeChallengeMethod !== "S256" || !auth.codeChallenge) return refused();
      const { handle, headers } = await oauth.beginConsent(auth);
      headers.set("Content-Type", "text/html; charset=utf-8");
      headers.set("Content-Security-Policy", `default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self' ${client.sites}; base-uri 'none'`);
      headers.set("Referrer-Policy","strict-origin");
      headers.set("Cache-Control","no-store");
      return new Response(`<!doctype html><html lang="fr"><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1"><title>Connexion à Geoquizz</title>
      <style>body{font:17px/1.5 system-ui;color:#163833;background:#f2f6f3;margin:8vh auto;padding:18px;max-width:430px}form{padding:26px;background:white;border-radius:20px}h1{font-size:25px;margin:0}label,input{display:block}input,button{font:inherit;padding:10px;border:1px solid #849792;border-radius:9px}input{box-sizing:border-box;width:100%;margin:5px 0 18px}button{background:#155747;color:white}button+button{background:white;color:#155747}</style>
      <form method="post" action="/authorize"><h1>Relier Geoquizz à ${client.nom}</h1>
      <p>${client.nom} pourra lire les corrigés des jeux en direct, créer et modifier tes brouillons et publier tes quiz. Il pourra aussi déposer un nouveau questionnaire privé pour évaluation. Les copies, les identités et les notes restent hors du connecteur.</p>
      <label style="margin-bottom:18px"><input style="display:inline;width:auto" type="checkbox" name="assessments" value="yes"> <b>Gérer les évaluations privées</b><br>J’autorise ${client.nom} à lire mes questions, les corrigés et leur historique, à analyser et modifier mes questionnaires et à rétablir une version antérieure.</label>
      <p>Retour vers <strong>${new URL(auth.redirectUri).host}</strong></p>
      <input type="hidden" name="handle" value="${escape(handle)}">
      <label>Nom du prof<input name="user" autocomplete="username" required></label>
      <label>Mot de passe<input type="password" name="pin" autocomplete="current-password" required></label>
      <button name="choice" value="allow">Autoriser</button>
      <button name="choice" value="deny" formnovalidate>Refuser</button></form></html>`, { headers });
    }
    if (req.method !== "POST" || req.headers.get("Origin") !== new URL(req.url).origin) return refused();
    const fields = await req.formData();
    const handle = fields.get("handle");
    if (fields.get("choice") === "deny") {
      const {headers} = await oauth.denyConsent(req,handle);
      return new Response(null,{status:303,headers});
    }
    if (fields.get("choice") !== "allow") return refused();
    const no = await refuse(req, env, fields.get("user") + ":" + fields.get("pin"));
    if (no) return no.status === 429 ? new Response("Trop d'essais. Attends cinq minutes, puis relance la connexion depuis ChatGPT ou Claude.", {status:429,headers:{"Retry-After":no.headers.get("retry-after")}}) : refused();
    const {request,headers} = await oauth.approveConsent(req,handle,{scope});
    const client = clientOf(request.redirectUri, callback);
    if (!client) return refused();
    const {redirectTo} = await oauth.completeAuthorization({request,userId:"prof",scope,metadata:{},props:{role:"prof",assessments:fields.get("assessments")==="yes",client:client.nom}});
    headers.set("Location",redirectTo);
    return new Response(null,{status:303,headers});
  } catch { return refused(); }
}

export function plugin(req, env, ctx, config) {
  const origin = env.MCP_ORIGIN || "https://quiz-carto.tofunori.workers.dev";
  const callback = env.MCP_CALLBACK || "https://chatgpt.com/connector_platform_oauth_redirect";
  if (!env.OAUTH_KV || new URL(req.url).origin !== origin ||
      !/^https:\/\/chatgpt\.com\/(connector_platform_oauth_redirect|connector\/oauth\/[\w-]+)$/.test(callback))
    return new Response("Connecteur non configuré", {status:503});
  const provider = new OAuthProvider({
    apiRoute:"/mcp", apiHandler:{fetch:(r,e,ctx)=>serveMcp(r,e,{...config,canAssess:ctx.props?.role==="prof" && ctx.props?.assessments===true,
      client:ctx.props?.client || "ChatGPT"})},
    defaultHandler:{fetch:(r,e)=>new URL(r.url).pathname === "/authorize" ? consent(r,e,config.refuse,callback) : new Response(null,{status:404})},
    authorizeEndpoint:"/authorize",tokenEndpoint:"/token",clientRegistrationEndpoint:"/register",
    clientRegistrationCallback:({clientMetadata:m})=>{
      if (!Array.isArray(m.redirect_uris) || !m.redirect_uris.length || !m.redirect_uris.every(uri => clientOf(uri, callback)))
        return {description:"URL de retour non autorisée"};
    },
    clientIdMetadataDocumentEnabled:false,scopesSupported:scope,requiredScopes:scope,allowTokenExchangeGrant:false,
    accessTokenTTL:3600,refreshTokenTTL:2592000,clientRegistrationTTL:7776000,
    resourceMetadata:{resource:origin+"/mcp",authorization_servers:[origin]}
  });
  return provider.fetch(req,env,ctx);
}
