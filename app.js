/* Superama V1 — logique de l'application (reprise de la maquette).
   Aucune donnée personnelle ici : elles sont dans le navigateur (et, plus tard, dans la synchronisation). */

const superHash = (code, salt) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + code)).then((buf) => Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, '0')).join(''));
class Component extends DCLogic {
  gfRefresh(force) {
    const cal = this.state.gfCal;
    if (!cal || !cal.url || !window.superamaSync || !window.SuperamaICS) return;
    if (!force && this.gfCache && this.gfCache.url === cal.url && Date.now() - this.gfCache.at < 30 * 60000) return;
    if (force) this.setState({ toast: 'Actualisation du calendrier…' });
    window.superamaSync.fetchIcs(cal.url).then((r) => {
      if (r.error) { if (force) this.setState({ toast: 'Calendrier : ' + r.error }); return; }
      const d0 = new Date(); d0.setDate(d0.getDate() - 45); const d1 = new Date(); d1.setDate(d1.getDate() + 200);
      const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const events = window.SuperamaICS.parse(r.text, iso(d0), iso(d1));
      this.gfCache = { url: cal.url, at: Date.now(), events: events };
      try { localStorage.setItem('superama-gf-cache', JSON.stringify(this.gfCache)); } catch (e) {}
      this.setState({ gfTick: Date.now(), toast: force ? events.length + ' événements récupérés.' : this.state.toast });
    });
  }
  static KEEP = ['done', 'doneAt', 'inbox', 'extra', 'newProjects', 'edits', 'pedits', 'shifts', 'plan', 'rules', 'shareAmas', 'ans', 'timeFb', 'hidden', 'hess', 'sport', 'prio', 'reviewDone', 'archived', 'deleted', 'archivedProj', 'deletedProj', 'habits', 'habitLog', 'coffre', 'calEvents', 'hideCoffreBoard', 'planHidden', 'fixes', 'notes', 'noteTagSets', 'todayHidden', 'agMode', 'agModeWide', 'appLock', 'snooze', 'urgent', 'snoozeTxt', 'notifPlan', 'gfCal', 'gfOn', 'gfPins', 'offDays', 'shiftsWeek', 'shiftsNext', 'missedPrev', 'missedSeen', 'shareCal'];
  constructor(props) {
    super(props);
    const R_MVTS = [];
    const R_ANCHORS = {};
    const R_UPS = [];
    const init = {
      tab: 'today', amasId: null, projId: null,
      done: {},
      doneAt: {},
      draft: '', archived: {}, deleted: {}, archivedProj: {}, deletedProj: {}, confirmDel: null, confirmDelProj: false,
      habits: [], habitLog: {}, habitEdit: false, habitDraft: '', habitPer: 7, habitSince: '',
      coffre: {
        seq: 0, lastCheck: null, checkSeq: 0, fix9: true,
        accounts: [{ id: 'bnp', name: 'Compte courant', sub: 'Compte courant', liquid: true, anchor: null }, { id: 'tr', name: 'Compte épargne', sub: 'Compte', liquid: true, anchor: null }, { id: 'cash', name: 'Espèces', sub: 'Espèces', liquid: true, anchor: null }],
        envs: [{ id: 'loyer', name: 'Loyer & charges', budget: 0 }, { id: 'courses', name: 'Courses', budget: 0 }, { id: 'transp', name: 'Transports', budget: 0 }, { id: 'abo', name: 'Téléphone & abonnements', budget: 0 }, { id: 'sante', name: 'Santé', budget: 0 }, { id: 'sorties', name: 'Sorties & resto', budget: 0 }, { id: 'mat', name: 'Matériel vidéo/son', budget: 0 }, { id: 'cadeaux', name: 'Cadeaux & fêtes', budget: 0 }, { id: 'voiture', name: 'Voiture', budget: 0 }, { id: 'imprevus', name: 'Imprévus', budget: 0 }, { id: 'plaisirs', name: 'Plaisirs perso', budget: 0 }, { id: 'divers', name: 'Divers', budget: 0 }],
        pots: [{ id: 'vac', name: 'Vacances', target: null, saved: 0 }, { id: 'fonds', name: 'Épargne imprévus', target: null, saved: 0 }],
        mvts: R_MVTS, debts: [],
        ups: R_UPS
      },
      calEvents: [], evForm: null,
      fixes: { 'v1': true, 'f16-big': true, 'f14-semaine': true, 'f13-fitness': true, 'f10-courses': true, 'f11-coffre': true, 'f11-dues': true, 'f12-coffre': true, 'f12-italien': true },
      cfTab: 'home', cfForm: null, ck: null, ckBal: {}, cfMonth: null,
      prio: null, whereF: 'all', relOpen: false, relDrafts: {}, relCopied: null, reviewOpen: false, reviewDone: {}, quickOpen: false,
      inbox: [],
      weekDoneOpen: false, newKind: 'projet', splitOpen: null,
      extra: [], newProjects: [], edits: {}, pedits: {}, sortItem: null, sortAmas: null, newProjName: '', toast: '',
      planningOpen: false, shifts: [null, null, null, null, null, null, null],
      editDay: null, customS: '09:00', customE: '15:00', plan: null, planNeed: false,
      calMode: 'mois', calView: 'moi', monthOff: 0, weekStart: (() => { const n = new Date(); const m = new Date(n.getFullYear(), n.getMonth(), n.getDate() - ((n.getDay() + 6) % 7)); return m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0') + '-' + String(m.getDate()).padStart(2, '0'); })(), selDay: (() => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); })(),
      rules: { travail: true, travailDetail: true, evenements: true, grandes: true }, shareAmas: {}, rulesOpen: false,
      swipeId: null, sheet: null, sheetAmas: null, pre: '', projView: 'liste',
      mailOpen: false, ans: {}, fbOpen: null, timeFb: {}, mailDraft: {},
      hidden: {}, hess: 0, sport: 0,
      wiz: null, wizPreOpen: false, wizPre: '', quickAdd: '',
      pmenu: false, ctxOpen: false, ctxEdit: false, newPerson: '', newLink: '',
      showDone: null, lastWeekOpen: false, logoMenu: false, exportOpen: false, copied: false
    };
    // Sauvegarde stable : à partir de la v8, les données restent d'une version à l'autre.
    this.KEY = 'superama-donnees';
    const OLD_KEYS = [];
    try {
      let raw = window.localStorage.getItem(this.KEY);
      let migrated = false;
      if (!raw) { for (let i = 0; i < OLD_KEYS.length && !raw; i++) { raw = window.localStorage.getItem(OLD_KEYS[i]); if (raw) migrated = true; } }
      if (raw) {
        const saved = JSON.parse(raw);
        // Ce que Claude a déjà intégré à la base (même id, ou même titre) n'est pas dupliqué
        const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
        const baseIds = {}, baseTitles = {}, baseProj = {};
        this.amas().forEach((a) => a.projects.forEach((p) => { baseProj[p.id] = true; baseProj[a.id + '|' + norm(p.name)] = true; p.tasks.forEach((t) => { baseIds[t.id] = true; baseTitles[norm(t.t)] = true; }); }));
        if (saved.extra) saved.extra = saved.extra.filter((x) => !baseIds[x.id] && !baseTitles[norm(((saved.edits || {})[x.id] || {}).t || x.t)]);
        if (saved.newProjects) saved.newProjects = saved.newProjects.filter((np) => !baseProj[np.id] && !baseProj[np.amas + '|' + norm(np.name)]);
        ['done', 'doneAt'].forEach((k) => { if (saved[k]) saved[k] = Object.assign({}, init[k], saved[k]); });
        if (saved.habits) { const ib = {}; init.habits.forEach((h) => { ib[h.id] = h; }); saved.habits = saved.habits.map((h) => Object.assign({}, ib[h.id] || {}, h, { since: h.since || (ib[h.id] || {}).since || '2026-11-30', track: h.track || (ib[h.id] || {}).track || '2026-11-30' })); }
        if (saved.coffre) {
          const c = Object.assign({}, init.coffre, saved.coffre);
          // Nouvelles enveloppes et cagnottes par défaut (v9), sans toucher à celles qui existent
          init.coffre.envs.forEach((e, i) => { if (!c.envs.some((x) => x.id === e.id)) { const at = c.envs.findIndex((x) => x.id === 'divers'); c.envs = at >= 0 ? c.envs.slice(0, at).concat([e], c.envs.slice(at)) : c.envs.concat([e]); } });
          init.coffre.pots.forEach((pt) => { if (!c.pots.some((x) => x.id === pt.id)) c.pots = c.pots.concat([pt]); });
          // Une seule fois : le tabac et le CBD notés dans « Divers » passent dans « Tabac & CBD »
          if (!saved.coffre.fix9) { c.mvts = c.mvts.map((m) => (m.kind === 'out' && m.env === 'divers' && /cbd|clope|tabac|feuille|filtre/i.test(m.label || '') ? Object.assign({}, m, { env: 'tabac' }) : m)); c.fix9 = true; if (c.checkSeq === undefined) c.checkSeq = c.seq || 0; }
          // Une seule fois (18/12) : toutes les « boisson au taf » vont dans « Plaisirs perso », les péages dans « Sorties & resto »
          if (!c.fix1812) { c.mvts = c.mvts.map((m) => (m.kind !== 'out' ? m : (/boisson.*(taf|travail|boulot)/i.test(m.label || '') ? Object.assign({}, m, { env: 'plaisirs' }) : (/p[ée]age/i.test(m.label || '') ? Object.assign({}, m, { env: 'sorties' }) : m)))); c.fix1812 = true; }
          saved.coffre = c;
        }
        Object.keys(saved).forEach((k) => { init[k] = saved[k]; });

        // (les corrections ponctuelles de la maquette ne sont plus nécessaires)
      }
    } catch (e) {}
    this.state = init;
    // Horaires : ceux de la semaine en cours + ceux déjà saisis pour la semaine prochaine.
    // Le dimanche, la semaine prochaine devient la semaine en cours (et ses horaires saisis à l'avance sont repris).
    try {
      const n0 = new Date(), mon = new Date(n0.getFullYear(), n0.getMonth(), n0.getDate() - ((n0.getDay() + 6) % 7) + (n0.getDay() === 0 ? 7 : 0), 12);
      const w0 = mon.getFullYear() + '-' + String(mon.getMonth() + 1).padStart(2, '0') + '-' + String(mon.getDate()).padStart(2, '0');
      const st = this.state;
      if (!st.shiftsWeek) st.shiftsWeek = w0;
      else if (st.shiftsWeek < w0) {
        const nx = st.shiftsNext && st.shiftsNext.week === w0 ? st.shiftsNext.days : null;
        st.shifts = nx ? nx.slice() : [null, null, null, null, null, null, null];
        st.shiftsNext = null; st.shiftsWeek = w0; st.planHidden = false;
      }
    } catch (e) {}
    try { setTimeout(() => { if (window.superamaSync) window.superamaSync.pushState().then((st) => { this.pushSt = st; this.setState({ pushTick: Date.now() }); }); }, 1500); } catch (e) {}
    // calendrier de sa copine : cache local (jamais envoyé en ligne), actualisé à l'ouverture et toutes les 30 min
    try { this.gfCache = JSON.parse(localStorage.getItem('superama-gf-cache') || 'null'); } catch (e) { this.gfCache = null; }
    try {
      setTimeout(() => this.gfRefresh(false), 2500);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) this.gfRefresh(false); });
    } catch (e) {}
    // une question mise en attente réapparaît d'elle-même à l'heure prévue (vérifié chaque minute et au retour dans l'app)
    try {
      const wake = () => { const sn = this.state.snooze || {}; const n = Date.now(); if (Object.values(sn).some((v) => v <= n && v > (this._snoozeSeen || 0))) this.setState({ snoozeTick: n }); this._snoozeSeen = n; };
      setInterval(wake, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
    } catch (e) {}
    try { let rz = null; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => this.setState({ wideTick: window.innerWidth >= 1000 }), 150); }); } catch (e) {}
    // Verrouillage : l'app démarre verrouillée si un code est défini, et se reverrouille après 2 minutes en arrière-plan
    this.state.locked = !!(this.state.appLock && this.state.appLock.hash);
    try {
      let hiddenAt = 0;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) hiddenAt = Date.now();
        else if (hiddenAt && Date.now() - hiddenAt > 120000 && this.state.appLock && this.state.appLock.hash) this.setState({ locked: true, lockInput: '', lockErr: false });
      });
    } catch (e) {}
  }

  componentDidUpdate() {
    const keep = Component.KEEP;
    const out = {};
    keep.forEach((k) => { out[k] = this.state[k]; });
    try { window.localStorage.setItem(this.KEY, JSON.stringify(out)); } catch (e) {}
    if (window.superamaSync) window.superamaSync.schedule();
  }

  amas() {
    // Les Amas, projets et tâches viennent de la sauvegarde restaurée (jamais du code, qui est public).
    let base = null;
    try { base = JSON.parse(window.localStorage.getItem('superama-base') || 'null'); } catch (e) { base = null; }
    if (!base) base = [
      { id: 'perso', name: 'Perso', color: '#1f6fb5', tint: '#e7f1fb', projects: [{ id: 'quot', name: 'Quotidien', ctx: '', people: [], links: [], tasks: [] }] }
    ];
    return JSON.parse(JSON.stringify(base));
  }

  setEdit(id, patch) {
    const ed = Object.assign({}, this.state.edits);
    ed[id] = Object.assign({}, ed[id] || {}, patch);
    this.setState({ edits: ed });
  }

  setPEdit(pid, patch) {
    const pe = Object.assign({}, this.state.pedits);
    pe[pid] = Object.assign({}, pe[pid] || {}, patch);
    this.setState({ pedits: pe });
  }

  renderVals() {
    const s = this.state;
    const accent = s.tab === 'coffre' ? '#1f5fbf' : (this.props.accent ?? '#247A1D');
    const _now = new Date();
    const _iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const TODAY = _iso(_now);
    const habPaused = (h) => !!h.pausedUntil && TODAY <= h.pausedUntil;
    const habActive = (this.state.habits || []).filter((h) => !habPaused(h));
    const _mon = new Date(_now.getFullYear(), _now.getMonth(), _now.getDate() - ((_now.getDay() + 6) % 7));
    const WEEK_START = _iso(_mon);
    const LAST_WEEK = _iso(new Date(_mon.getFullYear(), _mon.getMonth(), _mon.getDate() - 7));
    const _JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    const _MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const TODAY_LONG = _JOURS[_now.getDay()] + ' ' + (_now.getDate() === 1 ? '1er' : _now.getDate()) + ' ' + _MOIS[_now.getMonth()] + ' ' + _now.getFullYear();
    const PRIO_MAX = TODAY >= (((s.calEvents || []).find((e) => e.id === 'big-bephone') || {}).date || '9999') ? 5 : 3;
    const WHERE = [{ k: 'tel', l: 'Téléphone' }, { k: 'ordi', l: 'Ordinateur' }, { k: 'studio', l: 'Studio' }, { k: 'dehors', l: 'Dehors' }, { k: 'partout', l: 'Partout' }];
    const QUICK_MAX = 3;
    const whereName = (k) => { const w = WHERE.find((x) => x.k === k); return w ? w.l : ''; };
    const prioIds = (s.prio && s.prio.date === TODAY) ? s.prio.ids : [];
    const setPrio = (ids) => this.setState({ prio: { date: TODAY, ids: ids } });
    const WD = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const toD = (iso) => new Date(iso + 'T12:00:00');
    const pad = (n) => String(n).padStart(2, '0');
    const isoOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    const fmt = (iso) => { const d = toD(iso); return WD[d.getDay()] + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
    const fmtY = (iso) => fmt(iso) + '/' + toD(iso).getFullYear();
    const fmtLong = (iso) => { const d = toD(iso); const w = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][d.getDay()]; return w.charAt(0).toUpperCase() + w.slice(1) + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; };
    const diff = (iso) => Math.round((toD(iso) - toD(TODAY)) / 86400000);
    const addDays = (iso, n) => { const d = toD(iso); d.setDate(d.getDate() + n); return isoOf(d); };
    const fh = (h) => { const H = Math.floor(h); const m = Math.round((h - H) * 60); return H + 'h' + (m ? pad(m) : ''); };
    const estTxt = (h) => (h === 'NE' ? 'NE' : (h < 1 ? Math.round(h * 60) + ' min' : String(h).replace('.', ',') + ' h'));
    const estNum = (t) => (typeof t.est === 'number' ? t.est : (t.type === 'V' ? 0.25 : 1));
    const parseT = (v) => { const p = String(v || '').split(':'); return parseInt(p[0] || '0', 10) + (parseInt(p[1] || '0', 10) / 60); };
    const pill = (bg, fg) => 'font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 999px; background: ' + bg + '; color: ' + fg;
    const chip = (on, color) => 'min-height: 40px; padding: 8px 12px; border-radius: 999px; font-size: 13px; font-weight: 700; ' + (on ? 'background: ' + (color || accent) + '; color: #ffffff; border: 1.5px solid ' + (color || accent) : 'background: #ffffff; color: #2b2e3d; border: 1.5px solid #c9ccd8');
    const sw = (on) => ({ track: 'width: 48px; height: 28px; flex: none; border-radius: 999px; position: relative; display: block; background: ' + (on ? accent : '#c7cad6'), knob: 'position: absolute; top: 3px; left: ' + (on ? '23px' : '3px') + '; width: 22px; height: 22px; border-radius: 999px; background: #ffffff; display: block; box-shadow: 0 1px 2px rgba(0,0,0,0.2)' });
    const ESTS = [0.25, 0.5, 1, 2, 3, 4, 5, 8, 'NE'];
    const TYPES = {
      T: { label: 'Tâche', bg: '#e6efff', fg: '#1f4f99', bar: '#1f4f99' },
      V: { label: 'Relance', bg: '#fff1e0', fg: '#8a4b00', bar: '#c46a00' },
      S: { label: 'Session', bg: '#efe9fd', fg: '#5a3db3', bar: '#6b4fd0' },
      C: { label: 'Compétence', bg: '#e3f6f4', fg: '#0b6662', bar: '#0d7370' },
      H: { label: 'Habitude', bg: '#e7f6ea', fg: '#22693a', bar: '#2a7a3b' },
      A: { label: 'Attente', bg: '#fde8ee', fg: '#a3184a', bar: '#b3155a' },
      L: { label: 'Liste', bg: '#f0f1f6', fg: '#3b3f52', bar: '#8f93a8' }
    };
    const btnPrimary = 'flex: 1; min-height: 46px; padding: 12px 16px; border: none; border-radius: 12px; background: ' + accent + '; color: #ffffff; font-size: 15px; font-weight: 700';
    const btnSecondary = 'min-height: 46px; padding: 12px 16px; border: 1.5px solid #d3d6e1; border-radius: 12px; background: #ffffff; color: #2b2e3d; font-size: 15px; font-weight: 700';
    const act = (bg) => 'min-height: 52px; border: none; background: ' + bg + '; color: #ffffff; font-size: 12px; font-weight: 800; padding: 6px 2px';
    const toggleDone = (id) => {
      const nowDone = !this.state.done[id];
      const doneAt = Object.assign({}, this.state.doneAt);
      if (nowDone) doneAt[id] = TODAY; else delete doneAt[id];
      this.setState({ done: Object.assign({}, this.state.done, { [id]: nowDone }), doneAt: doneAt, swipeId: null });
    };
    const toggleHabit = (hid, day) => {
      const log = Object.assign({}, this.state.habitLog || {});
      const arr = (log[hid] || []).slice();
      const i = arr.indexOf(day);
      if (i >= 0) arr.splice(i, 1); else arr.push(day);
      log[hid] = arr;
      this.setState({ habitLog: log });
    };
    const logTime = (t, h) => {
      const cur = ((this.state.edits[t.id] || {}).spentLog) || t.spentLog || [];
      const nl = cur.concat([{ date: TODAY, h: h }]);
      this.setEdit(t.id, { spentLog: nl });
      const sp = nl.reduce((acc, x) => acc + x.h, 0);
      if (typeof t.est === 'number' && sp >= t.est) this.setState({ toast: 'Temps prévu atteint pour « ' + t.t + ' ». Tu peux la marquer comme faite, ou continuer à noter ton temps.' });
    };
    const archiveTask = (id, on) => { const a = Object.assign({}, this.state.archived || {}); if (on) a[id] = TODAY; else delete a[id]; this.setState({ archived: a, sheet: null, toast: on ? 'Tâche archivée (retrouve-la dans Archives).' : 'Tâche restaurée.' }); };
    const deleteTask = (id) => { const d = Object.assign({}, this.state.deleted || {}, { [id]: true }); const a = Object.assign({}, this.state.archived || {}); delete a[id]; this.setState({ deleted: d, archived: a, sheet: null, confirmDel: null, toast: 'Tâche supprimée.' }); };
    const archiveProj = (pid, on) => { const a = Object.assign({}, this.state.archivedProj || {}); if (on) a[pid] = TODAY; else delete a[pid]; this.setState({ archivedProj: a, projId: on ? null : this.state.projId, pmenu: false, toast: on ? 'Projet archivé (retrouve-le dans Archives).' : 'Projet restauré.' }); };
    const deleteProj = (pid) => { const d = Object.assign({}, this.state.deletedProj || {}, { [pid]: true }); const a = Object.assign({}, this.state.archivedProj || {}); delete a[pid]; this.setState({ deletedProj: d, archivedProj: a, projId: null, pmenu: false, confirmDelProj: false, toast: 'Projet supprimé.' }); };

    // ---------- Assemblage des données
    const AM = this.amas();
    s.newProjects.forEach((np) => { const a = AM.find((x) => x.id === np.amas); if (a) a.projects.push({ id: np.id, name: np.name, kind: np.kind, ctx: '', people: [], links: [], tasks: [] }); });
    AM.forEach((a) => a.projects.forEach((p) => { const pe = s.pedits[p.id]; if (pe) { ['name', 'ctx', 'people', 'links'].forEach((k) => { if (pe[k] !== undefined) p[k] = pe[k]; }); } }));
    const archProjList = [];
    AM.forEach((a) => { a.projects = a.projects.filter((p) => { if ((s.deletedProj || {})[p.id]) return false; if ((s.archivedProj || {})[p.id]) { archProjList.push({ a: a, p: p }); return false; } return true; }); });
    const raw = [];
    AM.forEach((a) => a.projects.forEach((p) => { p.tasks.forEach((t) => raw.push({ t: t, a: a.id, p: p.id })); p.tasks = []; }));
    s.extra.forEach((x) => raw.push({ t: x, a: x.amas, p: x.proj }));
    const archTaskList = [];
    const names = {};
    raw.forEach((r) => { const e = s.edits[r.t.id] || {}; names[r.t.id] = e.t || r.t.t; });
    const findP = (aid, pid) => { const a = AM.find((x) => x.id === aid); return a ? a.projects.find((x) => x.id === pid) : null; };
    raw.forEach((r) => {
      const e = s.edits[r.t.id] || {};
      const m = Object.assign({}, r.t, { baseDue: r.t.due || '' });
      if ((s.deleted || {})[r.t.id]) return;
      ['t', 'note', 'est', 'shared', 'where', 'toFill', 'multi', 'spentLog', 'dueMode'].forEach((k) => { if (e[k] !== undefined) m[k] = e[k]; });
      if (e.due !== undefined) { m.due = e.due || undefined; m.dueLabel = undefined; }
      m.deps = (r.t.deps || []).concat((e.deps || []).map((id) => ({ id: id, label: names[id] || 'tâche' })));
      let target = findP(e.amas || r.a, e.proj || r.p);
      if (!target) target = findP(r.a, r.p);
      if ((s.archived || {})[r.t.id]) { if (target) archTaskList.push({ t: m, p: target }); return; }
      if (m.dueMode === 'after' && m.due) { m.afterIso = m.due; m.deps = m.deps.concat([{ date: m.due, label: 'après le ' + fmt(m.due), after: true }]); }
      if (target) target.tasks.push(m);
    });
    const shiftsSet = s.shifts.some((x) => !!x);
    const byIdRaw = {};
    AM.forEach((a) => a.projects.forEach((p) => p.tasks.forEach((t) => { byIdRaw[t.id] = t; })));
    const isQuick = (t) => t.type === 'V' || t.type === 'A' || (typeof t.est === 'number' && t.est <= 0.25);
    const bar = (pct, color) => 'display: block; height: 100%; width: ' + Math.max(Math.min(pct, 100), 2) + '%; border-radius: 999px; background: ' + color;
    const spentOf = (t) => (t.spentLog || []).reduce((acc, x) => acc + x.h, 0);
    const sessOf = (t) => { if (!t.multi || typeof t.est !== 'number') return null; const sp = spentOf(t); return { spent: sp, rest: Math.max(0, t.est - sp), est: t.est }; };
    const hTxt = (h) => (h === 0 ? '0 h' : h < 1 ? Math.round(h * 60) + ' min' : String(Math.round(h * 100) / 100).replace('.', ',') + ' h');

    const deco = (t, a, p) => {
      const done = !!s.done[t.id] || (t.id === 'q-plan' && shiftsSet);
      const unmet = (t.deps || []).filter((d) => (d.id ? !s.done[d.id] : d.date >= TODAY));
      const blocked = unmet.length > 0 && !done;
      const blockedOther = unmet.filter((d) => !d.after).length > 0 && !done;
      const ty = TYPES[t.type];
      const isShared = !!t.shared;
      return Object.assign({}, t, {
        amasId: a.id, projId: p.id, projName: p.name, isDone: done, blocked: blocked, doneAt: s.doneAt[t.id] || (done ? TODAY : ''),
        depsText: unmet.map((d) => d.label).join(' + '),
        blockedOther: blockedOther,
        isLate: !done && !!t.due && t.dueMode !== 'after' && t.due < TODAY,
        dueStyle: (!done && !!t.due && t.dueMode !== 'after' && t.due < TODAY) ? 'font-size: 12px; font-weight: 800; color: #ffffff; background: #c0263f; border-radius: 999px; padding: 2px 8px' : 'font-size: 12px; font-weight: 600; color: #4a4e63',
        cardStyle: 'display: flex; flex-direction: column; background: ' + ((!done && !!t.due && t.dueMode !== 'after' && t.due < TODAY) ? '#fff5f6' : '#ffffff') + '; border-radius: 14px; border: 1px solid ' + ((!done && !!t.due && t.dueMode !== 'after' && t.due < TODAY) ? '#f1b8c2; border-left: 5px solid #c0263f' : '#e4e6ee') + '; overflow: hidden',
        latePrefix: (!done && !!t.due && t.dueMode !== 'after' && t.due < TODAY) ? 'En retard · ' : '',
        hasDue: !!t.due, dueLabel: t.dueLabel || (t.due ? (t.dueMode === 'after' ? 'après le ' + fmt(t.due) : (t.dueMode === 'on' ? 'le ' + fmt(t.due) : (t.dueMode === 'before' ? 'avant le ' + fmt(t.due) : fmt(t.due)))) : ''),
        hasEst: t.est !== undefined && t.est !== null, estLabel: t.est === 'NE' ? 'durée NE' : (t.est !== undefined ? '≈ ' + estTxt(t.est) : ''),
        hasWho: !!t.who, hasNote: !!t.note, isShared: isShared,
        typeLabel: ty.label, typeStyle: pill(ty.bg, ty.fg),
        amasName: a.name, amasStyle: pill(a.tint, a.color), amasColor: a.color, amasTint: a.tint,
        titleStyle: 'font-size: 15px; font-weight: 600; line-height: 1.3; ' + (done ? 'color: #767a8f; text-decoration: line-through' : (blocked ? 'color: #5f6377' : 'color: #1d1d2b')),
        circleStyle: 'width: 26px; height: 26px; border-radius: 999px; display: flex; align-items: center; justify-content: center; ' + (done ? 'background: #1c6316; border: 2px solid #1c6316' : 'background: #ffffff; border: 2px solid ' + (blocked ? '#c7cad6' : '#8f93a8')),
        toggleLabel: done ? 'Marquer comme non fait : ' + t.t : 'Marquer comme fait : ' + t.t,
        moreLabel: 'Actions pour : ' + t.t,
        actionsOpen: s.swipeId === t.id,
        shareLabel: isShared ? 'Ne plus partager' : 'Partager',
        isPrio: prioIds.indexOf(t.id) >= 0, toFill: !!t.toFill && !done, hasWhere: !!t.where, whereLabel: whereName(t.where),
        hasSess: !!sessOf(t) && !done, sessLabel: sessOf(t) ? hTxt(sessOf(t).spent) + ' passées / ' + hTxt(sessOf(t).est) : '',
        hasTags: (prioIds.indexOf(t.id) >= 0) || (!!t.toFill && !done) || !!t.where || (!!sessOf(t) && !done),
        prioLabel: prioIds.indexOf(t.id) >= 0 ? 'Retirer priorité' : 'Priorité',
        togglePrio: () => {
          const cur = (this.state.prio && this.state.prio.date === TODAY) ? this.state.prio.ids : [];
          if (cur.indexOf(t.id) >= 0) { setPrio(cur.filter((x) => x !== t.id)); this.setState({ swipeId: null }); return; }
          const quick = isQuick(t);
          const nMain = cur.filter((x) => byIdRaw[x] && !isQuick(byIdRaw[x])).length;
          const nQuick = cur.length - nMain;
          if (!quick && nMain >= PRIO_MAX) { this.setState({ swipeId: null, toast: 'Tu as déjà ' + PRIO_MAX + ' priorités principales aujourd’hui : retire-en une d’abord.' }); return; }
          if (quick && nQuick >= QUICK_MAX) { this.setState({ swipeId: null, toast: 'Tu as déjà ' + QUICK_MAX + ' priorités rapides aujourd’hui.' }); return; }
          setPrio(cur.concat([t.id])); this.setState({ swipeId: null, toast: quick ? 'Ajoutée en priorité rapide (ne compte pas dans tes ' + PRIO_MAX + ').' : 'Ajoutée à tes priorités du jour.' });
        },
        toggle: () => toggleDone(t.id),
        pd: (e) => { this._sx = e.clientX; this._sid = t.id; },
        pu: (e) => {
          if (this._sid !== t.id) return;
          const dx = e.clientX - this._sx;
          if (dx < -40) this.setState({ swipeId: t.id });
          else if (dx > 40 && this.state.swipeId === t.id) this.setState({ swipeId: null });
        },
        more: () => this.setState({ swipeId: this.state.swipeId === t.id ? null : t.id }),
        openSheet: () => this.setState({ sheet: t.id, swipeId: null, sheetAmas: null, pre: '' }),
        report: () => { const base = t.due && t.due > TODAY ? t.due : TODAY; this.setEdit(t.id, { due: addDays(base, 1) }); this.setState({ swipeId: null, toast: 'Reportée au ' + fmt(addDays(base, 1)) + ' : « ' + t.t + ' »' }); },
        toggleShare: () => { this.setEdit(t.id, { shared: !isShared }); this.setState({ swipeId: null }); }
      });
    };

    const all = [];
    AM.forEach((a) => a.projects.forEach((p) => p.tasks.forEach((t) => all.push(deco(t, a, p)))));
    const byId = {}; all.forEach((t) => { byId[t.id] = t; });
    const countable = (t) => t.type !== 'C' && t.type !== 'H' && t.type !== 'L';

    // ---------- Aujourd'hui
    const wf = (t) => s.whereF === 'all' || t.where === s.whereF || t.where === 'partout';
    const upcoming = all.filter((t) => t.due && t.dueMode !== 'after' && !t.isDone && t.due >= TODAY && diff(t.due) <= 7 && wf(t)).sort((x, y) => (x.due < y.due ? -1 : 1));
    const whereFilters = [{ k: 'all', l: 'Tout' }].concat(WHERE.filter((w) => w.k !== 'partout')).map((w) => ({ l: w.l, style: 'flex: none; min-height: 38px; padding: 6px 12px; border-radius: 999px; font-size: 13px; font-weight: 700; ' + (s.whereF === w.k ? 'background: #1d1d2b; color: #ffffff; border: 1.5px solid #1d1d2b' : 'background: #ffffff; color: #2b2e3d; border: 1.5px solid #c9ccd8'), pick: () => this.setState({ whereF: w.k }) }));
    const prioTasks = prioIds.map((id) => byId[id]).filter((t) => !!t);
    const prioPool = all.filter((t) => !t.isDone && !t.blocked && (t.type === 'T' || t.type === 'S' || t.type === 'V' || t.type === 'A')).sort((x, y) => { const dx = x.due || '9999', dy = y.due || '9999'; return dx < dy ? -1 : (dx > dy ? 1 : 0); });
    const prioSugg = prioPool.filter((t) => !isQuick(t)).slice(0, PRIO_MAX).concat(prioPool.filter((t) => isQuick(t)).slice(0, 2)).map((t) => Object.assign({}, t, { quickTag: isQuick(t) ? ' (rapide)' : '' }));
    const prioMainCount = prioTasks.filter((t) => !isQuick(t)).length;
    const prioQuickCount = prioTasks.length - prioMainCount;
    const relances = all.filter((t) => (t.type === 'V' || t.type === 'A') && !t.isDone);
    const blockedCount = all.filter((t) => t.blocked).length;
    const unplannedCount = all.filter((t) => !t.due && !t.isDone && !t.blocked && (t.type === 'T' || t.type === 'S')).length;
    const doneWeek = all.filter((t) => t.isDone && t.doneAt >= WEEK_START);
    const doneLastWeek = all.filter((t) => t.isDone && t.doneAt >= LAST_WEEK && t.doneAt < WEEK_START);
    const groupDone = (list) => {
      const gs = [];
      list.forEach((t) => {
        const key = t.amasId + '/' + t.projId;
        let g = gs.find((x) => x.key === key);
        if (!g) { g = { key: key, title: t.amasName.toUpperCase() + ' › ' + t.projName, headStyle: 'font-size: 12px; font-weight: 800; color: ' + t.amasColor, items: [] }; gs.push(g); }
        g.items.push({ t: t.t });
      });
      return gs;
    };
    const weekGroups = groupDone(doneWeek.filter((t) => t.id !== 'q-plan' || s.done['q-plan']));
    const lastWeekGroups = [];
    doneLastWeek.forEach((t) => {
      const key = t.amasId + '/' + t.projId;
      let g = lastWeekGroups.find((x) => x.key === key);
      if (!g) { g = { key: key, title: t.amasName.toUpperCase() + ' › ' + t.projName, headStyle: 'font-size: 12px; font-weight: 800; color: ' + t.amasColor, items: [] }; lastWeekGroups.push(g); }
      g.items.push({ t: t.t });
    });

    const WEEK0 = _now.getDay() === 0 ? addDays(WEEK_START, 7) : WEEK_START;
    const shiftText = (sh) => (sh.repos ? 'Repos' : fh(sh.s) + '–' + fh(sh.e));
    const freeText = (sh) => {
      if (sh.repos) return 'Journée libre';
      if (sh.s <= 9) return 'Libre après ' + fh(sh.e);
      if (sh.e >= 21) return 'Libre avant ' + fh(sh.s);
      return 'Libre avant ' + fh(sh.s) + ' et après ' + fh(sh.e);
    };
    // saisie pour cette semaine ou pour la semaine prochaine
    const forNext = s.shiftsTarget === 'next';
    const NEXT0 = addDays(WEEK0, 7);
    const nextDays = (s.shiftsNext && s.shiftsNext.week === NEXT0) ? s.shiftsNext.days : [null, null, null, null, null, null, null];
    const shiftsEdit = forNext ? nextDays : s.shifts;
    const setShift = (i, val) => {
      if (this.state.shiftsTarget === 'next') {
        const cur0 = (this.state.shiftsNext && this.state.shiftsNext.week === NEXT0) ? this.state.shiftsNext.days.slice() : [null, null, null, null, null, null, null];
        cur0[i] = val;
        this.setState({ shiftsNext: { week: NEXT0, days: cur0 }, editDay: i < 6 ? i + 1 : null });
        return;
      }
      const next = this.state.shifts.slice();
      next[i] = val;
      this.setState({ shifts: next, shiftsWeek: WEEK0, editDay: i < 6 ? i + 1 : null, planNeed: false });
    };
    const days = shiftsEdit.map((sh, i) => ({
      label: fmt(addDays(forNext ? NEXT0 : WEEK0, i)),
      shiftLabel: sh ? shiftText(sh) : 'Non saisi',
      free: sh ? freeText(sh) : '—',
      style: 'display: flex; align-items: center; gap: 10px; width: 100%; min-height: 46px; padding: 10px 12px; border-radius: 12px; font-size: 14px; color: #1d1d2b; ' + (s.editDay === i ? 'background: #ffffff; border: 2px solid ' + accent : (sh ? 'background: #f1f7ef; border: 1.5px solid #b9d8b3' : 'background: #fafbfd; border: 1.5px solid #e1e3ec')),
      edit: () => this.setState({ editDay: this.state.editDay === i ? null : i })
    }));
    const PRESETS = [{ repos: true }, { s: 7, e: 14 }, { s: 7, e: 12 }, { s: 9, e: 16 }, { s: 10, e: 15 }, { s: 10.5, e: 16.5 }, { s: 16, e: 22 }];
    const cur = s.editDay !== null ? shiftsEdit[s.editDay] : null;
    const presets = PRESETS.map((p) => {
      const on = !!cur && ((p.repos && cur.repos) || (!p.repos && !cur.repos && cur.s === p.s && cur.e === p.e));
      return { label: shiftText(p), style: chip(on).replace('min-height: 40px', 'min-height: 44px'), pick: () => setShift(this.state.editDay, p) };
    });

    // Proposition de semaine (calculée une fois, puis modifiable). Une entrée = id de tâche, ou « id#heures#jour » pour un bloc de temps d'une tâche faite en plusieurs fois.
    const entry = (pid) => {
      const parts = String(pid).split('#');
      const t = byId[parts[0]];
      if (!t) return null;
      const isBlock = parts.length > 1;
      const h = isBlock ? parseFloat(parts[1]) : estNum(t);
      return { pid: pid, t: t, k: isBlock ? 1 : 0, h: h, title: t.t + (isBlock ? ' · bloc partiel' : '') };
    };
    // « Ajouter au planning en urgence » : place la tâche aujourd'hui ou demain, en la retirant du jour où elle était (pas de doublon)
    const planDayOf = (id) => {
      if (s.plan && (s.plan.week || WEEK0) === WEEK0) for (let i = 0; i < 7; i++) if ((s.plan.days[i] || []).some((pid) => String(pid).split('#')[0] === id)) return addDays(WEEK0, i);
      const u = Object.keys(s.urgent || {}).find((d) => (s.urgent[d] || []).indexOf(id) >= 0);
      return u || null;
    };
    const urgentTo = (id, iso, h) => {
      const st = this.state, idx = diff(iso) - diff(WEEK0);
      const urg = {};
      Object.entries(st.urgent || {}).forEach(([d, ids]) => { if (d >= TODAY) { const left = ids.filter((x) => x !== id); if (left.length) urg[d] = left; } });
      const patch = {};
      if (st.plan && (st.plan.week || WEEK0) === WEEK0 && idx >= 0 && idx < 7) {
        const p = JSON.parse(JSON.stringify(st.plan));
        const mine = (pid) => String(pid).split('#')[0] === id;
        let pid = null;
        p.days.forEach((d, i) => { if (pid === null && i !== idx) { const f = d.find(mine); if (f !== undefined) pid = f; } });
        if (pid === null) { const f = (p.over || []).find(mine); if (f !== undefined) pid = f; }
        const already = (p.days[idx] || []).some(mine);
        if (pid !== null) { p.days = p.days.map((d) => d.filter((x) => x !== pid)); p.over = (p.over || []).filter((x) => x !== pid); }
        let npid = pid !== null ? pid : id;
        if (h) npid = id + '#' + h + '#u' + idx + '-' + Date.now(); // tâche en plusieurs fois : bloc de la durée choisie
        if (h && already) p.days[idx] = p.days[idx].filter((x) => !mine(x)); // déjà prévue ce jour-là : on remplace par la durée choisie
        if (!already || pid !== null || h) p.days[idx].push(npid);
        patch.plan = p;
      } else {
        urg[iso] = (urg[iso] || []).concat([id]);
      }
      patch.urgent = urg;
      patch.toast = 'Ajoutée au planning ' + (iso === TODAY ? 'd’aujourd’hui' : 'de demain') + '.';
      this.setState(patch);
    };
    // Tâches prévues un jour déjà passé et ni faites ni avancées ce jour-là (temps passé = rien)
    const missedOf = (p, upto) => {
      const out = [];
      if (!p || !p.days) return out;
      const w = p.week || WEEK0;
      for (let i = 0; i < Math.min(upto, 7); i++) {
        const d = addDays(w, i);
        (p.days[i] || []).forEach((pid) => {
          const id = String(pid).split('#')[0], t = byId[id];
          if (!t || t.isDone) return;
          const worked = (t.spentLog || []).some((x) => x.date === d && x.h > 0);
          if (!worked) out.push({ id: id, pid: String(pid), day: d });
        });
      }
      return out;
    };
    const buildPlan = () => {
      const caps = this.state.shifts.map((sh, i) => ((this.state.offDays || {})[addDays(WEEK0, i)] ? 0 : (!sh ? 0 : (sh.repos ? 6 : 3))));
      const used = caps.map(() => 0);
      const daysIds = caps.map(() => []);
      const fixed = {};
      const inWeek = (iso) => iso >= WEEK0 && iso <= addDays(WEEK0, 6);
      const dayOf = (iso) => diff(iso) - diff(WEEK0);
      all.filter((t) => t.fixed && !t.isDone && t.due && inWeek(t.due)).forEach((t) => { daysIds[dayOf(t.due)].push(t.id); fixed[t.id] = true; });
      // « À cette date » : placée le jour même et comptée dans le temps disponible
      all.filter((t) => !t.fixed && !t.isDone && t.dueMode === 'on' && t.due && inWeek(t.due)).forEach((t) => { const i = dayOf(t.due); daysIds[i].push(t.id); used[i] += estNum(t); });
      const ord = { V: 0, A: 0, T: 1, S: 2 };
      const cands = all.filter((t) => !t.isDone && !t.fixed && t.dueMode !== 'on' && (!t.blocked || (t.afterIso && !t.blockedOther)) && (t.type === 'T' || t.type === 'S' || t.type === 'V'))
        .sort((x, y) => { const dx = (x.dueMode !== 'after' && x.due) || '9999', dy = (y.dueMode !== 'after' && y.due) || '9999'; if (dx !== dy) return dx < dy ? -1 : 1; return ord[x.type] - ord[y.type]; });
      // FEYS : au moins 2 h réservées dans la semaine → ses tâches passent en premier jusqu'à 2 h
      let fH = 0;
      const feysFirst = [];
      cands.forEach((t) => { if (t.amasId === 'feys' && fH < 2) { feysFirst.push(t); const si0 = sessOf(t); fH += si0 ? si0.rest : estNum(t); } });
      const ordered = feysFirst.concat(cands.filter((t) => feysFirst.indexOf(t) < 0));
      const over = [];
      const startDay = Math.max(0, dayOf(TODAY));
      ordered.forEach((t) => {
        const first = t.afterIso ? Math.max(startDay, dayOf(t.afterIso) + 1) : startDay;
        if (first > 6) return;
        const lim = t.due && t.dueMode !== 'after' && t.due >= WEEK0 && t.due <= addDays(WEEK0, 6) ? Math.max(first, dayOf(t.due)) : 6; // en retard : le plus tôt possible
        const si = sessOf(t);
        if (si) {
          // Tâche en plusieurs fois : on planifie seulement le temps restant, en blocs qui remplissent les créneaux libres
          let rest = si.rest;
          for (let i = first; i <= Math.min(6, lim) && rest > 0; i++) {
            const free = caps[i] - used[i];
            if (free >= 0.5) { const h = Math.min(rest, free); daysIds[i].push(t.id + '#' + h + '#' + i); used[i] += h; rest -= h; }
          }
          if (rest > 0) over.push(t.id + '#' + rest + '#o');
          return;
        }
        const h = estNum(t);
        let placed = false;
        for (let i = first; i <= Math.min(6, lim); i++) { if (caps[i] - used[i] >= h) { daysIds[i].push(t.id); used[i] += h; placed = true; break; } }
        if (!placed) over.push(t.id);
      });
      return { days: daysIds, over: over, fixed: fixed, confirmed: {}, week: WEEK0 };
    };
    const plan = s.plan;
    const capOf = (sh, i) => ((i !== undefined && (s.offDays || {})[addDays(WEEK0, i)]) ? 0 : (!sh ? 0 : (sh.repos ? 6 : 3)));
    const toggleOff = (i) => {
      const iso = addDays(WEEK0, i), od = Object.assign({}, this.state.offDays || {});
      const turningOn = !od[iso];
      if (turningOn) od[iso] = true; else delete od[iso];
      Object.keys(od).forEach((d) => { if (d < addDays(TODAY, -14)) delete od[d]; });
      const patch = { offDays: od };
      if (turningOn && this.state.plan && (this.state.plan.week || WEEK0) === WEEK0) {
        const p = JSON.parse(JSON.stringify(this.state.plan));
        const moving = (p.days[i] || []).filter((pid) => !p.fixed[pid]);
        p.days[i] = (p.days[i] || []).filter((pid) => p.fixed[pid]);
        p.over = moving.concat(p.over || []);
        patch.plan = p;
        patch.toast = 'Journée off' + (moving.length ? ' : ' + moving.length + ' tâche' + (moving.length > 1 ? 's' : '') + ' mise' + (moving.length > 1 ? 's' : '') + ' de côté (« À repousser »).' : '.');
      } else patch.toast = turningOn ? 'Journée off : aucune tâche ne sera proposée ce jour-là.' : 'Journée de nouveau disponible.';
      this.setState(patch);
    };
    // durée d'un bloc d'une tâche faite en plusieurs fois
    const setBlockH = (pid, h) => {
      const parts = String(pid).split('#');
      const npid = parts[0] + '#' + h + '#' + (parts[2] || 'b' + Date.now());
      const p = JSON.parse(JSON.stringify(this.state.plan));
      p.days = p.days.map((d) => d.map((x) => (x === pid ? npid : x)));
      p.over = (p.over || []).map((x) => (x === pid ? npid : x));
      if (p.confirmed && p.confirmed[pid]) { p.confirmed[npid] = true; delete p.confirmed[pid]; }
      this.setState({ plan: p, durOpen: null });
    };
    const DUR_CHOICES = [0.5, 1, 1.5, 2, 3, 4];
    const toggleConfirm = (id) => {
      const p = JSON.parse(JSON.stringify(this.state.plan));
      p.confirmed = p.confirmed || {};
      p.confirmed[id] = !p.confirmed[id];
      this.setState({ plan: p });
    };
    const movePlan = (id, to) => {
      const p = JSON.parse(JSON.stringify(this.state.plan));
      p.days = p.days.map((d) => d.filter((x) => x !== id));
      p.over = p.over.filter((x) => x !== id);
      if (to === -1) p.over.unshift(id); else p.days[to].push(id);
      this.setState({ plan: p });
    };
    const isFixed = (e) => !!(plan && plan.fixed[e.pid]);
    const isConf = (e) => !!(plan && plan.confirmed && plan.confirmed[e.pid]);
    let planDays = [], overflowShown = [], overflowCount = 0;
    let feysWeekH = 0, overloadDays = 0;
    if (plan) {
      planDays = plan.days.map((ids, i) => {
        const sh = s.shifts[i];
        const off = !!(s.offDays || {})[addDays(WEEK0, i)];
        const cap = off ? 0 : (!sh ? 0 : (sh.repos ? 6 : 3));
        const items = ids.map(entry).filter((e) => !!e && !e.t.isDone);
        const usedH = items.filter((e) => !isFixed(e)).reduce((acc, e) => acc + e.h, 0);
        const confH = items.filter((e) => !isFixed(e) && isConf(e)).reduce((acc, e) => acc + e.h, 0);
        let conflict = '';
        items.forEach((e) => { if (isFixed(e) && sh && !sh.repos && sh.e >= 19) conflict = 'Attention : tu travailles le soir ce jour-là.'; });
        const iso = addDays(WEEK0, i);
        const nb = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
        items.forEach((e) => { if (!isFixed(e) && e.t.amasId === 'feys') feysWeekH += e.h; });
        if (usedH > cap + 0.01) overloadDays++;
        return {
          label: fmt(iso),
          shiftLabel: sh ? (sh.repos ? 'Repos' : 'Travail ' + shiftText(sh) + ' · ' + freeText(sh)) : 'Planning non saisi',
          capLabel: sh ? nb(usedH) + ' h / ' + cap + ' h · ' + nb(confH) + ' h confirmées · reste ' + nb(Math.max(0, cap - confH)) + ' h' : '—',
          capStyle: 'font-size: 12px; font-weight: 700; color: ' + (usedH > cap ? '#a3184a' : '#4a4e63'),
          hasConflict: !!conflict, conflict: conflict, empty: items.length === 0 && !off,
          hasOverload: usedH > cap + 0.01, overloadTxt: '⚠️ Journée chargée : ' + nb(usedH) + ' h de tâches pour ' + nb(cap) + ' h disponibles' + (cap === 0 ? ' (jour sans temps libre prévu)' : '') + '. Déplace ou raccourcis un bloc.',
          isOff: off, offStyle: chip(off).replace('min-height: 40px', 'min-height: 34px'), offLabel: off ? 'Journée off ✓' : 'Journée off', toggleOff: () => toggleOff(i),
          items: items.map((e) => ({
            est: isFixed(e) ? 'fixe' : (e.k ? estTxt(e.h) : estTxt(typeof e.t.est === 'number' || e.t.est === 'NE' ? e.t.est : estNum(e.t))),
            t: e.title, movable: !isFixed(e),
            confirmed: isConf(e),
            confirmLabel: isConf(e) ? 'Annuler ✓' : 'Confirmer',
            confirmAria: (isConf(e) ? 'Annuler la confirmation : ' : 'Confirmer ce jour pour : ') + e.title,
            confirmStyle: 'min-height: 36px; padding: 4px 10px; flex: none; border-radius: 8px; font-size: 12px; font-weight: 800; ' + (isConf(e) ? 'border: 1.5px solid #8fc489; background: #ffffff; color: #124a0e' : 'border: none; background: #1c6316; color: #ffffff'),
            boxStyle: 'display: flex; flex-direction: column; gap: 6px; border-radius: 10px; padding: 8px 8px 8px 10px; ' + (isConf(e) ? 'background: #d8eed4; border: 1.5px solid #8fc489' : (isFixed(e) ? 'background: #efebfd; border: 1.5px solid #d4c9f7' : 'background: #ffffff; border: 1.5px solid #e4e6ee')),
            toggleConfirm: () => toggleConfirm(e.pid),
            isBlock: !!e.k && !isFixed(e), durOpen: s.durOpen === e.pid,
            durBtnLabel: 'Durée : ' + hTxt(e.h) + ' ✎', durToggle: () => this.setState({ durOpen: this.state.durOpen === e.pid ? null : e.pid }),
            durChips: DUR_CHOICES.map((h) => ({ l: hTxt(h), style: chip(Math.abs(h - e.h) < 0.01).replace('min-height: 40px', 'min-height: 36px'), pick: () => setBlockH(e.pid, h) })),
            prevLabel: 'Avancer d’un jour : ' + e.title, nextLabel: 'Décaler d’un jour : ' + e.title, deferLabel: 'Repousser à plus tard : ' + e.title,
            prev: () => movePlan(e.pid, Math.max(0, i - 1)), next: () => movePlan(e.pid, Math.min(6, i + 1)), defer: () => movePlan(e.pid, -1)
          }))
        };
      });
      const overE = plan.over.map(entry).filter((e) => !!e && !e.t.isDone);
      overflowCount = overE.length;
      overflowShown = overE.slice(0, s.overAll ? 999 : 6).map((e) => ({
        est: e.k ? estTxt(e.h) : estTxt(typeof e.t.est === 'number' || e.t.est === 'NE' ? e.t.est : estNum(e.t)), t: e.title,
        thisWeek: () => {
          let target = 0;
          for (let i = 0; i < 7; i++) {
            const capI = capOf(this.state.shifts[i], i);
            const usedI = this.state.plan.days[i].map(entry).filter((x) => !!x && !this.state.plan.fixed[x.pid]).reduce((acc, x) => acc + x.h, 0);
            if (capI - usedI >= e.h) { target = i; break; }
          }
          movePlan(e.pid, target);
          this.setState({ toast: 'Remise le ' + fmt(addDays(WEEK0, target)) + ' : « ' + e.title + ' »' });
        },
        dayBtns: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ l: ['L', 'M', 'M', 'J', 'V', 'S', 'D'][i], aria: 'Placer le ' + fmt(addDays(WEEK0, i)) + ' : ' + e.title, pick: () => movePlan(e.pid, i) }))
      }));
    }

    // Toutes les autres tâches (ni proposées ni à repousser) : pour les ajouter à la main dans la semaine
    let otherGroups = [], otherCount = 0;
    if (plan && s.othersOpen) {
      const inPlan = {}; plan.days.forEach((d) => d.forEach((pid) => { inPlan[String(pid).split('#')[0]] = true; })); plan.over.forEach((pid) => { inPlan[String(pid).split('#')[0]] = true; });
      const q = (s.othersSearch || '').toLowerCase();
      const others = all.filter((t) => !t.isDone && !inPlan[t.id] && countable(t) && ['T', 'S', 'V', 'A'].indexOf(t.type) >= 0 && (!q || t.t.toLowerCase().indexOf(q) >= 0 || (t.projName || '').toLowerCase().indexOf(q) >= 0));
      otherCount = others.length;
      otherGroups = AM.map((a) => ({ name: a.name.toUpperCase(), dotStyle: 'width: 10px; height: 10px; border-radius: 999px; display: block; flex: none; background: ' + a.color, items: others.filter((t) => t.amasId === a.id).sort((x, y) => ((x.due || '9999') < (y.due || '9999') ? -1 : 1)).map((t) => ({
        t: t.t, meta: [t.projName, t.estLabel, t.blocked ? 'bloquée' : '', t.due ? (t.dueMode === 'after' ? 'après le ' : 'avant le ') + fmt(t.due) : ''].filter((x) => !!x).join(' · '),
        dayBtns: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ l: ['L', 'M', 'M', 'J', 'V', 'S', 'D'][i], aria: 'Placer le ' + fmt(addDays(WEEK0, i)) + ' : ' + t.t, pick: () => { movePlan(sessOf(t) ? t.id + '#1#a' + Date.now() : t.id, i); this.setState({ toast: 'Ajoutée le ' + fmt(addDays(WEEK0, i)) + ' : « ' + t.t + ' »' }); } }))
      })) })).filter((g) => g.items.length > 0);
    } else if (plan) {
      const inPlan = {}; plan.days.forEach((d) => d.forEach((pid) => { inPlan[String(pid).split('#')[0]] = true; })); plan.over.forEach((pid) => { inPlan[String(pid).split('#')[0]] = true; });
      otherCount = all.filter((t) => !t.isDone && !inPlan[t.id] && countable(t) && ['T', 'S', 'V', 'A'].indexOf(t.type) >= 0).length;
    }

    // Prévu aujourd'hui : tâches datées d'aujourd'hui + proposition de semaine pour aujourd'hui
    const todayIdx = diff(TODAY) - diff(WEEK0);
    const prevuIdsArr = all.filter((t) => t.due === TODAY && !t.isDone).map((t) => t.id);
    if (plan && todayIdx >= 0 && todayIdx < 7) plan.days[todayIdx].forEach((pid) => { const id = String(pid).split('#')[0]; if (prevuIdsArr.indexOf(id) < 0) prevuIdsArr.push(id); });
    ((s.urgent || {})[TODAY] || []).forEach((id) => { if (prevuIdsArr.indexOf(id) < 0) prevuIdsArr.push(id); });
    const prevu = prevuIdsArr.map((id) => byId[id]).filter((t) => !!t && !t.isDone && wf(t));

    // Suggestions de relance (à réécrire soi-même)
    const relGroupsMap = {};
    relances.forEach((t) => {
      (t.who || 'Sans destinataire').split(/ et |, /).forEach((p) => {
        const person = p.trim().replace(/^./, (c) => c.toUpperCase());
        if (!relGroupsMap[person]) relGroupsMap[person] = [];
        relGroupsMap[person].push(t);
      });
    });
    const relGroups = Object.keys(relGroupsMap).map((person) => {
      const items = relGroupsMap[person];
      const def = 'Salut ! Petit point de mon côté sur ce que j’attends de toi :\n' + items.map((t) => '- ' + t.t).join('\n') + '\nTu me dis où tu en es quand tu peux ? Merci !';
      const text = (s.relDrafts || {})[person] !== undefined ? s.relDrafts[person] : def;
      return {
        person: person, count: items.length, subjects: items.map((t) => ({ t: t.t })), text: text, aria: 'Message de relance pour ' + person,
        onText: (e) => this.setState({ relDrafts: Object.assign({}, this.state.relDrafts, { [person]: e.target.value }) }),
        copyLabel: s.relCopied === person ? 'Copié !' : 'Copier le message',
        copy: () => { try { navigator.clipboard.writeText(text).then(() => this.setState({ relCopied: person }), () => {}); } catch (e) {} }
      };
    });

    // ---------- Boîte aux lettres
    const ans = s.ans;
    const qOpt = (l, fn, on) => ({ l: l, style: chip(!!on), pick: fn });
    const setAns = (k) => this.setState({ ans: Object.assign({}, this.state.ans, { [k]: true }) });
    // « Rappeler dans 1 h / 4 h » : la question quitte la boîte aux lettres et revient à l'heure dite
    const NOW_MS = Date.now();
    const snoozed = (k) => ((s.snooze || {})[k] || 0) > NOW_MS;
    const snooze = (k, h, txt) => {
      const until = Date.now() + h * 3600000, keep = {};
      Object.entries(this.state.snooze || {}).forEach(([kk, v]) => { if (v > Date.now()) keep[kk] = v; });
      keep[k] = until;
      const txts = {}; Object.keys(keep).forEach((kk) => { const old = (this.state.snoozeTxt || {})[kk]; if (old) txts[kk] = old; }); if (txt) txts[k] = txt;
      const d = new Date(until);
      this.setState({ snooze: keep, snoozeTxt: txts, toast: 'Je te le redemande ' + (d.toDateString() === new Date().toDateString() ? 'à ' : 'demain à ') + String(d.getHours()).padStart(2, '0') + 'h' + String(d.getMinutes()).padStart(2, '0') + '.' });
    };
    const later = (k, txt) => [qOpt('Rappeler dans 1 h', () => snooze(k, 1, txt)), qOpt('Rappeler dans 4 h', () => snooze(k, 4, txt))];
    const mailQs = [];
    const q0 = (q, opts) => ({ q: q, opts: opts, hasSub: false, sub: [], hasInput: false, inputVal: '', onInput: () => {}, hasFollow: false, followVal: '', onFollow: () => {}, followWhen: [], followWhere: '' });
    if ((!s.coffre.lastCheck || diff(TODAY) - diff(s.coffre.lastCheck) >= 7) && !ans['cf-' + TODAY]) {
      mailQs.push(q0('Coffre : ' + (s.coffre.lastCheck ? 'ta dernière saisie date du ' + fmt(s.coffre.lastCheck) : 'tu n’as pas encore fait de saisie') + '. On la fait maintenant ? (5 minutes)', [
        qOpt('Ouvrir la saisie', () => { setAns('cf-' + TODAY); this.setState({ mailOpen: false, tab: 'coffre', cfTab: 'home', ck: { step: 0, log: [] }, ckBal: {} }); }),
        qOpt('Plus tard', () => setAns('cf-' + TODAY))
      ]));
    }
    // Échéances peut-être écrasées par l'ancienne validation du planning (avant la v10)
    const DUE_CHECK = [];
    all.filter((t) => DUE_CHECK.indexOf(t.id) >= 0 && !t.isDone && (t.due || '') !== (t.baseDue || '') && !ans['dc-' + t.id]).slice(0, 4).forEach((t) => {
      mailQs.push(q0('Échéance de « ' + t.t + ' » : l’ancien bouton « Valider le planning » l’a peut-être changée. Elle était ' + (t.baseDue ? 'au ' + fmt(t.baseDue) : 'sans date') + ', elle est au ' + (t.due ? fmt(t.due) : '—') + '. Laquelle garder ?', [
        qOpt(t.baseDue ? 'Remettre au ' + fmt(t.baseDue) : 'Remettre sans date', () => { this.setEdit(t.id, { due: t.baseDue || '' }); setAns('dc-' + t.id); }),
        qOpt('Garder le ' + (t.due ? fmt(t.due) : '—'), () => setAns('dc-' + t.id))
      ]));
    });
    (s.habits || []).filter((h) => h.per >= 7 && !habPaused(h)).forEach((h) => {
      const y = addDays(TODAY, -1); const k = 'haby-' + h.id + '-' + y;
      if (((s.habitLog || {})[h.id] || []).indexOf(y) >= 0 || ans[k] || y < (h.track || TODAY)) return;
      mailQs.push(q0('As-tu fait « ' + h.name + ' » hier (' + fmt(y) + ') ? Ta série en dépend.', [
        qOpt('Oui', () => { toggleHabit(h.id, y); setAns(k); }),
        qOpt('Non', () => setAns(k))
      ]));
    });
    (s.habits || []).filter((h) => !habPaused(h)).forEach((h) => {
      const k = 'hab-' + h.id + '-' + TODAY;
      if (((s.habitLog || {})[h.id] || []).indexOf(TODAY) >= 0 || ans[k] || snoozed(k)) return;
      mailQs.push(q0('As-tu fait « ' + h.name + ' » aujourd’hui ?', [
        qOpt('Oui', () => { toggleHabit(h.id, TODAY); setAns(k); }),
        qOpt('Pas aujourd’hui', () => setAns(k))
      ].concat(later(k, 'As-tu fait « ' + h.name + ' » aujourd’hui ?'))));
    });
    all.filter((t) => t.due && t.dueMode !== 'after' && t.due <= TODAY && !t.isDone && !ans['d-' + t.id] && !snoozed('d-' + t.id)).forEach((t) => {
      const fk = 'fu-' + t.id, fOpen = s.followOpen === t.id;
      const q = q0('As-tu eu le temps de faire : « ' + t.t + ' » ?', [
        qOpt('Oui', () => { toggleDone(t.id); setAns('d-' + t.id); }),
        qOpt('Oui, nouvelle tâche associée', () => this.setState({ followOpen: fOpen ? null : t.id }), fOpen),
        qOpt('Pas encore', () => setAns('d-' + t.id)),
        qOpt('Reporter à demain', () => { this.setEdit(t.id, { due: addDays(TODAY, 1) }); setAns('d-' + t.id); })
      ].concat(later('d-' + t.id, 'As-tu eu le temps de faire « ' + t.t + ' » ?')));
      if (fOpen) {
        q.hasFollow = true;
        q.followWhere = (((AM.find((x) => x.id === t.amasId) || {}).name) || '').toUpperCase() + ' › ' + (t.projName || '');
        q.followVal = (s.mailDraft || {})[fk] || '';
        q.onFollow = (e) => this.setState({ mailDraft: Object.assign({}, this.state.mailDraft, { [fk]: e.target.value }) });
        q.followWhen = [['Aujourd’hui', TODAY], ['Demain', addDays(TODAY, 1)], ['Dans 3 jours', addDays(TODAY, 3)], ['Dans une semaine', addDays(TODAY, 7)], ['Sans date', '']].map((o) => qOpt(o[0], () => {
          const v = ((this.state.mailDraft || {})[fk] || '').trim();
          if (!v) { this.setState({ toast: 'Écris d’abord la tâche suivante.' }); return; }
          toggleDone(t.id);
          const nid = 'x' + Date.now();
          const ed = Object.assign({}, this.state.edits);
          if (o[1]) ed[nid] = { due: o[1] };
          const dr = Object.assign({}, this.state.mailDraft); delete dr[fk];
          this.setState({ extra: this.state.extra.concat([{ id: nid, t: v, type: 'T', amas: t.amasId, proj: t.projId, note: 'Suite de « ' + t.t + ' »' }]), edits: ed, mailDraft: dr, followOpen: null,
            ans: Object.assign({}, this.state.ans, { ['d-' + t.id]: true }), toast: 'Fait ✓ et nouvelle tâche ajoutée' + (o[1] ? ' (' + fmt(o[1]) + ')' : '') });
        }));
      }
      mailQs.push(q);
    });
    all.filter((t) => t.type === 'A' && !t.isDone && !ans['a-' + t.id]).forEach((t) => {
      mailQs.push(q0('As-tu reçu : « ' + t.t + ' » ?', [
        qOpt('Oui', () => { toggleDone(t.id); setAns('a-' + t.id); }),
        qOpt('Pas encore, relancer', () => setAns('a-' + t.id))
      ]));
    });
    all.filter((t) => t.isDone && typeof t.est === 'number' && t.id !== 'q-plan' && s.timeFb[t.id] === undefined).forEach((t) => {
      const open = s.fbOpen === t.id;
      const setFb = (v) => this.setState({ timeFb: Object.assign({}, this.state.timeFb, { [t.id]: v }), fbOpen: null });
      const q = q0('Fini dans les temps : « ' + t.t + ' » (estimé ' + estTxt(t.est) + ') ?', [qOpt('Oui', () => setFb(0)), qOpt('Non', () => this.setState({ fbOpen: t.id }), open)]);
      q.hasSub = open;
      q.sub = [['−30 min', -0.5], ['−15 min', -0.25], ['+15 min', 0.25], ['+30 min', 0.5], ['+1 h', 1], ['+2 h', 2]].map((o) => qOpt(o[0], () => setFb(o[1])));
      mailQs.push(q);
    });
    // Contexte manquant (2 projets max à la fois)
    const thinProjects = [];
    AM.forEach((a) => a.projects.forEach((p) => { if (p.kind !== 'liste' && (p.ctx || '').length < 90 && p.tasks.some((t) => !s.done[t.id]) && !ans['c-' + p.id]) thinProjects.push({ a: a, p: p }); }));
    thinProjects.slice(0, 2).forEach((x) => {
      const k = 'c-' + x.p.id;
      const q = q0('Peu de contexte sur le projet « ' + x.p.name + ' » (' + x.a.name.toUpperCase() + '). Écris-moi une phrase ou deux : où en est-il, pourquoi c’est important ?', [
        qOpt('Enregistrer', () => { const v = ((this.state.mailDraft || {})[k] || '').trim(); if (!v) return; this.setPEdit(x.p.id, { ctx: ((x.p.ctx || '') + (x.p.ctx ? '\n\n' : '') + v) }); this.setState({ ans: Object.assign({}, this.state.ans, { [k]: true }), toast: 'Contexte ajouté au projet « ' + x.p.name + ' »' }); }),
        qOpt('Plus tard', () => setAns(k))
      ]);
      q.hasInput = true;
      q.inputVal = (s.mailDraft || {})[k] || '';
      q.onInput = (e) => this.setState({ mailDraft: Object.assign({}, this.state.mailDraft, { [k]: e.target.value }) });
      mailQs.push(q);
    });
    // Tâches laissées « à compléter »
    all.filter((t) => t.toFill && !t.isDone && !ans['f-' + t.id]).forEach((t) => {
      mailQs.push(q0('Tu as laissé « ' + t.t + ' » à compléter. On le fait maintenant ?', [
        qOpt('Compléter maintenant', () => this.setState({ wiz: { id: t.id, step: 0 }, wizPreOpen: false, mailOpen: false })),
        qOpt('Plus tard', () => setAns('f-' + t.id))
      ]));
    });
    // Où / avec quoi manquant (2 tâches max à la fois)
    all.filter((t) => !t.isDone && !t.blocked && (t.type === 'T' || t.type === 'S') && !t.where && !ans['w-' + t.id]).slice(0, 2).forEach((t) => {
      mailQs.push(q0('Où/avec quoi peux-tu faire « ' + t.t + ' » ?', WHERE.map((w) => qOpt(w.l, () => { this.setEdit(t.id, { where: w.k }); setAns('w-' + t.id); })).concat([qOpt('Plus tard', () => setAns('w-' + t.id))])));
    });
    // Tâches longues : en plusieurs fois ? (2 max à la fois)
    all.filter((t) => !t.isDone && typeof t.est === 'number' && t.est >= 3 && t.multi === undefined && !t.fixed && !ans['m-' + t.id]).slice(0, 2).forEach((t) => {
      mailQs.push(q0('« ' + t.t + ' » prend ' + estTxt(t.est) + ' : peut-elle se faire en plusieurs fois ?', [
        qOpt('Oui, en plusieurs fois', () => { this.setEdit(t.id, { multi: true }); setAns('m-' + t.id); }),
        qOpt('Non, d’une traite', () => { this.setEdit(t.id, { multi: false }); setAns('m-' + t.id); }),
        qOpt('Plus tard', () => setAns('m-' + t.id))
      ]));
    });
    // Temps passé sur les tâches en plusieurs fois prévues aujourd'hui ou en priorité
    const todayPlanIds = (plan && todayIdx >= 0 && todayIdx < 7) ? plan.days[todayIdx].map((pid) => String(pid).split('#')[0]) : [];
    all.filter((t) => !t.isDone && sessOf(t) && (todayPlanIds.indexOf(t.id) >= 0 || prioIds.indexOf(t.id) >= 0) && !ans['l-' + t.id + '-' + TODAY] && !snoozed('l-' + t.id + '-' + TODAY)).forEach((t) => {
      const k = 'l-' + t.id + '-' + TODAY;
      mailQs.push(q0('Combien de temps as-tu passé sur « ' + t.t + ' » aujourd’hui ? (' + hTxt(sessOf(t).spent) + ' sur ' + hTxt(t.est) + ' jusqu’ici)', [['Rien', 0], ['30 min', 0.5], ['1 h', 1], ['2 h', 2], ['3 h', 3]].map((o) => qOpt(o[0], () => { if (o[1] > 0) logTime(t, o[1]); setAns(k); })).concat(later(k, 'Combien de temps as-tu passé sur « ' + t.t + ' » aujourd’hui ?'))));
    });
    // Durée manquante (2 tâches max à la fois)
    all.filter((t) => !t.isDone && !t.blocked && (t.type === 'T' || t.type === 'S') && (t.est === undefined || t.est === null) && !ans['e-' + t.id]).slice(0, 2).forEach((t) => {
      mailQs.push(q0('Combien de temps te prendra « ' + t.t + ' » ?', ESTS.map((h) => qOpt(estTxt(h), () => { this.setEdit(t.id, { est: h }); setAns('e-' + t.id); })).concat([qOpt('Plus tard', () => setAns('e-' + t.id))])));
    });

    // ---------- Amas
    const amasCards = AM.map((a) => {
      const ts = all.filter((t) => t.amasId === a.id && countable(t));
      const dn = ts.filter((t) => t.isDone).length;
      const pct = ts.length ? Math.round((dn / ts.length) * 100) : 0;
      const lt = ts.filter((t) => !t.isDone && t.due && t.dueMode !== 'after' && t.due < TODAY).length;
      const bl = ts.filter((t) => t.blocked && !t.isDone).length;
      const rl = ts.filter((t) => (t.type === 'V' || t.type === 'A') && !t.isDone).length;
      return {
        hasLate: lt > 0, lateLabel: lt + ' en retard', hasBlocked: bl > 0, blockedLabel: bl + (bl > 1 ? ' bloquées' : ' bloquée'), hasRelances: rl > 0, relancesLabel: rl + (rl > 1 ? ' relances' : ' relance'), hasBadges: lt + bl + rl > 0,
        name: a.name, initial: a.name.charAt(0),
        summary: a.projects.length + (a.projects.length > 1 ? ' projets' : ' projet') + ' · ' + ts.length + ' éléments',
        pctLabel: pct + ' %', doneLabel: dn + ' / ' + ts.length + ' faits',
        badgeStyle: 'width: 40px; height: 40px; flex: none; border-radius: 12px; background: ' + a.tint + '; color: ' + a.color + '; font-size: 18px; font-weight: 800; display: flex; align-items: center; justify-content: center',
        barStyle: 'display: block; height: 100%; width: ' + Math.max(pct, 2) + '%; border-radius: 999px; background: ' + a.color,
        open: () => this.setState({ amasId: a.id, projId: null, newProjName: '' })
      };
    });
    const curA = AM.find((a) => a.id === s.amasId) || null;
    const curP = curA ? (curA.projects.find((p) => p.id === s.projId) || null) : null;
    // Recherche dans les Amas : tous les mots tapés doivent se retrouver (titre, notes, projet, Amas), sans tenir compte des accents
    const normS = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const sq = normS(s.amasSearch).trim(), sWords = sq.split(/\s+/).filter(Boolean);
    let searchGroups = [], searchCount = 0;
    if (sq.length >= 2) {
      const hits = [];
      AM.forEach((a) => a.projects.forEach((p) => all.filter((t) => t.amasId === a.id && t.projId === p.id).forEach((t) => {
        const hay = normS([t.t, t.note, p.name, a.name].join(' '));
        if (sWords.every((w) => hay.indexOf(w) >= 0)) hits.push({ t: t, a: a, p: p, inTitle: sWords.every((w) => normS(t.t).indexOf(w) >= 0) });
      })));
      hits.sort((x, y) => (x.t.isDone - y.t.isDone) || (y.inTitle - x.inTitle));
      searchCount = hits.length;
      const gm = {};
      hits.slice(0, 40).forEach((h) => {
        const key = h.a.id + '|' + h.p.id;
        if (!gm[key]) { gm[key] = { label: h.a.name.toUpperCase() + ' › ' + h.p.name, open: () => this.setState({ tab: 'amas', amasId: h.a.id, projId: h.p.id, amasSearch: '' }), items: [] }; searchGroups.push(gm[key]); }
        const ty = TYPES[h.t.type] || TYPES.T;
        gm[key].items.push({
          t: h.t.t, type: ty.label, typeStyle: pill(ty.bg, ty.fg),
          sub: h.t.isDone ? 'Faite' : (h.t.due ? 'Échéance : ' + fmt(h.t.due) : 'Sans date'),
          rowStyle: 'display: flex; align-items: center; gap: 8px; width: 100%; min-height: 48px; padding: 8px 10px; border: none; border-radius: 10px; text-align: left; background: #f6f7fb; opacity: ' + (h.t.isDone ? 0.55 : 1),
          open: () => this.setState({ tab: 'amas', amasId: h.a.id, projId: h.p.id, sheet: h.t.id, sheetAmas: null, pre: '', amasSearch: '' })
        });
      });
    }
    const projCards = curA ? curA.projects.map((p) => {
      const ts = p.tasks.map((t) => byId[t.id]).filter((t) => !!t);
      const cnt = p.kind === 'liste' ? ts : ts.filter(countable);
      const dn = cnt.filter((t) => t.isDone).length;
      const pct = cnt.length ? Math.round((dn / cnt.length) * 100) : 0;
      const bl = ts.filter((t) => t.blocked).length;
      const lt = ts.filter((t) => !t.isDone && t.due && t.dueMode !== 'after' && t.due < TODAY).length;
      const rl = ts.filter((t) => (t.type === 'V' || t.type === 'A') && !t.isDone).length;
      const nw = ts.filter((t) => t.fromInbox && !t.isDone).length;
      return {
        name: p.name, countLabel: p.kind === 'liste' ? 'Liste · ' + (cnt.length - dn) + ' à acheter / faire' : dn + ' / ' + cnt.length + ' faits',
        hasNew: nw > 0, newLabel: nw + (nw > 1 ? ' nouvelles' : ' nouvelle'),
        hasBlocked: bl > 0, blockedLabel: bl + (bl > 1 ? ' bloquées' : ' bloquée'),
        hasLate: lt > 0, lateLabel: lt + ' en retard', hasNotes: ((s.notes || {})[p.id] || []).length > 0, notesLabel: ((s.notes || {})[p.id] || []).length + ' note' + (((s.notes || {})[p.id] || []).length > 1 ? 's' : ''),
        hasRelances: rl > 0, relancesLabel: rl + (rl > 1 ? ' relances' : ' relance'),
        barStyle: 'display: block; height: 100%; width: ' + Math.max(pct, 2) + '%; border-radius: 999px; background: ' + curA.color,
        open: () => this.setState({ projId: p.id, projView: 'liste', showDone: null, quickAdd: '' })
      };
    }) : [];
    const pTasksAll = curP ? curP.tasks.map((t) => byId[t.id]).filter((t) => !!t) : [];
    const projTasks = pTasksAll.filter((t) => !t.isDone);
    const pDone = pTasksAll.filter((t) => t.isDone);
    const pDoneWeek = pDone.filter((t) => t.doneAt >= WEEK_START);
    const shortCtx = (txt) => { if (!txt) return 'Pas encore de contexte. Touche ici pour en ajouter.'; if (txt.length <= 170) return txt; const cut = txt.slice(0, 170); const lastDot = cut.lastIndexOf('. '); return (lastDot > 60 ? cut.slice(0, lastDot + 1) : cut.trim() + '…'); };
    const proj = curP ? {
      ctx: curP.ctx || '', ctxShort: shortCtx(curP.ctx),
      metaLine: curP.people.length + (curP.people.length > 1 ? ' personnes' : ' personne') + ' · ' + curP.links.length + (curP.links.length > 1 ? ' fichiers & liens' : ' fichier ou lien'),
      peopleList: curP.people.map((n) => ({ n: n, removeLabel: 'Retirer ' + n, remove: () => this.setPEdit(curP.id, { people: curP.people.filter((x) => x !== n) }) })),
      linkList: curP.links.map((n) => ({ n: n, isUrl: /^(https?:\/\/|www\.)/i.test(n), notUrl: !/^(https?:\/\/|www\.)/i.test(n), url: /^www\./i.test(n) ? 'https://' + n : n, removeLabel: 'Retirer ' + n, remove: () => this.setPEdit(curP.id, { links: curP.links.filter((x) => x !== n) }) })),
      noPeople: curP.people.length === 0, noLinks: curP.links.length === 0,
      hasRecurring: !!curP.recurring, recurring: curP.recurring || '',
      hasSteps: !!curP.steps, stepList: (curP.steps || []).map((l, i) => ({ n: i + 1, label: l })),
      hasCounter: !!curP.counter, openCount: projTasks.length, allDone: pTasksAll.length > 0 && projTasks.length === 0,
      doneWeek: pDoneWeek.length, doneAll: pDone.length
    } : { ctx: '', ctxShort: '', metaLine: '', peopleList: [], linkList: [], noPeople: true, noLinks: true, hasRecurring: false, recurring: '', hasSteps: false, stepList: [], hasCounter: false, openCount: 0, allDone: false, doneWeek: 0, doneAll: 0 };
    const doneSrc = s.showDone === 'week' ? pDoneWeek : (s.showDone === 'all' ? pDone : []);
    const doneList = doneSrc.map((t) => ({ t: t.t, when: t.doneAt ? fmt(t.doneAt) : '', undo: () => toggleDone(t.id) }));
    const doneBtn = (on) => 'min-height: 40px; padding: 6px 4px; border: none; background: none; font-size: 13px; font-weight: ' + (on ? '800; color: #124a0e' : '600; color: #5f6377') + '; text-decoration: underline; text-underline-offset: 3px';

    // Carte (mindmap)
    const noop = () => {};
    const carte = { boxStyle: '', h: 0, viewBox: '0 0 358 10', paths: [], nodes: [], rootStyle: 'display: none', rootName: '', viewStyle: '', zoomLabel: '', zoomIn: noop, zoomOut: noop, fit: noop, reset: noop, onDown: noop, onMove: noop, onUp: noop, onWheel: noop, linkOn: false, linkBtn: '', linkToggle: noop, linkHint: '' };
    if (curP && s.projView === 'carte') {
      const ts = pTasksAll.filter(countable);
      const inP = {}; ts.forEach((t) => { inP[t.id] = t; });
      const lvl = {};
      const getL = (t, depth) => { if (lvl[t.id] !== undefined) return lvl[t.id]; let l = 0; (t.deps || []).forEach((d) => { if (d.id && inP[d.id] && depth < 20) l = Math.max(l, getL(inP[d.id], depth + 1) + 1); }); lvl[t.id] = l; return l; };
      ts.forEach((t) => getL(t, 0));
      const maxL = Math.max(0, ...ts.map((t) => lvl[t.id]));
      const W = 358, NW = 164, NH = 96, GAPY = 46;
      const rootW = 250, rootH = 60, rootX = (W - rootW) / 2, rootY = 8;
      carte.rootName = curP.name;
      carte.rootStyle = 'position: absolute; top: ' + rootY + 'px; left: ' + rootX + 'px; width: ' + rootW + 'px; min-height: ' + rootH + 'px; border-radius: 999px; background: ' + curA.color + '; color: #ffffff; font-size: 13px; font-weight: 800; display: flex; align-items: center; justify-content: center; text-align: center; padding: 8px 18px; line-height: 1.25; box-shadow: 0 4px 14px rgba(20,20,40,0.18)';
      const posN = {};
      let y = rootY + rootH + GAPY;
      for (let l = 0; l <= maxL; l++) {
        const row = ts.filter((t) => lvl[t.id] === l);
        for (let i = 0; i < row.length; i += 2) {
          const pair = row.slice(i, i + 2);
          pair.forEach((t, j) => {
            const x = pair.length === 1 ? (W - NW) / 2 + (((i / 2) % 2 === 0) ? -30 : 30) : (j === 0 ? 4 : W - NW - 4);
            posN[t.id] = { x: Math.max(2, Math.min(W - NW - 2, x)), y: y + (j === 1 ? 14 : 0) };
          });
          y += NH + 30;
        }
        y += 16;
      }
      const H = y + 10;
      carte.h = H; carte.viewBox = '0 0 ' + W + ' ' + H;
      const cam = s.cam && s.cam.p === curP.id ? s.cam : { p: curP.id, x: 0, y: 0, z: 1 };
      const VH = 460;
      carte.viewStyle = 'position: relative; width: 100%; height: ' + VH + 'px; overflow: hidden; border-radius: 18px; background: radial-gradient(circle at 50% 0%, #f1f7ef 0%, #f5f6fa 60%); border: 1px solid #e4e6ee; touch-action: none; cursor: grab; user-select: none; -webkit-user-select: none';
      carte.boxStyle = 'position: absolute; left: 0; top: 0; width: 358px; height: ' + H + 'px; transform-origin: 0 0; transform: translate(' + cam.x + 'px, ' + cam.y + 'px) scale(' + cam.z + ')';
      carte.zoomLabel = Math.round(cam.z * 100) + ' %';
      const setCam = (c2) => this.setState({ cam: Object.assign({ p: curP.id }, c2, { z: Math.max(0.3, Math.min(2.5, c2.z)) }) });
      const zoomAt = (mx, my, f) => { const c0 = (this.state.cam && this.state.cam.p === curP.id) ? this.state.cam : cam; const z2 = Math.max(0.3, Math.min(2.5, c0.z * f)); const k = z2 / c0.z; setCam({ x: mx - (mx - c0.x) * k, y: my - (my - c0.y) * k, z: z2 }); };
      carte.zoomIn = () => zoomAt(179, VH / 2, 1.25);
      carte.zoomOut = () => zoomAt(179, VH / 2, 0.8);
      carte.fit = () => { const z2 = Math.max(0.3, Math.min(1, VH / H)); setCam({ x: (358 - 358 * z2) / 2, y: 0, z: z2 }); };
      carte.reset = () => setCam({ x: 0, y: 0, z: 1 });
      // Glisser avec un doigt (ou la souris) pour se déplacer, pincer avec deux doigts (ou la molette) pour zoomer
      carte.onDown = (ev) => { this._ptr = this._ptr || {}; if (Object.keys(this._ptr).length === 0) this._moved = 0; this._ptr[ev.pointerId] = { x: ev.clientX, y: ev.clientY }; };
      carte.onMove = (ev) => {
        const P = this._ptr || {}; if (!P[ev.pointerId]) return;
        const ids = Object.keys(P);
        const c0 = (this.state.cam && this.state.cam.p === curP.id) ? this.state.cam : cam;
        const rect = ev.currentTarget.getBoundingClientRect();
        if (ids.length === 1) {
          const dx = ev.clientX - P[ev.pointerId].x, dy = ev.clientY - P[ev.pointerId].y;
          this._moved = (this._moved || 0) + Math.abs(dx) + Math.abs(dy);
          P[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
          if (this._moved > 6) setCam({ x: c0.x + dx, y: c0.y + dy, z: c0.z });
        } else if (ids.length >= 2) {
          const other = P[ids.find((i) => String(i) !== String(ev.pointerId))];
          const before = Math.hypot(P[ev.pointerId].x - other.x, P[ev.pointerId].y - other.y) || 1;
          const after = Math.hypot(ev.clientX - other.x, ev.clientY - other.y) || 1;
          P[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
          this._moved = 99;
          zoomAt((ev.clientX + other.x) / 2 - rect.left, (ev.clientY + other.y) / 2 - rect.top, after / before);
        }
      };
      carte.onUp = (ev) => { if (this._ptr) delete this._ptr[ev.pointerId]; };
      carte.onWheel = (ev) => { const rect = ev.currentTarget.getBoundingClientRect(); zoomAt(ev.clientX - rect.left, ev.clientY - rect.top, ev.deltaY < 0 ? 1.1 : 0.9); };
      // Mode « Relier » : touche la tâche qui vient avant, puis celle qui vient après
      const link = s.linkMode && s.linkMode.p === curP.id ? s.linkMode : null;
      carte.linkOn = !!link;
      carte.linkBtn = link ? 'Terminer' : 'Relier des tâches';
      carte.linkToggle = () => this.setState({ linkMode: link ? null : { p: curP.id, from: null } });
      carte.linkHint = link ? (link.from ? 'Maintenant, touche la tâche qui vient APRÈS « ' + (inP[link.from] || {}).t + ' ».' : 'Touche d’abord la tâche qui doit être faite AVANT.') : '';
      ts.forEach((t) => {
        const p = posN[t.id];
        const parents = (t.deps || []).filter((d) => d.id && inP[d.id]);
        const cx = p.x + NW / 2, cy = p.y;
        const curve = (px, py, pending) => { const my = (py + cy) / 2; carte.paths.push({ d: 'M ' + px + ' ' + py + ' C ' + px + ' ' + my + ', ' + cx + ' ' + my + ', ' + cx + ' ' + cy, stroke: pending ? '#9da1b5' : curA.color, dash: pending ? '6 6' : 'none' }); };
        if (parents.length === 0) curve(W / 2, rootY + rootH, false);
        parents.forEach((d) => { const pp = posN[d.id]; curve(pp.x + NW / 2, pp.y + NH, !inP[d.id].isDone); });
        const isFrom = s.linkMode && s.linkMode.from === t.id;
        const st = isFrom ? 'background: #fff4d6; border: 3px solid #c27c00' : t.isDone ? 'background: #e3f1e1; border: 2px solid #e3f1e1' : (t.blocked ? 'background: #f7f8fb; border: 2px dashed #8f93a8' : 'background: #ffffff; border: 2px solid ' + curA.color);
        const meta = [t.est !== undefined && t.est !== null ? estTxt(t.est) : 'durée ?', t.due ? (t.dueLabel || fmt(t.due)) : ''].filter((x) => !!x).join(' · ');
        carte.nodes.push({
          t: t.t, meta: t.isDone ? 'faite ✓' : (t.blocked ? 'bloquée · ' + meta : meta), aria: 'Modifier : ' + t.t,
          style: 'position: absolute; top: ' + p.y + 'px; left: ' + p.x + 'px; width: ' + NW + 'px; height: ' + NH + 'px; border-radius: 18px; padding: 10px 12px; display: flex; flex-direction: column; justify-content: space-between; text-align: left; box-shadow: 0 2px 8px rgba(20,20,40,0.08); ' + st,
          titleStyle: 'font-size: 12px; font-weight: 700; line-height: 1.3; color: ' + (t.isDone ? '#4a4e63' : '#1d1d2b') + '; overflow: hidden; display: block; max-height: 48px',
          open: () => {
            if ((this._moved || 0) > 6) { this._moved = 0; return; }
            const lk = this.state.linkMode && this.state.linkMode.p === curP.id ? this.state.linkMode : null;
            if (!lk) { this.setState({ sheet: t.id, sheetAmas: null, pre: '' }); return; }
            if (!lk.from) { this.setState({ linkMode: { p: curP.id, from: t.id } }); return; }
            if (lk.from === t.id) { this.setState({ linkMode: { p: curP.id, from: null } }); return; }
            const isAncestor = (a, b, d) => { if (d > 30) return false; const tb = inP[b]; return !!tb && (tb.deps || []).some((x) => x.id === a || (x.id && isAncestor(a, x.id, d + 1))); };
            if (isAncestor(t.id, lk.from, 0)) { this.setState({ toast: 'Impossible : « ' + t.t + ' » vient déjà avant.', linkMode: { p: curP.id, from: null } }); return; }
            const cur = ((this.state.edits[t.id] || {}).deps) || [];
            if (cur.indexOf(lk.from) < 0 && !(t.deps || []).some((x) => x.id === lk.from)) this.setEdit(t.id, { deps: cur.concat([lk.from]) });
            this.setState({ linkMode: { p: curP.id, from: null }, toast: '« ' + t.t + ' » vient maintenant après « ' + inP[lk.from].t + ' ».' });
          }
        });
      });
    }

    // ---------- Fiche tâche
    const sheetTask = s.sheet ? byId[s.sheet] : null;
    let sh = { canSplit: false, splitChips: [], hasSess: false, sessLabel: '', spentBar: '', logChips: [], hasLog: false, logText: '', reached: false, modeChips: [], confirmDelete: false, t: '', note: '', due: '', pre: '', estChips: [], whereChips: [], hasDepChoices: false, depChoices: [], shareSub: '', switchStyle: '', knobStyle: '', where: '', moveAmas: [], hasMoveProj: false, moveProj: [] };
    if (sheetTask) {
      const id = sheetTask.id;
      const e = s.edits[id] || {};
      const P = findP(sheetTask.amasId, sheetTask.projId);
      const baseDepIds = (sheetTask.deps || []).filter((d) => d.id).map((d) => d.id);
      const extraDeps = e.deps || [];
      const sws = sw(!!sheetTask.shared);
      const ma = s.sheetAmas ? AM.find((a) => a.id === s.sheetAmas) : null;
      sh = {
        t: names[id], note: sheetTask.note || '', due: sheetTask.due || '', pre: s.pre,
        onTitle: (ev) => this.setEdit(id, { t: ev.target.value }),
        onNote: (ev) => this.setEdit(id, { note: ev.target.value }),
        onDue: (ev) => this.setEdit(id, { due: ev.target.value }),
        clearDue: () => this.setEdit(id, { due: '' }),
        urgWhere: (() => { const d = planDayOf(id); return d ? 'Au planning : ' + (d === TODAY ? 'aujourd’hui' : (d === addDays(TODAY, 1) ? 'demain' : fmt(d))) + '.' : 'Pas encore dans le planning de la semaine.'; })(),
        urgTodayStyle: chip(planDayOf(id) === TODAY), urgTomorrowStyle: chip(planDayOf(id) === addDays(TODAY, 1)),
        urgToday: () => urgentTo(id, TODAY, sessOf(byId[id] || sheetTask) ? (this.state.urgH || 1) : 0), urgTomorrow: () => urgentTo(id, addDays(TODAY, 1), sessOf(byId[id] || sheetTask) ? (this.state.urgH || 1) : 0),
        urgIsMulti: !!sessOf(byId[id] || sheetTask),
        urgDurChips: [0.5, 1, 1.5, 2, 3, 4].map((h) => ({ l: hTxt(h), style: chip(Math.abs(h - (s.urgH || 1)) < 0.01).replace('min-height: 40px', 'min-height: 36px'), pick: () => this.setState({ urgH: h }) })),
        estChips: ESTS.map((h) => ({ l: estTxt(h), style: chip(sheetTask.est === h), pick: () => this.setEdit(id, { est: h }) })),
        canSplit: typeof sheetTask.est === 'number' && sheetTask.est >= 1,
        splitChips: [['Oui, en plusieurs fois', true], ['Non, d’une traite', false]].map((o) => ({ l: o[0], style: chip(sheetTask.multi === o[1], '#1f4f99'), pick: () => this.setEdit(id, { multi: o[1] }) })),
        hasSess: !!sessOf(sheetTask), sessLabel: sessOf(sheetTask) ? hTxt(sessOf(sheetTask).spent) + ' passées sur ' + hTxt(sheetTask.est) + ' estimées' : '',
        spentBar: sessOf(sheetTask) ? bar(Math.min(100, Math.round(sessOf(sheetTask).spent / sheetTask.est * 100)), '#1f4f99') : '',
        logChips: [['+15 min', 0.25], ['+30 min', 0.5], ['+1 h', 1], ['+2 h', 2], ['+3 h', 3]].map((o) => ({ l: o[0], pick: () => logTime(sheetTask, o[1]) })),
        hasLog: (sheetTask.spentLog || []).length > 0,
        logText: (sheetTask.spentLog || []).slice(-4).map((x) => fmt(x.date) + ' : ' + hTxt(x.h)).join(' · '),
        undoLog: () => { const cur = (sheetTask.spentLog || []).slice(0, -1); this.setEdit(id, { spentLog: cur }); },
        reached: !!sessOf(sheetTask) && sessOf(sheetTask).rest <= 0 && !sheetTask.isDone,
        finish: () => { toggleDone(id); this.setState({ sheet: null, toast: '« ' + sheetTask.t + ' » est terminée !' }); },
        modeChips: [['Avant le…', 'before'], ['À cette date', 'on'], ['Après cette date', 'after']].map((o) => ({ l: o[0], style: chip((sheetTask.dueMode || 'before') === o[1] && !!sheetTask.due, '#1d1d2b'), pick: () => this.setEdit(id, { dueMode: o[1] }) })),
        archive: () => archiveTask(id, true),
        askDelete: () => this.setState({ confirmDel: id }),
        confirmDelete: s.confirmDel === id,
        cancelDelete: () => this.setState({ confirmDel: null }),
        doDelete: () => deleteTask(id),
        whereChips: WHERE.map((w) => ({ l: w.l, style: chip(sheetTask.where === w.k, '#1d1d2b'), pick: () => this.setEdit(id, { where: sheetTask.where === w.k ? '' : w.k }) })),
        depChoices: (P ? P.tasks : []).filter((t) => t.id !== id).map((t) => {
          const isBase = baseDepIds.indexOf(t.id) >= 0 && extraDeps.indexOf(t.id) < 0;
          const on = baseDepIds.indexOf(t.id) >= 0;
          return { l: names[t.id], style: chip(on, '#5a3db3'), pick: () => { if (isBase) return; const cur2 = (this.state.edits[id] || {}).deps || []; this.setEdit(id, { deps: on ? cur2.filter((x) => x !== t.id) : cur2.concat([t.id]) }); } };
        }),
        onPre: (ev) => this.setState({ pre: ev.target.value }),
        addPre: () => {
          const v = (this.state.pre || '').trim(); if (!v) return;
          const nid = 'x' + Date.now();
          const ed = Object.assign({}, this.state.edits);
          ed[id] = Object.assign({}, ed[id] || {}, { deps: ((ed[id] || {}).deps || []).concat([nid]) });
          this.setState({ extra: this.state.extra.concat([{ id: nid, t: v, type: 'T', amas: sheetTask.amasId, proj: sheetTask.projId }]), edits: ed, pre: '' });
        },
        toggleShare: () => this.setEdit(id, { shared: !sheetTask.shared }),
        shareSub: sheetTask.shared ? 'Oui : elle apparaît dans le calendrier partagé' : 'Non : elle reste visible seulement pour toi',
        switchStyle: sws.track, knobStyle: sws.knob,
        where: sheetTask.amasName.toUpperCase() + ' › ' + (P ? P.name : ''),
        moveAmas: AM.map((a) => ({ name: a.name, style: chip(s.sheetAmas === a.id, a.color), pick: () => this.setState({ sheetAmas: a.id }) })),
        hasMoveProj: !!ma,
        moveAmasName: ma ? ma.name.toUpperCase() : '', newProj: s.sheetNewProj || '', onNewProj: (ev) => this.setState({ sheetNewProj: ev.target.value }),
        createMove: () => { const v = (this.state.sheetNewProj || '').trim(); if (!v || !ma) return; const pid = 'np' + Date.now(); const ed = Object.assign({}, this.state.edits); ed[id] = Object.assign({}, ed[id] || {}, { amas: ma.id, proj: pid }); this.setState({ newProjects: this.state.newProjects.concat([{ id: pid, amas: ma.id, name: v }]), edits: ed, sheetNewProj: '', toast: 'Projet « ' + v + ' » créé dans ' + ma.name.toUpperCase() + ', tâche déplacée.' }); },
        moveProj: ma ? ma.projects.map((p) => ({ name: p.name, style: chip(sheetTask.projId === p.id && sheetTask.amasId === ma.id, ma.color), pick: () => { this.setEdit(id, { amas: ma.id, proj: p.id }); this.setState({ toast: 'Déplacée vers ' + ma.name.toUpperCase() + ' › ' + p.name }); } })) : []
      };
      sh.hasDepChoices = sh.depChoices.length > 0;
    }

    // ---------- Assistant « nouvelle tâche »
    const wizTask = s.wiz ? byId[s.wiz.id] : null;
    const WSTEPS = ['est'].concat(wizTask && typeof wizTask.est === 'number' && wizTask.est >= 2 ? ['split'] : []).concat(['due', 'where', 'pre', 'share']);
    const wizGo = (step) => {
      if (step >= WSTEPS.length) {
        const wid = this.state.wiz && this.state.wiz.id;
        const ed = Object.assign({}, this.state.edits);
        if (wid) ed[wid] = Object.assign({}, ed[wid] || {}, { toFill: false });
        this.setState({ wiz: null, wizPreOpen: false, wizPre: '', edits: ed, toast: 'Tâche prête : elle est rangée et complète.' });
        return;
      }
      this.setState({ wiz: Object.assign({}, this.state.wiz, { step: Math.max(0, step) }), wizPreOpen: false });
    };
    let wz = { isSplit: false, splitChips: [], modeChips: [], modeHint: '', stepLabel: '', dots: [], title: '', question: '', isEst: false, isDue: false, isWhere: false, isPre: false, isShare: false, estChips: [], dueChips: [], whereChips: [], due: '', preOpen: false, hasChoices: false, choices: [], pre: '', skipLabel: 'Passer' };
    if (wizTask) {
      const id = wizTask.id;
      const step = s.wiz.step;
      const kind = WSTEPS[step];
      const P = findP(wizTask.amasId, wizTask.projId);
      const sunday = addDays(TODAY, (7 - toD(TODAY).getDay()) % 7);
      const qs = { est: 'Combien de temps ça va te prendre ?', due: 'Pour quand ?', where: 'Où/avec quoi peux-tu la faire ?', split: 'Peut-elle se faire en plusieurs fois ? (tu noteras ensuite le temps passé)', pre: 'Une autre tâche doit-elle être faite avant ?', share: 'Visible dans le calendrier partagé ?' };
      wz = {
        stepLabel: 'étape ' + (step + 1) + ' sur ' + WSTEPS.length,
        isWhere: kind === 'where', isSplit: kind === 'split',
        splitChips: [['Oui, en plusieurs fois (je noterai mon temps)', true], ['Non, d’une traite', false]].map((o) => ({ l: o[0], style: chip(false, '#1f4f99').replace('min-height: 40px', 'min-height: 46px'), pick: () => { this.setEdit(id, { multi: o[1] }); wizGo(step + 1); } })),
        whereChips: WHERE.map((w) => ({ l: w.l, style: chip(wizTask.where === w.k, '#1d1d2b').replace('min-height: 40px', 'min-height: 46px'), pick: () => { this.setEdit(id, { where: w.k }); wizGo(step + 1); } })),
        later: () => { const ed = Object.assign({}, this.state.edits); ed[id] = Object.assign({}, ed[id] || {}, { toFill: true }); this.setState({ edits: ed, wiz: null, wizPreOpen: false, toast: 'Gardée « à compléter » : je te la redemanderai dans la boîte aux lettres.' }); },
        dots: WSTEPS.map((k, i) => ({ style: 'width: 8px; height: 8px; border-radius: 999px; display: block; background: ' + (i <= step ? accent : '#d3d6e1') })),
        title: wizTask.t, question: qs[kind],
        isEst: kind === 'est', isDue: kind === 'due', isPre: kind === 'pre', isShare: kind === 'share',
        estChips: ESTS.map((h) => ({ l: estTxt(h), style: chip(wizTask.est === h).replace('min-height: 40px', 'min-height: 46px'), pick: () => { this.setEdit(id, { est: h }); wizGo(step + 1); } })),
        dueChips: [['Aujourd’hui', TODAY], ['Demain', addDays(TODAY, 1)], ['Cette semaine (dim.)', sunday], ['Semaine d’après', addDays(sunday, 7)], ['Sans date', '']].map((o) => ({ l: o[0], style: chip(false).replace('min-height: 40px', 'min-height: 46px'), pick: () => { this.setEdit(id, { due: o[1], dueMode: 'before' }); wizGo(step + 1); } })),
        due: wizTask.due || '', onDue: (ev) => { this.setEdit(id, { due: ev.target.value }); },
        modeChips: [['Avant le…', 'before'], ['À cette date', 'on'], ['Après cette date', 'after']].map((o) => ({ l: o[0], style: chip(false, '#1d1d2b').replace('min-height: 40px', 'min-height: 46px'), pick: () => { if (!(this.state.edits[id] || {}).due && !wizTask.due) { this.setState({ toast: 'Choisis d’abord une date au-dessus.' }); return; } this.setEdit(id, { dueMode: o[1] }); wizGo(step + 1); } })),
        modeHint: wizTask.due ? 'Date choisie : ' + fmt(wizTask.due) + '. Touche « Avant le… », « À cette date » ou « Après cette date » pour valider.' : 'Choisis une date, puis précise : avant, à cette date ou après.',
        preNo: () => wizGo(step + 1), preYes: () => this.setState({ wizPreOpen: true }),
        preNoStyle: chip(false).replace('min-height: 40px', 'min-height: 46px; flex: 1'), preYesStyle: chip(s.wizPreOpen, '#5a3db3').replace('min-height: 40px', 'min-height: 46px; flex: 1'),
        preOpen: s.wizPreOpen,
        choices: (P ? P.tasks : []).filter((t) => t.id !== id && !s.done[t.id]).map((t) => ({ l: names[t.id], style: chip(false, '#5a3db3'), pick: () => { const cur2 = (this.state.edits[id] || {}).deps || []; this.setEdit(id, { deps: cur2.concat([t.id]) }); wizGo(step + 1); } })),
        pre: s.wizPre, onPre: (ev) => this.setState({ wizPre: ev.target.value }),
        addPre: () => {
          const v = (this.state.wizPre || '').trim(); if (!v) return;
          const nid = 'x' + Date.now();
          const ed = Object.assign({}, this.state.edits);
          ed[id] = Object.assign({}, ed[id] || {}, { deps: ((ed[id] || {}).deps || []).concat([nid]) });
          this.setState({ extra: this.state.extra.concat([{ id: nid, t: v, type: 'T', amas: wizTask.amasId, proj: wizTask.projId }]), edits: ed, wizPre: '', wiz: Object.assign({}, this.state.wiz, { step: step + 1 }), wizPreOpen: false });
        },
        shareNo: () => { this.setEdit(id, { shared: false }); wizGo(step + 1); },
        shareYes: () => { this.setEdit(id, { shared: true }); wizGo(step + 1); },
        back: () => (step === 0 ? this.setState({ wiz: null }) : wizGo(step - 1)),
        skip: () => wizGo(step + 1),
        skipLabel: kind === 'due' ? 'Continuer' : (step === WSTEPS.length - 1 ? 'Terminer' : 'Passer')
      };
      wz.hasChoices = wz.choices.length > 0;
    }
    const isListP = (aid, pid) => { const P2 = findP(aid, pid); return !!(P2 && P2.kind === 'liste'); };
    const newTask = (t, aid, pid, extraPatch, forceList) => {
      const nid = 'x' + Date.now();
      const asList = forceList || isListP(aid, pid);
      const patch = Object.assign({ inbox: this.state.inbox, sortItem: null, sortAmas: null }, extraPatch || {});
      patch.extra = this.state.extra.concat([{ id: nid, t: t, type: asList ? 'L' : 'T', amas: aid, proj: pid, fromInbox: true }]);
      if (!asList) { patch.wiz = { id: nid, step: 0 }; patch.wizPreOpen = false; }
      this.setState(patch);
    };

    // ---------- Capture
    const RULES = [
      { re: /acheter|wishlist|courses|commander/i, a: 'perso', p: 'wish' }
    ];
    const suggest = (txt) => { const r = RULES.find((x) => x.re.test(txt)); return r ? { a: r.a, p: r.p } : { a: 'perso', p: 'quot' }; };
    const placeItem = (it, aid, pid) => {
      const a = AM.find((x) => x.id === aid); const p = a ? a.projects.find((x) => x.id === pid) : null;
      newTask(it.t, aid, pid, { inbox: this.state.inbox.filter((x) => x.id !== it.id), toast: 'Rangée dans ' + (a ? a.name.toUpperCase() : '') + ' › ' + (p ? p.name : '') });
    };
    const inboxItems = s.inbox.map((it) => {
      const sg = suggest(it.t);
      const sa = AM.find((x) => x.id === sg.a), sp = sa ? sa.projects.find((x) => x.id === sg.p) : null;
      const choosing = s.sortItem === it.id;
      const pickedA = choosing && s.sortAmas ? AM.find((x) => x.id === s.sortAmas) : null;
      return Object.assign({}, it, {
        suggLabel: (sa ? sa.name.toUpperCase() : '') + ' › ' + (sp ? sp.name : ''),
        accept: () => placeItem(it, sg.a, sg.p),
        change: () => this.setState({ sortItem: choosing ? null : it.id, sortAmas: null, newProjName: '' }),
        changeLabel: choosing ? 'Annuler' : 'Changer',
        choosing: choosing,
        amasChips: AM.map((a) => ({ name: a.name, style: chip(s.sortAmas === a.id, a.color), pick: () => this.setState({ sortAmas: a.id }) })),
        hasAmas: !!pickedA,
        projChips: pickedA ? pickedA.projects.map((p) => ({ name: p.name, style: chip(false), pick: () => placeItem(it, pickedA.id, p.id) })) : [],
        createProj: () => {
          const v = (this.state.newProjName || '').trim(); if (!v || !pickedA) return;
          const pid = 'np' + Date.now();
          newTask(it.t, pickedA.id, pid, { newProjects: this.state.newProjects.concat([{ id: pid, amas: pickedA.id, name: v }]), newProjName: '', inbox: this.state.inbox.filter((x) => x.id !== it.id), toast: 'Projet « ' + v + ' » créé dans ' + pickedA.name.toUpperCase() });
        }
      });
    });
    const addDraft = () => {
      const v = (this.state.draft || '').trim();
      if (!v) return;
      this.setState({ inbox: [{ id: 'in' + Date.now(), t: v, src: 'Capturé à l’instant' }].concat(this.state.inbox), draft: '', toast: '' });
    };
    const addQuick = () => {
      const v = (this.state.quickAdd || '').trim();
      if (!v || !curP) return;
      newTask(v, curA.id, curP.id, { quickAdd: '', quickOpen: curP.kind === 'liste' });
    };
    const createProjHere = () => {
      const v = (this.state.newProjName || '').trim(); if (!v || !curA) return;
      const pid = 'np' + Date.now();
      const kindL = this.state.newKind === 'liste' && !this.state.pmenu;
      this.setState({ newProjects: this.state.newProjects.concat([{ id: pid, amas: curA.id, name: v, kind: kindL ? 'liste' : undefined }]), newProjName: '', pmenu: false, projId: pid, projView: 'liste', newKind: 'projet', toast: (kindL ? 'Liste « ' : 'Projet « ') + v + ' » créé' + (kindL ? 'e' : '') + ' dans ' + curA.name.toUpperCase() });
    };

    // ---------- Calendrier
    const evStyle = (color, tint) => 'font-size: 13px; font-weight: 600; line-height: 1.35; padding: 6px 10px; border-radius: 8px; background: ' + tint + '; color: ' + color;
    const R = s.rules;
    let events = all.filter((t) => t.due && /^\d{4}-\d{2}-\d{2}$/.test(t.due) && !t.isDone && t.dueMode !== 'after' && t.type !== 'L').map((t) => ({ date: t.due, t: t.t, color: t.amasColor, tint: t.amasTint, shared: !!t.shared || (t.kind === 'evenement' && R.evenements) || !!s.shareAmas[t.amasId] }));
    const EVC = { color: '#c2570c', tint: '#fdeee2' };
    const nextOcc = (ev) => { if (!ev.yearly) return ev.date; let d = TODAY.slice(0, 4) + ev.date.slice(4); if (d < TODAY) d = String(parseInt(TODAY.slice(0, 4), 10) + 1) + ev.date.slice(4); return d; };
    const bigEvents = (s.calEvents || []).filter((e) => e.big).map((e) => ({ date: nextOcc(e), t: e.t, color: e.color || EVC.color })).filter((e) => e.date >= TODAY).sort((x, y) => (x.date < y.date ? -1 : 1));
    const tParse = (v) => { if (!v) return null; const m = String(v).match(/^(\d{1,2}):(\d{2})/); return m ? parseInt(m[1], 10) + parseInt(m[2], 10) / 60 : null; };
    const tStr = (h) => (h === null || h === undefined ? '' : pad(Math.floor(h)) + ':' + pad(Math.round((h % 1) * 60)));
    const openEv = (ev) => this.setState({ evForm: ev ? { id: ev.id, t: ev.t, date: ev.date, s: tStr(ev.s), e: tStr(ev.e), place: ev.place || '', shared: !!ev.shared, yearly: !!ev.yearly, big: !!ev.big } : { id: null, t: '', date: this.state.selDay || TODAY, s: '', e: '', place: '', shared: false, yearly: false } });
    (s.calEvents || []).forEach((ev) => {
      const dates = ev.yearly ? ['2026', '2027'].map((y) => y + ev.date.slice(4)) : [ev.date];
      dates.forEach((d) => events.push({ date: d, t: ev.t + (ev.place ? ' · ' + ev.place : ''), color: ev.big ? (ev.color || EVC.color) : EVC.color, tint: EVC.tint, bg: ev.big ? (ev.color || EVC.color) : EVC.color, shared: !!ev.shared, s: ev.s === null ? undefined : ev.s, e: ev.s === null ? undefined : (ev.e === null || ev.e === undefined ? Math.min(24, ev.s + 2) : ev.e), endless: ev.e === null || ev.e === undefined, open: () => openEv(ev) }));
    });
    // Organisation de la semaine : visible dans ta vue ; dans la vue « Partagé » (et le lien d'abonnement), seulement les tâches partagées ou des Amas partagés
    if (s.plan && s.plan.accepted && (s.plan.week || WEEK0) === WEEK0) s.plan.days.forEach((ids, i) => ids.forEach((pid) => {
      if (s.plan.fixed[pid]) return; const e = entry(pid); const d = addDays(WEEK0, i); if (!e || e.t.isDone || e.t.due === d) return;
      const hh = String(pid).split('#')[1];
      const shr = R.organisation !== false && (!!e.t.isShared || !!s.shareAmas[e.t.amasId]);
      events.push({ date: d, t: 'Prévu : ' + e.title + (hh && parseFloat(hh) > 0 ? ' (≈ ' + String(parseFloat(hh)).replace('.', ',') + ' h)' : ''), color: '#1c6316', tint: '#eef7ec', shared: shr });
    }));
    // Calendrier de sa copine (lien iCloud public) : masqué par défaut, sauf les événements épinglés, toujours visibles
    const gfName = ((s.gfCal || {}).name || '').trim() || 'Ma copine';
    if ((s.gfCal || {}).url && (!this.gfCache || this.gfCache.url !== s.gfCal.url) && !this._gfPending) { this._gfPending = true; setTimeout(() => { this._gfPending = false; this.gfRefresh(true); }, 800); }
    const gfPins = s.gfPins || {};
    const gfList = (this.gfCache && this.gfCache.events) || [];
    const gfEv = (g, pinned) => ({ date: g.date, t: (pinned ? '📌 ' : '') + gfName + ' · ' + g.t + (g.place ? ' · ' + g.place : ''), color: '#a3184a', tint: '#fde7ef', bg: '#d6457a', shared: false, gf: true,
      s: g.allDay ? undefined : g.s, e: g.allDay ? undefined : g.e, open: () => this.setState({ gfSel: g.key }) });
    if (s.calView !== 'partage' && (s.gfCal || {}).url) {
      const seen = {};
      gfList.forEach((g) => { seen[g.key] = true; if (s.gfOn || gfPins[g.key]) events.push(gfEv(g, !!gfPins[g.key])); });
      Object.keys(gfPins).forEach((k) => { if (!seen[k]) events.push(gfEv(Object.assign({ key: k }, gfPins[k]), true)); });
    }
    if (s.calView !== 'partage') (s.coffre.ups || []).filter((u) => !u.done && u.date).forEach((u) => events.push({ date: u.date, t: '€ ' + u.label + (u.amount ? ' · ' + u.amount.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €' : ''), color: '#1f5fbf', tint: '#e8f0fc', shared: false }));
    const tLabel = (e) => (e.s === undefined ? 'Journée' : (e.endless ? 'dès ' + fh(e.s) : fh(e.s) + '–' + fh(e.e)));
    const partage = s.calView === 'partage';
    s.shifts.forEach((sh2, i) => {
      if (sh2 && !sh2.repos) events.push({ date: addDays(WEEK0, i), t: (partage && R.travailDetail === false) ? 'Occupé' : 'Travail', color: '#ffffff', tint: '#3b3f52', shared: R.travail, s: sh2.s, e: sh2.e });
    });
    // Abonnement au calendrier partagé (app Calendrier de l'iPhone, Google…) : la liste est recalculée ici et synchronisée (clé « shareCal »)
    const SC = s.shareCal || {};
    if (SC.on && SC.token) {
      const lo = addDays(TODAY, -14), hi = addDays(TODAY, 180), fe = [];
      const workT = R.travailDetail === false ? 'Occupé' : 'Travail';
      events.forEach((e) => { if (!e.shared || e.gf || e.date < lo || e.date > hi) return; const t = e.t === 'Travail' ? workT : e.t; fe.push(e.s === undefined ? { d: e.date, t: t } : { d: e.date, t: t, s: e.s, e: e.e }); });
      if (R.travail !== false && s.shiftsNext && s.shiftsNext.week === addDays(WEEK0, 7)) (s.shiftsNext.days || []).forEach((sh2, i) => { if (sh2 && !sh2.repos) fe.push({ d: addDays(WEEK0, 7 + i), t: workT, s: sh2.s, e: sh2.e }); });
      fe.sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : (x.s || 0) - (y.s || 0)));
      const fj = JSON.stringify(fe);
      if (fj !== JSON.stringify(SC.ev || [])) setTimeout(() => { const c = this.state.shareCal || {}; if (c.on && JSON.stringify(c.ev || []) !== fj) this.setState({ shareCal: Object.assign({}, c, { ev: JSON.parse(fj) }) }); }, 0);
    }
    if (partage) events = events.filter((e) => e.shared);
    const evOn = (iso) => events.filter((e) => e.date === iso).sort((x, y) => (x.s === undefined ? -1 : (y.s === undefined ? 1 : x.s - y.s)));
    const monthBase = new Date(toD(TODAY).getFullYear(), toD(TODAY).getMonth() + (s.monthOff || 0), 1, 12);
    const mY = monthBase.getFullYear(), mM = monthBase.getMonth();
    const firstOff = (monthBase.getDay() + 6) % 7;
    const nDays = new Date(mY, mM + 1, 0, 12).getDate();
    const monthCells = [];
    const totalCells = Math.ceil((firstOff + nDays) / 7) * 7;
    for (let c = 0; c < totalCells; c++) {
      const dnum = c - firstOff + 1;
      if (dnum < 1 || dnum > nDays) { monthCells.push({ dn: '', aria: 'Case vide', dots: [], style: 'min-height: 48px; border: none; background: transparent', numStyle: '', select: () => {} }); continue; }
      const iso = mY + '-' + pad(mM + 1) + '-' + pad(dnum);
      const evs = evOn(iso);
      const isT = iso === TODAY, isSel = iso === s.selDay;
      monthCells.push({
        dn: dnum, aria: fmtLong(iso) + (evs.length ? ', ' + evs.length + ' élément(s)' : ''),
        dots: evs.slice(0, 3).map((e) => ({ style: 'width: 6px; height: 6px; border-radius: 999px; display: block; background: ' + (e.tint === '#3b3f52' ? '#3b3f52' : e.color) })),
        style: 'min-height: 48px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; border-radius: 10px; padding: 4px 0; ' + (isSel ? 'background: #eef6ec; border: 1.5px solid ' + accent : 'background: transparent; border: 1.5px solid transparent'),
        numStyle: 'width: 28px; height: 28px; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: ' + (isT ? '800; background: ' + accent + '; color: #ffffff' : '600; color: ' + (iso < TODAY ? '#8b8fa3' : '#1d1d2b')),
        select: () => this.setState({ selDay: iso })
      });
    }
    const weekHeads = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l) => ({ l: l }));
    const H0 = 7, H1 = 23, PX = 26;
    const hours = [];
    for (let h = H0; h < H1; h += 2) hours.push({ l: h + 'h', style: 'position: absolute; top: ' + ((h - H0) * PX - 2) + 'px; left: 0; font-size: 9px; color: #5f6377' });
    const weekCols = [];
    for (let i = 0; i < 7; i++) {
      const iso = addDays(s.weekStart, i), d = toD(iso), evs = evOn(iso);
      const isT = iso === TODAY, isSel = iso === s.selDay;
      weekCols.push({
        wd: WD[d.getDay()].replace('.', ''), dn: d.getDate(), aria: fmtLong(iso),
        headStyle: 'min-height: 44px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; border-radius: 10px; border: none; ' + (isT ? 'background: ' + accent + '; color: #ffffff' : (isSel ? 'background: #eef6ec; color: #1d1d2b' : 'background: #f6f7fa; color: #2b2e3d')),
        allday: evs.filter((e) => e.s === undefined).slice(0, 3).map((e) => ({ style: 'display: block; height: 6px; border-radius: 999px; background: ' + e.color })),
        blocks: evs.filter((e) => e.s !== undefined).map((e) => ({ l: e.bg ? e.t.slice(0, 14) : fh(e.s) + ' ' + fh(e.e), style: 'position: absolute; left: 1px; right: 1px; top: ' + ((Math.max(e.s, H0) - H0) * PX) + 'px; height: ' + Math.max(PX, (Math.min(e.e, H1) - Math.max(e.s, H0)) * PX) + 'px; border-radius: 6px; background: ' + (e.bg || '#3b3f52') + '; color: #ffffff; font-size: 9px; font-weight: 700; line-height: 1.2; padding: 3px 2px; overflow: hidden; display: block; text-align: center' })),
        select: () => this.setState({ selDay: iso })
      });
    }
    const wsD = toD(s.weekStart), weD = toD(addDays(s.weekStart, 6));
    const weekLabel = wsD.getDate() + (wsD.getMonth() !== weD.getMonth() ? ' ' + MONTHS[wsD.getMonth()].slice(0, 4) + '.' : '') + ' – ' + weD.getDate() + ' ' + MONTHS[weD.getMonth()];
    const selEvents = evOn(s.selDay).sort((x, y) => (x.s === undefined ? -1 : (y.s === undefined ? 1 : x.s - y.s))).map((e) => ({ t: e.t, time: tLabel(e), open: e.open || (() => {}), style: (e.s !== undefined ? 'font-size: 13px; font-weight: 600; line-height: 1.35; padding: 6px 10px; border-radius: 8px; background: ' + (e.bg || '#3b3f52') + '; color: #ffffff' : evStyle(e.color, e.tint)) + '; flex: 1; text-align: left' }));
    // Créneaux libres du jour sélectionné (entre 8 h et 22 h, hors travail), et temps de tâches prévu
    let selFree = '';
    const selIdx = diff(s.selDay) - diff(WEEK0);
    if (selIdx >= 0 && selIdx < 7 && s.shifts[selIdx]) {
      const sh = s.shifts[selIdx];
      const wins = sh.repos ? [[8, 22]] : [[8, sh.s - 0.5], [sh.e + 0.5, 22]].filter((w) => w[1] - w[0] >= 1);
      const busy = evOn(s.selDay).filter((e) => e.s !== undefined && e.tint !== '#3b3f52');
      const free = [];
      wins.forEach((w) => { let segs = [w]; busy.forEach((b) => { segs = segs.flatMap((g) => (b.e <= g[0] || b.s >= g[1] ? [g] : [[g[0], b.s], [b.e, g[1]]].filter((x) => x[1] - x[0] >= 1))); }); free.push(...segs); });
      const pl = s.plan ? (s.plan.days[selIdx] || []).reduce((acc, pid) => { const e = entry(pid); return acc + (e && !s.plan.fixed[pid] ? e.h : 0); }, 0) : 0;
      selFree = free.length ? 'Créneaux libres : ' + free.map((g) => fh(g[0]) + '–' + fh(g[1])).join(', ') + (pl ? ' · ' + hTxt(pl) + ' de tâches prévues' : '') : 'Pas de créneau libre ce jour-là.';
    }
    const nearEnd = addDays(TODAY, 7);
    const nearDays = [];
    for (let i = 0; i <= diff(nearEnd); i++) {
      const iso = addDays(TODAY, i);
      const evs = evOn(iso).map((e) => ({ open: e.open || (() => this.setState({ calMode: 'mois', selDay: iso })), t: e.s !== undefined ? e.t + ' · ' + tLabel(e) : e.t, style: 'border: none; text-align: left; width: 100%; ' + (e.s !== undefined ? 'font-size: 13px; font-weight: 600; padding: 6px 10px; border-radius: 8px; background: ' + (e.bg || '#3b3f52') + '; color: #ffffff' : evStyle(e.color, e.tint)) }));
      if (evs.length || i === 0) {
        const d = toD(iso);
        nearDays.push({ wd: i === 0 ? 'auj.' : WD[d.getDay()], dn: d.getDate(), events: evs, empty: evs.length === 0, badgeStyle: 'width: 52px; flex: none; border-radius: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 8px 0; ' + (i === 0 ? 'background: ' + accent + '; color: #ffffff' : 'background: #f0f1f6; color: #2b2e3d') });
      }
    }
    const farEvents = events.filter((e) => e.date > nearEnd).sort((x, y) => (x.date < y.date ? -1 : 1)).map((e) => ({ t: e.t, dateLabel: e.date.slice(0, 4) === '2027' ? fmtY(e.date) : fmt(e.date), style: evStyle(e.color, e.tint) + '; flex: 1' }));
    const seg = (on) => 'min-height: 42px; border: none; border-radius: 9px; font-size: 14px; font-weight: 700; ' + (on ? 'background: #ffffff; color: #1d1d2b; box-shadow: 0 1px 3px rgba(20,20,40,0.12)' : 'background: transparent; color: #4a4e63');
    const vpill = (on) => 'min-height: 36px; padding: 6px 12px; border-radius: 999px; font-size: 13px; font-weight: 700; ' + (on ? 'background: ' + accent + '; color: #ffffff; border: 1.5px solid ' + accent : 'background: #ffffff; color: #2b2e3d; border: 1.5px solid #c9ccd8');
    const ruleToggles = [
      { k: 'travail', l: 'Mes horaires de travail', sub: 'Partagés avec leur nom (« Travail »)' },
      { k: 'travailDetail', l: 'Garder le nom « Travail »', sub: 'Désactivé : affiché en « Occupé » à la place' },
      { k: 'evenements', l: 'Les événements', sub: 'Ex. : release party, concerts, tournages' },
      { k: 'grandes', l: 'Les grandes dates', sub: 'Ex. : fin de contrat, nouveau travail' },
      { k: 'organisation', l: 'Mon organisation de la semaine', sub: 'Les tâches prévues chaque jour, si elles sont partagées ou dans un Amas partagé' }
    ].map((r) => { const v = sw(R[r.k] !== false); return { l: r.l, sub: r.sub, switchStyle: v.track, knobStyle: v.knob, toggle: () => this.setState({ rules: Object.assign({}, this.state.rules, { [r.k]: this.state.rules[r.k] === false }) }) }; });
    const amasShare = AM.map((a) => ({ name: a.name, style: chip(!!s.shareAmas[a.id], a.color), toggle: () => this.setState({ shareAmas: Object.assign({}, this.state.shareAmas, { [a.id]: !this.state.shareAmas[a.id] }) }) }));

    const EF = s.evForm;
    const efSet = (patch) => this.setState({ evForm: Object.assign({}, this.state.evForm, patch) });
    const ef = !EF ? { title: '' } : {
      title: EF.id ? 'Modifier l’événement' : 'Nouvel événement',
      t: EF.t, onT: (ev) => efSet({ t: ev.target.value }), date: EF.date, onDate: (ev) => efSet({ date: ev.target.value }),
      s: EF.s, onS: (ev) => efSet({ s: ev.target.value }), e: EF.e, onE: (ev) => efSet({ e: ev.target.value }),
      place: EF.place, onPlace: (ev) => efSet({ place: ev.target.value }),
      shareChips: [[false, 'Seulement moi'], [true, 'Calendrier partagé']].map((o) => ({ l: o[1], style: chip(EF.shared === o[0]), pick: () => efSet({ shared: o[0] }) })),
      repeatChips: [[false, 'Une fois'], [true, 'Chaque année (anniversaire…)']].map((o) => ({ l: o[1], style: chip(EF.yearly === o[0]), pick: () => efSet({ yearly: o[0] }) })),
      bigChips: [[false, 'Événement normal'], [true, 'Grande date (frise du Board)']].map((o) => ({ l: o[1], style: chip(!!EF.big === o[0], '#8a5a00'), pick: () => efSet({ big: o[0] }) })),
      save: () => {
        const f = this.state.evForm; const t = (f.t || '').trim();
        if (!t || !f.date) { this.setState({ toast: 'Donne au moins un titre et une date.' }); return; }
        const old = (this.state.calEvents || []).find((x) => x.id === f.id) || {};
        const ev = Object.assign({}, old, { id: f.id || ('ev' + Date.now()), t: t, date: f.date, s: tParse(f.s), e: tParse(f.s) === null ? null : tParse(f.e), place: (f.place || '').trim(), shared: !!f.shared, yearly: !!f.yearly, big: !!f.big });
        const list = (this.state.calEvents || []).filter((x) => x.id !== ev.id).concat([ev]);
        this.setState({ calEvents: list, evForm: null, selDay: f.date, toast: 'Événement enregistré : ' + t + ' (' + fmt(f.date) + ')' });
      },
      cancel: () => this.setState({ evForm: null }),
      hasDelete: !!EF.id, del: () => this.setState({ calEvents: (this.state.calEvents || []).filter((x) => x.id !== EF.id), evForm: null, toast: 'Événement supprimé.' })
    };

    // ---------- Tableau de bord
    const kpis = [
      { value: upcoming.length, label: 'échéances dans les 7 jours' },
      { value: relances.length, label: 'relances et attentes en cours' },
      { value: blockedCount, label: 'tâches bloquées par une autre' },
      { value: s.inbox.length, label: 'éléments à trier dans la boîte' }
    ];
    const allDone = all.filter((t) => t.isDone && countable(t));
    const doneKpis = [
      { value: doneWeek.length, label: 'cette semaine' },
      { value: doneLastWeek.length, label: 'semaine dernière' },
      { value: allDone.length, label: 'depuis le début' }
    ];
    const cd = (iso, label, sub, color, tint) => ({ j: 'J-' + diff(iso), label: label, sub: sub, badgeStyle: 'min-width: 58px; padding: 8px 6px; border-radius: 10px; text-align: center; font-size: 15px; font-weight: 800; background: ' + tint + '; color: ' + color });
    const countdowns = bigEvents.slice(0, 3).map((e) => cd(e.date, e.t, fmt(e.date), e.color, '#f3f4f8'));
    // ---------- Habitudes
    const weekMon = addDays(TODAY, -((toD(TODAY).getDay() + 6) % 7));
    const weekDaysIso = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(weekMon, i));
    const fmtY2 = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
    // Série : depuis quand l'objectif est tenu. Avant la date de suivi (« track »), on part du principe qu'il était tenu depuis « since ».
    const streakOf = (h, log) => {
      const since = h.since || h.track || TODAY;
      const track = h.track || TODAY;
      if (h.per >= 7) {
        let start = since;
        const yest = addDays(TODAY, -1);
        // Hier non coché : la série reste « en attente » (on ne la casse pas tant que hier peut encore être coché)
        const pendingY = yest >= track && log.indexOf(yest) < 0;
        for (let d = pendingY ? addDays(TODAY, -2) : yest; d >= track; d = addDays(d, -1)) { if (log.indexOf(d) < 0) { start = addDays(d, 1); break; } }
        if (pendingY) {
          const n0 = start <= addDays(TODAY, -2) ? diff(addDays(TODAY, -2)) - diff(start) + 1 : 0;
          const w0 = Math.floor(n0 / 7);
          return { n: n0, big: String(n0), bigUnit: n0 > 1 ? 'jours' : 'jour', small: n0 >= 7 ? w0 + ' semaine' + (w0 > 1 ? 's' : '') + (n0 % 7 ? ' et ' + (n0 % 7) + ' j' : '') : '', pending: true, label: 'Hier n’est pas coché : si tu l’as fait, touche la lettre d’hier pour garder ta série.' };
        }
        const n = (start <= yest ? diff(yest) - diff(start) + 1 : 0) + (log.indexOf(TODAY) >= 0 ? 1 : 0);
        const from = log.indexOf(TODAY) >= 0 && start > yest ? TODAY : start;
        const w = Math.floor(n / 7);
        return { n: n, big: String(n), bigUnit: n > 1 ? 'jours' : 'jour', small: n >= 7 ? w + ' semaine' + (w > 1 ? 's' : '') + (n % 7 ? ' et ' + (n % 7) + ' j' : '') : '', label: n === 0 ? 'Pas encore de série : coche aujourd’hui pour la lancer' : 'Série en cours depuis le ' + fmtY2(from) };
      }
      const monOf = (iso) => addDays(iso, -((toD(iso).getDay() + 6) % 7));
      const thisMon = monOf(TODAY);
      let startMon = monOf(since);
      for (let m = addDays(thisMon, -7); m >= monOf(track); m = addDays(m, -7)) {
        const cnt = [0, 1, 2, 3, 4, 5, 6].filter((i) => log.indexOf(addDays(m, i)) >= 0).length;
        if (cnt < h.per) { startMon = addDays(m, 7); break; }
      }
      const curOk = [0, 1, 2, 3, 4, 5, 6].filter((i) => log.indexOf(addDays(thisMon, i)) >= 0).length >= h.per;
      const n = Math.max(0, Math.round((diff(thisMon) - diff(startMon)) / 7)) + (curOk ? 1 : 0);
      return { n: n, big: String(n), bigUnit: n > 1 ? 'semaines' : 'semaine', small: '', label: n === 0 ? 'Pas encore de série : objectif à atteindre cette semaine' : 'Objectif tenu chaque semaine depuis le ' + fmtY2(startMon < since ? since : startMon) };
    };
    const habitRows = (s.habits || []).filter((h) => s.habitEdit || !habPaused(h)).map((h) => {
      const log = (s.habitLog || {})[h.id] || [];
      const n = weekDaysIso.filter((d) => log.indexOf(d) >= 0).length;
      const doneToday = log.indexOf(TODAY) >= 0;
      const st = streakOf(h, log);
      return {
        streak: st.label, hasStreak: st.n > 0, pendingY: !!st.pending, big: st.big, bigUnit: st.bigUnit, small: st.small, hasSmall: !!st.small,
        bigStyle: 'font-size: 24px; font-weight: 800; line-height: 1; color: ' + (st.n > 0 ? '#9a5b00' : '#8b8fa3'), streakStyle: 'font-size: 12px; font-weight: 800; color: ' + (st.pending ? '#a3184a' : st.n > 0 ? '#9a5b00' : '#5f6377'), since: h.since || '',
        onSince: (ev) => { const v = ev.target.value; if (!v) return; this.setState({ habits: this.state.habits.map((x) => (x.id === h.id ? Object.assign({}, x, { since: v, track: v > (x.track || TODAY) ? v : (x.track || TODAY) }) : x)) }); },
        name: h.name, freqLabel: h.per >= 7 ? 'tous les jours' : h.per + ' fois par semaine',
        progress: n + ' / ' + h.per + ' cette semaine', doneToday: doneToday,
        aria: (doneToday ? 'Décocher ' : 'Cocher ') + h.name + ' pour aujourd’hui',
        toggleToday: () => toggleHabit(h.id, TODAY),
        checkStyle: 'width: 40px; height: 40px; flex-shrink: 0; border-radius: 12px; display: flex; align-items: center; justify-content: center; border: 2px solid ' + (doneToday ? accent : '#c9ccd8') + '; background: ' + (doneToday ? accent : '#ffffff'),
        weekDots: weekDaysIso.map((d) => (log.indexOf(d) >= 0 ? '●' : (d > TODAY ? '·' : '○'))).join(''),
        days: weekDaysIso.map((d) => { const on = log.indexOf(d) >= 0; const fut = d > TODAY; return { l: ['L', 'M', 'M', 'J', 'V', 'S', 'D'][weekDaysIso.indexOf(d)], aria: (on ? 'Décocher ' : 'Cocher ') + h.name + ' le ' + fmt(d), pick: () => { if (!fut) toggleHabit(h.id, d); }, style: 'width: 20px; height: 22px; padding: 0; border-radius: 6px; font-size: 10px; font-weight: 800; border: 1.5px solid ' + (on ? accent : '#d3d6e1') + '; background: ' + (on ? accent : (fut ? '#f3f4f8' : '#ffffff')) + '; color: ' + (on ? '#ffffff' : '#8b8fa3') + (fut ? '; opacity: 0.5' : '') }; }),
        dotsStyle: 'font-size: 12px; letter-spacing: 2px; color: ' + accent,
        bar: 'display: block; height: 100%; width: ' + Math.max(2, Math.min(100, Math.round(n / h.per * 100))) + '%; border-radius: 999px; background: ' + accent,
        remove: () => this.setState({ habits: this.state.habits.filter((x) => x.id !== h.id) }), removeAria: 'Retirer l’habitude ' + h.name,
        paused: habPaused(h), notPaused: !habPaused(h), pauseTxt: habPaused(h) ? '⏸ En pause jusqu’au ' + fmt(h.pausedUntil) + ' (pas de questions ni de rappels)' : '',
        pauseOpen: s.habPauseOpen === h.id, togglePause: () => this.setState({ habPauseOpen: this.state.habPauseOpen === h.id ? null : h.id }),
        pauseDate: s.habPauseDate || '',
        onPauseDate: (ev) => this.setState({ habPauseDate: ev.target.value }),
        doPause: () => { const v = this.state.habPauseDate; if (!v || v < TODAY) { this.setState({ toast: 'Choisis une date de reprise à venir.' }); return; } this.setState({ habPauseOpen: null, habPauseDate: '', habits: this.state.habits.map((x) => (x.id === h.id ? Object.assign({}, x, { pausedUntil: v, track: addDays(v, 1) > (x.track || TODAY) ? addDays(v, 1) : x.track }) : x)), toast: '« ' + h.name + ' » en pause jusqu’au ' + fmt(v) + '.' }); },
        resume: () => this.setState({ habits: this.state.habits.map((x) => (x.id === h.id ? Object.assign({}, x, { pausedUntil: null, track: TODAY }) : x)), toast: '« ' + h.name + ' » reprend aujourd’hui.' })
      };
    });
    // ---------- Archives
    const archItems = archTaskList.map((x) => ({ t: x.t.t, where: x.p.name, kindLabel: x.p.kind === 'liste' ? 'élément de liste' : 'tâche', restore: () => archiveTask(x.t.id, false), remove: () => deleteTask(x.t.id), removeLabel: 'Supprimer' }))
      .concat(archProjList.map((x) => ({ t: x.p.name, where: x.a.name.toUpperCase(), kindLabel: x.p.kind === 'liste' ? 'liste' : 'projet', restore: () => archiveProj(x.p.id, false), remove: () => deleteProj(x.p.id), removeLabel: 'Supprimer' })));

    const remaining = all.filter((t) => !t.isDone);
    const maxType = Math.max(1, ...Object.keys(TYPES).map((k) => remaining.filter((t) => t.type === k).length));
    const typeBars = Object.keys(TYPES).filter((k) => k !== 'L').map((k) => { const n = remaining.filter((t) => t.type === k).length; return { l: TYPES[k].label, n: n, bar: bar(Math.round((n / maxType) * 100), TYPES[k].bar) }; });
    const nextList = events.filter((e) => e.date >= TODAY && e.s === undefined).sort((x, y) => (x.date < y.date ? -1 : 1)).slice(0, 5).map((e) => ({ t: e.t, dateLabel: e.date.slice(0, 4) === '2027' ? fmtY(e.date) : fmt(e.date), style: evStyle(e.color, e.tint) + '; flex: 1' }));
    const BLOCKS = [{ id: 'sante', l: 'Santé des Amas' }, { id: 'faire', l: 'À faire maintenant' }, { id: 'charge', l: 'Charge' }, { id: 'dorment', l: 'Projets qui dorment' }, { id: 'frise', l: 'Grandes dates' }, { id: 'sport', l: 'Séries & Coffre' }, { id: 'kpi', l: 'Chiffres clés' }, { id: 'donebk', l: 'Accomplies' }, { id: 'next', l: 'Échéances' }, { id: 'types', l: 'Par type' }];
    const vis = {};
    const DEF_HIDDEN = { types: true, kpi: true };
    BLOCKS.forEach((b) => { vis[b.id] = s.hidden[b.id] === undefined ? !DEF_HIDDEN[b.id] : !s.hidden[b.id]; });
    const blockChips = BLOCKS.map((b) => ({ l: b.l, on: vis[b.id] ? 'true' : 'false', style: 'min-height: 40px; padding: 8px 12px; border-radius: 999px; font-size: 13px; font-weight: 700; ' + (vis[b.id] ? 'background: ' + accent + '; color: #ffffff; border: 1.5px solid ' + accent : 'background: #ffffff; color: #4a4e63; border: 1.5px dashed #b9bdcc'), toggle: () => this.setState({ hidden: Object.assign({}, this.state.hidden, { [b.id]: !!vis[b.id] }) }) }));

    // ---------- Coffre (finances)
    const CF = s.coffre;
    const eur = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
    const eur0 = (n) => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('fr-FR') + ' €';
    const num = (v) => { const x = parseFloat(String(v || '').replace(/\s/g, '').replace(',', '.')); return isNaN(x) ? null : Math.round(x * 100) / 100; };
    const setCF = (patch) => this.setState({ coffre: Object.assign({}, this.state.coffre, patch) });
    const accName = (id) => { if (id === 'tricount') return 'Payé par la coloc'; if (!id) return 'à déterminer'; const a = CF.accounts.find((x) => x.id === id); return a ? a.name : '—'; };
    const envName = (id) => { const e = CF.envs.find((x) => x.id === id); return e ? e.name : 'Sans enveloppe'; };
    const SRC = [['salaire', 'Salaire'], ['hsupp', 'Heures supp'], ['aides', 'Aides (CAF, prime)'], ['freelance', 'Freelance'], ['rembours', 'Remboursement'], ['autre', 'Autre']];
    const srcName = (k) => { const x = SRC.find((o) => o[0] === k); return x ? x[1] : 'Revenu'; };
    const partOf = (m) => (m.shared && typeof m.share === 'number' ? m.share : m.amount);
    const effect = (m, accId) => { let v = 0; if (m.kind === 'in' && m.acc === accId) v += m.amount; if (m.kind === 'out' && m.acc === accId) v -= m.amount; if (m.kind === 'move') { if (m.acc === accId) v -= m.amount; if (m.to === accId) v += m.amount; } return v; };
    const balOf = (a) => { const base = a.anchor ? a.anchor.amount : 0; const from = a.anchor ? a.anchor.seq : -1; return Math.round((base + CF.mvts.filter((m) => m.seq > from).reduce((acc, m) => acc + effect(m, a.id), 0)) * 100) / 100; };
    const known = (a) => !!a.anchor || CF.mvts.some((m) => m.acc === a.id || m.to === a.id);
    const monthKey = TODAY.slice(0, 7);
    const endOfMonth = addDays(monthKey + '-01', 40).slice(0, 7) + '-01';
    const total = CF.accounts.filter((a) => a.liquid).reduce((acc, a) => acc + balOf(a), 0);
    const reserved = CF.pots.reduce((acc, p) => acc + (p.saved || 0), 0);
    const liquid = total - reserved;
    const upOpen = CF.ups.filter((u) => !u.done);
    // Dépenses déjà notées et reliées à une dépense prévue (ex. plusieurs cadeaux pour « Kdo Noël famille »)
    const linkedOf = (u) => CF.mvts.filter((m) => m.upId === u.id && (m.upDate || '') === (u.date || '') && m.kind === 'out');
    const linkedSum = (u) => Math.round(linkedOf(u).reduce((acc, m) => acc + partOf(m), 0) * 100) / 100;
    const upLeft = (u) => Math.max(0, (u.amount || 0) - linkedSum(u));
    const upMonth = upOpen.filter((u) => u.date && u.date < endOfMonth && u.amount);
    const upMonthSum = upMonth.reduce((acc, u) => acc + upLeft(u), 0);
    const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const monthLabel = (k) => MOIS[parseInt(k.slice(5, 7), 10) - 1] + ' ' + k.slice(0, 4);
    const monthOf = (m) => m.per || m.date.slice(0, 7);
    const spentIn = (envId, mk) => CF.mvts.filter((m) => m.kind === 'out' && !m.tricount && m.env === envId && monthOf(m) === mk).reduce((acc, m) => acc + partOf(m), 0);
    // Tricount de la coloc : positif = la coloc te doit, négatif = tu dois à la coloc
    const triBal = Math.round(CF.mvts.reduce((acc, m) => {
      if (m.kind === 'out' && m.shared && !m.tricount) return acc + (m.acc === 'tricount' ? -partOf(m) : m.amount - partOf(m));
      if (m.tricount && m.kind === 'in') return acc - m.amount;
      if (m.tricount && m.kind === 'out') return acc + m.amount;
      return acc;
    }, 0) * 100) / 100;
    const triLabel = triBal > 0 ? 'La coloc te doit ' + eur(triBal) : (triBal < 0 ? 'Tu dois ' + eur(-triBal) + ' à la coloc' : 'Tricount à l’équilibre');
    // Catégorie automatique d'une dépense d'après son libellé : tes règles, puis ce que tu as déjà classé, puis des règles générales
    const normL = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(de|du|la|le|les|au|aux|a|avec|pour|et|en|x?\d+)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const hasEnv = (id) => CF.envs.some((e) => e.id === id);
    const guessEnv = (label) => {
      const l = normL(label); if (l.length < 3) return '';
      const RULES = [[/boisson.*(taf|travail|boulot)/, 'plaisirs'], [/peage/, 'sorties']];
      for (const r of RULES) if (r[0].test(l) && hasEnv(r[1])) return r[1];
      const past = CF.mvts.filter((m) => m.kind === 'out' && m.env && !m.tricount).slice().reverse();
      const ex = past.find((m) => normL(m.label) === l); if (ex) return ex.env;
      const w = l.split(' ')[0];
      const pre = past.filter((m) => normL(m.label).split(' ')[0] === w);
      if (w.length >= 4 && pre.length >= 2) { const cnt = {}; pre.forEach((m) => { cnt[m.env] = (cnt[m.env] || 0) + 1; }); const best = Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x])[0]; if (cnt[best] / pre.length >= 0.6) return best; }
      const GEN = [[/loyer|edf|engie|charges/, 'loyer'], [/essence|carburant|stationnement|parking|garage|vidange|pneu|controle technique/, 'voiture'], [/navigo|ratp|sncf|uber|bolt|velib|ticket metro/, 'transp'],
        [/spotify|netflix|deezer|abonnement|forfait|fibre|free|sfr|bouygues|orange|icloud|claude/, 'abo'], [/pharma|medecin|doctolib|dentiste|mutuelle/, 'sante'],
        [/clope|tabac|cbd|feuille|filtre|briquet/, 'tabac'], [/kdo|cadeau|anniv/, 'cadeaux'], [/resto|restau|mcdo|burger|kebab|bar|verre|cine|concert|soiree/, 'sorties'],
        [/courses|carrefour|franprix|monoprix|lidl|g20|picard|auchan|leclerc/, 'courses']];
      for (const r of GEN) if (r[0].test(l) && hasEnv(r[1])) return r[1];
      return '';
    };
    // Alerte quand le compte courant passe sous un seuil
    const bnpAcc = CF.accounts.find((a) => a.id === 'bnp');
    const bnpBal = bnpAcc && known(bnpAcc) ? balOf(bnpAcc) : null;
    const bnpTh = typeof CF.bnpAlert === 'number' ? CF.bnpAlert : 20;
    const bnpLow = bnpBal !== null && bnpTh > 0 && bnpBal < bnpTh;
    const nextSeq = () => (this.state.coffre.seq || 0) + 1;
    const fieldDefaults = { kind: 'out', amount: '', label: '', date: TODAY, acc: 'bnp', to: 'cash', env: '', src: 'salaire', sens: 'dette', who: '', recur: '', target: '', liquid: true, dir: 'add', shared: false, share: '', triDir: 'in' };
    const openForm = (f) => this.setState({ cfForm: Object.assign({}, fieldDefaults, (f.mode === 'debt' || f.mode === 'up') ? { date: '' } : {}, f.mode === 'up' && !f.id ? { acc: '' } : {}, f) });
    // Récurrence : '' (une fois), 'hebdo', ou 'm1' / 'm2' / 'm3' / 'm6' / 'm12' (tous les N mois, à un jour du mois)
    const normRec = (r) => (r === 'mensuel' ? 'm1' : (r === 'annuel' ? 'm12' : (r || '')));
    const recMonths = (r) => { const x = normRec(r); return x && x[0] === 'm' ? parseInt(x.slice(1), 10) : 0; };
    const REC_LABEL = { hebdo: 'chaque semaine', m1: 'chaque mois', m2: 'tous les 2 mois', m3: 'tous les 3 mois', m6: 'tous les 6 mois', m12: 'chaque année' };
    const recText = (u) => { const r = normRec(u.recur); if (!r) return ''; return REC_LABEL[r] + (r !== 'hebdo' && u.day ? ', le ' + u.day : ''); };
    const advance = (iso, recur, day) => {
      if (!iso) return iso;
      const r = normRec(recur);
      if (r === 'hebdo') return addDays(iso, 7);
      const n = recMonths(r); if (!n) return iso;
      const d = toD(iso); const want = day || d.getDate();
      const y = d.getFullYear(), m = d.getMonth() + n;
      const last = new Date(y, m + 1, 0).getDate();
      const nd = new Date(y, m, Math.min(want, last));
      return nd.getFullYear() + '-' + String(nd.getMonth() + 1).padStart(2, '0') + '-' + String(nd.getDate()).padStart(2, '0');
    };
    const firstAfter = (iso, recur, day) => { let d = advance(iso, recur, day); let guard = 0; while (d && d <= TODAY && guard < 60) { d = advance(d, recur, day); guard++; } return d; };
    const ckLog = (txt) => { if (this.state.ck) this.setState({ ck: Object.assign({}, this.state.ck, { log: (this.state.ck.log || []).concat([txt]) }) }); };
    const saveForm = () => {
      const f = this.state.cfForm; if (!f) return;
      const c = Object.assign({}, this.state.coffre);
      const amt = num(f.amount);
      const fail = (m) => this.setState({ toast: m });
      let msg = '';
      if (f.mode === 'mv') {
        if (!amt || amt <= 0) return fail('Indique un montant.');
        if (f.kind === 'move' && f.acc === f.to) return fail('Choisis deux comptes différents.');
        if (f.acc === 'tricount' && !(f.kind === 'out' && f.shared)) return fail('« Payé par la coloc » ne marche que pour une dépense commune.');
        const shareV = f.kind === 'out' && f.shared ? (num(f.share) !== null ? num(f.share) : Math.round(amt / 2 * 100) / 100) : undefined;
        if (shareV !== undefined && shareV > amt) return fail('Ta part ne peut pas dépasser le montant total.');
        const m = { kind: f.kind, amount: amt, label: (f.label || '').trim(), date: f.date || TODAY, acc: f.acc, to: f.kind === 'move' ? f.to : undefined, env: f.kind === 'out' ? (f.env || 'divers') : undefined, src: f.kind === 'in' ? f.src : undefined, shared: shareV !== undefined ? true : undefined, share: shareV , exc: f.kind === 'out' && f.exc ? true : undefined, per: f.kind === 'out' && f.per && f.per !== (f.date || TODAY).slice(0, 7) ? f.per : undefined };
        if (f.id) c.mvts = c.mvts.map((x) => (x.id === f.id ? Object.assign({}, x, m) : x));
        else { c.seq = (c.seq || 0) + 1; c.mvts = c.mvts.concat([Object.assign({ id: 'm' + Date.now(), seq: c.seq }, m)]); }
        if (f.upPart && !f.id) { const uu = c.ups.find((x) => x.id === f.upId); const last = c.mvts[c.mvts.length - 1]; if (uu && last) c.mvts = c.mvts.slice(0, -1).concat([Object.assign({}, last, { upId: uu.id, upDate: uu.date || '' })]); }
        if (f.upId && !f.upPart) c.ups = c.ups.map((u) => (u.id !== f.upId ? u : (normRec(u.recur) ? Object.assign({}, u, { date: advance(u.date || TODAY, u.recur, u.day), lastAmount: amt }) : Object.assign({}, u, { done: true }))));
        if (f.kind === 'out' && !f.id && !f.upId && f.isRec && f.rec) {
          const day = parseInt(f.day, 10) || toD(m.date).getDate();
          c.ups = c.ups.concat([{ id: 'u' + Date.now(), label: m.label || envName(m.env), amount: amt, date: firstAfter(m.date, f.rec, day), recur: f.rec, day: f.rec === 'hebdo' ? null : day, variable: !!f.variable, env: m.env, acc: m.acc === 'tricount' ? 'bnp' : m.acc }]);
        }
        if (f.debtId) c.debts = c.debts.map((d) => (d.id === f.debtId ? Object.assign({}, d, { settled: TODAY }) : d));
        msg = (shareV !== undefined ? 'Dépense commune' : (f.kind === 'in' ? 'Revenu' : (f.kind === 'out' ? 'Dépense' : 'Virement'))) + ' de ' + eur(amt) + (shareV !== undefined ? ' (ta part : ' + eur(shareV) + ')' : '') + (f.kind === 'move' ? ' : ' + accName(f.acc) + ' → ' + accName(f.to) : (f.kind === 'out' ? ' · ' + envName(f.env || 'divers') : ' · ' + srcName(f.src))) + (m.label ? ' (' + m.label + ')' : '');
      } else if (f.mode === 'tri') {
        if (!amt || amt <= 0) return fail('Indique un montant.');
        c.seq = (c.seq || 0) + 1;
        c.mvts = c.mvts.concat([{ id: 'm' + Date.now(), seq: c.seq, kind: f.triDir, amount: amt, label: f.triDir === 'in' ? 'Remboursement Tricount (coloc)' : 'Remboursement Tricount à la coloc', date: f.date || TODAY, acc: f.acc, tricount: true, src: f.triDir === 'in' ? 'rembours' : undefined }]);
        msg = 'Tricount : ' + (f.triDir === 'in' ? 'reçu ' : 'payé ') + eur(amt);
      } else if (f.mode === 'env') {
        const nm = (f.label || '').trim(); if (!nm) return fail('Donne un nom à l’enveloppe.');
        const e = { name: nm, budget: amt || 0 };
        if (f.id) c.envs = c.envs.map((x) => (x.id === f.id ? Object.assign({}, x, e) : x)); else c.envs = c.envs.concat([Object.assign({ id: 'e' + Date.now() }, e)]);
        msg = 'Enveloppe « ' + nm + ' » enregistrée';
      } else if (f.mode === 'pot') {
        const nm = (f.label || '').trim(); if (!nm) return fail('Donne un nom à la cagnotte.');
        const pt = { name: nm, target: num(f.target) };
        if (f.id) c.pots = c.pots.map((x) => (x.id === f.id ? Object.assign({}, x, pt) : x)); else c.pots = c.pots.concat([Object.assign({ id: 'p' + Date.now(), saved: 0 }, pt)]);
        msg = 'Cagnotte « ' + nm + ' » enregistrée';
      } else if (f.mode === 'potAdd') {
        if (!amt || amt <= 0) return fail('Indique un montant.');
        c.pots = c.pots.map((x) => (x.id === f.potId ? Object.assign({}, x, { saved: Math.max(0, Math.round(((x.saved || 0) + (f.dir === 'add' ? amt : -amt)) * 100) / 100) }) : x));
        const pn = (c.pots.find((x) => x.id === f.potId) || {}).name;
        msg = (f.dir === 'add' ? 'Mis de côté : ' : 'Repris : ') + eur(amt) + ' · ' + pn;
      } else if (f.mode === 'debt') {
        const who = (f.who || '').trim(); if (!who || !amt) return fail('Indique la personne et le montant.');
        const d = { sens: f.sens, who: who, amount: amt, label: (f.label || '').trim(), due: f.date || '' };
        if (f.id) c.debts = c.debts.map((x) => (x.id === f.id ? Object.assign({}, x, d) : x)); else c.debts = c.debts.concat([Object.assign({ id: 'd' + Date.now(), since: TODAY }, d)]);
        msg = (f.sens === 'dette' ? 'Je dois ' : 'On me doit ') + eur(amt) + (f.sens === 'dette' ? ' à ' : ' · ') + who;
      } else if (f.mode === 'up') {
        const lb = (f.label || '').trim(); if (!lb) return fail('Donne un nom à la dépense prévue.');
        const day = f.recur && f.recur !== 'hebdo' ? (parseInt(f.day, 10) || (f.date ? toD(f.date).getDate() : null)) : null;
        const u = { label: lb, amount: amt, date: f.date || '', recur: f.recur, day: day, variable: !!f.variable, env: f.env || 'divers', acc: f.acc };
        if (f.id) c.ups = c.ups.map((x) => (x.id === f.id ? Object.assign({}, x, u) : x)); else c.ups = c.ups.concat([Object.assign({ id: 'u' + Date.now() }, u)]);
        msg = 'Prévu : ' + lb + (amt ? ' · ' + eur(amt) : '') + (f.date ? ' · ' + fmt(f.date) : '');
      } else if (f.mode === 'acc') {
        const nm = (f.label || '').trim(); if (!nm) return fail('Donne un nom au compte.');
        const a = { name: nm, liquid: !!f.liquid };
        const aid = f.id || ('a' + Date.now());
        if (f.id) c.accounts = c.accounts.map((x) => (x.id === f.id ? Object.assign({}, x, a) : x)); else c.accounts = c.accounts.concat([Object.assign({ id: aid, sub: 'Compte', anchor: null }, a)]);
        if (amt !== null && f.amount !== '') { c.seq = c.seq || 0; c.accounts = c.accounts.map((x) => (x.id === aid ? Object.assign({}, x, { anchor: { amount: amt, seq: c.seq, date: TODAY } }) : x)); }
        msg = 'Compte « ' + nm + ' » enregistré';
      }
      this.setState({ coffre: c, cfForm: null, toast: this.state.ck ? '' : msg });
      if (this.state.ck && msg) ckLog(msg);
    };
    const delForm = () => {
      const f = this.state.cfForm; if (!f || !f.id) return;
      const c = Object.assign({}, this.state.coffre);
      const key = { mv: 'mvts', env: 'envs', pot: 'pots', debt: 'debts', up: 'ups', acc: 'accounts' }[f.mode];
      c[key] = c[key].filter((x) => x.id !== f.id);
      this.setState({ coffre: c, cfForm: null, toast: 'Supprimé.' });
    };
    // Écran : onglets
    const CFTABS = [['home', 'Accueil'], ['mv', 'Mouvements'], ['env', 'Enveloppes'], ['pots', 'Cagnottes'], ['debts', 'Dettes'], ['up', 'À venir'], ['report', 'Bilan']];
    const upLabelOf = (id) => { const u = CF.ups.find((x) => x.id === id); return u ? u.label : ''; };
    const mvRow = (m) => ({
      t: m.label || (m.kind === 'in' ? srcName(m.src) : (m.kind === 'out' ? envName(m.env) : 'Virement')),
      sub: fmt(m.date) + ' · ' + (m.kind === 'move' ? accName(m.acc) + ' → ' + accName(m.to) : (m.acc === 'tricount' ? 'payé par la coloc' : accName(m.acc)) + (m.tricount ? ' · Tricount' : ' · ' + (m.kind === 'in' ? srcName(m.src) : envName(m.env)))) + (m.shared ? ' · commune, ta part ' + eur(partOf(m)) : ''),
      linkTxt: m.upId && upLabelOf(m.upId) ? '↳ prévu : ' + upLabelOf(m.upId) : '', hasLink: !!(m.upId && upLabelOf(m.upId)),
      amt: (m.kind === 'in' ? '+' : (m.kind === 'out' ? '−' : '')) + eur(m.amount).replace('−', ''),
      amtStyle: 'font-size: 15px; font-weight: 800; white-space: nowrap; color: ' + (m.kind === 'in' ? '#1c6316' : (m.kind === 'out' ? '#a3184a' : '#3b3f52')),
      edit: () => openForm({ mode: 'mv', id: m.id, kind: m.kind, amount: String(m.amount).replace('.', ','), label: m.label, date: m.date, acc: m.acc, to: m.to || 'cash', env: m.env || '', src: m.src || 'salaire', exc: !!m.exc, per: m.per || '', shared: !!m.shared, share: m.shared ? String(m.share).replace('.', ',') : '' })
    });
    const mvSorted = CF.mvts.slice().sort((x, y) => (x.date !== y.date ? (x.date < y.date ? 1 : -1) : y.seq - x.seq));
    // Mouvements : filtre par compte / carte et regroupement par jour
    const mvAcc = s.cfMvAcc || '';
    const accUsed = CF.accounts.filter((a) => CF.mvts.some((m) => m.acc === a.id || m.to === a.id)).concat(CF.mvts.some((m) => m.acc === 'tricount') ? [{ id: 'tricount', name: 'Payé par la coloc' }] : []);
    const mvFiltered = mvSorted.filter((m) => !mvAcc || m.acc === mvAcc || m.to === mvAcc);
    const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    const dayTitle = (iso) => { const d = toD(iso); return (iso === TODAY ? 'Aujourd’hui · ' : (iso === addDays(TODAY, -1) ? 'Hier · ' : '')) + JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()] + (iso.slice(0, 4) !== TODAY.slice(0, 4) ? ' ' + iso.slice(0, 4) : ''); };
    const mvGroups = [];
    mvFiltered.forEach((m) => { let g = mvGroups[mvGroups.length - 1]; if (!g || g.iso !== m.date) { g = { iso: m.date, list: [] }; mvGroups.push(g); } g.list.push(m); });
    const signed = (m) => (m.kind === 'in' ? m.amount : (m.kind === 'out' ? -partOf(m) : (mvAcc ? (m.to === mvAcc ? m.amount : -m.amount) : 0)));
    const mvDays = mvGroups.map((g) => { const tot = Math.round(g.list.reduce((acc, m) => acc + signed(m), 0) * 100) / 100; return { title: dayTitle(g.iso), total: tot ? (tot > 0 ? '+' : '−') + eur(Math.abs(tot)) : '', totStyle: 'font-size: 12px; font-weight: 800; color: ' + (tot > 0 ? '#1c6316' : '#a3184a'), rows: g.list.map((m) => { const r = mvRow(m); r.sub = r.sub.replace(fmt(m.date) + ' · ', ''); return r; }) }; });
    const envRows = CF.envs.map((e) => {
      const sp = spentIn(e.id, monthKey);
      const pct = e.budget ? Math.round(sp / e.budget * 100) : 0;
      const over = e.budget && sp > e.budget;
      return {
        name: e.name, spent: eur0(sp), hasBudget: !!e.budget,
        info: e.budget ? eur0(sp) + ' sur ' + eur0(e.budget) + (over ? ' · dépassé de ' + eur0(sp - e.budget) : ' · reste ' + eur0(e.budget - sp)) : (sp ? eur0(sp) + ' dépensés · pas de budget' : 'Rien ce mois-ci · pas de budget'),
        bar: 'display: block; height: 100%; border-radius: 999px; width: ' + (e.budget ? Math.max(2, Math.min(100, pct)) : (sp ? 100 : 0)) + '%; background: ' + (over ? '#c2185b' : (e.budget ? accent : '#b9bdcc')),
        edit: () => openForm({ mode: 'env', id: e.id, label: e.name, amount: e.budget ? String(e.budget).replace('.', ',') : '' }),
        open: s.cfEnvOpen === e.id, toggle: () => this.setState({ cfEnvOpen: this.state.cfEnvOpen === e.id ? null : e.id }),
        arrow: s.cfEnvOpen === e.id ? '▾' : '›',
        mv: mvSorted.filter((m) => m.kind === 'out' && !m.tricount && m.env === e.id && monthOf(m) === monthKey).map(mvRow),
        noMv: !mvSorted.some((m) => m.kind === 'out' && !m.tricount && m.env === e.id && monthOf(m) === monthKey),
        add: () => openForm({ mode: 'mv', kind: 'out', env: e.id, envManual: true })
      };
    });
    const potRows = CF.pots.map((p) => ({
      name: p.name, saved: eur0(p.saved || 0), info: p.target ? eur0(p.saved || 0) + ' sur ' + eur0(p.target) + ' (' + Math.round((p.saved || 0) / p.target * 100) + ' %)' : eur0(p.saved || 0) + ' mis de côté · pas d’objectif',
      fill: 'position: absolute; left: 0; right: 0; bottom: 0; border-radius: 0 0 10px 10px; background: ' + accent + '; opacity: 0.85; height: ' + (p.target ? Math.max(4, Math.min(100, Math.round((p.saved || 0) / p.target * 100))) : ((p.saved || 0) > 0 ? 40 : 4)) + '%',
      add: () => openForm({ mode: 'potAdd', potId: p.id, dir: 'add' }),
      edit: () => openForm({ mode: 'pot', id: p.id, label: p.name, target: p.target ? String(p.target).replace('.', ',') : '' })
    }));
    const debtRow = (d) => ({
      who: d.who, amt: eur(d.amount), sub: (d.label ? d.label + ' · ' : '') + (d.settled ? 'réglée le ' + fmt(d.settled) : (d.due ? 'pour le ' + fmt(d.due) : 'sans date')),
      open: !d.settled,
      settle: () => openForm({ mode: 'mv', kind: d.sens === 'dette' ? 'out' : 'in', amount: String(d.amount).replace('.', ','), label: (d.sens === 'dette' ? 'Remboursement à ' : 'Remboursement de ') + d.who, debtId: d.id, src: 'rembours', env: 'divers' }),
      edit: () => openForm({ mode: 'debt', id: d.id, sens: d.sens, who: d.who, amount: String(d.amount).replace('.', ','), label: d.label, date: d.due })
    });
    const debtsOpen = CF.debts.filter((d) => !d.settled);
    const iOwe = debtsOpen.filter((d) => d.sens === 'dette').reduce((acc, d) => acc + d.amount, 0);
    const owedMe = debtsOpen.filter((d) => d.sens === 'creance').reduce((acc, d) => acc + d.amount, 0);
    const upSorted = upOpen.slice().sort((x, y) => ((x.date || '9999') < (y.date || '9999') ? -1 : 1));
    const setUps = (fn, toast) => { const c = Object.assign({}, this.state.coffre); fn(c); this.setState(Object.assign({ coffre: c }, toast ? { toast: toast } : {})); };
    const closeUp = (u) => setUps((c) => { const sp = linkedSum(u); c.ups = c.ups.map((x) => (x.id !== u.id ? x : (normRec(x.recur) ? Object.assign({}, x, { date: advance(x.date || TODAY, x.recur, x.day), lastAmount: sp || x.lastAmount }) : Object.assign({}, x, { done: true, spent: sp })))); }, '« ' + u.label + ' » clôturée' + (linkedSum(u) ? ' : ' + eur(linkedSum(u)) + ' dépensés pour ' + eur(u.amount || 0) + ' prévus.' : '.'));
    const upRow = (u) => ({
      ...(() => {
        const lk = linkedOf(u), sp = linkedSum(u), open = s.cfUpOpen === u.id;
        const cands = CF.mvts.filter((m) => m.kind === 'out' && !m.tricount && !m.upId && m.date >= addDays(TODAY, -45)).sort((x, y) => (x.env === u.env) !== (y.env === u.env) ? (x.env === u.env ? -1 : 1) : (x.date < y.date ? 1 : -1)).slice(0, 12);
        return {
          open: open, toggle: () => this.setState({ cfUpOpen: open ? null : u.id, cfUpLink: false }),
          hasLinked: lk.length > 0, noLinked: lk.length === 0,
          progress: sp ? eur(sp) + ' déjà dépensés' + (u.amount ? ' sur ' + eur(u.amount) + ' · reste ' + eur(Math.max(0, u.amount - sp)) + (sp > u.amount ? ' (dépassé de ' + eur(sp - u.amount) + ')' : '') : '') : '',
          progStyle: 'font-size: 12px; font-weight: 800; color: ' + (u.amount && sp > u.amount ? '#a3184a' : '#1c6316'),
          bar: 'display: block; height: 100%; border-radius: 999px; width: ' + (u.amount ? Math.max(2, Math.min(100, Math.round(sp / u.amount * 100))) : 0) + '%; background: ' + (u.amount && sp > u.amount ? '#c2185b' : '#1c6316'),
          linked: lk.map((m) => ({ t: m.label || envName(m.env), sub: fmt(m.date) + ' · ' + accName(m.acc), amt: '−' + eur(partOf(m)), unlink: () => setUps((c) => { c.mvts = c.mvts.map((x) => (x.id === m.id ? Object.assign({}, x, { upId: undefined, upDate: undefined }) : x)); }, 'Dépense déliée (elle reste dans tes mouvements).') })),
          addPart: () => openForm({ mode: 'mv', kind: 'out', label: '', env: u.env || '', envManual: !!u.env, acc: u.acc || 'bnp', upId: u.id, upPart: true, upLabel: u.label, date: TODAY }),
          linkOpen: open && !!s.cfUpLink, toggleLink: () => this.setState({ cfUpLink: !this.state.cfUpLink }), hasCands: cands.length > 0,
          cands: cands.map((m) => ({ t: (m.label || envName(m.env)) + ' · ' + eur(partOf(m)), sub: fmt(m.date) + ' · ' + envName(m.env), pick: () => setUps((c) => { c.mvts = c.mvts.map((x) => (x.id === m.id ? Object.assign({}, x, { upId: u.id, upDate: u.date || '' }) : x)); }, 'Reliée à « ' + u.label + ' ».') })),
          close: () => closeUp(u), payLabel: sp ? 'Clôturer' : 'Payée', payAct: sp ? () => closeUp(u) : null
        };
      })(),
      t: u.label, amt: u.amount ? (u.variable ? '≈ ' : '') + eur(u.amount) : 'montant à estimer',
      sub: (u.date ? fmt(u.date) : 'date à fixer') + (normRec(u.recur) ? ' · ' + recText(u) : '') + (u.variable ? ' · montant variable' : '') + ' · ' + envName(u.env),
      late: !!u.date && u.date < TODAY,
      pay: () => (linkedSum(u) ? closeUp(u) : openForm({ mode: 'mv', kind: 'out', amount: u.amount ? String(u.amount).replace('.', ',') : '', label: u.label, env: u.env, acc: u.acc || 'bnp', upId: u.id, upVariable: !!u.variable, date: u.date && u.date <= TODAY ? u.date : TODAY })),
      skip: () => { const c = Object.assign({}, this.state.coffre); c.ups = c.ups.map((x) => (x.id !== u.id ? x : (normRec(x.recur) ? Object.assign({}, x, { date: advance(x.date || TODAY, x.recur, x.day) }) : Object.assign({}, x, { done: true })))); this.setState({ coffre: c, toast: normRec(u.recur) ? '« ' + u.label + ' » décalée à la prochaine échéance.' : '« ' + u.label + ' » retirée.' }); },
      isRec: !!normRec(u.recur),
      accTxt: 'payé avec : ' + accName(u.acc),
      edit: () => openForm({ mode: 'up', id: u.id, label: u.label, amount: u.amount ? String(u.amount).replace('.', ',') : '', date: u.date, recur: normRec(u.recur), day: u.day ? String(u.day) : '', variable: !!u.variable, env: u.env, acc: u.acc === undefined ? 'bnp' : u.acc })
    });
    // Bilan du mois
    const months = Array.from(new Set(CF.mvts.map((m) => m.date.slice(0, 7)).concat([monthKey]))).sort();
    const rk = s.cfMonth && months.indexOf(s.cfMonth) >= 0 ? s.cfMonth : monthKey;
    const shiftM = (k, n) => { const d = new Date(parseInt(k.slice(0, 4), 10), parseInt(k.slice(5, 7), 10) - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
    const daysIn = (k) => new Date(parseInt(k.slice(0, 4), 10), parseInt(k.slice(5, 7), 10), 0).getDate();
    const firstDate = CF.mvts.map((m) => m.date).sort()[0] || TODAY;
    const firstMonth = firstDate.slice(0, 7);
    const isPartial = (k) => k === firstMonth && parseInt(firstDate.slice(8, 10), 10) > 3;
    const outsOf = (k) => CF.mvts.filter((m) => m.kind === 'out' && !m.tricount && monthOf(m) === k);
    const insOf = (k) => CF.mvts.filter((m) => m.kind === 'in' && !m.tricount && m.date.slice(0, 7) === k);
    const sumP = (list) => Math.round(list.reduce((acc, m) => acc + partOf(m), 0) * 100) / 100;
    const rIn = insOf(rk), rOut = outsOf(rk);
    const refunds = rIn.filter((m) => m.src === 'rembours').reduce((acc, m) => acc + m.amount, 0);
    const inSum = rIn.reduce((acc, m) => acc + m.amount, 0), outSum = sumP(rOut);
    const netOut = Math.max(0, outSum - refunds);
    const prevK = shiftM(rk, -1), hasPrev = months.indexOf(prevK) >= 0;
    const byEnv = CF.envs.map((e) => ({ id: e.id, name: e.name, budget: e.budget || 0, v: sumP(rOut.filter((m) => m.env === e.id)), pv: hasPrev ? sumP(outsOf(prevK).filter((m) => m.env === e.id)) : 0 })).filter((x) => x.v > 0 || x.pv > 0).sort((x, y) => y.v - x.v);
    const maxEnv = Math.max(1, ...byEnv.map((x) => x.v));
    const bySrc = SRC.map((o) => ({ name: o[1], v: rIn.filter((m) => m.src === o[0]).reduce((acc, m) => acc + m.amount, 0) })).filter((x) => x.v > 0);
    const isCur = rk === monthKey, elapsed = isCur ? _now.getDate() : daysIn(rk);
    const varOut = sumP(rOut.filter((m) => !m.exc));
    const perDay = elapsed ? varOut / elapsed : 0;
    const projected = isCur ? Math.round(outSum + perDay * (daysIn(rk) - elapsed)) : outSum;
    const topOut = rOut.slice().sort((x, y) => partOf(y) - partOf(x)).slice(0, 5);
    const grp = {};
    rOut.forEach((m) => { const k = normL(m.label) || m.env; if (!grp[k]) grp[k] = { label: m.label || envName(m.env), n: 0, v: 0 }; grp[k].n++; grp[k].v += partOf(m); });
    const repeats = Object.keys(grp).map((k) => grp[k]).filter((g) => g.n >= 3).sort((x, y) => y.v - x.v).slice(0, 5);
    // Prévoir les prochains mois : moyenne des mois complets (3 derniers), hors dépenses exceptionnelles
    let baseMonths = months.filter((k) => k < monthKey && !isPartial(k)).slice(-3);
    let baseNote = '';
    if (!baseMonths.length) { baseMonths = [monthKey]; baseNote = 'Basé sur ' + monthLabel(monthKey) + ' (mois en cours) : la moyenne s’affinera avec les mois suivants.'; }
    else baseNote = 'Moyenne de ' + baseMonths.map(monthLabel).join(', ') + (months.some(isPartial) ? ' (le premier mois, incomplet, n’est pas compté)' : '') + '.';
    const avgEnv = CF.envs.map((e) => { const v = baseMonths.reduce((acc, k) => acc + sumP(outsOf(k).filter((m) => m.env === e.id && !m.exc)), 0) / baseMonths.length; return { id: e.id, name: e.name, budget: e.budget || 0, avg: Math.round(v * 100) / 100, sugg: v > 0 ? Math.ceil(v / 5) * 5 : 0 }; }).filter((x) => x.avg > 0 || x.budget > 0).sort((x, y) => y.avg - x.avg);
    const suggTotal = avgEnv.reduce((acc, x) => acc + x.sugg, 0);
    const avgIn = baseMonths.reduce((acc, k) => acc + insOf(k).filter((m) => m.src !== 'rembours').reduce((a2, m) => a2 + m.amount, 0), 0) / baseMonths.length;
    const excList = CF.mvts.filter((m) => m.exc && m.kind === 'out' && baseMonths.indexOf(monthOf(m)) >= 0);
    const nextK = shiftM(monthKey, 1);
    const upNextMonth = CF.ups.filter((u) => !u.done && u.amount && u.date && u.date.slice(0, 7) === nextK);
    // Saisie de la semaine
    const sinceCheck = CF.mvts.filter((m) => m.seq > (CF.checkSeq || 0)).sort((x, y) => x.seq - y.seq);
    const CKSTEPS = [
      { k: 'review', t: 'Vérifier ce que tu as noté', d: sinceCheck.length ? 'Tu as noté ' + sinceCheck.length + ' mouvement' + (sinceCheck.length > 1 ? 's' : '') + ' depuis ta dernière saisie. Vérifie montants, comptes et enveloppes ; touche une ligne pour la corriger.' : 'Rien de noté depuis ta dernière saisie : on passe à la suite.', acts: [] },
      { k: 'in', t: 'Revenus reçus', d: 'Salaire, heures supp, aides, freelance… tout ce qui est rentré depuis ta dernière saisie.', acts: [['+ Ajouter un revenu', () => openForm({ mode: 'mv', kind: 'in' })]] },
      { k: 'out', t: 'Dépenses', d: 'Courses, transports, sorties, abonnements… Pas besoin d’être exhaustif la première fois : commence par les grosses.', acts: [['+ Ajouter une dépense', () => openForm({ mode: 'mv', kind: 'out' })]] },
      { k: 'cash', t: 'Espèces', d: 'As-tu retiré de l’argent, ou remis des espèces sur un compte ? Les dépenses payées en espèces se notent comme dépenses depuis « Espèces ».', acts: [['Retrait vers l’enveloppe', () => openForm({ mode: 'mv', kind: 'move', acc: 'bnp', to: 'cash' })], ['Dépense en espèces', () => openForm({ mode: 'mv', kind: 'out', acc: 'cash' })]] },
      { k: 'debts', t: 'Dettes & créances', d: 'Quelqu’un te doit de l’argent, ou tu en dois ? Un remboursement à noter ?', acts: [['+ Je dois', () => openForm({ mode: 'debt', sens: 'dette' })], ['+ On me doit', () => openForm({ mode: 'debt', sens: 'creance' })]] },
      { k: 'up', t: 'Dépenses à venir', d: 'Abonnements, factures, cadeaux, réparations… ce que tu sais déjà devoir payer.', acts: [['+ Ajouter une dépense prévue', () => openForm({ mode: 'up' })]] },
      { k: 'bal', t: 'Soldes réels', d: 'Regarde tes applis bancaires et compte l’enveloppe : indique le solde exact. Superama corrige s’il manque quelque chose.', acts: [] },
      { k: 'done', t: 'C’est fait !', d: '', acts: [] }
    ];
    const ckStep = s.ck ? Math.min(s.ck.step, CKSTEPS.length - 1) : 0;
    const finishBal = () => {
      const c = Object.assign({}, this.state.coffre);
      const notes = [];
      c.accounts = c.accounts.map((a) => {
        const v = num((this.state.ckBal || {})[a.id]);
        if (v === null) return a;
        const before = balOf(a);
        if (known(a) && Math.abs(before - v) >= 0.01) notes.push(a.name + ' : écart de ' + eur(v - before) + ' (une dépense ou un revenu oublié ?)');
        else notes.push(a.name + ' : ' + eur(v) + (known(a) ? ' · tout correspond' : ' · solde de départ'));
        return Object.assign({}, a, { anchor: { amount: v, seq: c.seq || 0, date: TODAY } });
      });
      c.lastCheck = TODAY; c.checkSeq = c.seq || 0;
      this.setState({ coffre: c, ck: Object.assign({}, this.state.ck, { step: ckStep + 1, log: (this.state.ck.log || []).concat(notes) }), ckBal: {} });
    };
    const ckCur = CKSTEPS[ckStep];
    const ck = {
      stepLabel: 'étape ' + (ckStep + 1) + ' sur ' + CKSTEPS.length,
      dots: CKSTEPS.map((x, i) => ({ style: 'width: 8px; height: 8px; border-radius: 999px; display: block; background: ' + (i <= ckStep ? accent : '#d3d6e1') })),
      title: ckCur.t, desc: ckCur.d, isBal: ckCur.k === 'bal', isDone: ckCur.k === 'done', hasDesc: !!ckCur.d,
      isReview: ckCur.k === 'review', reviewRows: sinceCheck.map(mvRow), nextLabelReview: sinceCheck.length ? 'Tout est correct' : 'Suivant',
      acts: ckCur.acts.map((a) => ({ l: a[0], pick: a[1] })),
      items: s.ck ? (s.ck.log || []).slice(-8).map((x) => ({ t: x })) : [],
      hasItems: !!(s.ck && (s.ck.log || []).length),
      balRows: CF.accounts.map((a) => ({ id: 'ckb-' + a.id, name: a.name, hint: known(a) ? 'Selon Superama : ' + eur(balOf(a)) : 'Pas encore de solde', value: (s.ckBal || {})[a.id] || '', onChange: (ev) => this.setState({ ckBal: Object.assign({}, this.state.ckBal, { [a.id]: ev.target.value }) }) })),
      nextLabel: ckCur.k === 'bal' ? 'Valider les soldes' : (ckCur.k === 'done' ? 'Terminer' : (ckCur.k === 'review' && sinceCheck.length ? 'Tout est correct' : 'Suivant')),
      next: () => { if (ckCur.k === 'bal') return finishBal(); if (ckCur.k === 'done') { this.setState({ ck: null, toast: 'Saisie du Coffre terminée. À dimanche prochain !' }); return; } this.setState({ ck: Object.assign({}, this.state.ck, { step: ckStep + 1 }) }); },
      back: () => (ckStep === 0 ? this.setState({ ck: null }) : this.setState({ ck: Object.assign({}, this.state.ck, { step: ckStep - 1 }) })),
      close: () => this.setState({ ck: null }),
      summary: 'Liquidités disponibles : ' + eur(liquid) + (upMonthSum ? ' · après les dépenses à venir ce mois-ci : ' + eur(liquid - upMonthSum) : '')
    };
    // Formulaire
    const F = s.cfForm;
    const fset = (patch) => this.setState({ cfForm: Object.assign({}, this.state.cfForm, patch) });
    let ff = { title: '', isMv: false };
    if (F) {
      const isMv = F.mode === 'mv';
      const isTri = F.mode === 'tri';
      const T = { mv: F.id ? 'Modifier le mouvement' : ({ in: 'Nouveau revenu', out: 'Nouvelle dépense', move: 'Virement entre comptes' })[F.kind], env: F.id ? 'Modifier l’enveloppe' : 'Nouvelle enveloppe', pot: F.id ? 'Modifier la cagnotte' : 'Nouvelle cagnotte', potAdd: 'Cagnotte « ' + ((CF.pots.find((p) => p.id === F.potId) || {}).name || '') + ' »', tri: 'Équilibrer le Tricount', debt: F.id ? 'Modifier' : (F.sens === 'dette' ? 'Je dois de l’argent' : 'On me doit de l’argent'), up: F.id ? 'Modifier la dépense prévue' : 'Nouvelle dépense prévue', acc: F.id ? 'Modifier le compte' : 'Nouveau compte' };
      const amountLabel = { tri: 'Montant', mv: F.kind === 'out' && F.shared ? 'Montant total payé' : 'Montant', env: 'Budget mensuel (laisse vide : pas de budget)', potAdd: 'Montant', debt: 'Montant', up: 'Montant (laisse vide si tu ne sais pas encore)', acc: 'Solde actuel (optionnel)' }[F.mode];
      const labelLabel = { mv: 'Libellé (optionnel)', env: 'Nom', pot: 'Nom', debt: 'Pour quoi ? (optionnel)', up: 'Quoi ?', acc: 'Nom du compte' }[F.mode];
      ff = {
        title: F.upPart ? 'Dépense pour « ' + F.upLabel + ' »' : T[F.mode], isMv: isMv,
        kindChips: isMv && !F.id ? [['out', 'Dépense'], ['in', 'Revenu'], ['move', 'Virement']].map((o) => ({ l: o[1], style: chip(F.kind === o[0]), pick: () => fset({ kind: o[0] }) })) : [],
        hasKind: isMv && !F.id,
        showAmount: !!amountLabel, amountLabel: amountLabel || '', amount: F.amount, onAmount: (ev) => fset({ amount: ev.target.value }),
        showLabel: !!labelLabel, labelLabel: labelLabel || '', label: F.label || '', onLabel: (ev) => { const v = ev.target.value; const g = (isMv && F.kind === 'out' && !F.envManual && !F.id) ? guessEnv(v) : ''; fset(g ? { label: v, env: g, envAuto: true } : (F.envAuto && !F.envManual ? { label: v, env: '', envAuto: false } : { label: v })); },
        labelPh: { mv: F.kind === 'in' ? 'Ex. : salaire de novembre' : 'Ex. : Carrefour, Navigo…', env: 'Ex. : Courses', pot: 'Ex. : Vacances', debt: 'Ex. : avance pour le resto', up: 'Ex. : abonnement Spotify', acc: 'Ex. : Livret A' }[F.mode] || '',
        showDate: ['mv', 'debt', 'up', 'tri'].indexOf(F.mode) >= 0, dateLabel: F.mode === 'mv' ? 'Date' : (F.mode === 'debt' ? 'À rembourser pour le (optionnel)' : 'Date prévue (optionnelle)'), date: F.date || '', onDate: (ev) => fset({ date: ev.target.value }),
        showAcc: isMv || isTri || F.mode === 'up', accLabel: isMv && F.kind === 'move' ? 'Depuis' : ((isMv && F.kind === 'in') || (isTri && F.triDir === 'in') ? 'Sur quel compte ?' : 'Payé avec'),
        accChips: CF.accounts.map((a) => ({ l: a.name, id: a.id })).concat(F.mode === 'up' ? [{ l: 'À déterminer', id: '' }] : []).concat(isMv && F.kind === 'out' && F.shared ? [{ l: 'Payé par la coloc', id: 'tricount' }] : []).map((a) => ({ l: a.l, style: chip(F.acc === a.id, '#1d1d2b'), pick: () => fset({ acc: a.id }) })),
        showShared: isMv && F.kind === 'out', sharedChips: [[false, 'Dépense perso'], [true, 'Dépense commune (Tricount)']].map((o) => ({ l: o[1], style: chip(!!F.shared === o[0], '#8a5a00'), pick: () => fset({ shared: o[0], acc: !o[0] && F.acc === 'tricount' ? 'bnp' : F.acc }) })),
        showShare: isMv && F.kind === 'out' && !!F.shared, share: F.share || '', onShare: (ev) => fset({ share: ev.target.value }),
        shareHint: 'Ta part (laisse vide pour la moitié' + (num(F.amount) ? ' : ' + eur(Math.round(num(F.amount) / 2 * 100) / 100) : '') + '). Seule ta part compte dans tes enveloppes ; le reste s’ajoute à ce que la coloc te doit.',
        showTriDir: isTri, triChips: [['in', 'La coloc me rembourse'], ['out', 'Je rembourse la coloc']].map((o) => ({ l: o[1], style: chip(F.triDir === o[0]), pick: () => fset({ triDir: o[0] }) })),
        showTo: isMv && F.kind === 'move', toChips: CF.accounts.map((a) => ({ l: a.name, style: chip(F.to === a.id, '#1d1d2b'), pick: () => fset({ to: a.id }) })),
        showEnv: (isMv && F.kind === 'out') || F.mode === 'up', envChips: CF.envs.map((e) => ({ l: e.name, style: chip(F.env === e.id, '#5a3db3'), pick: () => fset({ env: e.id, envManual: true, envAuto: false }) })),
        envAutoHint: F.envAuto && !F.envManual && F.env ? 'Catégorie proposée automatiquement d’après le libellé : « ' + envName(F.env) + ' ». Touche une autre enveloppe si elle ne convient pas.' : '', hasEnvAuto: !!(F.envAuto && !F.envManual && F.env),
        showSrc: isMv && F.kind === 'in', srcChips: SRC.map((o) => ({ l: o[1], style: chip(F.src === o[0], '#1c6316'), pick: () => fset({ src: o[0] }) })),
        showWho: F.mode === 'debt', who: F.who || '', onWho: (ev) => fset({ who: ev.target.value }), whoLabel: F.sens === 'dette' ? 'À qui ?' : 'Qui ?',
        showSens: F.mode === 'debt', sensChips: [['dette', 'Je dois'], ['creance', 'On me doit']].map((o) => ({ l: o[1], style: chip(F.sens === o[0], '#a3184a'), pick: () => fset({ sens: o[0] }) })),
        showRecur: F.mode === 'up', recurChips: [['', 'Une fois'], ['hebdo', 'Chaque semaine'], ['m1', 'Chaque mois'], ['m2', 'Tous les 2 mois'], ['m3', 'Tous les 3 mois'], ['m6', 'Tous les 6 mois'], ['m12', 'Chaque année']].map((o) => ({ l: o[1], style: chip(normRec(F.recur) === o[0], '#1f4f99'), pick: () => fset({ recur: o[0] }) })),
        showUpDay: F.mode === 'up' && !!normRec(F.recur) && normRec(F.recur) !== 'hebdo',
        showExc: isMv && F.kind === 'out',
        excChips: [[false, 'Dépense normale'], [true, 'Exceptionnelle']].map((o) => ({ l: o[1], style: chip(!!F.exc === o[0], '#8a4b00'), pick: () => fset({ exc: o[0] }) })),
        excHint: F.exc ? 'Elle reste dans tes comptes, mais n’est pas comptée dans les moyennes du Bilan (budgets conseillés).' : '',
        perChips: (() => { const dk = (F.date || TODAY).slice(0, 7); const sh = (k, n) => { const d = new Date(parseInt(k.slice(0, 4), 10), parseInt(k.slice(5, 7), 10) - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }; return [sh(dk, -1), dk, sh(dk, 1)].map((k) => ({ l: MOIS[parseInt(k.slice(5, 7), 10) - 1], style: chip((F.per || dk) === k, '#1f4f99').replace('min-height: 40px', 'min-height: 34px'), pick: () => fset({ per: k }) })); })(),
        showIsRec: isMv && F.kind === 'out' && !F.id && !F.upId, isRecChips: [[false, 'Dépense ponctuelle'], [true, 'Dépense récurrente']].map((o) => ({ l: o[1], style: chip(!!F.isRec === o[0], '#1f4f99'), pick: () => fset({ isRec: o[0], rec: o[0] && !F.rec ? 'm1' : F.rec }) })),
        showRecOpts: isMv && F.kind === 'out' && !F.id && !F.upId && !!F.isRec,
        recOptChips: [['hebdo', 'Chaque semaine'], ['m1', 'Chaque mois'], ['m2', 'Tous les 2 mois'], ['m3', 'Tous les 3 mois'], ['m6', 'Tous les 6 mois'], ['m12', 'Chaque année']].map((o) => ({ l: o[1], style: chip(F.rec === o[0], '#1f4f99'), pick: () => fset({ rec: o[0] }) })),
        showRecDay: (isMv && !!F.isRec && F.rec !== 'hebdo') || (F.mode === 'up' && !!normRec(F.recur) && normRec(F.recur) !== 'hebdo'),
        day: F.day || '', onDay: (ev) => fset({ day: ev.target.value.replace(/[^0-9]/g, '').slice(0, 2) }), dayPh: 'Ex. : ' + (F.date ? toD(F.date).getDate() : 2),
        showVariable: (isMv && !!F.isRec) || F.mode === 'up', variableChips: [[false, 'Montant fixe'], [true, 'Montant variable (à confirmer)']].map((o) => ({ l: o[1], style: chip(!!F.variable === o[0], '#8a5a00'), pick: () => fset({ variable: o[0] }) })),
        showTarget: F.mode === 'pot', target: F.target || '', onTarget: (ev) => fset({ target: ev.target.value }),
        showDir: F.mode === 'potAdd', dirChips: [['add', 'Mettre de côté'], ['take', 'Reprendre']].map((o) => ({ l: o[1], style: chip(F.dir === o[0]), pick: () => fset({ dir: o[0] }) })),
        showLiquid: F.mode === 'acc', liquidChips: [[true, 'Compte dans les liquidités'], [false, 'Épargne bloquée / à part']].map((o) => ({ l: o[1], style: chip(F.liquid === o[0]), pick: () => fset({ liquid: o[0] }) })),
 hint: isTri ? triLabel + '. Note ici l’argent qui passe réellement entre toi et la coloc pour équilibrer le Tricount.' : F.mode === 'potAdd' ? 'L’argent reste sur ton compte, mais il ne compte plus dans tes liquidités disponibles.' : (F.upPart ? 'Cette dépense sera reliée à « ' + F.upLabel + ' » : elle compte dans le montant prévu, sans doublon. ' : '') + (F.upId && !F.upPart ? (F.upVariable ? 'Montant variable : vérifie le montant réel (relevé, avis APL…) et corrige-le si besoin. ' : '') + 'La dépense prévue sera marquée payée (ou passera à la prochaine échéance si elle se répète).' : (F.debtId ? 'La dette sera marquée réglée.' : (F.mode === 'acc' ? 'Le solde actuel sert de point de départ : les mouvements notés ensuite s’y ajoutent.' : ''))),
        hasAlt: !!F.debtId, altLabel: 'Juste marquer réglée (sans mouvement sur mes comptes)',
        alt: () => { const c = Object.assign({}, this.state.coffre); c.debts = c.debts.map((d) => (d.id === F.debtId ? Object.assign({}, d, { settled: TODAY }) : d)); this.setState({ coffre: c, cfForm: null, toast: 'Marquée réglée.' }); },
        save: saveForm, cancel: () => this.setState({ cfForm: null }), hasDelete: !!F.id && F.mode !== 'potAdd', del: delForm
      };
      ff.hasHint = !!ff.hint;
    }
    const cfLastCheck = CF.lastCheck ? 'Dernière saisie : ' + fmt(CF.lastCheck) : 'Aucune saisie pour l’instant';
    const cf = {
      tabs: CFTABS.map((o) => ({ l: o[1], style: chip(s.cfTab === o[0]).replace('min-height: 40px', 'min-height: 38px; white-space: nowrap; flex-shrink: 0'), pick: () => this.setState({ cfTab: o[0] }) })),
      isHome: s.cfTab === 'home', isMv: s.cfTab === 'mv', isEnv: s.cfTab === 'env', isPots: s.cfTab === 'pots', isDebts: s.cfTab === 'debts', isUp: s.cfTab === 'up', isReport: s.cfTab === 'report',
      liquid: eur(liquid), liquidNeg: liquid < 0,
      bnpLow: bnpLow, bnpTxt: (bnpAcc ? bnpAcc.name : 'Compte courant') + ' : ' + eur(bnpBal || 0) + ', sous ton seuil d’alerte de ' + eur(bnpTh) + '.',
      bnpThLabel: 'Alerte ' + (bnpAcc ? bnpAcc.name : 'compte courant') + ' : ' + (bnpTh > 0 ? 'sous ' + eur(bnpTh) : 'désactivée'),
      bnpThChips: [0, 20, 50, 100, 200].map((v) => ({ l: v ? v + ' €' : 'Off', style: chip(bnpTh === v).replace('min-height: 40px', 'min-height: 34px'), pick: () => this.setState({ coffre: Object.assign({}, this.state.coffre, { bnpAlert: v }) }) })),
      bnpSetOpen: !!s.bnpSetOpen, bnpSetToggle: () => this.setState({ bnpSetOpen: !this.state.bnpSetOpen }),
      heroSub: 'Sur les comptes : ' + eur(total) + (reserved ? ' · mis de côté : ' + eur(reserved) : ''),
      heroAfter: upMonthSum ? 'Après les dépenses prévues d’ici fin ' + MOIS[parseInt(monthKey.slice(5, 7), 10) - 1] + ' : ' + eur(liquid - upMonthSum) : 'Aucune dépense chiffrée prévue d’ici la fin du mois',
      heroDebts: [(iOwe || owedMe) ? 'Tu dois ' + eur(iOwe) + ' · on te doit ' + eur(owedMe) : '', triBal ? 'Tricount : ' + triLabel.toLowerCase() : ''].filter((x) => !!x).join(' · '),
      hasHeroDebts: !!(iOwe || owedMe || triBal),
      triLabel: triLabel, triOpen: () => openForm({ mode: 'tri', triDir: triBal < 0 ? 'out' : 'in', amount: triBal ? String(Math.abs(triBal)).replace('.', ',') : '' }), triNote: 'Quand tu paies une charge commune en entier, note-la comme « Dépense commune » : seule ta part compte, le reste est suivi ici.',
      lastCheck: cfLastCheck,
      startCheck: () => this.setState({ ck: { step: 0, log: [] }, ckBal: {} }),
      addOut: () => openForm({ mode: 'mv', kind: 'out' }), addIn: () => openForm({ mode: 'mv', kind: 'in' }), addMove: () => openForm({ mode: 'mv', kind: 'move' }),
      accounts: CF.accounts.map((a) => ({ name: a.name, sub: a.sub || '', bal: known(a) ? eur(balOf(a)) : 'à renseigner', note: (a.anchor ? 'pointé le ' + fmt(a.anchor.date) : 'pas encore pointé') + (a.liquid ? '' : ' · à part'), edit: () => openForm({ mode: 'acc', id: a.id, label: a.name, liquid: a.liquid, amount: '' }) })),
      addAcc: () => openForm({ mode: 'acc', liquid: true }),
      envTop: envRows.slice(0, 6), envRows: envRows, addEnv: () => openForm({ mode: 'env' }), envMonth: 'Ce mois-ci (' + monthLabel(monthKey) + ')',
      pots: potRows, addPot: () => openForm({ mode: 'pot' }),
      upNext: upSorted.slice(0, 4).map(upRow), upRows: upSorted.map(upRow), hasUp: upSorted.length > 0, addUp: () => openForm({ mode: 'up' }),
      upDone: CF.ups.filter((u) => u.done).map((u) => ({ t: u.label + (u.amount ? ' · ' + eur(u.amount) : '') })), hasUpDone: CF.ups.some((u) => u.done),
      mvView: s.cfMvView || 'all', isMvAll: (s.cfMvView || 'all') === 'all', isMvRec: s.cfMvView === 'rec',
      mvViewChips: [['all', 'Tous les mouvements'], ['rec', 'Récurrentes']].map((o) => ({ l: o[1], style: chip((s.cfMvView || 'all') === o[0]), pick: () => this.setState({ cfMvView: o[0] }) })),
      recRows: upOpen.filter((u) => !!normRec(u.recur)).sort((x, y) => ((x.date || '9') < (y.date || '9') ? -1 : 1)).map((u) => Object.assign(upRow(u), { sub: (u.date ? fmt(u.date) : 'date à fixer') + (u.variable ? ' · montant variable' : '') + ' · ' + envName(u.env), freq: recText(u), monthly: u.amount ? (normRec(u.recur) === 'hebdo' ? '≈ ' + eur(u.amount * 52 / 12) : eur(u.amount / recMonths(u.recur))) + ' / mois' : '' })),
      hasRec: upOpen.some((u) => !!normRec(u.recur)), noRec: !upOpen.some((u) => !!normRec(u.recur)),
      recTotal: 'Environ ' + eur(upOpen.filter((u) => !!normRec(u.recur) && u.amount).reduce((acc, u) => acc + (normRec(u.recur) === 'hebdo' ? u.amount * 52 / 12 : u.amount / recMonths(u.recur)), 0)) + ' par mois de dépenses récurrentes',
      addRec: () => openForm({ mode: 'up', recur: 'm1' }),
      dueNow: upOpen.filter((u) => u.date && u.date <= TODAY).sort((x, y) => (x.date < y.date ? -1 : 1)).map(upRow), hasDueNow: upOpen.some((u) => u.date && u.date <= TODAY),
      mvRecent: mvSorted.slice(0, 5).map(mvRow), mvRows: mvSorted.map(mvRow),
      mvDays: mvDays, noMvFiltered: mvFiltered.length === 0 && CF.mvts.length > 0,
      mvAccChips: [{ id: '', name: 'Tous les comptes' }].concat(accUsed).map((a) => ({ l: a.name, style: chip(mvAcc === a.id).replace('min-height: 40px', 'min-height: 36px; white-space: nowrap; flex-shrink: 0'), pick: () => this.setState({ cfMvAcc: a.id }) })),
      mvAccInfo: mvAcc ? (() => { const a = CF.accounts.find((x) => x.id === mvAcc); return mvFiltered.length + ' mouvement' + (mvFiltered.length > 1 ? 's' : '') + (a && known(a) ? ' · solde actuel : ' + eur(balOf(a)) : ''); })() : '',
      hasMvAccInfo: !!mvAcc, hasMv: CF.mvts.length > 0, noMv: CF.mvts.length === 0,
      debtsOwe: CF.debts.filter((d) => d.sens === 'dette').map(debtRow), debtsOwed: CF.debts.filter((d) => d.sens === 'creance').map(debtRow),
      noOwe: !CF.debts.some((d) => d.sens === 'dette'), noOwed: !CF.debts.some((d) => d.sens === 'creance'),
      oweTotal: eur(iOwe), owedTotal: eur(owedMe),
      addDebt: () => openForm({ mode: 'debt', sens: 'dette' }), addCredit: () => openForm({ mode: 'debt', sens: 'creance' }),
      monthChips: months.map((k) => ({ l: monthLabel(k), style: chip(k === rk), pick: () => this.setState({ cfMonth: k }) })),
      rTitle: 'Bilan de ' + monthLabel(rk), rIn: eur(inSum), rOut: eur(outSum), rNet: (inSum - outSum >= 0 ? '+' : '') + eur(inSum - outSum).replace('−', '−'),
      rNetStyle: 'font-size: 22px; font-weight: 800; color: ' + (inSum - outSum >= 0 ? '#1c6316' : '#a3184a'),
      rNote: [isPartial(rk) ? 'Mois incomplet : données à partir du ' + fmt(firstDate) + '.' : '', isCur ? 'Mois en cours (jusqu’au ' + fmt(TODAY) + ').' : ''].filter(Boolean).join(' '), hasRNote: isPartial(rk) || isCur,
      hasRefunds: refunds > 0, rRefunds: 'Dont ' + eur(refunds) + ' de remboursements reçus → dépenses nettes : ' + eur(netOut),
      rPerDay: eur(perDay) + ' / jour en moyenne' + (rOut.some((m) => m.exc) ? ' (hors exceptionnelles)' : ''),
      hasProj: isCur && elapsed < daysIn(rk), rProj: 'À ce rythme, ≈ ' + eur(projected) + ' de dépenses d’ici la fin du mois (estimation).',
      rEnv: byEnv.map((x, i) => {
        const d = Math.round((x.v - x.pv) * 100) / 100;
        const list = rOut.filter((m) => m.env === x.id).sort((a2, b2) => partOf(b2) - partOf(a2));
        return {
          name: (i < 3 ? (i + 1) + '. ' : '') + x.name, v: eur(x.v),
          pct: outSum ? Math.round(x.v / outSum * 100) + ' %' : '',
          delta: hasPrev && !isPartial(prevK) ? (d === 0 ? '= ' + MOIS[parseInt(prevK.slice(5, 7), 10) - 1] : (d > 0 ? '▲ +' : '▼ −') + eur(Math.abs(d)) + ' vs ' + MOIS[parseInt(prevK.slice(5, 7), 10) - 1].slice(0, 4) + '.') : '',
          deltaStyle: 'font-size: 11px; font-weight: 800; color: ' + (d > 0 ? '#a3184a' : '#1c6316'),
          budgetTxt: x.budget ? (x.v > x.budget ? 'Budget ' + eur(x.budget) + ' dépassé de ' + eur(x.v - x.budget) : 'Budget ' + eur(x.budget) + ' · reste ' + eur(x.budget - x.v)) : '',
          budgetStyle: 'font-size: 11px; font-weight: 700; color: ' + (x.budget && x.v > x.budget ? '#a3184a' : '#5f6377'),
          bar: 'display: block; height: 100%; border-radius: 999px; background: ' + (i < 3 ? '#a3184a' : '#c9ccd8') + '; width: ' + Math.max(3, Math.round(x.v / maxEnv * 100)) + '%',
          open: s.cfREnv === x.id, toggle: () => this.setState({ cfREnv: this.state.cfREnv === x.id ? null : x.id }),
          rows: list.map((m) => { const r = mvRow(m); return r; })
        };
      }),
      hasREnv: byEnv.length > 0, noREnv: byEnv.length === 0,
      rSrc: bySrc.map((x) => ({ name: x.name, v: eur(x.v) })), hasRSrc: bySrc.length > 0,
      rTop: topOut.map((m) => ({ t: m.label || envName(m.env), sub: fmt(m.date) + ' · ' + envName(m.env) + (m.exc ? ' · exceptionnelle' : ''), v: '−' + eur(partOf(m)), edit: () => openForm({ mode: 'mv', id: m.id, kind: m.kind, amount: String(m.amount).replace('.', ','), label: m.label, date: m.date, acc: m.acc, to: m.to || 'cash', env: m.env || '', src: m.src || 'salaire', exc: !!m.exc, per: m.per || '', shared: !!m.shared, share: m.shared ? String(m.share).replace('.', ',') : '' }) })), hasRTop: topOut.length > 0,
      rRep: repeats.map((g) => ({ t: g.label, v: eur(g.v), sub: g.n + ' fois · ≈ ' + eur(g.v / g.n) + ' / fois' })), hasRRep: repeats.length > 0,
      fBase: baseNote,
      fRows: avgEnv.map((x) => ({ name: x.name, avg: eur(x.avg), sugg: x.sugg ? eur(x.sugg) : '—', cur: x.budget ? eur(x.budget) : 'aucun', diff: x.budget && x.sugg && x.budget !== x.sugg })),
      hasF: avgEnv.length > 0,
      fTotal: 'À prévoir ≈ ' + eur(suggTotal) + ' / mois', fIn: avgIn ? 'Rentrées moyennes (hors remboursements) : ' + eur(avgIn) + ' → reste ≈ ' + eur(avgIn - suggTotal) + ' / mois pour les cagnottes ou l’imprévu.' : '',
      fInStyle: 'font-size: 13px; font-weight: 700; line-height: 1.4; color: ' + (avgIn - suggTotal >= 0 ? '#1c6316' : '#a3184a'),
      hasFIn: avgIn > 0,
      fExc: excList.length ? 'Non comptées (exceptionnelles) : ' + excList.map((m) => (m.label || envName(m.env)) + ' ' + eur(partOf(m))).join(', ') + '.' : 'Astuce : marque une grosse dépense ponctuelle (rattrapage de facture, réparation…) comme « Exceptionnelle » pour qu’elle ne fausse pas les moyennes.',
      fUp: upNextMonth.length ? 'Déjà prévu en ' + monthLabel(nextK) + ' : ' + upNextMonth.map((u) => u.label + ' ' + eur(u.amount)).join(', ') + '.' : '', hasFUp: upNextMonth.length > 0,
      applyBudgets: () => { const c = Object.assign({}, this.state.coffre); const m0 = {}; avgEnv.forEach((x) => { if (x.sugg) m0[x.id] = x.sugg; }); c.envs = c.envs.map((e) => (m0[e.id] ? Object.assign({}, e, { budget: m0[e.id] }) : e)); this.setState({ coffre: c, toast: 'Budgets mis à jour (' + Object.keys(m0).length + ' enveloppes). Tu peux les ajuster dans Budget.' }); },
      rHint: byEnv.length ? 'Les 3 plus gros postes sont en rouge. Touche une enveloppe pour voir ses dépenses.' : 'Note tes premières dépenses : le bilan se remplira tout seul.'
    };

    // ---------- Board
    const weekEndIso = addDays(TODAY, 6 - ((toD(TODAY).getDay() + 6) % 7));
    const weekMonIso = addDays(weekEndIso, -6);
    const bSante = AM.map((a) => {
      const ts = all.filter((t) => t.amasId === a.id && countable(t) && t.type !== 'L');
      const open = ts.filter((t) => !t.isDone);
      const late = open.filter((t) => t.due && t.dueMode !== 'after' && t.due < TODAY);
      const blocked = open.filter((t) => t.blocked);
      const waiting = open.filter((t) => t.type === 'A' || t.type === 'V');
      const doable = open.filter((t) => !t.blocked && t.type !== 'A' && t.type !== 'C' && t.type !== 'H');
      const nextT = open.filter((t) => t.due && t.due >= TODAY && t.dueMode !== 'after').sort((x, y) => (x.due < y.due ? -1 : 1))[0];
      const spent = ts.reduce((acc, t) => acc + (t.spentLog || []).filter((x) => x.date >= weekMonIso && x.date <= weekEndIso).reduce((q, x) => q + x.h, 0), 0)
        + ts.filter((t) => t.isDone && t.doneAt >= weekMonIso && !t.multi).reduce((q, t) => q + (typeof t.est === 'number' ? t.est : 0), 0);
      const dn = ts.filter((t) => t.isDone).length;
      const pct = ts.length ? Math.round(dn / ts.length * 100) : 0;
      const status = late.length ? { l: 'En retard', c: '#a3184a', bg: '#fdf0f4' } : (blocked.length > open.length / 2 && open.length ? { l: 'Freiné', c: '#8a4b00', bg: '#fff4e5' } : { l: 'Ça roule', c: '#1c6316', bg: '#eef7ec' });
      return {
        name: a.name.toUpperCase(), open: () => this.setState({ tab: 'amas', amasId: a.id, projId: null }),
        dotStyle: 'width: 10px; height: 10px; border-radius: 999px; display: block; flex: none; background: ' + a.color,
        status: status.l, statusStyle: 'font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 999px; color: ' + status.c + '; background: ' + status.bg,
        stats: [[late.length, 'en retard'], [doable.length, 'à faire'], [blocked.length, 'bloquées']].map((x) => ({ v: x[0], l: x[1], style: 'font-size: 18px; font-weight: 800; color: ' + (x[0] ? (x[1] === 'en retard' ? '#a3184a' : '#1d1d2b') : '#b9bdcc') })),
        next: (nextT ? 'Prochaine : ' + nextT.t + ' · ' + fmt(nextT.due) : 'Pas d’échéance à venir') + (waiting.length ? ' · ' + waiting.length + ' en attente d’autrui' : ''),
        spent: spent ? hTxt(Math.round(spent * 4) / 4) + ' cette semaine' : 'Rien noté cette semaine',
        pct: pct + ' %', bar: 'display: block; height: 100%; border-radius: 999px; width: ' + Math.max(2, pct) + '%; background: ' + a.color
      };
    });
    // Charge de la semaine (à partir de la proposition validée, sinon d'une proposition calculée à blanc)
    const loadPlan = s.plan || buildPlan();
    const bLoad = s.shifts.map((sh, i) => {
      const cap = !sh ? 0 : (sh.repos ? 6 : 3);
      const h = (loadPlan.days[i] || []).reduce((acc, pid) => { const e = entry(pid); return acc + (e && !loadPlan.fixed[pid] ? e.h : 0); }, 0);
      const d = toD(addDays(WEEK0, i));
      const over = cap && h > cap;
      return {
        l: WD[d.getDay()].replace('.', '') + ' ' + d.getDate(), v: hTxt(Math.round(h * 4) / 4) + ' / ' + (cap ? cap + ' h' : '—'),
        sub: !sh ? 'horaires non saisis' : (sh.repos ? 'repos' : fh(sh.s) + '–' + fh(sh.e) + ' au travail'),
        bar: 'display: block; height: 100%; border-radius: 999px; width: ' + (cap ? Math.max(2, Math.min(100, Math.round(h / cap * 100))) : 0) + '%; background: ' + (over ? '#c2185b' : accent)
      };
    });
    const loadTotal = bLoad.length;
    const loadNote = s.plan ? (s.plan.accepted ? 'D’après ton planning validé.' : 'D’après la proposition en cours.') : 'Estimation : propose ta semaine depuis Aujourd’hui pour l’ajuster.';
    // Projets qui dorment : aucune tâche faite ni temps noté depuis 14 jours
    const sleepCut = addDays(TODAY, -14);
    const bSleep = [];
    AM.forEach((a) => a.projects.forEach((p) => {
      if (p.kind === 'liste') return;
      const ts = all.filter((t) => t.projId === p.id && t.amasId === a.id && countable(t));
      const open = ts.filter((t) => !t.isDone);
      if (!open.length) return;
      const acts = ts.map((t) => [t.isDone ? t.doneAt : '', (t.spentLog || []).map((x) => x.date).sort().pop() || ''].sort().pop()).filter((x) => !!x).sort();
      const last = acts.pop() || '';
      if (last && last >= sleepCut) return;
      bSleep.push({ name: p.name, amas: a.name.toUpperCase(), last: last, sub: (last ? 'Dernière avancée le ' + fmt(last) : 'Aucune avancée notée depuis le début du suivi') + ' · ' + open.length + ' tâche' + (open.length > 1 ? 's' : '') + ' ouverte' + (open.length > 1 ? 's' : ''), dotStyle: 'width: 10px; height: 10px; border-radius: 999px; display: block; flex: none; background: ' + a.color, open: () => this.setState({ tab: 'amas', amasId: a.id, projId: p.id, projView: 'liste' }) });
    }));
    bSleep.sort((x, y) => ((x.last || '0') < (y.last || '0') ? -1 : 1));
    // Frise des grandes dates
    const BIG = bigEvents.map((e) => [e.date, e.t, e.color]);
    const bFrise = BIG.map((x, i) => ({ j: 'J−' + (diff(x[0]) - diff(TODAY)), date: fmt(x[0]), l: x[1], dotStyle: 'width: 14px; height: 14px; border-radius: 999px; display: block; border: 3px solid #ffffff; box-shadow: 0 0 0 2px ' + x[2] + '; background: ' + x[2], jStyle: 'font-size: 13px; font-weight: 800; color: ' + x[2] }));
    // Tâches faisables maintenant (non faites, non bloquées, pas en attente d'autrui), groupées par Amas
    const doableAll = all.filter((t) => !t.isDone && !t.blocked && countable(t) && t.type !== 'A' && t.type !== 'L' && wf(t));
    const bDoable = AM.map((a) => {
      const ts = doableAll.filter((t) => t.amasId === a.id).sort((x, y) => ((x.due || '9999') < (y.due || '9999') ? -1 : 1));
      return { name: a.name.toUpperCase(), n: ts.length, dotStyle: 'width: 10px; height: 10px; border-radius: 999px; display: block; flex: none; background: ' + a.color, items: ts.slice(0, s.doableAll ? 99 : 4).map((t) => ({ t: t.t, meta: [t.estLabel || '', t.due ? (t.dueMode === 'after' ? 'après le ' : 'avant le ') + fmt(t.due) : ''].filter((x) => !!x).join(' · '), check: () => toggleDone(t.id), open: () => this.setState({ sheet: t.id, sheetAmas: null, pre: '' }) })), more: ts.length > 4 && !s.doableAll ? '+ ' + (ts.length - 4) + ' autres' : '' };
    }).filter((g) => g.n > 0);
    // Échéances à venir, en frise (14 prochains jours)
    const dueSoon = all.filter((t) => t.due && !t.isDone && t.dueMode !== 'after' && t.due >= TODAY && diff(t.due) - diff(TODAY) <= 14);
    const dueDates = Array.from(new Set(dueSoon.map((t) => t.due))).sort();
    const bDueFrise = dueDates.map((d) => {
      const ts = dueSoon.filter((t) => t.due === d);
      const col = (AM.find((a) => a.id === ts[0].amasId) || {}).color || accent;
      const j = diff(d) - diff(TODAY);
      return { j: j === 0 ? 'Aujourd’hui' : (j === 1 ? 'Demain' : 'J−' + j), date: fmt(d), n: ts.length > 1 ? ts.length + ' tâches' : '1 tâche', items: ts.slice(0, 3).map((t) => ({ t: t.t, open: () => this.setState({ sheet: t.id, sheetAmas: null, pre: '' }) })), more: ts.length > 3 ? '+ ' + (ts.length - 3) : '', hasMore: ts.length > 3,
        dotStyle: 'width: 14px; height: 14px; border-radius: 999px; display: block; border: 3px solid #ffffff; box-shadow: 0 0 0 2px ' + col + '; background: ' + col, jStyle: 'font-size: 13px; font-weight: 800; color: ' + (j <= 1 ? '#a3184a' : col) };
    });
    const bCoffreOn = !s.hideCoffreBoard;
    const bCoffre = { liquid: eur(liquid), sub: upMonthSum ? 'après les dépenses prévues ce mois-ci : ' + eur(liquid - upMonthSum) : 'aucune dépense chiffrée prévue ce mois-ci', toggleLabel: bCoffreOn ? 'Masquer' : 'Afficher', toggle: () => this.setState({ hideCoffreBoard: !this.state.hideCoffreBoard }), open: () => this.setState({ tab: 'coffre', cfTab: 'home' }) };

    // ---------- Carnet de notes (par projet)
    const DEF_TAGS = curA && curA.id === 'feys' ? ['DA', 'Son', 'Textes', 'Visuel', 'Com', 'Sortie', 'Live', 'Références', 'À décider'] : ['Idée', 'Info', 'Question', 'Référence', 'À décider'];
    const NOTE_TAGS = curP && (s.noteTagSets || {})[curP.id] ? s.noteTagSets[curP.id] : DEF_TAGS;
    const setTagSet = (list) => { const m = Object.assign({}, this.state.noteTagSets || {}); m[curP.id] = list; this.setState({ noteTagSets: m }); };
    const pNotes = curP ? ((s.notes || {})[curP.id] || []) : [];
    const setNotes = (list) => { const all2 = Object.assign({}, this.state.notes || {}); all2[curP.id] = list; this.setState({ notes: all2 }); };
    const hashTags = (txt) => (String(txt).match(/#([\wÀ-ÿ-]+)/g) || []).map((x) => x.slice(1));
    const tagCount = {}; pNotes.forEach((n) => (n.tags || []).forEach((t) => { tagCount[t] = (tagCount[t] || 0) + 1; }));
    const allTags = NOTE_TAGS.slice();
    const nFilter = s.noteFilter || '';
    const nSearch = (s.noteSearch || '').toLowerCase();
    const shownNotes = pNotes.filter((n) => (!nFilter || (n.tags || []).indexOf(nFilter) >= 0) && (!nSearch || n.text.toLowerCase().indexOf(nSearch) >= 0))
      .sort((x, y) => (!!y.pinned - !!x.pinned) || (x.at !== y.at ? (x.at < y.at ? 1 : -1) : (x.id < y.id ? 1 : -1)));
    const draftTags = s.noteTags || [];
    const buildPoint = () => {
        const L = [];
        L.push('Salut Claude ! Je veux faire le point sur mon projet « ' + curP.name + ' » (' + curA.name.toUpperCase() + ').');
        L.push('');
        if (curP.ctx) { L.push('CONTEXTE'); L.push(curP.ctx); L.push(''); }
        const byTag = {}; pNotes.forEach((n) => { const k = (n.tags || [])[0] || 'Sans étiquette'; (byTag[k] = byTag[k] || []).push(n); });
        L.push('MES NOTES (' + pNotes.length + ')');
        Object.keys(byTag).sort().forEach((k) => { L.push('— ' + k); byTag[k].slice().sort((x, y) => (x.at < y.at ? -1 : 1)).forEach((n) => L.push('  • [' + fmt(n.at) + '] ' + n.text.replace(/\n+/g, ' ') + (n.pinned ? ' ★' : '') + ((n.tags || []).length > 1 ? ' (' + n.tags.slice(1).map((t) => '#' + t).join(' ') + ')' : ''))); });
        L.push('');
        const open = pTasksAll.filter((t) => !t.isDone);
        if (open.length) { L.push('TÂCHES EN COURS'); open.forEach((t) => L.push('  • ' + t.t + (t.due ? ' (échéance ' + fmt(t.due) + ')' : ''))); L.push(''); }
        L.push('CE QUE J’ATTENDS DE TOI');
        L.push('1. Résume ce qui ressort de mes notes (thèmes, envies fortes, contradictions).');
        L.push('2. Pose-moi une dizaine de questions, une à la fois, pour clarifier la direction du projet.');
        L.push('3. Ensuite, propose une direction et une première liste de tâches à ajouter dans Superama.');
        return L.join('\n');
      };
    const notesVals = {
      isProjNotes: s.projView === 'notes', viewNotes: () => this.setState({ projView: 'notes' }), segPNotes: seg(s.projView === 'notes'),
      noteDraft: s.noteDraft || '', onNoteDraft: (ev) => this.setState({ noteDraft: ev.target.value }),
      noteTagChips: allTags.map((t) => ({ l: t, style: chip(draftTags.indexOf(t) >= 0, '#3d3a9e').replace('min-height: 40px', 'min-height: 34px'), pick: () => this.setState({ noteTags: draftTags.indexOf(t) >= 0 ? draftTags.filter((x) => x !== t) : draftTags.concat([t]) }) })),
      addNote: () => {
        const txt = (this.state.noteDraft || '').trim(); if (!txt || !curP) return;
        const tags = Array.from(new Set((this.state.noteTags || []).concat(hashTags(txt))));
        setNotes([{ id: 'n' + Date.now(), text: txt, at: TODAY, tags: tags, pinned: false }].concat(pNotes));
        this.setState({ noteDraft: '', noteTags: [], toast: 'Note ajoutée.' });
      },
      noteCount: pNotes.length + ' note' + (pNotes.length > 1 ? 's' : ''),
      tagManage: !!s.tagManage, tagManageToggle: () => this.setState({ tagManage: !this.state.tagManage, tagEdit: {} }), tagManageLabel: s.tagManage ? 'Terminé' : 'Gérer les étiquettes',
      tagRows: NOTE_TAGS.map((t) => ({
        id: 'tg-' + t, value: (s.tagEdit || {})[t] !== undefined ? s.tagEdit[t] : t, aria: 'Renommer l’étiquette ' + t,
        onChange: (ev) => this.setState({ tagEdit: Object.assign({}, this.state.tagEdit || {}, { [t]: ev.target.value }) }),
        changed: (s.tagEdit || {})[t] !== undefined && s.tagEdit[t].trim() !== t && s.tagEdit[t].trim() !== '',
        rename: () => { const nv = ((this.state.tagEdit || {})[t] || '').trim().replace(/^#/, ''); if (!nv || nv === t) return; setTagSet(NOTE_TAGS.map((x) => (x === t ? nv : x)).filter((x, i, arr) => arr.indexOf(x) === i)); setNotes(pNotes.map((n) => Object.assign({}, n, { tags: Array.from(new Set((n.tags || []).map((x) => (x === t ? nv : x)))) }))); const te = Object.assign({}, this.state.tagEdit || {}); delete te[t]; this.setState({ tagEdit: te, toast: 'Étiquette renommée : ' + t + ' → ' + nv + ' (notes mises à jour).' }); },
        remove: () => { setTagSet(NOTE_TAGS.filter((x) => x !== t)); this.setState({ toast: 'Étiquette « ' + t + ' » retirée de la liste (les notes la gardent).' }); }
      })),
      newTag: s.newTag || '', onNewTag: (ev) => this.setState({ newTag: ev.target.value }),
      addTag: () => { const v = (this.state.newTag || '').trim().replace(/^#/, ''); if (!v || NOTE_TAGS.indexOf(v) >= 0) return; setTagSet(NOTE_TAGS.concat([v])); this.setState({ newTag: '' }); },
      restoreTags: () => { const m = Object.assign({}, this.state.noteTagSets || {}); delete m[curP.id]; this.setState({ noteTagSets: m, toast: 'Étiquettes par défaut remises.' }); },
      noteFilterChips: [{ l: 'Toutes · ' + pNotes.length, k: '' }].concat(Object.keys(tagCount).sort().map((t) => ({ l: t + ' · ' + tagCount[t], k: t }))).map((o) => ({ l: o.l, style: chip(nFilter === o.k).replace('min-height: 40px', 'min-height: 34px; white-space: nowrap; flex-shrink: 0'), pick: () => this.setState({ noteFilter: o.k }) })),
      noteSearch: s.noteSearch || '', onNoteSearch: (ev) => this.setState({ noteSearch: ev.target.value }),
      noNotes: shownNotes.length === 0, noNotesText: pNotes.length ? 'Aucune note ne correspond.' : 'Pas encore de note. Note ici tout ce qui te passe par la tête : idées, envies, références, questions. On fera le tri plus tard.',
      noteRows: shownNotes.map((n) => {
        const editing = s.noteEdit === n.id;
        return {
          text: n.text, meta: fmt(n.at) + ((n.tags || []).length ? ' · ' + n.tags.map((t) => '#' + t).join(' ') : ''), editing: editing, notEditing: !editing,
          pinLabel: n.pinned ? '★' : '☆', pinAria: n.pinned ? 'Désépingler' : 'Épingler',
          cardStyle: 'background: ' + (n.pinned ? '#fffaf0' : '#ffffff') + '; border: 1px solid ' + (n.pinned ? '#ecd9a8' : '#e4e6ee') + '; border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 6px',
          pin: () => setNotes(pNotes.map((x) => (x.id === n.id ? Object.assign({}, x, { pinned: !x.pinned }) : x))),
          edit: () => this.setState({ noteEdit: n.id, noteEditText: n.text }),
          editText: editing ? (s.noteEditText || '') : '', onEditText: (ev) => this.setState({ noteEditText: ev.target.value }),
          saveEdit: () => { const t = (this.state.noteEditText || '').trim(); if (!t) return; setNotes(pNotes.map((x) => (x.id === n.id ? Object.assign({}, x, { text: t, tags: Array.from(new Set((x.tags || []).concat(hashTags(t)))) }) : x))); this.setState({ noteEdit: null }); },
          cancelEdit: () => this.setState({ noteEdit: null }),
          del: () => { if (this.state.noteDel !== n.id) { this.setState({ noteDel: n.id }); return; } setNotes(pNotes.filter((x) => x.id !== n.id)); this.setState({ noteDel: null, toast: 'Note supprimée.' }); },
          delLabel: s.noteDel === n.id ? 'Confirmer' : 'Supprimer',
          toTask: () => { const id = 'x' + Date.now(); this.setState({ extra: this.state.extra.concat([{ id: id, t: n.text.length > 90 ? n.text.slice(0, 87) + '…' : n.text, type: 'T', amas: curA.id, proj: curP.id, note: n.text.length > 90 ? n.text : '', fromInbox: true }]), toast: 'Tâche créée à partir de la note.' }); }
        };
      }),
      openNotePoint: () => this.setState({ notePointOpen: true, notePointCopied: false }),
      notePointOpen: !!s.notePointOpen && !!curP, closeNotePoint: () => this.setState({ notePointOpen: false }),
      notePointText: curP && s.notePointOpen ? buildPoint() : '',
      copyNotePoint: () => { try { navigator.clipboard.writeText(buildPoint()).then(() => this.setState({ notePointCopied: true }), () => {}); } catch (e) {} },
      notePointCopyLabel: s.notePointCopied ? 'Copié ✓ — colle-le dans une conversation avec Claude' : 'Copier pour Claude'
    };
    // ---------- Vue d'aujourd'hui : blocs affichables + agenda (lisible d'un coup d'œil, sans défilement)
    const TV_BLOCKS = [['prio', 'Priorités'], ['where', 'Je suis…'], ['agenda', 'Agenda'], ['prevu', 'Prévu aujourd’hui'], ['habits', 'Habitudes'], ['planning', 'Planning de la semaine'], ['missed', 'Pas fait'], ['recap', 'Récap'], ['echeances', 'Échéances'], ['relances', 'Relances'], ['reste', 'Reste à planifier']];
    const tvHidden = Object.assign({ prio: true }, s.todayHidden || {}); // les priorités sont masquées tant que tu ne les affiches pas
    const tv = {}; TV_BLOCKS.forEach((b) => { tv[b[0]] = !tvHidden[b[0]]; });
    const WIDE = typeof window !== 'undefined' && window.innerWidth >= 1000; // ordinateur : agenda de la semaine à droite
    const agKey = WIDE ? 'agModeWide' : 'agMode';
    const agMode = (WIDE ? s.agModeWide || 'week' : s.agMode) || 'day';
    const AG_N = { day: 1, three: 3, week: 7 }[agMode] || 1;
    const agStart = agMode === 'week' ? addDays(WEEK_START, (s.agOff || 0) * 7) : addDays(TODAY, (s.agOff || 0) * AG_N);
    const hLabel = (h) => (h >= 1 ? (Math.round(h * 10) / 10 + ' h').replace('.', ',') : Math.round(h * 60) + ' min');
    const isWorkEv = (e) => e.tint === '#3b3f52' && /^(Travail|Occupé)/.test(e.t || '');
    const agDays = [];
    for (let i = 0; i < AG_N; i++) {
      const iso = addDays(agStart, i);
      const dd = toD(iso);
      const isT = iso === TODAY;
      const evs = evOn(iso);
      const goDay = () => this.setState({ [agKey]: 'day', agOff: diff(iso) });
      const items = [];
      evs.filter((e) => !/^Prévu :/.test(e.t || '')).forEach((e) => {
        const timed = e.s !== undefined && e.s !== null;
        const work = isWorkEv(e);
        const col = work ? '#5f6377' : (timed ? (e.bg || '#c2570c') : (e.color && e.color !== '#ffffff' ? e.color : '#8b8fa3'));
        items.push({ s: timed ? e.s : -1, e: timed ? e.e : null, t: e.t, work: work, timed: timed, from: timed ? fh(e.s) : 'Journée', to: timed && e.e && !e.endless ? fh(e.e) : '',
          open: e.open || (() => this.setState({ tab: 'cal', selDay: iso })),
          bar: 'width: 4px; border-radius: 4px; flex-shrink: 0; background: ' + col,
          card: 'border: none; border-radius: 8px; padding: 5px 6px; text-align: left; display: flex; flex-direction: column; gap: 1px; ' + (work ? 'background: #5f6377; color: #ffffff' : (timed ? 'background: ' + (e.bg || '#c2570c') + '; color: #ffffff' : 'background: #f3f4f8; color: #3b3f52')) });
      });
      items.sort((a, b) => a.s - b.s);
      const tasks = [];
      const pIdx = diff(iso) - diff(WEEK0);
      if (s.plan && s.plan.accepted && (s.plan.week || WEEK0) === WEEK0 && pIdx >= 0 && pIdx < 7) {
        (s.plan.days[pIdx] || []).forEach((pid) => {
          if (s.plan.fixed[pid]) return; const e = entry(pid); if (!e || e.t.isDone) return;
          tasks.push({ t: e.title, h: hLabel(e.h || 0.5), hh: e.h || 0.5, open: () => this.setState({ sheet: e.t.id, sheetAmas: null, pre: '' }) });
        });
      }
      ((s.urgent || {})[iso] || []).forEach((uid) => { const e = entry(uid); if (e && !e.t.isDone && !tasks.some((x) => x.id === uid)) tasks.push({ id: uid, t: e.title, h: hLabel(e.h || 0.5), hh: e.h || 0.5, open: () => this.setState({ sheet: uid, sheetAmas: null, pre: '' }) }); });
      // barre de la journée (semaine) : 8h → 24h
      const segs = items.filter((x) => x.timed).map((x) => { const a = Math.max(8, x.s), b = Math.min(24, x.e || x.s + 1); if (b <= a) return null; return { style: 'position: absolute; top: 0; bottom: 0; left: ' + ((a - 8) / 16 * 100) + '%; width: ' + ((b - a) / 16 * 100) + '%; background: ' + (x.work ? '#5f6377' : '#e07a2e') + '; display: block' }; }).filter(Boolean);
      const work = items.filter((x) => x.work && x.timed);
      const others = items.filter((x) => !x.work);
      const tH = tasks.reduce((a, x) => a + x.hh, 0);
      const parts = [];
      if (work.length) parts.push('Travail ' + work.map((x) => x.from + '–' + x.to).join(', '));
      others.slice(0, 2).forEach((x) => parts.push((x.timed ? x.from + ' ' : '') + x.t));
      if (others.length > 2) parts.push('+' + (others.length - 2));
      if (tasks.length) parts.push(tasks.length + ' tâche' + (tasks.length > 1 ? 's' : '') + ' (' + hLabel(tH) + ')');
      agDays.push({
        iso: iso, isToday: isT, items: items, tasks: tasks, tasks3: tasks.slice(0, 3), moreTasks: tasks.length > 3 ? '+ ' + (tasks.length - 3) + ' tâche' + (tasks.length > 4 ? 's' : '') : '', hasMore: tasks.length > 3, segs: segs, empty: !items.length && !tasks.length, openDay: goDay,
        summary: parts.length ? parts.join(' · ') : 'Libre',
        dow: WD[dd.getDay()].replace('.', ''), num: String(dd.getDate()),
        dowStyle: 'font-size: 11px; font-weight: 800; text-transform: uppercase; color: ' + (isT ? '#d0312d' : '#5f6377'),
        numStyle: 'font-size: 15px; font-weight: 800; color: ' + (isT ? '#d0312d' : '#1d1d2b'),
        rowStyle: 'display: flex; align-items: center; gap: 8px; border: none; background: ' + (isT ? '#fdf3f2' : 'transparent') + '; border-radius: 10px; padding: 7px 4px; min-height: 48px; border-bottom: 1px solid #f1f2f6; text-align: left'
      });
    }
    const d0 = agDays[0];
    const titleD = toD(agStart);
    const ag = {
      days: agDays, isDay: agMode === 'day', isThree: agMode === 'three', isWeek: agMode === 'week', notNow: !!(s.agOff || 0),
      title: agMode === 'day' ? (d0.isToday ? 'Aujourd’hui' : WD[titleD.getDay()].replace('.', '') + ' ' + titleD.getDate() + ' ' + MONTHS[titleD.getMonth()]) : (agMode === 'week' ? 'Semaine du ' + titleD.getDate() + ' ' + MONTHS[titleD.getMonth()] : 'Agenda'),
      d0: { items: d0.items, tasks: d0.tasks, hasTasks: d0.tasks.length > 0, empty: !d0.items.length, tasksLabel: 'Planning du jour · ' + hLabel(d0.tasks.reduce((a, x) => a + x.hh, 0)) },
      modes: [['day', 'Jour'], ['three', '3 jours'], ['week', 'Semaine']].map((o) => ({ l: o[1], style: 'min-height: 32px; border: none; border-radius: 8px; font-size: 13px; font-weight: 700; ' + (agMode === o[0] ? 'background: #ffffff; color: #1d1d2b; box-shadow: 0 1px 3px rgba(0,0,0,0.12)' : 'background: transparent; color: #5f6377'), pick: () => this.setState({ [agKey]: o[0], agOff: 0 }) })),
      prev: () => this.setState({ agOff: (this.state.agOff || 0) - 1 }), next: () => this.setState({ agOff: (this.state.agOff || 0) + 1 }), today: () => this.setState({ agOff: 0 })
    };
    // ---------- Programme des notifications (envoyé à l'heure par le serveur, voir supabase/functions/superama-notify)
    // Recalculé à chaque changement, synchronisé dans la clé « notifPlan ». Heures de Paris (celles de l'appareil).
    const notifPlan = [];
    try {
      const at = (iso, h) => { const d = toD(iso); const sec = Math.round(h * 3600); d.setHours(Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60, 0); return d.toISOString(); };
      const nowMs = Date.now(), horizon = 31; // un mois d'avance : les notifications continuent même sans ouvrir l'app
      const push = (k, iso, h, title, body) => { const a2 = at(iso, h); if (Date.parse(a2) > nowMs - 3 * 3600000) notifPlan.push({ k: k, at: a2, title: title, body: body }); };
      const list = (arr, n) => arr.slice(0, n).join(', ') + (arr.length > n ? ' (+' + (arr.length - n) + ')' : '');
      const dayLbl = (iso) => WD[toD(iso).getDay()].replace('.', '') + ' ' + fmt(iso).replace(/^\S+\s/, '');
      for (let i = 0; i < horizon; i++) {
        const d = addDays(TODAY, i), dow = toD(d).getDay(), we = dow === 0 || dow === 6;
        // 1) résumé du matin : 6 h en semaine, 8 h le week-end ; 7 h 30 / 8 h 30 à partir du 17/01/2027
        const hour = d >= '2027-01-17' ? (we ? 8.5 : 7.5) : (we ? 8 : 6);
        const ids = [];
        const pIdx = diff(d) - diff(WEEK0);
        if (s.plan && (s.plan.week || WEEK0) === WEEK0 && pIdx >= 0 && pIdx < 7) (s.plan.days[pIdx] || []).forEach((pid) => { const e = entry(pid); if (e && !e.t.isDone && ids.indexOf(e.t.id) < 0) ids.push(e.t.id); });
        ((s.urgent || {})[d] || []).forEach((id) => { if (ids.indexOf(id) < 0) ids.push(id); });
        all.filter((t) => t.due === d && !t.isDone).forEach((t) => { if (ids.indexOf(t.id) < 0) ids.push(t.id); }); // une seule ligne par tâche, même si prévue ET à échéance
        const names = ids.map((id) => (byId[id] || {}).t).filter(Boolean);
        const evs = (s.calEvents || []).filter((e) => (e.yearly ? e.date.slice(5) === d.slice(5) : e.date === d)).sort((x, y) => (x.s == null ? -1 : x.s) - (y.s == null ? -1 : y.s));
        // Format validé par Floris : 1) résumé global avec les Amas concernés ; 2) une notification par Amas avec ses tâches
        // (4 par notification, « suite » au-delà) ; 3) l'agenda ; 4) les habitudes du jour. Numérotées (1/N).
        // Envoi dans l'ordre inverse, à une seconde d'écart : le résumé part en dernier et s'affiche donc en haut de la pile.
        const STOP = /^(le|la|les|l|de|du|des|d|un|une|pour|à|a|au|aux|avec|mon|ma|mes|ton|ta|tes|son|sa|ses|sur|en|et|ou|dans|par|qui|que|est|ce|cet|cette|chez)$/i;
        const short = (x) => {
          if (x.length <= 36) return x;
          // trop long : on garde les mots clés (sans les petits mots), puis on coupe si besoin
          const kw = x.replace(/[’']/g, ' ').split(/\s+/).filter((w) => w && !STOP.test(w)).join(' ');
          return kw.length <= 36 ? kw : kw.slice(0, 34).trim() + '…';
        };
        const habN = habActive.length;
        const byAm = [];
        ids.forEach((id) => {
          const t = byId[id]; if (!t) return;
          const am = AM.find((a) => a.id === t.amasId);
          const key = am ? am.id : 'autre';
          let g = byAm.find((x) => x.key === key);
          if (!g) { g = { key: key, name: am ? am.name.toUpperCase() : 'AUTRE', items: [] }; byAm.push(g); }
          g.items.push(t.t);
        });
        const msgs = []; // [titre, texte] dans l'ordre d'affichage (le résumé est ajouté en tête ensuite)
        byAm.forEach((g) => {
          const parts = Math.ceil(g.items.length / 4);
          for (let c = 0; c < g.items.length; c += 4) msgs.push([g.name + (c === 0 ? ' · tâches prévues' : ' · suite'), g.items.slice(c, c + 4).map((x) => '• ' + short(x)).join('\n')]);
        });
        if (evs.length) msgs.push(['Agenda du jour', evs.slice(0, 4).map((e) => (e.s != null ? fh(e.s) + ' · ' : 'Journée · ') + short(e.t)).join('\n') + (evs.length > 4 ? '\n+ ' + (evs.length - 4) + ' autre' + (evs.length > 5 ? 's' : '') : '')]);
        if (habN) msgs.push(['Habitudes du jour', habActive.slice(0, 4).map((h) => '• ' + short(h.name)).join('\n') + (habN > 4 ? '\n+ ' + (habN - 4) : '')]);
        const total = msgs.length + 1;
        const counts = [names.length ? names.length + ' tâche' + (names.length > 1 ? 's' : '') : 'Aucune tâche', habN ? habN + ' habitude' + (habN > 1 ? 's' : '') : '', evs.length ? evs.length + ' évént' + (evs.length > 1 ? 's' : '') : ''].filter(Boolean).join(' · ');
        const sumBody = [counts].concat(byAm.slice(0, 4).map((g) => '• ' + g.name + ' (' + g.items.length + ')')).join('\n') + (byAm.length > 4 ? '\n+ ' + (byAm.length - 4) + ' Amas' : '');
        msgs.forEach((m, mi) => push('matin-' + d + '-' + (mi + 1), d, hour + (msgs.length - 1 - mi) / 3600, m[0] + ' (' + (mi + 2) + '/' + total + ')', m[1]));
        push('matin-' + d, d, hour + msgs.length / 3600, 'Ta journée · ' + dayLbl(d) + (total > 1 ? ' (1/' + total + ')' : ''), sumBody);
        // 2) échéances : la veille à 20 h
        const dueT = all.filter((t) => t.due === addDays(d, 1) && !t.isDone && t.dueMode !== 'after').map((t) => t.t);
        for (let c = 0, n = Math.ceil(dueT.length / 4); c < dueT.length; c += 4) {
          const part = c / 4 + 1;
          push('ech-' + addDays(d, 1) + (part > 1 ? '-' + part : ''), d, 20 + (n - part) / 3600, (dueT.length > 1 ? dueT.length + ' échéances demain' : 'Échéance demain') + (n > 1 ? ' (' + part + '/' + n + ')' : ''), dueT.slice(c, c + 4).map((x) => '• ' + short(x)).join('\n'));
        }
        // 3) habitudes pas cochées : le soir à 21 h
        const left = habActive.filter((h) => ((s.habitLog || {})[h.id] || []).indexOf(d) < 0).map((h) => h.name);
        if (left.length) push('hab-' + d, d, 21, 'Habitudes pas encore cochées', left.slice(0, 4).map((x) => '• ' + short(x)).join('\n') + (left.length > 4 ? '\n+ ' + (left.length - 4) : ''));
        // 4) Coffre : le dimanche à 18 h
        if (dow === 0) {
          push('revue-' + d, d, 17, 'Revue du dimanche', 'Boîte de réception, boîte aux lettres, tâches de la semaine : on fait le point.');
          push('coffre-' + d, d, 18, 'Coffre', 'C’est l’heure de la saisie de la semaine (dépenses, espèces, Tricount).');
          push('planning-' + d, d, 19, 'Planning de la semaine prochaine', 'Note tes horaires de la semaine, puis valide l’organisation proposée.');
        }
        // 5) événements : 30 min avant
        evs.filter((e) => e.s != null).forEach((e) => push('ev-' + e.id + '-' + d, d, e.s - 0.5, 'Dans 30 min', fh(e.s) + ' · ' + e.t + (e.place ? ' · ' + e.place : '')));
      }
      // 6) rappels « dans 1 h / 4 h » de la boîte aux lettres
      Object.entries(s.snooze || {}).forEach(([k, v]) => { if (v > nowMs - 3 * 3600000) notifPlan.push({ k: 'rappel-' + k + '-' + v, at: new Date(v).toISOString(), title: 'Rappel', body: (s.snoozeTxt || {})[k] || 'Une question t’attend dans la boîte aux lettres.' }); });
      if (bnpLow) { const hr = _now.getHours() + _now.getMinutes() / 60; const slot = hr < 8 ? 8 : Math.min(22, Math.floor(hr / 2) * 2); push('bnp-bas-' + TODAY, TODAY, slot, 'Coffre · compte courant bas', (bnpAcc ? bnpAcc.name : 'Compte courant') + ' : ' + eur(bnpBal) + ' (seuil ' + eur(bnpTh) + ')'); }
      notifPlan.sort((x, y) => (x.at < y.at ? -1 : 1));
    } catch (e) { /* le programme ne doit jamais bloquer l'affichage */ }
    const npJson = JSON.stringify(notifPlan);
    // pastille sur l'icône de l'écran d'accueil = nombre de questions dans la boîte aux lettres
    try { if (navigator.setAppBadge) { const nb = mailQs.length; if (nb !== this._badge) { this._badge = nb; (nb ? navigator.setAppBadge(nb) : navigator.clearAppBadge()).catch(() => {}); } } } catch (e) {}
    if (npJson !== JSON.stringify(s.notifPlan || [])) setTimeout(() => { if (JSON.stringify(this.state.notifPlan || []) !== npJson) this.setState({ notifPlan: JSON.parse(npJson) }); }, 0);
    // ---------- Export pour Claude
    const exportLines = [];
    s.newProjects.forEach((np) => { const a = AM.find((x) => x.id === np.amas); exportLines.push('NOUVEAU PROJET [' + np.id + '] : ' + (a ? a.name.toUpperCase() : '') + ' › ' + np.name + (np.kind === 'liste' ? ' (liste)' : '')); });
    Object.keys(s.pedits).forEach((pid) => { AM.forEach((a) => a.projects.forEach((p) => { if (p.id === pid) exportLines.push('PROJET MODIFIÉ : ' + a.name.toUpperCase() + ' › ' + p.name + (s.pedits[pid].ctx !== undefined ? '\n  Contexte : ' + p.ctx : '') + (s.pedits[pid].people ? '\n  Personnes : ' + p.people.join(', ') : '') + (s.pedits[pid].links ? '\n  Liens : ' + p.links.join(', ') : '')); })); });
    s.extra.forEach((x) => { const t = byId[x.id]; if (t) exportLines.push('NOUVELLE TÂCHE [' + x.id + '] : ' + t.amasName.toUpperCase() + ' › ' + t.projName + ' — ' + t.t + (t.est !== undefined ? ' · durée ' + estTxt(t.est) : '') + (t.due ? ' · échéance ' + fmt(t.due) : '') + (t.isShared ? ' · partagée' : '')); });
    Object.keys(s.edits).forEach((id) => { const t = byId[id]; if (!t || s.extra.find((x) => x.id === id)) return; const e = s.edits[id]; const parts = []; if (e.t !== undefined) parts.push('titre « ' + e.t + ' »'); if (e.est !== undefined) parts.push('durée ' + estTxt(e.est)); if (e.due !== undefined) parts.push('échéance ' + (e.due ? fmt(e.due) : 'aucune')); if (e.note !== undefined) parts.push('note « ' + e.note + ' »'); if (e.shared !== undefined) parts.push(e.shared ? 'partagée' : 'non partagée'); if (e.where) parts.push('où : ' + whereName(e.where)); if (e.toFill) parts.push('à compléter'); if (e.deps && e.deps.length) parts.push('après : ' + e.deps.map((d) => names[d] || d).join(', ')); if (e.amas) parts.push('déplacée vers ' + t.amasName.toUpperCase() + ' › ' + t.projName); if (e.multi !== undefined) parts.push(e.multi ? 'en plusieurs fois' : 'd’une traite'); if (e.dueMode) parts.push('mode de date : ' + ({ before: 'avant le', on: 'à cette date', after: 'après cette date' })[e.dueMode]); if (e.spentLog && e.spentLog.length) parts.push('temps passé : ' + e.spentLog.map((x) => fmt(x.date) + ' ' + hTxt(x.h)).join(', ')); if (!parts.length) return; exportLines.push('TÂCHE MODIFIÉE [' + id + '] : ' + t.t + ' — ' + parts.join(' · ')); });
    Object.keys(s.done).forEach((id) => { if (s.done[id] && byId[id]) exportLines.push('FAITE : ' + byId[id].t + (s.timeFb[id] !== undefined && s.timeFb[id] !== 0 ? ' (écart : ' + (s.timeFb[id] > 0 ? '+' : '') + estTxt(Math.abs(s.timeFb[id])) + ')' : '')); });
    Object.keys(s.archived || {}).forEach((id) => exportLines.push('ARCHIVÉE [' + id + '] : ' + (names[id] || id)));
    Object.keys(s.deleted || {}).forEach((id) => exportLines.push('SUPPRIMÉE [' + id + '] : ' + (names[id] || id)));
    Object.keys(s.archivedProj || {}).forEach((pid) => exportLines.push('PROJET ARCHIVÉ [' + pid + ']'));
    Object.keys(s.deletedProj || {}).forEach((pid) => exportLines.push('PROJET SUPPRIMÉ [' + pid + ']'));
    exportLines.push('HABITUDES : ' + (s.habits || []).map((h) => h.name + ' [' + h.id + '] (' + (h.per >= 7 ? 'tous les jours' : h.per + '×/sem.') + ', depuis le ' + (h.since || '?') + (h.pausedUntil && h.pausedUntil >= TODAY ? ', EN PAUSE jusqu’au ' + h.pausedUntil : '') + ', cochée : ' + (((s.habitLog || {})[h.id] || []).join(', ') || 'jamais') + ')').join(' ; '));
    Object.keys(s.notes || {}).forEach((pid) => (s.notes[pid] || []).forEach((n) => exportLines.push('NOTE [' + pid + '/' + n.id + '] ' + n.at + (n.tags && n.tags.length ? ' ' + n.tags.map((t) => '#' + t).join(' ') : '') + (n.pinned ? ' ★' : '') + ' : ' + n.text.replace(/\n+/g, ' / '))));
    (s.calEvents || []).forEach((ev) => exportLines.push('ÉVÉNEMENT [' + ev.id + '] : ' + ev.t + ' · ' + ev.date + (ev.s !== null && ev.s !== undefined ? ' · ' + fh(ev.s) + (ev.e !== null && ev.e !== undefined ? '–' + fh(ev.e) : '') : ' · journée') + (ev.place ? ' · ' + ev.place : '') + (ev.shared ? ' · partagé' : '') + (ev.yearly ? ' · chaque année' : '')));
    exportLines.push('\nCOFFRE (dernière saisie : ' + (CF.lastCheck || 'aucune') + ')');
    CF.accounts.forEach((a) => exportLines.push('  Compte ' + a.name + ' [' + a.id + '] : ' + (known(a) ? eur(balOf(a)) : 'non renseigné') + (a.anchor ? ' (pointé le ' + a.anchor.date + ')' : '') + (a.liquid ? '' : ' · à part')));
    exportLines.push('  Enveloppes : ' + CF.envs.map((e) => e.name + (e.budget ? ' ' + eur0(e.budget) + '/mois' : '')).join(' ; '));
    exportLines.push('  Cagnottes : ' + CF.pots.map((p) => p.name + ' ' + eur(p.saved || 0) + (p.target ? ' / ' + eur(p.target) : '')).join(' ; '));
    CF.mvts.slice().sort((x, y) => x.seq - y.seq).forEach((m) => exportLines.push('  Mouvement #' + m.seq + ' ' + m.date + ' · ' + ({ in: 'revenu', out: 'dépense', move: 'virement' })[m.kind] + ' ' + eur(m.amount) + ' · ' + (m.kind === 'move' ? accName(m.acc) + ' → ' + accName(m.to) : accName(m.acc) + ' · ' + (m.kind === 'in' ? srcName(m.src) : envName(m.env))) + (m.shared ? ' · commune, ma part ' + eur(partOf(m)) : '') + (m.tricount ? ' · Tricount' : '') + (m.label ? ' · « ' + m.label + ' »' : '') + (m.exc ? ' · exceptionnelle' : '') + (m.per ? ' · compte pour ' + m.per : '') + (m.upId ? ' · liée à « ' + upLabelOf(m.upId) + ' »' : '')));
    exportLines.push('  Tricount coloc : ' + triLabel);
    CF.debts.forEach((d) => exportLines.push('  ' + (d.sens === 'dette' ? 'Je dois ' : 'On me doit ') + eur(d.amount) + ' · ' + d.who + (d.label ? ' · ' + d.label : '') + (d.due ? ' · pour le ' + d.due : '') + (d.settled ? ' · réglée le ' + d.settled : '')));
    CF.ups.forEach((u) => exportLines.push('  À venir : ' + u.label + ' · ' + (u.amount ? eur(u.amount) : 'montant ?') + ' · ' + (u.date || 'sans date') + (normRec(u.recur) ? ' · ' + recText(u) : '') + (u.variable ? ' · variable' : '') + ' · ' + envName(u.env) + (u.done ? ' · payée' : '')));
    const exportText = exportLines.length ? 'Mes ajouts dans la maquette Superama :\n\n' + exportLines.join('\n') : 'Aucun ajout ni modification pour l’instant.';

    // ---------- Revue du dimanche
    const rd = s.reviewDone || {};
    const REV = [
      { k: 'inbox', t: 'Vider la boîte de réception', sub: s.inbox.length + ' élément(s) à ranger', goLabel: 'Ouvrir', go: () => this.setState({ reviewOpen: false, tab: 'capture' }) },
      { k: 'mail', t: 'Répondre à la boîte aux lettres', sub: mailQs.length + ' question(s) : contexte, durées, relances…', goLabel: 'Ouvrir', go: () => this.setState({ reviewOpen: false, tab: 'today', mailOpen: true }) },
      { k: 'done', t: 'Regarder ce que j’ai accompli', sub: doneWeek.length + ' tâche(s) cette semaine — prends 1 minute pour le reconnaître', goLabel: 'Voir la liste', go: () => this.setState({ reviewOpen: false, tab: 'today', weekDoneOpen: true }) },
      { k: 'rel', t: 'Préparer mes relances', sub: relances.length + ' relance(s) ou attente(s) en cours', goLabel: 'Préparer', go: () => this.setState({ reviewOpen: false, tab: 'today', relOpen: true }) },
      { k: 'send', t: 'M’envoyer le récap', sub: 'Copie tes ajouts et colle-les à Claude : il met à jour les résumés des fiches contexte', goLabel: 'Copier', go: () => this.setState({ reviewOpen: false, exportOpen: true, copied: false }) }
    ];
    const reviewSteps = REV.map((r, i) => ({
      n: i + 1, t: r.t, sub: r.sub, goLabel: r.goLabel, go: r.go,
      checkLabel: rd[r.k] ? 'Fait ✓' : 'Marquer fait',
      checkStyle: 'min-height: 38px; padding: 6px 12px; border-radius: 10px; font-size: 13px; font-weight: 800; ' + (rd[r.k] ? 'border: 1.5px solid #8fc489; background: #e3f1e1; color: #124a0e' : 'border: none; background: #1c6316; color: #ffffff'),
      check: () => this.setState({ reviewDone: Object.assign({}, this.state.reviewDone, { [r.k]: !((this.state.reviewDone || {})[r.k]) }) }),
      boxStyle: 'display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 12px; ' + (rd[r.k] ? 'background: #f1f7ef' : 'background: #f7f8fb'),
      numStyle: 'width: 26px; height: 26px; flex: none; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800; ' + (rd[r.k] ? 'background: #1c6316; color: #ffffff' : 'background: #ffffff; color: #1d1d2b; border: 1.5px solid #c9ccd8')
    }));

    // ---------- En-tête
    let screenTitle = 'Aujourd’hui', screenSub = TODAY_LONG, showBack = false, backLabel = '', upper = false;
    if (s.tab === 'amas') {
      if (curP) { screenTitle = curP.name; screenSub = 'Amas ' + curA.name.toUpperCase(); showBack = true; backLabel = curA.name.toUpperCase(); }
      else if (curA) { screenTitle = curA.name; upper = true; screenSub = curA.projects.length + (curA.projects.length > 1 ? ' projets' : ' projet'); showBack = true; backLabel = 'Amas'; }
      else { screenTitle = 'Mes Amas'; screenSub = '6 Amas, toutes tes casquettes'; }
    } else if (s.tab === 'capture') { screenTitle = 'Capture rapide'; screenSub = 'Vide ta tête maintenant, range plus tard'; }
    else if (s.tab === 'cal') { screenTitle = 'Calendrier'; screenSub = 'Tes journées, tes événements'; }
    else if (s.tab === 'dash') { screenTitle = 'Board'; screenSub = 'Vue d’ensemble au ' + (_now.getDate() === 1 ? '1er' : _now.getDate()) + ' ' + _MOIS[_now.getMonth()]; }
    else if (s.tab === 'archives') { screenTitle = 'Archives'; screenSub = 'Tâches, listes et projets mis de côté'; showBack = true; backLabel = 'Retour'; }
    else if (s.tab === 'coffre') { screenTitle = ({ home: 'Coffre', mv: 'Mouvements', env: 'Budget', pots: 'Épargne', debts: 'Dettes & Tricount', up: 'À venir', report: 'Bilan' })[s.cfTab] || 'Coffre'; screenSub = 'Coffre · finances personnelles'; }
    const tabStyle = (on) => 'display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-height: 52px; background: none; border: none; font-size: 11px; font-weight: 700; color: ' + (on ? accent : '#5f6377');
    const mode = s.calMode;
    const mailCount = mailQs.length;
    const menuItem = 'min-height: 48px; padding: 10px 12px; border-radius: 10px; border: none; background: #ffffff; text-align: left; font-size: 15px; font-weight: 700; color: #1d1d2b';

    return {
      accent: accent, btnPrimary: btnPrimary, btnSecondary: btnSecondary,
      btnPropose: 'min-height: 46px; padding: 12px 16px; border: 1.5px solid ' + accent + '; border-radius: 12px; background: #f1f7ef; color: #1c6316; font-size: 15px; font-weight: 800',
      actEdit: act('#1f4f99'), actReport: act('#8a4b00'), actBlock: act('#5a3db3'), actShare: act('#1c6316'), actPrio: act('#b3155a'),
      prioMax: PRIO_MAX, prioTasks: prioTasks.map((t) => Object.assign({}, t, { prioAria: 'Retirer des priorités : ' + t.t })), noPrio: prioTasks.length === 0, prioSugg: prioSugg,
      prioCountLabel: prioMainCount + ' / ' + PRIO_MAX + ' principales · ' + prioQuickCount + ' / ' + QUICK_MAX + ' rapides',
      prioRules: 'Règles : ' + PRIO_MAX + ' priorités principales maximum, plus ' + QUICK_MAX + ' « rapides » (relances, attentes ou tâches de 15 min) qui ne comptent pas dans la limite. Ma suggestion prend les tâches non bloquées dont l’échéance est la plus proche.',
      whereHint: s.whereF === 'all' ? 'Toutes les tâches sont affichées. Choisis où tu es pour ne voir que ce que tu peux faire là.' : 'Affiché : les tâches marquées « ' + whereName(s.whereF) + ' » et celles marquées « Partout ». Les tâches sans lieu sont masquées.',
      weekDoneOpen: s.weekDoneOpen, toggleWeekDone: () => this.setState({ weekDoneOpen: !this.state.weekDoneOpen }), weekDoneBtn: s.weekDoneOpen ? 'Masquer ce que j’ai accompli cette semaine' : 'Voir ce que j’ai accompli cette semaine', weekGroups: weekGroups, weekDoneEmpty: weekGroups.length === 0,
      isTaskProj: !curP || curP.kind !== 'liste', isListProj: !!curP && curP.kind === 'liste',
      projListTitle: curP && curP.kind === 'liste' ? 'À acheter / à faire' : 'À faire', quickPlaceholder: curP && curP.kind === 'liste' ? 'Ajouter à la liste…' : 'Nouvelle tâche…', doneWord: curP && curP.kind === 'liste' ? 'Cochés' : 'Accomplies',
      kindProjet: () => this.setState({ newKind: 'projet' }), kindListe: () => this.setState({ newKind: 'liste' }),
      kindProjetStyle: chip(s.newKind !== 'liste'), kindListeStyle: chip(s.newKind === 'liste'),
      acceptPrioSugg: () => { setPrio(prioSugg.map((t) => t.id)); this.setState({ toast: 'Priorités du jour choisies.' }); },
      whereFilters: whereFilters, prevu: prevu, hasPrevu: prevu.length > 0, prevuCount: prevu.length,
      relOpen: s.relOpen, toggleRel: () => this.setState({ relOpen: !this.state.relOpen, relCopied: null }), relBtn: s.relOpen ? 'Masquer les suggestions de relance' : 'Préparer mes relances (suggestions)', relGroups: relGroups,
      reviewOpen: s.reviewOpen, openReview: () => this.setState({ reviewOpen: true }), closeReview: () => this.setState({ reviewOpen: false }), reviewSteps: reviewSteps,
      quickOpen: s.quickOpen, toggleQuick: () => this.setState({ quickOpen: !this.state.quickOpen }),
      quickBtnStyle: 'width: 44px; height: 44px; flex: none; border-radius: 999px; border: none; display: flex; align-items: center; justify-content: center; ' + (s.quickOpen ? 'background: #1d1d2b; color: #ffffff' : 'background: ' + accent + '; color: #ffffff'),
      ctxEditBtn: 'align-self: stretch; min-height: 40px; padding: 8px 12px; border-radius: 10px; border: 1.5px solid #b9d8b3; background: #f1f7ef; font-size: 14px; font-weight: 700; color: #1c6316',
      secTitle: 'font-size: 12px; font-weight: 800; color: #3b3f52; text-transform: uppercase; letter-spacing: 0.6px',
      secDivider: 'height: 0; border-top: 2px solid #dfe2ea; margin: 2px -16px; display: block',
      menuItem: menuItem, menuItemDanger: menuItem.replace('color: #1d1d2b', 'color: #a3184a'),
      planArrow: 'width: 36px; height: 36px; flex: none; border-radius: 8px; border: 1.5px solid #d3d6e1; background: #ffffff; font-size: 16px; font-weight: 800; color: #2b2e3d',
      planDefer: 'min-height: 36px; padding: 4px 8px; flex: none; border-radius: 8px; border: 1.5px solid #e1c9a2; background: #fffaf2; font-size: 11px; font-weight: 800; color: #6b4a1a',
      titleStyle: 'margin: 0; font-size: 26px; font-weight: 800; line-height: 1.15' + (upper ? '; text-transform: uppercase; letter-spacing: 0.8px' : ''),
      screenTitle: screenTitle, screenSub: screenSub, showBack: showBack, backLabel: backLabel,
      goBack: () => this.setState(this.state.tab === 'coffre' || this.state.tab === 'archives' ? { tab: 'today' } : (this.state.projId ? { projId: null } : { amasId: null })),
      isToday: s.tab === 'today', isAmasList: s.tab === 'amas' && !curA, isAmasDetail: s.tab === 'amas' && !!curA && !curP, isProject: s.tab === 'amas' && !!curP,
      isCapture: s.tab === 'capture', isCal: s.tab === 'cal', isDash: s.tab === 'dash', isCoffre: s.tab === 'coffre',
      mailOpen: s.mailOpen, toggleMail: () => this.setState({ mailOpen: !this.state.mailOpen }), mailQs: mailQs, mailEmpty: mailCount === 0, hasMail: mailCount > 0, mailCount: mailCount,
      mailAria: 'Boîte aux lettres, ' + mailCount + ' question(s)',
      mailBtnStyle: 'position: relative; width: 48px; height: 48px; flex: none; border-radius: 14px; border: none; display: flex; align-items: center; justify-content: center; ' + (s.mailOpen ? 'background: #1c6316; color: #ffffff' : 'background: #e3f1e1; color: #1c6316'),
      upcoming: upcoming, noUpcoming: upcoming.length === 0, relances: relances, relancesCount: relances.length + (relances.length > 1 ? ' sujets' : ' sujet') + ' · ' + Object.keys(relGroupsMap).length + (Object.keys(relGroupsMap).length > 1 ? ' personnes' : ' personne'), blockedCount: blockedCount, unplannedCount: unplannedCount,
      doneWeekCount: doneWeek.length, lastWeekOpen: s.lastWeekOpen, toggleLastWeek: () => this.setState({ lastWeekOpen: !this.state.lastWeekOpen }),
      lastWeekBtn: s.lastWeekOpen ? 'Masquer la semaine dernière' : 'Voir les tâches effectuées la semaine dernière', lastWeekGroups: lastWeekGroups, lastWeekEmpty: lastWeekGroups.length === 0,
      habitRows: habitRows, habitEdit: !!s.habitEdit, habitEditLabel: s.habitEdit ? 'Terminé' : 'Gérer',
      toggleHabitEdit: () => this.setState({ habitEdit: !this.state.habitEdit }),
      habitDraft: s.habitDraft || '', onHabitDraft: (ev) => this.setState({ habitDraft: ev.target.value }),
      habitFreqChips: [['Tous les jours', 7], ['1×/sem.', 1], ['2×/sem.', 2], ['3×/sem.', 3], ['4×/sem.', 4], ['5×/sem.', 5]].map((o) => ({ l: o[0], style: chip(s.habitPer === o[1]), pick: () => this.setState({ habitPer: o[1] }) })),
      habitSince: s.habitSince || '', onHabitSince: (ev) => this.setState({ habitSince: ev.target.value }),
      addHabit: () => { const v = (this.state.habitDraft || '').trim(); if (!v) return; const since = this.state.habitSince && this.state.habitSince <= TODAY ? this.state.habitSince : TODAY; this.setState({ habits: (this.state.habits || []).concat([{ id: 'h' + Date.now(), name: v, per: this.state.habitPer || 7, since: since, track: TODAY }]), habitDraft: '', habitSince: '', toast: 'Habitude ajoutée : « ' + v + ' ».' }); },
      isArchives: s.tab === 'archives', archItems: archItems, archEmpty: archItems.length === 0, archCount: archItems.length,
      openArchives: () => this.setState({ tab: 'archives', logoMenu: false, amasId: null, projId: null }),
      archiveProj: () => { if (curP) archiveProj(curP.id, true); }, archiveProjLabel: curP && curP.kind === 'liste' ? 'Archiver la liste' : 'Archiver le projet',
      askDeleteProj: () => this.setState({ confirmDelProj: true }), cancelDeleteProj: () => this.setState({ confirmDelProj: false }),
      confirmDeleteProj: !!s.confirmDelProj, doDeleteProj: () => { if (curP) deleteProj(curP.id); },
      cf: cf, ck: ck, ckOpen: !!s.ck, ff: ff, cfFormOpen: !!s.cfForm,
      inCoffre: s.tab === 'coffre', notCoffre: s.tab !== 'coffre', rootTheme: s.tab === 'coffre' ? 'coffre' : 'projets',
      switchSpace: () => this.setState({ tab: this.state.tab === 'coffre' ? 'today' : 'coffre', cfTab: 'home', cfMoreOpen: false, logoMenu: false, amasId: null, projId: null, toast: '' }),
      switchAria: s.tab === 'coffre' ? 'Revenir aux projets' : 'Ouvrir le Coffre',
      switchStyle: 'display: flex; align-items: center; gap: 8px; background: ' + (s.tab === 'coffre' ? 'rgba(31,95,191,0.18)' : '#f6f1ea') + '; border: none; border-radius: 999px; min-height: 40px; padding: 4px 12px 4px 8px; color: #1d1d2b',
      spaceLabel: s.tab === 'coffre' ? 'Coffre' : 'Projets', spaceLabelStyle: 'font-size: 11px; font-weight: 800; letter-spacing: 0.3px; color: ' + (s.tab === 'coffre' ? accent : '#c9372c'),
      cfNav: [['home', 'Accueil', '⌂'], ['mv', 'Mouvements', '⇅'], ['add', 'Dépense', '+'], ['env', 'Budget', '▤'], ['pots', 'Épargne', '◍']].map((o) => ({
        l: o[1], icon: o[2],
        pick: o[0] === 'add' ? () => this.setState({ cfForm: { mode: 'mv', kind: 'out', amount: '', label: '', date: TODAY, acc: 'bnp', to: 'cash', env: '', src: 'salaire', sens: 'dette', who: '', recur: '', target: '', liquid: true, dir: 'add', shared: false, share: '', triDir: 'in' }, cfMoreOpen: false }) : () => this.setState({ cfTab: o[0], cfMoreOpen: false }),
        style: 'display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-height: 52px; background: none; border: none; font-size: 11px; font-weight: 700; color: ' + (s.cfTab === o[0] ? accent : '#5f6377'),
        iconStyle: o[0] === 'add' ? 'width: 46px; height: 46px; margin-top: -14px; border-radius: 999px; background: ' + accent + '; color: #ffffff; font-size: 28px; font-weight: 600; line-height: 46px; text-align: center; display: block; box-shadow: 0 6px 16px rgba(31,95,191,0.45)' : 'font-size: 20px; line-height: 1; display: block'
      })),
      cfMoreOpen: !!s.cfMoreOpen && s.tab === 'coffre', toggleCfMore: () => this.setState({ cfMoreOpen: !this.state.cfMoreOpen }), cfMoreLabel: s.cfMoreOpen ? 'Fermer' : 'Plus ▾',
      cfMore: [['debts', 'Dettes & Tricount'], ['up', 'À venir'], ['report', 'Bilan du mois'], ['check', 'Saisie de la semaine']].map((o) => ({ l: o[1], style: chip(s.cfTab === o[0]), pick: () => (o[0] === 'check' ? this.setState({ ck: { step: 0, log: [] }, ckBal: {}, cfMoreOpen: false }) : this.setState({ cfTab: o[0], cfMoreOpen: false })) })),
      bDoable: bDoable, noDoable: bDoable.length === 0, doableToggle: () => this.setState({ doableAll: !this.state.doableAll }), doableToggleLabel: s.doableAll ? 'Voir moins' : 'Tout afficher', doableTotal: doableAll.length + ' tâche' + (doableAll.length > 1 ? 's' : '') + ' faisable' + (doableAll.length > 1 ? 's' : '') + ' maintenant',
      bDueFrise: bDueFrise, noDueFrise: bDueFrise.length === 0,
      locked: !!s.locked, hasLock: !!(s.appLock && s.appLock.hash),
      lockDots: '●'.repeat((s.lockInput || '').length) + '○'.repeat(Math.max(0, 4 - (s.lockInput || '').length)),
      lockErr: !!s.lockErr, lockForgotOpen: !!s.lockForgotOpen, lockForgot: () => this.setState({ lockForgotOpen: !this.state.lockForgotOpen, lockWipeArmed: false }),
      lockWipeLabel: s.lockWipeArmed ? 'Confirmer : tout effacer sur cet appareil' : 'Effacer les données de cet appareil',
      lockWipe: () => { if (!this.state.lockWipeArmed) { this.setState({ lockWipeArmed: true }); return; } try { window.localStorage.removeItem(this.KEY); window.localStorage.removeItem('superama-base'); } catch (e) {} window.location.reload(); },
      lockKeys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'].map((k) => ({ l: k, aria: k === '⌫' ? 'Effacer' : (k === 'OK' ? 'Valider' : 'Chiffre ' + k),
        style: 'width: 72px; height: 72px; border-radius: 999px; border: none; font-size: ' + (k === 'OK' ? 18 : 26) + 'px; font-weight: 700; color: #ffffff; background: ' + (k === 'OK' ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.16)'),
        pick: () => {
          const cur = this.state.lockInput || '';
          if (k === '⌫') { this.setState({ lockInput: cur.slice(0, -1), lockErr: false }); return; }
          const tryCode = (code) => superHash(code, this.state.appLock.salt).then((h) => { if (h === this.state.appLock.hash) this.setState({ locked: false, lockInput: '', lockErr: false, lockForgotOpen: false }); else this.setState({ lockInput: '', lockErr: true }); });
          if (k === 'OK') { if (cur.length >= 4) tryCode(cur); return; }
          if (cur.length >= 8) return;
          const nx = cur + k; this.setState({ lockInput: nx, lockErr: false });
          if (nx.length === (this.state.appLock.len || 0)) tryCode(nx);
        } })),
      lockSetOpen: !!s.lockSetOpen, openLockSet: () => this.setState({ lockSetOpen: true, logoMenu: false, lockA: '', lockB: '' }), closeLockSet: () => this.setState({ lockSetOpen: false }),
      lockSetHint: (s.appLock && s.appLock.hash ? 'Un code est actif. Tu peux le changer ou le supprimer. ' : 'Superama te demandera ce code à chaque ouverture, et après 2 minutes en arrière-plan. ') + 'Il protège l’app si quelqu’un utilise ton téléphone déverrouillé. Note-le bien : il ne peut pas être récupéré.',
      lockA: s.lockA || '', lockB: s.lockB || '', onLockA: (ev) => this.setState({ lockA: ev.target.value.replace(/[^0-9]/g, '').slice(0, 8) }), onLockB: (ev) => this.setState({ lockB: ev.target.value.replace(/[^0-9]/g, '').slice(0, 8) }),
      saveLock: () => {
        const a2 = this.state.lockA || '', b2 = this.state.lockB || '';
        if (a2.length < 4) { this.setState({ toast: 'Le code doit faire au moins 4 chiffres.' }); return; }
        if (a2 !== b2) { this.setState({ toast: 'Les deux codes ne sont pas identiques.' }); return; }
        const salt = Array.from(crypto.getRandomValues(new Uint8Array(12))).map((x) => x.toString(16).padStart(2, '0')).join('');
        superHash(a2, salt).then((h) => this.setState({ appLock: { hash: h, salt: salt, len: a2.length }, lockSetOpen: false, lockA: '', lockB: '', toast: 'Code de verrouillage activé.' }));
      },
      removeLock: () => this.setState({ appLock: null, lockSetOpen: false, toast: 'Code de verrouillage supprimé.' }),
      syncLabel: (() => { const i = window.superamaSync ? window.superamaSync.info() : { email: '', status: 'off' }; if (!i.email) return 'Synchro : hors connexion'; return 'Synchro ' + ({ ok: '✓', sending: '…', offline: '(hors ligne)', error: '(erreur, nouvel essai)' }[i.status] || '') + ' · ' + i.email; })(),
      signOut: () => { if (window.superamaSync) window.superamaSync.signOut(); },
      pushLabel: ({ on: 'Notifications : activées ✓', off: 'Activer les notifications', denied: 'Notifications refusées (voir Réglages)', unsupported: 'Notifications : ouvre l’app depuis l’icône' })[this.pushSt || 'off'],
      pushOn: this.pushSt === 'on',
      pushToggle: () => { if (!window.superamaSync) return; this.setState({ logoMenu: false, toast: 'Un instant…' }); (this.pushSt === 'on' ? window.superamaSync.pushTest() : window.superamaSync.pushEnable()).then((m) => { window.superamaSync.pushState().then((st) => { this.pushSt = st; this.setState({ toast: m }); }); }); },
      pushOff: () => { if (!window.superamaSync) return; window.superamaSync.pushDisable().then((m) => { window.superamaSync.pushState().then((st) => { this.pushSt = st; this.setState({ toast: m, logoMenu: false }); }); }); },
      verOpen: !!s.verOpen, verLoading: !!s.verLoading, verEmpty: !!s.verOpen && !s.verLoading && !(s.verList || []).length,
      openVersions: () => {
        this.setState({ verOpen: true, verLoading: true, verList: [], verArmed: null, logoMenu: false });
        if (!window.superamaSync) return;
        window.superamaSync.history('coffre').then((r) => this.setState({ verLoading: false, verList: r.list || [], toast: r.error ? 'Versions : ' + r.error : this.state.toast }));
      },
      closeVersions: () => this.setState({ verOpen: false, verArmed: null }),
      verItems: (s.verList || []).map((h, i) => {
        const m = (h.v && h.v.mvts) || [];
        const last = m.reduce((a, x) => (x.date > a ? x.date : a), '');
        const armed = s.verArmed === i;
        return {
          when: new Date(h.at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
          info: m.length + ' mouvements · dernier le ' + (last ? fmt(last) : '—') + ' · ' + ((h.v && h.v.ups) || []).length + ' à venir · ' + h.src,
          label: armed ? 'Confirmer la restauration' : 'Restaurer',
          style: armed ? 'min-height: 40px; padding: 6px 12px; border-radius: 10px; border: none; background: #a3184a; color: #ffffff; font-weight: 800; font-size: 13px' : 'min-height: 40px; padding: 6px 12px; border-radius: 10px; border: 1.5px solid #c9ccd8; background: #ffffff; color: #1d1d2b; font-weight: 700; font-size: 13px',
          pick: () => {
            if (this.state.verArmed !== i) { this.setState({ verArmed: i }); return; }
            try { const list = JSON.parse(localStorage.getItem('superama-conflits') || '[]'); list.unshift({ k: 'coffre', at: new Date().toISOString(), why: 'version remplacée par une restauration', v: this.state.coffre }); localStorage.setItem('superama-conflits', JSON.stringify(list.slice(0, 15))); } catch (e) {}
            this.setState({ coffre: JSON.parse(JSON.stringify(h.v)), verOpen: false, verArmed: null, toast: 'Coffre restauré (la version d’avant est gardée de côté).' });
          }
        };
      }),
      forceSync: () => { if (!window.superamaSync) return; this.setState({ logoMenu: false, toast: 'Synchronisation…' }); window.superamaSync.force().then((m) => this.setState({ toast: m })); },
      ...(() => {
        const curIdx = diff(TODAY) - diff(WEEK0);
        const cur = (s.plan && (s.plan.week || WEEK0) === WEEK0) ? missedOf(s.plan, curIdx) : (s.plan && s.plan.week && s.plan.week < WEEK0 ? missedOf(s.plan, 7) : []);
        const prev = (s.missedPrev && s.missedPrev.week === addDays(WEEK0, -7)) ? s.missedPrev.items : [];
        const seen = s.missedSeen || {};
        const all2 = [], ids = {};
        cur.concat(prev).forEach((m) => { const t = byId[m.id]; if (!t || t.isDone || ids[m.id] || seen[m.id + '|' + m.day]) return; ids[m.id] = true; all2.push(m); });
        all2.sort((a2, b2) => (a2.day < b2.day ? 1 : -1));
        const rest = []; for (let d = addDays(TODAY, 2); d <= addDays(WEEK0, 6); d = addDays(d, 1)) rest.push(d);
        return {
          chipOn: chip(true).replace('min-height: 40px', 'min-height: 36px'), chipOff: chip(false).replace('min-height: 40px', 'min-height: 36px'),
          missedCount: all2.length, hasMissed: all2.length > 0, missedOpen: !!s.missedOpen,
          missedToggle: () => this.setState({ missedOpen: !this.state.missedOpen }),
          missedTitle: all2.length + ' tâche' + (all2.length > 1 ? 's' : '') + ' pas faite' + (all2.length > 1 ? 's' : '') + ' ces derniers jours',
          missedItems: all2.map((m) => {
            const t = byId[m.id], am = AM.find((a2) => a2.id === t.amasId);
            return {
              t: t.t, where: (am ? am.name.toUpperCase() + ' › ' : '') + (t.projName || '') + ' · prévue ' + fmt(m.day).toLowerCase(),
              today: () => urgentTo(m.id, TODAY, sessOf(t) ? 1 : 0), tomorrow: () => urgentTo(m.id, addDays(TODAY, 1), sessOf(t) ? 1 : 0),
              others: rest.map((d) => ({ l: WD[toD(d).getDay()].replace('.', '') + ' ' + toD(d).getDate(), pick: () => urgentTo(m.id, d, sessOf(t) ? 1 : 0) })),
              hasOthers: rest.length > 0,
              newDate: () => this.setState({ sheet: m.id, sheetAmas: null, pre: '' }),
              drop: () => this.setState({ missedSeen: Object.assign({}, this.state.missedSeen || {}, { [m.id + '|' + m.day]: true }), toast: 'Retirée de la liste (la tâche reste dans son projet).' })
            };
          })
        };
      })(),
      tv: tv, ag: ag, tvOpen: !!s.tvOpen, tvToggle: () => this.setState({ tvOpen: !this.state.tvOpen }), tvToggleLabel: s.tvOpen ? 'Terminé' : 'Gérer la vue',
      tvChips: TV_BLOCKS.map((b) => ({ l: b[1], style: chip(tv[b[0]]), pick: () => this.setState({ todayHidden: Object.assign({}, this.state.todayHidden || {}, { [b[0]]: !!tv[b[0]] }) }) })),
      bSante: bSante, bLoad: bLoad, loadNote: loadNote, bSleepShown: s.sleepAll ? bSleep : bSleep.slice(0, 5), noSleep: bSleep.length === 0, sleepMore: bSleep.length > 5, sleepMoreLabel: s.sleepAll ? 'Voir moins' : 'Voir les ' + bSleep.length + ' projets', toggleSleepAll: () => this.setState({ sleepAll: !this.state.sleepAll }), bFrise: bFrise, bCoffre: bCoffre, bCoffreOn: bCoffreOn,
      planWeekLabel: 'Semaine du ' + fmt(WEEK0).slice(-5) + ' au ' + fmt(addDays(WEEK0, 6)).slice(-5), planTitle: 'Proposition pour la semaine du ' + fmt(WEEK0).slice(-5),
      planningIntro: shiftsSet ? 'Planning saisi. Vérifie tes horaires, puis demande une proposition d’organisation.' : 'Ton planning de la semaine prochaine est arrivé : saisis-le pour voir tes créneaux libres.',
      planningOpen: s.planningOpen, planningBtn: s.planningOpen ? 'Fermer la saisie' : (shiftsSet ? 'Voir / modifier mes horaires' : 'Saisir mes horaires'),
      shiftTabs: [['cur', 'Cette semaine (' + fmt(WEEK0).slice(-5) + ')'], ['next', 'Semaine prochaine (' + fmt(NEXT0).slice(-5) + ')']].map((o) => ({ l: o[1], style: chip((s.shiftsTarget || 'cur') === o[0]).replace('min-height: 40px', 'min-height: 38px'), pick: () => this.setState({ shiftsTarget: o[0], editDay: null }) })),
      isNextTarget: forNext, notNextTarget: !forNext,
      nextHint: 'Ces horaires seront repris automatiquement dimanche, quand la semaine du ' + fmt(NEXT0).slice(-5) + ' commencera à s’organiser.',
      nextSetLabel: nextDays.some((x) => !!x) ? 'Horaires de la semaine prochaine saisis ✓' : 'Horaires de la semaine prochaine : pas encore saisis',
      // bloc replié quand tout est fait : horaires saisis + organisation validée
      weekCompact: !!(shiftsSet && plan && plan.accepted && (plan.week || WEEK0) === WEEK0 && s.planHidden && !s.planningOpen),
      weekFull: !(shiftsSet && plan && plan.accepted && (plan.week || WEEK0) === WEEK0 && s.planHidden && !s.planningOpen),
      openShifts: () => this.setState({ planningOpen: true, shiftsTarget: 'cur', editDay: null }),
      openShiftsNext: () => this.setState({ planningOpen: true, shiftsTarget: 'next', editDay: null }),
      togglePlanning: () => this.setState({ planningOpen: !this.state.planningOpen, editDay: this.state.planningOpen ? null : (shiftsSet ? null : 0) }),
      days: days, editing: s.editDay !== null, editLabel: s.editDay !== null ? fmt(addDays(forNext ? NEXT0 : WEEK0, s.editDay)) : '', presets: presets,
      customS: s.customS, customE: s.customE,
      onCS: (e) => this.setState({ customS: e.target.value }), onCE: (e) => this.setState({ customE: e.target.value }),
      applyCustom: () => { const a = parseT(this.state.customS), b = parseT(this.state.customE); if (b > a) setShift(this.state.editDay, { s: a, e: b }); },
      clearDay: () => setShift(this.state.editDay, null),
      closeEdit: () => this.setState({ editDay: null }),
      proposeWeek: () => {
        if (!this.state.shifts.some((x) => !!x)) { this.setState({ planNeed: true }); return; }
        const p0 = this.state.plan;
        if (p0 && p0.week && p0.week < WEEK0) this.setState({ missedPrev: { week: p0.week, items: missedOf(p0, 7) } });
        if (p0 && p0.accepted && (p0.week || WEEK0) === WEEK0) { this.setState({ planHidden: false, planningOpen: false, editDay: null, planNeed: false }); return; }
        this.setState({ plan: buildPlan(), planHidden: false, planningOpen: false, editDay: null, planNeed: false });
      },
      replan: () => this.setState({ plan: buildPlan(), planHidden: false, toast: 'Nouvelle proposition calculée (ton planning validé a été remplacé).' }),
      planAccepted: !!(plan && plan.accepted), planCollapsed: !!(plan && plan.accepted && s.planHidden),
      openPlan: () => this.setState({ planHidden: false, planningOpen: false }),
      planCollapsedAlone: !!(plan && plan.accepted && s.planHidden) && !(shiftsSet && (plan.week || WEEK0) === WEEK0 && !s.planningOpen),
      planSummary: plan && plan.accepted ? 'Validé le ' + fmt(plan.accepted) + ' · ' + plan.days.reduce((acc, d) => acc + d.length, 0) + ' éléments répartis sur la semaine' : '',
      acceptLabel: plan && plan.accepted ? 'Enregistrer les changements' : 'Valider ce planning',
      planNeedShifts: s.planNeed,
      feysWarn: !!plan && feysWeekH < 2, feysTxt: 'FEYS : ' + String(Math.round(feysWeekH * 100) / 100).replace('.', ',') + ' h prévue(s) cette semaine, objectif 2 h minimum. Ajoute une tâche FEYS (Aujourd’hui › « Ajouter au planning ») ou relance la proposition.',
      feysOk: !!plan && feysWeekH >= 2, feysOkTxt: 'FEYS : ' + String(Math.round(feysWeekH * 100) / 100).replace('.', ',') + ' h prévues ✓ (objectif 2 h)',
      overloadWarn: overloadDays > 0, overloadTxt: overloadDays + ' jour' + (overloadDays > 1 ? 's' : '') + ' semble' + (overloadDays > 1 ? 'nt' : '') + ' trop chargé' + (overloadDays > 1 ? 's' : '') + ' (plus de tâches que de temps libre).',
      planShown: !!plan && !(plan.accepted && s.planHidden), planDays: planDays, hasOverflow: overflowCount > 0, overflowCount: overflowCount, overflowShown: overflowShown, overflowMore: overflowCount > 6, overflowRest: Math.max(0, overflowCount - 6), overflowToggle: () => this.setState({ overAll: !this.state.overAll }), overflowToggleLabel: s.overAll ? 'Voir moins' : 'Voir les ' + overflowCount + ' tâches à repousser',
      othersOpen: !!s.othersOpen, othersToggle: () => this.setState({ othersOpen: !this.state.othersOpen }), othersToggleLabel: (s.othersOpen ? 'Masquer' : 'Voir') + ' les autres tâches (' + otherCount + ')',
      otherGroups: otherGroups, othersSearch: s.othersSearch || '', onOthersSearch: (ev) => this.setState({ othersSearch: ev.target.value }), noOthers: !!s.othersOpen && otherGroups.length === 0,
      acceptPlan: () => {
        // Le planning validé est enregistré tel quel : il ne modifie plus les échéances des tâches
        this.setState({ plan: Object.assign({}, this.state.plan, { accepted: TODAY, week: WEEK0 }), planHidden: true, toast: 'Planning validé et enregistré : tu peux le rouvrir à tout moment.' });
      },
      closePlan: () => (this.state.plan && this.state.plan.accepted ? this.setState({ planHidden: true }) : this.setState({ plan: null })),
      toast: s.toast, hasToast: !!s.toast,
      amasSearch: s.amasSearch || '', onAmasSearch: (ev) => this.setState({ amasSearch: ev.target.value }), clearAmasSearch: () => this.setState({ amasSearch: '' }),
      isSearching: sq.length >= 2, hasSearchQuery: !!sq, searchGroups: searchGroups, searchNone: sq.length >= 2 && searchCount === 0,
      searchSummary: searchCount ? searchCount + ' tâche' + (searchCount > 1 ? 's' : '') + ' trouvée' + (searchCount > 1 ? 's' : '') + (searchCount > 40 ? ' (40 premières affichées)' : '') : '',
      notSearching: sq.length < 2,
      amasCards: amasCards, projCards: projCards, proj: proj, projTasks: projTasks,
      curAmasUpper: curA ? curA.name.toUpperCase() : '',
      newProjName: s.newProjName, onNewProj: (e) => this.setState({ newProjName: e.target.value }), createProjHere: createProjHere,
      ...notesVals,
      isProjList: s.projView === 'liste', isProjCarte: s.projView === 'carte',
      viewListe: () => this.setState({ projView: 'liste' }), viewCarte: () => this.setState({ projView: 'carte' }),
      segPList: seg(s.projView === 'liste'), segPCarte: seg(s.projView === 'carte'), carte: carte,
      quickAdd: s.quickAdd, onQuickAdd: (e) => this.setState({ quickAdd: e.target.value }), onQuickKey: (e) => { if (e.key === 'Enter') addQuick(); }, addQuick: addQuick,
      showDoneWeek: () => this.setState({ showDone: this.state.showDone === 'week' ? null : 'week' }),
      showDoneAll: () => this.setState({ showDone: this.state.showDone === 'all' ? null : 'all' }),
      doneWeekBtn: doneBtn(s.showDone === 'week'), doneAllBtn: doneBtn(s.showDone === 'all'),
      showDoneList: !!s.showDone, doneList: doneList, doneListEmpty: doneList.length === 0,
      pmenuOpen: s.pmenu && !!curP, togglePMenu: () => this.setState({ pmenu: !this.state.pmenu, newProjName: '' }),
      pmName: curP ? curP.name : '', onPmName: (e) => { if (curP) this.setPEdit(curP.id, { name: e.target.value }); },
      openCtxEdit: () => this.setState({ pmenu: false, ctxOpen: true, ctxEdit: true }),
      ctxOpen: s.ctxOpen && !!curP, ctxReading: !s.ctxEdit, ctxEditing: !!s.ctxEdit, ctxTitle: curP ? curP.name : '',
      openCtx: () => this.setState({ ctxOpen: true, ctxEdit: false }), closeCtx: () => this.setState({ ctxOpen: false, ctxEdit: false }),
      startCtxEdit: () => this.setState({ ctxEdit: true }), stopCtxEdit: () => this.setState({ ctxEdit: false }),
      onCtxText: (e) => { if (curP) this.setPEdit(curP.id, { ctx: e.target.value }); },
      newPerson: s.newPerson, onNewPerson: (e) => this.setState({ newPerson: e.target.value }),
      addPerson: () => { const v = (this.state.newPerson || '').trim(); if (!v || !curP) return; this.setPEdit(curP.id, { people: curP.people.concat([v]) }); this.setState({ newPerson: '' }); },
      newLink: s.newLink, onNewLink: (e) => this.setState({ newLink: e.target.value }),
      addLink: () => { const v = (this.state.newLink || '').trim(); if (!v || !curP) return; this.setPEdit(curP.id, { links: curP.links.concat([v]) }); this.setState({ newLink: '' }); },
      hess: s.hess, hessBar: bar(Math.round((s.hess / 70) * 100), '#5b3fd1'),
      hessPlus: () => this.setState({ hess: Math.min(70, this.state.hess + 1) }),
      hessPlus5: () => this.setState({ hess: Math.min(70, this.state.hess + 5) }),
      hessMinus: () => this.setState({ hess: Math.max(0, this.state.hess - 1) }),
      draft: s.draft, onDraft: (e) => this.setState({ draft: e.target.value }),
      onKey: (e) => { if (e.key === 'Enter') addDraft(); }, addDraft: addDraft,
      inboxItems: inboxItems, inboxCount: s.inbox.length, inboxEmpty: s.inbox.length === 0,
      sheetOpen: !!sheetTask, sh: sh, closeSheet: () => this.setState({ sheet: null, sheetAmas: null }),
      wizOpen: !!wizTask, wz: wz,
      isMois: mode === 'mois', isSemaine: mode === 'semaine', isListe: mode === 'liste', showDayDetail: mode !== 'liste',
      modeMois: () => this.setState({ calMode: 'mois' }), modeSemaine: () => this.setState({ calMode: 'semaine' }), modeListe: () => this.setState({ calMode: 'liste' }),
      segMois: seg(mode === 'mois'), segSemaine: seg(mode === 'semaine'), segListe: seg(mode === 'liste'),
      viewMoi: () => this.setState({ calView: 'moi' }), viewPartage: () => this.setState({ calView: 'partage' }),
      pillMoi: vpill(!partage), pillPartage: vpill(partage),
      hasGf: !!(s.gfCal || {}).url, noGf: !(s.gfCal || {}).url, gfName: gfName, gfOn: !!s.gfOn,
      gfSwitch: sw(!!s.gfOn).track, gfKnob: sw(!!s.gfOn).knob, gfToggle: () => this.setState({ gfOn: !this.state.gfOn }),
      gfInfo: (() => { const n = Object.keys(gfPins).length; const c = this.gfCache; return (s.gfOn ? 'Affiché' : 'Masqué') + ' · ' + n + ' événement' + (n > 1 ? 's' : '') + ' épinglé' + (n > 1 ? 's' : '') + (c && c.at ? ' · mis à jour ' + new Date(c.at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''); })(),
      gfRefresh: () => this.gfRefresh(true),
      gfSetOpen: !!s.gfSetOpen, gfOpenSet: () => this.setState({ gfSetOpen: !this.state.gfSetOpen, gfUrlDraft: (this.state.gfCal || {}).url || '', gfNameDraft: (this.state.gfCal || {}).name || '' }),
      gfUrlDraft: s.gfUrlDraft || '', gfNameDraft: s.gfNameDraft || '',
      onGfUrl: (ev) => this.setState({ gfUrlDraft: ev.target.value }), onGfName: (ev) => this.setState({ gfNameDraft: ev.target.value }),
      gfSave: () => {
        const u = (this.state.gfUrlDraft || '').trim();
        if (!/^(webcal|https):\/\/[^\s]*icloud\.com\//i.test(u)) { this.setState({ toast: 'Colle le lien public iCloud (il commence par webcal:// et contient icloud.com).' }); return; }
        this.setState({ gfCal: { url: u, name: (this.state.gfNameDraft || '').trim() }, gfSetOpen: false });
        setTimeout(() => this.gfRefresh(true), 50);
      },
      gfRemove: () => { try { localStorage.removeItem('superama-gf-cache'); } catch (e) {} this.gfCache = null; this.setState({ gfCal: null, gfPins: {}, gfOn: false, gfSetOpen: false, toast: 'Calendrier retiré.' }); },
      gfSelOpen: !!s.gfSel,
      gfSelInfo: (() => {
        if (!s.gfSel) return { t: '', when: '', pinned: false };
        const g = gfList.find((x) => x.key === s.gfSel) || (gfPins[s.gfSel] ? Object.assign({ key: s.gfSel }, gfPins[s.gfSel]) : null);
        if (!g) return { t: '', when: '', pinned: false };
        const pinned = !!gfPins[g.key];
        return { t: g.t, place: g.place || '', when: fmt(g.date) + (g.allDay ? ' · journée' : ' · ' + fh(g.s) + ' – ' + fh(g.e)), pinned: pinned,
          pinLabel: pinned ? 'Toujours affiché ✓ (toucher pour retirer)' : 'Toujours afficher dans mon calendrier',
          pinStyle: chip(pinned),
          pin: () => { const pp = Object.assign({}, this.state.gfPins || {}); if (pp[g.key]) delete pp[g.key]; else pp[g.key] = { t: g.t, date: g.date, s: g.s, e: g.e, allDay: !!g.allDay, place: g.place || '' }; this.setState({ gfPins: pp }); } };
      })(),
      gfSelClose: () => this.setState({ gfSel: null }),
      calHint: partage ? 'Ce que voit ta copine : uniquement ce que tes règles de partage autorisent. Pour qu’elle l’ait dans l’app Calendrier de son iPhone : Réglages du calendrier partagé › « Dans l’app Calendrier de son iPhone ».' : 'Ton calendrier complet (visible seulement par toi).',
      ...(() => {
        const sc = s.shareCal || {};
        const url = sc.token ? 'https://batydoicgjpjqdzsauye.supabase.co/functions/v1/superama-notify?feed=' + sc.token : '';
        const web = url.replace(/^https:/, 'webcal:');
        const newTok = () => { const a2 = new Uint8Array(16); crypto.getRandomValues(a2); return Array.from(a2, (b) => b.toString(16).padStart(2, '0')).join(''); };
        const v = sw(!!sc.on);
        return {
          scOn: !!sc.on, scOff: !sc.on, scTrack: v.track, scKnob: v.knob,
          scToggle: () => { const c = this.state.shareCal || {}; this.setState({ shareCal: Object.assign({ name: 'Superama' }, c, { on: !c.on, token: c.token || newTok() }), toast: c.on ? 'Abonnement coupé : le calendrier ne se met plus à jour chez elle (il disparaîtra à sa prochaine actualisation).' : 'Lien d’abonnement créé.' }); },
          scLink: web, scCount: (sc.ev || []).length + ' élément' + ((sc.ev || []).length > 1 ? 's' : '') + ' partagé' + ((sc.ev || []).length > 1 ? 's' : '') + ' (14 jours passés → 6 mois à venir)',
          scName: sc.name || 'Superama', onScName: (ev) => this.setState({ shareCal: Object.assign({}, this.state.shareCal || {}, { name: ev.target.value.slice(0, 60) }) }),
          scCopy: () => { const done = () => this.setState({ toast: 'Lien copié. Envoie-le-lui par message.' }); try { navigator.clipboard.writeText(web).then(done, () => this.setState({ toast: 'Copie impossible : sélectionne le lien à la main.' })); } catch (e) { this.setState({ toast: 'Copie impossible : sélectionne le lien à la main.' }); } },
          scCanShare: typeof navigator !== 'undefined' && !!navigator.share,
          scShare: () => { try { navigator.share({ title: 'Mon calendrier Superama', text: 'Touche ce lien sur ton iPhone pour t’abonner à mon calendrier (Calendrier › S’abonner) :\n' + web }).catch(() => {}); } catch (e) {} },
          scOpen: () => { location.href = web; },
          scRenew: () => { const c = this.state.shareCal || {}; this.setState({ shareCal: Object.assign({}, c, { token: newTok() }), toast: 'Nouveau lien créé : l’ancien ne marche plus. Renvoie le nouveau.' }); }
        };
      })(),
      toggleRules: () => this.setState({ rulesOpen: !this.state.rulesOpen }), rulesOpen: s.rulesOpen, rulesBtn: s.rulesOpen ? 'Fermer les réglages du partage' : 'Réglages du calendrier partagé',
      ruleToggles: ruleToggles, amasShare: amasShare,
      monthLabel: MONTHS[mM].charAt(0).toUpperCase() + MONTHS[mM].slice(1) + ' ' + mY,
      monthPrev: () => this.setState({ monthOff: (this.state.monthOff || 0) - 1 }),
      monthNext: () => this.setState({ monthOff: (this.state.monthOff || 0) + 1 }),
      weekHeads: weekHeads, monthCells: monthCells, weekLabel: weekLabel, weekCols: weekCols, hours: hours,
      weekPrev: () => this.setState({ weekStart: addDays(this.state.weekStart || WEEK_START, -7) }),
      weekNext: () => this.setState({ weekStart: addDays(this.state.weekStart || WEEK_START, 7) }),
      selLabel: fmtLong(s.selDay) + (s.selDay === TODAY ? ' · aujourd’hui' : ''), selEvents: selEvents, selEmpty: selEvents.length === 0,
      nearDays: nearDays, farEvents: farEvents,
      addEvent: () => openEv(null), evFormOpen: !!s.evForm, ef: ef, selFree: selFree, hasSelFree: !!selFree,
      vis: vis, blockChips: blockChips, noBlocks: BLOCKS.every((b) => !vis[b.id]),
      blockStyle: 'background: #ffffff; border: 1px solid #e4e6ee; border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 12px; box-shadow: 0 1px 2px rgba(20,20,40,0.04)',
      blockTitle: 'font-size: 13px; font-weight: 800; color: #3b3f52; text-transform: uppercase; letter-spacing: 0.6px',
      kpis: kpis, doneKpis: doneKpis, countdowns: countdowns, typeBars: typeBars, nextList: nextList,
      logoMenu: s.logoMenu, toggleLogoMenu: () => this.setState({ logoMenu: !this.state.logoMenu }),
      coffreMenuLabel: s.tab === 'coffre' ? 'Superama · projets' : 'Coffre · finances',
      openCoffre: () => this.setState({ logoMenu: false, tab: this.state.tab === 'coffre' ? 'today' : 'coffre', toast: '' }),
      openExport: () => this.setState({ logoMenu: false, exportOpen: true, copied: false }),
      openBackup: () => this.setState({ logoMenu: false, backupOpen: true, bkCopied: false, restoreText: '', restoreArmed: false }),
      backupOpen: !!s.backupOpen, closeBackup: () => this.setState({ backupOpen: false, restoreArmed: false }),
      backupCode: s.backupOpen ? (() => { try { const o = { v: 1, at: TODAY, base: this.amas() }; Component.KEEP.forEach((k) => { o[k] = s[k]; }); return 'SUPERAMA1:' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))); } catch (e) { return 'Erreur : ' + e.message; } })() : '',
      copyBackup: () => { try { const o = { v: 1, at: TODAY, base: this.amas() }; Component.KEEP.forEach((k) => { o[k] = this.state[k]; }); navigator.clipboard.writeText('SUPERAMA1:' + btoa(unescape(encodeURIComponent(JSON.stringify(o))))).then(() => this.setState({ bkCopied: true }), () => {}); } catch (e) {} },
      backupCopyLabel: s.bkCopied ? 'Code copié ✓' : 'Copier le code de sauvegarde',
      onRestoreFile: (ev) => { const f = ev.target.files && ev.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => this.setState({ restoreText: String(r.result || '').trim(), restoreArmed: false, toast: 'Fichier chargé : touche « Restaurer cette sauvegarde ».' }); r.readAsText(f); },
      restoreText: s.restoreText || '', onRestoreText: (ev) => this.setState({ restoreText: ev.target.value, restoreArmed: false }),
      restoreConfirm: !!s.restoreArmed, restoreInfo: (() => { try { const o = JSON.parse(decodeURIComponent(escape(atob(String(s.restoreText || '').trim().replace(/^SUPERAMA1:/, ''))))); return 'sauvegarde du ' + fmt(o.at) + ', ' + ((o.coffre && o.coffre.mvts) || []).length + ' mouvements, ' + Object.keys(o.done || {}).length + ' tâches faites'; } catch (e) { return 'code illisible'; } })(),
      restoreLabel: s.restoreArmed ? 'Oui, remplacer par la sauvegarde' : 'Restaurer cette sauvegarde',
      doRestore: () => {
        let o = null;
        try { o = JSON.parse(decodeURIComponent(escape(atob(String(this.state.restoreText || '').trim().replace(/^SUPERAMA1:/, ''))))); } catch (e) { o = null; }
        if (!o || o.v !== 1) { this.setState({ toast: 'Ce code n’est pas une sauvegarde Superama valide.' }); return; }
        if (!this.state.restoreArmed) { this.setState({ restoreArmed: true }); return; }
        if (o.base) { try { window.localStorage.setItem('superama-base', JSON.stringify(o.base)); } catch (e) {} }
        const patch = {}; Component.KEEP.forEach((k) => { if (o[k] !== undefined) patch[k] = o[k]; });
        try { const keep = {}; Component.KEEP.forEach((k) => { keep[k] = patch[k] !== undefined ? patch[k] : this.state[k]; }); window.localStorage.setItem(this.KEY, JSON.stringify(keep)); } catch (e) {}
        setTimeout(() => window.location.reload(), 300);
        this.setState(Object.assign(patch, { backupOpen: false, restoreArmed: false, restoreText: '', toast: 'Sauvegarde restaurée.' }));
      },
      exportOpen: s.exportOpen, exportText: exportText, closeExport: () => this.setState({ exportOpen: false }),
      copyLabel: s.copied ? 'Copié !' : 'Copier le texte',
      copyExport: () => { try { navigator.clipboard.writeText(exportText).then(() => this.setState({ copied: true }), () => this.setState({ copied: false })); } catch (e) {} },
      resetAll: () => { try { window.localStorage.removeItem(this.KEY); } catch (e) {} this.setState({ done: {}, doneAt: {}, extra: [], newProjects: [], edits: {}, pedits: {}, shifts: [null, null, null, null, null, null, null], plan: null, ans: {}, timeFb: {}, hidden: {}, hess: 0, sport: 0, archived: {}, deleted: {}, archivedProj: {}, deletedProj: {}, habitLog: {}, logoMenu: false, tab: 'today', amasId: null, projId: null, toast: 'Maquette réinitialisée.', inbox: [] }); },
      goToday: () => this.setState({ tab: 'today', toast: '' }),
      goAmas: () => this.setState(this.state.tab === 'amas' ? { amasId: null, projId: null, toast: '' } : { tab: 'amas', toast: '' }),
      goCapture: () => this.setState({ tab: 'capture', toast: '' }),
      goCal: () => this.setState({ tab: 'cal', toast: '' }),
      goDash: () => this.setState({ tab: 'dash', toast: '' }),
      tabToday: tabStyle(s.tab === 'today'), tabAmas: tabStyle(s.tab === 'amas'), tabCal: tabStyle(s.tab === 'cal'), tabDash: tabStyle(s.tab === 'dash'),
      tabCapture: 'display: flex; align-items: center; justify-content: center; min-height: 52px; background: none; border: none',
      captureDot: 'width: 50px; height: 50px; border-radius: 999px; display: flex; align-items: center; justify-content: center; background: ' + accent + '; box-shadow: 0 4px 12px rgba(20,70,20,0.28)' + (s.tab === 'capture' ? '; outline: 3px solid #cfe5cb' : '')
    };
  }
}

window.SuperamaComponent = Component; window.SuperamaKeys = Component.KEEP; window.mountSuperama = mountSuperama;
