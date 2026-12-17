/* Superama — connexion et synchronisation entre appareils (Supabase).
   - Rien ne s'affiche tant que tu n'es pas connecté : quelqu'un qui a le lien ne voit qu'un écran de connexion.
   - Les données restent d'abord sur l'appareil (l'app marche hors connexion), puis partent en ligne
     dès qu'elles changent, et arrivent sur les autres appareils en temps réel.
   - Seule la clé publique est ici. Chaque ligne en base est protégée par Row Level Security :
     un compte ne peut lire et écrire que ses propres données. */
(function () {
  var URL_SB = 'https://batydoicgjpjqdzsauye.supabase.co';
  var KEY_SB = 'sb_publishable_TGxR4-gIIzX2aVrlWzEP4Q_Y7bV3PX7';
  var LS_DATA = 'superama-donnees', LS_BASE = 'superama-base', LS_META = 'superama-sync', LS_DEV = 'superama-device';
  var GREEN = '#247A1D';

  var sb = null;
  try { sb = window.supabase.createClient(URL_SB, KEY_SB, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'superama-auth' } }); } catch (e) { sb = null; }

  var device = localStorage.getItem(LS_DEV);
  if (!device) { device = 'd' + Math.random().toString(36).slice(2, 10); localStorage.setItem(LS_DEV, device); }

  var S = { user: null, status: 'off', comp: null, timer: null, channel: null, meta: null };
  function hash(str) { var h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (var i = 0; i < str.length; i++) { var c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36); }
  function loadMeta(uid) { var m = null; try { m = JSON.parse(localStorage.getItem(LS_META) || 'null'); } catch (e) {} if (!m || m.uid !== uid) m = { uid: uid, init: false, sent: {} }; m.changedAt = m.changedAt || {}; return m; }
  function saveMeta() { try { localStorage.setItem(LS_META, JSON.stringify(S.meta)); } catch (e) {} }
  function keys() { return (window.SuperamaKeys || []).concat(['base']); }
  function localValue(k) {
    if (k === 'base') { try { return JSON.parse(localStorage.getItem(LS_BASE) || 'null'); } catch (e) { return null; } }
    if (S.comp) return S.comp.state[k];
    try { return (JSON.parse(localStorage.getItem(LS_DATA) || '{}') || {})[k]; } catch (e) { return undefined; }
  }
  function setStatus(st) { S.status = st; if (S.comp) S.comp.setState({ syncTick: Date.now() }); }

  // ---------- écran de connexion (dessiné sans l'app : la forme de Superama reste cachée)
  function css(el, s) { el.setAttribute('style', s); return el; }
  function h(tag, s, txt) { var el = css(document.createElement(tag), s || ''); if (txt) el.textContent = txt; return el; }
  function screen(build) {
    var root = document.getElementById('app'); root.innerHTML = '';
    var wrap = h('div', 'min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px;background:radial-gradient(circle at 50% 30%,#fbf6ef,#eaded0 75%);font-family:Inter,system-ui,sans-serif;box-sizing:border-box');
    var card = h('div', 'width:100%;max-width:380px;background:#fff;border-radius:22px;padding:24px;display:flex;flex-direction:column;gap:12px;box-shadow:0 20px 50px rgba(0,0,0,.25)');
    var brand = h('div', 'display:flex;align-items:center;gap:12px');
    var lg = document.createElement('img'); lg.src = 'icons/logo-clair.png'; lg.alt = ''; css(lg, 'width:56px;height:56px;border-radius:14px;display:block');
    brand.appendChild(lg); brand.appendChild(h('div', 'font-size:26px;font-weight:800;color:#124a0e', 'Superama'));
    card.appendChild(brand);
    build(card); wrap.appendChild(card); root.appendChild(wrap);
  }
  var inputCss = 'min-height:48px;font-size:16px;padding:10px 12px;border-radius:12px;border:1.5px solid #c9ccd8;background:#fafbfd;color:#1d1d2b;box-sizing:border-box;width:100%';
  var btnCss = 'min-height:48px;border:none;border-radius:12px;background:' + GREEN + ';color:#fff;font-size:16px;font-weight:800';
  var linkCss = 'border:none;background:none;color:#3b3f52;font-size:14px;text-decoration:underline;padding:6px';
  function frErr(m) {
    m = String(m || '');
    if (/Invalid login/i.test(m)) return 'E-mail ou mot de passe incorrect.';
    if (/not confirmed/i.test(m)) return 'Confirme d’abord ton e-mail (lien reçu par mail), puis reconnecte-toi.';
    if (/Signups not allowed|signup.*disabled/i.test(m)) return 'La création de compte est fermée.';
    if (/already registered/i.test(m)) return 'Ce compte existe déjà : connecte-toi.';
    if (/Password should be/i.test(m)) return 'Mot de passe trop court (8 caractères minimum).';
    if (/rate limit/i.test(m)) return 'Trop d’essais : réessaie dans quelques minutes.';
    if (/fetch|network/i.test(m)) return 'Pas de connexion internet.';
    return m;
  }
  function showLogin(mode, msg) {
    screen(function (card) {
      card.appendChild(h('div', 'font-size:14px;color:#4a4e63;line-height:1.45', mode === 'signup' ? 'Crée ton compte : il servira à synchroniser ton téléphone et ton ordinateur.' : 'Connecte-toi pour ouvrir ton espace.'));
      var em = h('input', inputCss); em.type = 'email'; em.placeholder = 'E-mail'; em.autocomplete = 'username'; em.setAttribute('aria-label', 'E-mail');
      var pw = h('input', inputCss); pw.type = 'password'; pw.placeholder = 'Mot de passe'; pw.autocomplete = mode === 'signup' ? 'new-password' : 'current-password'; pw.setAttribute('aria-label', 'Mot de passe');
      var info = h('div', 'font-size:13px;font-weight:600;color:#a3184a;min-height:18px;line-height:1.4', msg || '');
      var go = h('button', btnCss, mode === 'signup' ? 'Créer mon compte' : 'Se connecter');
      var sw = h('button', linkCss, mode === 'signup' ? 'J’ai déjà un compte' : 'Créer un compte');
      sw.onclick = function () { showLogin(mode === 'signup' ? 'login' : 'signup'); };
      function submit() {
        if (!sb) { info.textContent = 'Connexion impossible pour le moment.'; return; }
        go.disabled = true; go.style.opacity = '.6'; info.style.color = '#a3184a'; info.textContent = '';
        var p = mode === 'signup' ? sb.auth.signUp({ email: em.value.trim(), password: pw.value }) : sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value });
        p.then(function (r) {
          go.disabled = false; go.style.opacity = '1';
          if (r.error) { info.textContent = frErr(r.error.message); return; }
          if (mode === 'signup' && !r.data.session) { showLogin('login', ''); setTimeout(function () { var i = document.querySelector('#app div[style*="min-height:18px"]'); if (i) { i.style.color = GREEN; i.textContent = 'Compte créé. Clique sur le lien reçu par e-mail (même s’il mène à une page d’erreur), puis connecte-toi ici.'; } }, 0); return; }
          start(r.data.session.user);
        }).catch(function (e) { go.disabled = false; go.style.opacity = '1'; info.textContent = frErr(e && e.message); });
      }
      go.onclick = submit; pw.onkeydown = function (e) { if (e.key === 'Enter') submit(); };
      [em, pw, info, go, sw].forEach(function (x) { card.appendChild(x); });
    });
  }
  function showChoice(rows, done) {
    var last = rows.reduce(function (a, r) { return r.updated_at > a ? r.updated_at : a; }, '');
    var when = last ? new Date(last).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
    screen(function (card) {
      card.appendChild(h('div', 'font-size:15px;font-weight:700;color:#1d1d2b', 'Cet appareil et ton compte ont chacun des données.'));
      card.appendChild(h('div', 'font-size:14px;color:#4a4e63;line-height:1.45', 'Lesquelles garder ? Les autres sont mises de côté sur cet appareil (rien n’est perdu).'));
      var a = h('button', btnCss, 'Garder les données en ligne' + (when ? ' (' + when + ')' : ''));
      var b = h('button', 'min-height:48px;border:1.5px solid ' + GREEN + ';border-radius:12px;background:#fff;color:' + GREEN + ';font-size:15px;font-weight:800', 'Garder celles de cet appareil');
      a.onclick = function () { done('remote'); }; b.onclick = function () { done('local'); };
      card.appendChild(a); card.appendChild(b);
    });
  }

  // ---------- synchronisation
  function applyRemote(k, v) {
    S.meta.sent[k] = hash(JSON.stringify(v === undefined ? null : v)); saveMeta();
    if (k === 'base') { try { localStorage.setItem(LS_BASE, JSON.stringify(v)); } catch (e) {} if (S.comp) S.comp.setState({ syncTick: Date.now() }); return; }
    if (S.comp) { var p = {}; p[k] = v; S.comp.setState(p); }
    else { try { var d = JSON.parse(localStorage.getItem(LS_DATA) || '{}') || {}; d[k] = v; localStorage.setItem(LS_DATA, JSON.stringify(d)); } catch (e) {} }
  }
  function dirty(k) { var v = localValue(k); if (v === undefined) return false; return hash(JSON.stringify(v)) !== S.meta.sent[k]; }
  // Copie de côté (jamais rien de perdu en cas de conflit entre deux appareils)
  function stash(k, v, why) {
    try {
      var list = JSON.parse(localStorage.getItem('superama-conflits') || '[]');
      list.unshift({ k: k, at: new Date().toISOString(), why: why, v: v });
      localStorage.setItem('superama-conflits', JSON.stringify(list.slice(0, 15)));
    } catch (e) {}
  }
  // Une donnée existe ici ET en ligne : laquelle garder ?
  // - en ligne inchangée depuis notre dernière synchro → on garde la nôtre ;
  // - modifiée en ligne et rien de neuf ici → on prend celle en ligne ;
  // - modifiée des deux côtés → la plus récente gagne, l'autre est mise de côté.
  function resolve(row) {
    var rh = hash(JSON.stringify(row.v));
    if (rh === S.meta.sent[row.k]) return;
    var lv = localValue(row.k);
    if (lv !== undefined && hash(JSON.stringify(lv)) === rh) { S.meta.sent[row.k] = rh; delete S.meta.changedAt[row.k]; saveMeta(); return; }
    if (!dirty(row.k)) { applyRemote(row.k, row.v); return; }
    var localAt = S.meta.changedAt[row.k] || 0, remoteAt = Date.parse(row.updated_at || '') || 0;
    if (remoteAt >= localAt) { stash(row.k, lv, 'remplacée par une version plus récente d’un autre appareil'); applyRemote(row.k, row.v); }
    else { stash(row.k, row.v, 'version d’un autre appareil, plus ancienne que la tienne'); S.meta.sent[row.k] = rh; saveMeta(); }
  }
  function markChanges() {
    var now = Date.now(), changed = false;
    keys().forEach(function (k) { if (dirty(k) && !S.meta.changedAt[k]) { S.meta.changedAt[k] = now; changed = true; } });
    if (changed) saveMeta();
  }
  function push() {
    S.timer = null; if (!S.user || !S.meta.init) return;
    markChanges();
    if (!S.ready) return; // jamais d'envoi avant d'avoir récupéré la version en ligne
    if (!navigator.onLine) { setStatus('offline'); return; }
    var now = new Date().toISOString(), rows = [], hs = {};
    keys().forEach(function (k) { var v = localValue(k); if (v === undefined) return; var j = JSON.stringify(v); var hh = hash(j); if (hh !== S.meta.sent[k]) { rows.push({ user_id: S.user.id, k: k, v: v, device: device, updated_at: now }); hs[k] = hh; } });
    if (!rows.length) { setStatus('ok'); return; }
    setStatus('sending');
    sb.from('superama_kv').upsert(rows).then(function (r) {
      if (r.error) { setStatus('error'); S.timer = setTimeout(push, 5000); return; }
      Object.keys(hs).forEach(function (k) { S.meta.sent[k] = hs[k]; delete S.meta.changedAt[k]; }); saveMeta(); setStatus('ok');
    }).catch(function () { setStatus('offline'); S.timer = setTimeout(push, 5000); });
  }
  function schedule() { if (!S.user) return; if (S.timer) clearTimeout(S.timer); S.timer = setTimeout(push, 400); }
  function fetchRows(ms) {
    return Promise.race([
      sb.from('superama_kv').select('k,v,device,updated_at').then(function (r) { if (r.error) throw r.error; return r.data || []; }),
      new Promise(function (_, rej) { setTimeout(function () { rej(new Error('délai')); }, ms || 8000); })
    ]);
  }
  function pull() {
    if (!S.user || !navigator.onLine) return Promise.resolve();
    markChanges();
    return fetchRows().then(function (rows) {
      rows.forEach(resolve);
      S.ready = true;
      schedule();
    }).catch(function () { if (!S.ready) setTimeout(pull, 5000); });
  }
  function listen() {
    if (S.channel) return;
    S.channel = sb.channel('kv-' + S.user.id).on('postgres_changes', { event: '*', schema: 'public', table: 'superama_kv', filter: 'user_id=eq.' + S.user.id }, function (p) {
      var row = p.new; if (!row || !row.k || row.device === device) return;
      markChanges(); resolve(row);
    }).subscribe(function (st) { if (st === 'SUBSCRIBED') { setStatus('ok'); pull(); } });
  }
  function mount() {
    if (!S.comp) {
      window.superama = window.mountSuperama(window.SuperamaComponent, document.getElementById('tpl'), document.getElementById('app'));
      S.comp = window.superama;
    }
    if (S.user) { listen(); schedule(); }
  }
  function start(user) {
    S.user = user; S.meta = loadMeta(user.id); S.meta.changedAt = S.meta.changedAt || {}; S.ready = false;
    if (S.meta.init) {
      // On récupère d'abord la version en ligne, PUIS on ouvre l'app : un appareil resté fermé
      // ne peut plus écraser les données plus récentes d'un autre appareil.
      if (!navigator.onLine) { mount(); return; }
      fetchRows(6000).then(function (rows) { rows.forEach(resolve); S.ready = true; mount(); })
        .catch(function () { mount(); setTimeout(pull, 3000); });
      return;
    }
    if (!navigator.onLine) { S.meta.init = false; mount(); return; }
    sb.from('superama_kv').select('k,v,device,updated_at').then(function (r) {
      if (r.error) { showLogin('login', 'Erreur de synchro : ' + r.error.message); return; }
      var rows = r.data || [];
      var hasLocal = !!(localStorage.getItem(LS_DATA) || localStorage.getItem(LS_BASE));
      function useRemote() {
        if (hasLocal) { try { localStorage.setItem('superama-avant-synchro', JSON.stringify({ at: new Date().toISOString(), data: localStorage.getItem(LS_DATA), base: localStorage.getItem(LS_BASE) })); } catch (e) {} }
        try { localStorage.removeItem(LS_DATA); } catch (e) {}
        var d = {}; rows.forEach(function (row) { if (row.k === 'base') localStorage.setItem(LS_BASE, JSON.stringify(row.v)); else d[row.k] = row.v; S.meta.sent[row.k] = hash(JSON.stringify(row.v)); });
        localStorage.setItem(LS_DATA, JSON.stringify(d)); S.meta.init = true; S.ready = true; saveMeta(); mount();
      }
      function useLocal() { S.meta.init = true; S.meta.sent = {}; S.ready = true; saveMeta(); mount(); }
      if (!rows.length) useLocal();
      else if (!hasLocal) useRemote();
      else showChoice(rows, function (c) { if (c === 'remote') useRemote(); else useLocal(); });
    }).catch(function () { mount(); });
  }

  window.superamaSync = {
    schedule: schedule,
    info: function () { return { email: S.user ? S.user.email : '', status: S.status }; },
    signOut: function () { if (!sb) return; sb.auth.signOut().finally(function () { try { localStorage.removeItem(LS_META); } catch (e) {} location.reload(); }); },
    pullNow: pull,
    // versions précédentes gardées 30 jours côté serveur (+ copies mises de côté sur cet appareil)
    history: function (k) {
      if (!S.user) return Promise.resolve({ error: 'connecte-toi d’abord' });
      return sb.from('superama_kv_history').select('id,v,device,updated_at,replaced_at').eq('k', k).order('replaced_at', { ascending: false }).limit(20)
        .then(function (r) {
          var list = (r.data || []).map(function (h) { return { at: h.updated_at || h.replaced_at, v: h.v, src: 'en ligne' }; });
          try { JSON.parse(localStorage.getItem('superama-conflits') || '[]').filter(function (c) { return c.k === k && c.v; }).forEach(function (c) { list.push({ at: c.at, v: c.v, src: 'mise de côté sur cet appareil' }); }); } catch (e) {}
          list.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
          return { list: list };
        }).catch(function () { return { error: 'lecture impossible' }; });
    },
    fetchIcs: function (url) {
      if (!S.user) return Promise.resolve({ error: 'connecte-toi d’abord' });
      if (!navigator.onLine) return Promise.resolve({ error: 'pas de réseau' });
      return sb.functions.invoke('superama-notify', { body: { action: 'ics', url: url } }).then(function (r) {
        if (r.error) { return (r.error.context && r.error.context.json ? r.error.context.json() : Promise.resolve({})).then(function (j) { return { error: (j && j.error) || 'lecture impossible' }; }).catch(function () { return { error: 'lecture impossible' }; }); }
        return r.data && r.data.text ? { text: r.data.text } : { error: (r.data && r.data.error) || 'réponse vide' };
      }).catch(function () { return { error: 'lecture impossible' }; });
    },
    // ---------- notifications push
    pushState: function () {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return Promise.resolve('unsupported');
      if (Notification.permission === 'denied') return Promise.resolve('denied');
      return navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) { return sub ? 'on' : 'off'; }).catch(function () { return 'off'; });
    },
    pushEnable: function () {
      if (!S.user) return Promise.resolve('Connecte-toi d’abord à ton compte.');
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return Promise.resolve('Sur iPhone, ouvre Superama depuis son icône sur l’écran d’accueil (pas depuis Safari) pour activer les notifications.');
      var b64 = function (str) { var pad = '='.repeat((4 - str.length % 4) % 4); var raw = atob((str + pad).replace(/-/g, '+').replace(/_/g, '/')); var out = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out; };
      // la demande d'autorisation doit partir tout de suite après le toucher (règle d'iOS)
      return Notification.requestPermission().then(function (perm) {
        if (perm !== 'granted') return 'Notifications refusées. Pour les réactiver : Réglages › Notifications › Superama.';
        return sb.functions.invoke('superama-notify', { body: { action: 'vapid' } }).then(function (r) {
          if (r.error || !r.data || !r.data.publicKey) throw new Error('clé');
          return navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription().then(function (old) { return old || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(r.data.publicKey) }); }); });
        }).then(function (sub) {
          var j = sub.toJSON();
          return sb.from('superama_push').upsert({ endpoint: j.endpoint, user_id: S.user.id, p256dh: j.keys.p256dh, auth: j.keys.auth, device: device });
        }).then(function (r) {
          if (r && r.error) throw r.error;
          return 'Notifications activées ✓';
        });
      }).catch(function () { return 'Activation impossible pour le moment. Réessaie avec du réseau.'; });
    },
    pushTest: function () {
      if (!S.user) return Promise.resolve('Connecte-toi d’abord.');
      return sb.functions.invoke('superama-notify', { body: { action: 'test' } }).then(function (r) {
        if (r.error) return 'Le test n’a pas pu partir.';
        return r.data && r.data.sent ? 'Notification de test envoyée.' : 'Aucun appareil abonné : active d’abord les notifications.';
      }).catch(function () { return 'Le test n’a pas pu partir.'; });
    },
    pushDisable: function () {
      return navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) {
        if (!sub) return 'Notifications déjà désactivées.';
        var ep = sub.endpoint;
        return sub.unsubscribe().then(function () { return sb.from('superama_push').delete().eq('endpoint', ep); }).then(function () { return 'Notifications désactivées sur cet appareil.'; });
      }).catch(function () { return 'Désactivation impossible pour le moment.'; });
    },
    force: function () {
      if (!S.user) return Promise.resolve('Pas connecté : reconnecte-toi pour synchroniser.');
      if (!navigator.onLine) return Promise.resolve('Pas de réseau pour l’instant : tes modifs partiront toutes seules au retour du réseau.');
      // on relance l'écoute en temps réel au cas où elle se serait coupée (métro, veille…)
      try { if (S.channel) { sb.removeChannel(S.channel); S.channel = null; } } catch (e) { S.channel = null; }
      if (S.timer) { clearTimeout(S.timer); S.timer = null; }
      return pull().then(function () { push(); return new Promise(function (res) { setTimeout(res, 1200); }); }).then(function () {
        listen();
        return S.status === 'error' || S.status === 'offline' ? 'La synchro n’a pas abouti, nouvel essai automatique dans quelques secondes.' : 'Synchronisé ✓';
      }).catch(function () { return 'La synchro n’a pas abouti, réessaie dans un instant.'; });
    }
  };
  window.addEventListener('online', function () { pull(); });
  window.addEventListener('offline', function () { setStatus('offline'); });
  // retour dans l'app après une pause : on relit la version en ligne avant tout envoi
  var hiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 20000) S.ready = false;
    pull();
  });

  window.addEventListener('DOMContentLoaded', function () {
    if (!sb) { showLogin('login', 'Connexion impossible pour le moment.'); return; }
    sb.auth.getSession().then(function (r) {
      var ses = r && r.data && r.data.session;
      if (ses && ses.user) { start(ses.user); return; }
      var m = null; try { m = JSON.parse(localStorage.getItem(LS_META) || 'null'); } catch (e) {}
      if (!navigator.onLine && m && m.init) { mount(); setStatus('offline'); return; } // hors connexion : on ouvre quand même tes données locales
      showLogin('login');
    }).catch(function (err) { try { console.error('Superama démarrage', err); } catch (e) {} var m = null; try { m = JSON.parse(localStorage.getItem(LS_META) || 'null'); } catch (e) {} if (m && m.init) mount(); else showLogin('login'); });
  });
})();
