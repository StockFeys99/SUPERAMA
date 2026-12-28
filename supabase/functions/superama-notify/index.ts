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

// ---------- Calendrier partagé (abonnement iPhone / Google / Outlook)
// La clé « shareCal » est calculée par l'app : { on, token, name, ev: [{ d, t, s?, e? }] } (heures de Paris).
const lastSun = (y: number, m: number) => { const d = new Date(Date.UTC(y, m + 1, 0)); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d.getUTCDate(); };
const parisOffset = (y: number, mo: number, da: number, h: number) => {
  const t = Date.UTC(y, mo, da, h) - 3600000; // heure UTC approximative
  const start = Date.UTC(y, 2, lastSun(y, 2), 1), end = Date.UTC(y, 9, lastSun(y, 9), 1);
  return t >= start && t < end ? 2 : 1;
};
const p2 = (n: number) => String(n).padStart(2, "0");
const utcStamp = (iso: string, hours: number) => {
  const [y, mo, da] = iso.split("-").map(Number);
  const hh = Math.floor(hours), mm = Math.round((hours - hh) * 60);
  const off = parisOffset(y, mo - 1, da, hh);
  const d = new Date(Date.UTC(y, mo - 1, da, hh - off, mm));
  return d.getUTCFullYear() + p2(d.getUTCMonth() + 1) + p2(d.getUTCDate()) + "T" + p2(d.getUTCHours()) + p2(d.getUTCMinutes()) + "00Z";
};
const esc = (x: string) => String(x || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (line: string) => { const out: string[] = []; let l = line; while (new TextEncoder().encode(l).length > 74) { let n = 70; while (new TextEncoder().encode(l.slice(0, n)).length > 74) n--; out.push(l.slice(0, n)); l = " " + l.slice(n); } out.push(l); return out.join("\r\n"); };
async function feed(token: string) {
  const { data } = await db.from("superama_kv").select("v, updated_at").eq("k", "shareCal").eq("v->>token", token).limit(1);
  const row = data && data[0];
  if (!row || !row.v || row.v.on !== true) return new Response("Calendrier introuvable ou désactivé", { status: 404 });
  const v = row.v as { name?: string; ev?: { d: string; t: string; s?: number; e?: number }[] };
  const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Superama//Calendrier partage//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:" + esc(v.name || "Superama"), "X-WR-TIMEZONE:Europe/Paris", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  const seen: Record<string, number> = {};
  for (const e of (v.ev || []).slice(0, 1500)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.d)) continue;
    let base = e.d + "|" + e.t + "|" + (e.s ?? "j");
    seen[base] = (seen[base] || 0) + 1; if (seen[base] > 1) base += "#" + seen[base];
    let h = 0; for (const c of base) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    lines.push("BEGIN:VEVENT", "UID:" + h.toString(16) + "-" + e.d + "@superama", "DTSTAMP:" + now, "SUMMARY:" + esc(e.t));
    if (typeof e.s === "number") {
      const end = typeof e.e === "number" && e.e > e.s ? e.e : Math.min(24, e.s + 1);
      lines.push("DTSTART:" + utcStamp(e.d, e.s), "DTEND:" + (end >= 24 ? utcStamp(e.d, 23.99) : utcStamp(e.d, end)));
    } else {
      const [y, mo, da] = e.d.split("-").map(Number); const n = new Date(Date.UTC(y, mo - 1, da + 1));
      lines.push("DTSTART;VALUE=DATE:" + e.d.replace(/-/g, ""), "DTEND;VALUE=DATE:" + n.getUTCFullYear() + p2(n.getUTCMonth() + 1) + p2(n.getUTCDate()), "TRANSP:TRANSPARENT");
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.map(fold).join("\r\n") + "\r\n", { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-cache, max-age=0", "Content-Disposition": "inline; filename=superama.ics" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method === "GET") {
    const tok = new URL(req.url).searchParams.get("feed") || "";
    if (!/^[a-f0-9]{32,64}$/.test(tok)) return new Response("Lien invalide", { status: 404 });
    try { return await feed(tok); } catch (e) { console.error(e); return new Response("Erreur", { status: 500 }); }
  }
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
