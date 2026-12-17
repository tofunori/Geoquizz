// Separate Durable Object and keys from graded quizzes and active games.
export async function live(env, op, args = {}) {
  const stub = env.ROOM.get(env.ROOM.idFromName("LIVE-BANK-v1"));
  const response = await stub.fetch("https://live/" + op, {
    method: "POST", body: JSON.stringify(args)
  });
  if (!response.ok) throw new Error("Banque indisponible");
  return response.json();
}

const summary = ({ id, title, desc, revision, questions }) =>
  ({ id, title, desc, revision, n: questions.length });

export async function handleLive(storage, op, args) {
  const result = await storage.transaction(async tx => {
    if (op === "list" || op === "catalog" || op === "solutions") {
      const prefix = op === "list" ? "meta:" : op === "catalog" ? "card:" : "pub:";
      return [...(await tx.list({ prefix })).values()];
    }
    const { id, revision } = args;
    if (op === "published") return (await tx.get("pub:" + id)) || null;
    const current = await tx.get("draft:" + id);
    if (op === "read") return current || { error: "Quiz introuvable." };
    if (op === "create") {
      if (current) return { error: "Identifiant déjà utilisé." };
      if ((await tx.list({prefix:"meta:", limit:100})).size >= 100)
        return { error: "Limite de 100 quiz atteinte. Modifie un quiz existant." };
    } else if (!current || revision !== current.revision) {
      return { error: "Version périmée ou quiz absent. Relis le quiz avant de continuer." };
    }
    let draft;
    if (op === "publish") {
      draft = { ...current, publishedRevision: revision };
      const { source, ...snapshot } = draft;
      await tx.put("pub:" + id, snapshot);
      await tx.put("card:" + id, { ...summary(draft), assets: draft.assets });
    } else if (op === "create" || op === "update") {
      draft = { ...args.payload, id, revision: (current?.revision || 0) + 1,
        publishedRevision: current?.publishedRevision || null };
    } else return { error: "Opération inconnue." };
    await tx.put("draft:" + id, draft);
    await tx.put("meta:" + id, { ...summary(draft), publishedRevision: draft.publishedRevision });
    return draft;
  });
  return Response.json(result);
}
