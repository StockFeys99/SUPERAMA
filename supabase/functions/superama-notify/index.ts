// Superama — envoi des notifications push.
// Appelée toutes les 5 minutes par une tâche planifiée (pg_cron) avec un secret,
// ou par l'app (avec la session de l'utilisateur) pour récupérer la clé publique ou envoyer un test.
// Le « programme » des notifications (quoi envoyer, à quelle heure) est calculé par l'app
// et synchronisé dans superama_kv (clé « notifPlan ») : ce serveur se contente de l'envoyer à l'heure.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(URL_SB, SERVICE, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function priv(k: string): Promise<string | null> {
  const { data } = await db.from("superama_private").select("v").eq("k", k).maybeSingle();
  return data ? data.v : null;
}
async function vapid() {
  let pub = await priv("vapid_public"), prv = await priv("vapid_private");
  if (!pub || !prv) {
    const keys = webpush.generateVAPIDKeys(); // créées ici : la clé privée ne quitte jamais le serveur
    await db.from("superama_private").upsert([{ k: "vapid_public", v: keys.publicKey }, { k: "vapid_private", v: keys.privateKey }]);
    pub = keys.publicKey; prv = keys.privateKey;
  }
  webpush.setVapidDetails("mailto:feystock99@gmail.com", pub, prv);
  return pub;
}
async function sendTo(userId: string, payload: Record<string, unknown>) {
  const { data: subs } = await db.from("superama_push").select("endpoint,p256dh,auth").eq("user_id", userId);
  let ok = 0;
  for (const s of subs || []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600 });
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("superama_push").delete().eq("endpoint", s.endpoint); // abonnement expiré
      else console.error("envoi refusé", code, String(e));
    }
  }
  return ok;
}
async function userFrom(req: Request) {
  const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok) return null;
  const { data } = await db.auth.getUser(tok);
  return data && data.user ? data.user : null;
}

async function tick() {
  const now = Date.now();
  const { data: plans } = await db.from("superama_kv").select("user_id,v").eq("k", "notifPlan");
  let sent = 0;
  for (const row of plans || []) {
    const items = (Array.isArray(row.v) ? row.v : []).filter((it: { at: string }) => {
      const t = Date.parse(it.at);
      return t <= now && t > now - 3 * 3600 * 1000; // rien de plus vieux que 3 h (téléphone resté hors ligne…)
    });
    if (!items.length) continue;
    const { data: done } = await db.from("superama_notif_log").select("k").eq("user_id", row.user_id).in("k", items.map((i: { k: string }) => i.k));
    const seen = new Set((done || []).map((d: { k: string }) => d.k));
    for (const it of items) {
      if (seen.has(it.k)) continue;
      const { error } = await db.from("superama_notif_log").insert({ user_id: row.user_id, k: it.k });
      if (error) continue; // déjà pris par un autre passage
      sent += await sendTo(row.user_id, { title: it.title, body: it.body, tag: it.k, url: it.url || "./" });
    }
  }
  // ménage du journal (> 30 jours)
  await db.from("superama_notif_log").delete().lt("sent_at", new Date(now - 30 * 86400000).toISOString());
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch (_) { /* vide */ }
  const action = String(body.action || "");
  try {
    if (action === "vapid") return json({ publicKey: await vapid() });
    if (action === "tick") {
      const secret = await priv("cron_secret");
      if (!secret || req.headers.get("x-superama-cron") !== secret) return json({ error: "refusé" }, 401);
      await vapid();
      return json({ sent: await tick() });
    }
    if (action === "test") {
      const user = await userFrom(req);
      if (!user) return json({ error: "connexion requise" }, 401);
      await vapid();
      const n = await sendTo(user.id, { title: "Superama", body: "Les notifications fonctionnent ✓", tag: "test-" + Date.now(), url: "./" });
      return json({ sent: n });
    }
    if (action === "ics") {
      // relais pour lire un calendrier public iCloud (le navigateur ne peut pas le lire directement)
      const user = await userFrom(req);
      if (!user) return json({ error: "connexion requise" }, 401);
      let u: URL;
      try { u = new URL(String(body.url || "").trim().replace(/^webcal:/i, "https:")); } catch (_) { return json({ error: "lien invalide" }, 400); }
      if (u.protocol !== "https:" || !/(^|\.)icloud\.com$/i.test(u.hostname)) return json({ error: "seuls les liens de calendrier iCloud sont acceptés" }, 400);
      const r = await fetch(u.toString(), { headers: { "User-Agent": "Superama/1.0", "Accept": "text/calendar,*/*" }, redirect: "follow" });
      if (!r.ok) return json({ error: "iCloud a répondu " + r.status }, 502);
      const text = await r.text();
      if (!/BEGIN:VCALENDAR/.test(text)) return json({ error: "ce lien ne renvoie pas de calendrier" }, 502);
      return json({ text: text.slice(0, 3_000_000) });
    }
    return json({ error: "action inconnue" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
