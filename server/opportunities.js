// Modulo 4 - Centro de Oportunidades: catalogo en base de datos, ruta personal, requisitos, detector, tiempo real y gestion del admin.
const crypto = require('crypto');
const { items: SEED, game, about, alerts } = require('./opportunities-content');
const CATS = ['apoyo', 'convocatoria', 'capacitacion', 'formacion', 'financiamiento', 'formalizacion', 'productores'];
const TIPOS = ['dinero', 'negocio', 'clases', 'venta'], LEVELS = ['Fácil', 'Medio', 'Avanzado'];

module.exports = function (app, { db, io, requireAuth, requireAdmin, notify, logEvent }) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS opp_items (id TEXT PRIMARY KEY, data TEXT NOT NULL, demo INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS opp_views (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER REFERENCES users(id), opp_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS opp_track (
    user_id INTEGER NOT NULL REFERENCES users(id), opp_id TEXT NOT NULL,
    stage TEXT NOT NULL CHECK (stage IN ('saved','preparing','applied','result','skip')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, opp_id));
  CREATE TABLE IF NOT EXISTS opp_checks (
    user_id INTEGER NOT NULL REFERENCES users(id), opp_id TEXT NOT NULL, req INTEGER NOT NULL,
    PRIMARY KEY (user_id, opp_id, req));
  CREATE TABLE IF NOT EXISTS opp_game (
    user_id INTEGER NOT NULL REFERENCES users(id), scenario INTEGER NOT NULL, correct INTEGER NOT NULL,
    PRIMARY KEY (user_id, scenario));
  CREATE TABLE IF NOT EXISTS opp_hidden (opp_id TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS opp_alerts (user_id INTEGER NOT NULL, opp_id TEXT NOT NULL, PRIMARY KEY (user_id, opp_id));`);
  // Las oportunidades de demostracion se cargan una vez; despues el admin las gestiona desde el panel
  // Las de demostracion se actualizan con el archivo de contenido cada vez que inicia el servidor; las que crea el admin no se tocan
  const seed = db.prepare('INSERT INTO opp_items (id, data, demo) VALUES (?,?,1) ON CONFLICT(id) DO UPDATE SET data = excluded.data WHERE demo = 1');
  SEED.forEach((o) => seed.run(o.id, JSON.stringify(o)));
  db.prepare(`DELETE FROM opp_items WHERE demo = 1 AND id NOT IN (${SEED.map(() => '?').join(',')})`).run(...SEED.map((o) => o.id));

  const DAY = 864e5, STAGES = ['saved', 'preparing', 'applied', 'result', 'skip'], POINTS = 10;
  const iso = (off) => (off == null ? null : new Date(Date.now() + off * DAY).toISOString().slice(0, 10));
  const day0 = () => Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');
  const diff = (d) => (d ? Math.round((Date.parse(d + 'T00:00:00Z') - day0()) / DAY) : null);
  // Las de demostracion usan fechas relativas a hoy (siempre vivas); las que crea el admin usan fechas reales
  const load = (r) => { const o = JSON.parse(r.data); o.id = r.id; if (r.demo) { o.opens = iso(o.o); o.closes = iso(o.c); } o.demo = !!r.demo; return o; };
  const all = () => db.prepare('SELECT id, data, demo FROM opp_items ORDER BY rowid').all().map(load);
  const find = (id) => { const r = db.prepare('SELECT id, data, demo FROM opp_items WHERE id = ?').get(String(id)); return r ? load(r) : null; };
  const daysLeft = (o) => diff(o.closes), opensIn = (o) => Math.max(0, diff(o.opens) ?? 0);
  const status = (o) => (o.closes == null ? 'permanente' : opensIn(o) > 0 ? 'proxima' : daysLeft(o) < 0 ? 'cerrada' : daysLeft(o) <= 7 ? 'pronto' : 'abierta');
  const points = (uid) => POINTS * db.prepare('SELECT COUNT(*) n FROM opp_game WHERE user_id = ? AND correct = 1').get(uid).n;
  const n1 = (sql, ...a) => db.prepare(sql).get(...a).n;
  const by = (sql, ...a) => Object.fromEntries(db.prepare(sql).all(...a).map((r) => [r.k, r.n]));

  // Alertas: si una oportunidad de tu ruta cierra en 3 dias o menos, se te avisa una vez (campana + en vivo)
  function sweep() {
    for (const r of db.prepare("SELECT user_id u, opp_id o FROM opp_track WHERE stage IN ('saved','preparing')").all()) {
      const o = find(r.o), d = o && daysLeft(o);
      if (!o || d == null || d < 0 || d > 3) continue;
      if (db.prepare('INSERT OR IGNORE INTO opp_alerts (user_id, opp_id) VALUES (?,?)').run(r.u, r.o).changes)
        notify(r.u, `"${o.title}" ${d === 0 ? 'cierra hoy' : `cierra en ${d} dia${d === 1 ? '' : 's'}`}. Revisa tus requisitos.`, 'oportunidades');
    }
  }
  setInterval(sweep, 10 * 60 * 1000).unref();

  // Lista publica; si hay sesion, se agrega lo personal (ruta, requisitos, las que ya vi)
  app.get('/api/opps', (req, res) => {
    const uid = req.session.user?.id ?? 0;
    const hidden = new Set(db.prepare('SELECT opp_id k FROM opp_hidden').all().map((r) => r.k));
    const views = by('SELECT opp_id k, COUNT(*) n FROM opp_views GROUP BY opp_id');
    const stage = Object.fromEntries(db.prepare('SELECT opp_id k, stage s FROM opp_track WHERE user_id = ?').all(uid).map((r) => [r.k, r.s]));
    const seen = new Set(db.prepare('SELECT DISTINCT opp_id k FROM opp_views WHERE user_id = ?').all(uid).map((r) => r.k));
    const checks = {};
    db.prepare('SELECT opp_id k, req r FROM opp_checks WHERE user_id = ?').all(uid).forEach((r) => (checks[r.k] ||= []).push(r.r));
    res.json({
      points: uid ? points(uid) : 0, about, alerts,
      stats: { views: n1('SELECT COUNT(*) n FROM opp_views'), people: n1('SELECT COUNT(DISTINCT user_id) n FROM opp_views'), saved: n1("SELECT COUNT(*) n FROM opp_track WHERE stage <> 'skip'"), checks: n1('SELECT COUNT(*) n FROM opp_checks') },
      items: all().filter((o) => !hidden.has(o.id)).map((o) => ({
        id: o.id, title: o.title, org: o.org, cat: o.cat, tipo: o.tipo, desc: o.desc, reqs: o.reqs, url: o.url, icon: o.icon, level: o.level, cost: o.cost, who: o.who, what: o.what || o.desc, gets: o.gets || '', steps: o.steps || [],
        status: status(o), daysLeft: daysLeft(o), opensIn: opensIn(o), opens: o.opens || null, closes: o.closes || null, source: o.source || o.org, verified: o.verified || null,
        views: views[o.id] || 0, seen: seen.has(o.id), stage: stage[o.id] || null, checks: checks[o.id] || []
      }))
    });
  });

  app.post('/api/opps/:id/view', (req, res) => {
    const o = find(req.params.id), uid = req.session.user?.id ?? null;
    if (!o) return res.status(404).json({ error: 'Esa oportunidad no existe.' });
    const recent = uid && db.prepare("SELECT 1 FROM opp_views WHERE user_id = ? AND opp_id = ? AND created_at > datetime('now','-10 minutes')").get(uid, o.id);
    if (!recent) {
      db.prepare('INSERT INTO opp_views (user_id, opp_id) VALUES (?,?)').run(uid, o.id);
      logEvent(uid, 'oportunidad', `Consulto "${o.title}"`);
      if (io) io.emit('opp:live', { id: o.id, title: o.title, views: n1('SELECT COUNT(*) n FROM opp_views WHERE opp_id = ?', o.id) }); // tiempo real para todos
    }
    res.json({ ok: true });
  });

  app.post('/api/opps/:id/stage', requireAuth, (req, res) => {
    const o = find(req.params.id), uid = req.session.user.id, s = req.body.stage;
    if (!o) return res.status(404).json({ error: 'Esa oportunidad no existe.' });
    if (s === 'none') db.prepare('DELETE FROM opp_track WHERE user_id = ? AND opp_id = ?').run(uid, o.id);
    else if (STAGES.includes(s)) {
      db.prepare(`INSERT INTO opp_track (user_id, opp_id, stage) VALUES (?,?,?)
        ON CONFLICT(user_id, opp_id) DO UPDATE SET stage = excluded.stage, updated_at = datetime('now')`).run(uid, o.id, s);
      if (s !== 'skip') logEvent(uid, 'oportunidad', `Movio "${o.title}" a su ruta (${s})`);
      sweep();
    } else return res.status(400).json({ error: 'Etapa no valida.' });
    res.json({ ok: true });
  });

  app.post('/api/opps/:id/check', requireAuth, (req, res) => {
    const o = find(req.params.id), uid = req.session.user.id, r = Number(req.body.req);
    if (!o || !Number.isInteger(r) || r < 0 || r >= o.reqs.length) return res.status(404).json({ error: 'Ese requisito no existe.' });
    if (req.body.on) db.prepare('INSERT OR IGNORE INTO opp_checks (user_id, opp_id, req) VALUES (?,?,?)').run(uid, o.id, r);
    else db.prepare('DELETE FROM opp_checks WHERE user_id = ? AND opp_id = ? AND req = ?').run(uid, o.id, r);
    const n = n1('SELECT COUNT(*) n FROM opp_checks WHERE user_id = ? AND opp_id = ?', uid, o.id);
    if (req.body.on && n === o.reqs.length) logEvent(uid, 'oportunidad', `Reunio todos los requisitos de "${o.title}"`);
    res.json({ ok: true, ready: n, total: o.reqs.length });
  });

  // Detector: se califica en el servidor; las respuestas no viajan al navegador antes de contestar
  app.get('/api/opps/game', requireAuth, (req, res) => {
    const uid = req.session.user.id;
    const done = Object.fromEntries(db.prepare('SELECT scenario s, correct c FROM opp_game WHERE user_id = ?').all(uid).map((r) => [r.s, !!r.c]));
    res.json({ scenarios: game.map((g, i) => ({ id: i, text: g.text, options: g.options })), done, points: points(uid), step: POINTS });
  });
  app.post('/api/opps/game/:id', requireAuth, (req, res) => {
    const uid = req.session.user.id, i = Number(req.params.id), c = Number(req.body.choice), g = game[i];
    if (!g || !Number.isInteger(c) || c < 0 || c >= g.options.length) return res.status(400).json({ error: 'Elige una de las opciones.' });
    const ok = c === g.answer;
    const first = db.prepare('INSERT OR IGNORE INTO opp_game (user_id, scenario, correct) VALUES (?,?,?)').run(uid, i, ok ? 1 : 0).changes === 1;
    if (first) logEvent(uid, 'detector', `Respondio el detector #${i + 1}: ${ok ? 'correcto' : 'incorrecto'}`);
    res.json({ correct: ok, right: g.answer, why: g.why, first, points: points(uid) });
  });

  // ---- Admin: ranking, gestion completa (crear, editar, ocultar, borrar). Rutas protegidas en el servidor ----
  app.get('/api/admin/opps', requireAdmin, (req, res) => {
    const views = by('SELECT opp_id k, COUNT(*) n FROM opp_views GROUP BY opp_id'), tracked = by("SELECT opp_id k, COUNT(*) n FROM opp_track WHERE stage <> 'skip' GROUP BY opp_id");
    const applied = by("SELECT opp_id k, COUNT(*) n FROM opp_track WHERE stage IN ('applied','result') GROUP BY opp_id");
    const hidden = new Set(db.prepare('SELECT opp_id k FROM opp_hidden').all().map((r) => r.k));
    res.json({
      totals: { views: n1('SELECT COUNT(*) n FROM opp_views'), tracked: n1("SELECT COUNT(*) n FROM opp_track WHERE stage <> 'skip'"), checks: n1('SELECT COUNT(*) n FROM opp_checks'), game: n1('SELECT COUNT(*) n FROM opp_game') },
      items: all().map((o) => ({ id: o.id, title: o.title, org: o.org, cat: o.cat, tipo: o.tipo, desc: o.desc, reqs: o.reqs, url: o.url, source: o.source || '', verified: o.verified || '', opens: o.opens || '', closes: o.closes || '',
        icon: o.icon, level: o.level, cost: o.cost, who: o.who, demo: o.demo, views: views[o.id] || 0, tracked: tracked[o.id] || 0, applied: applied[o.id] || 0, hidden: hidden.has(o.id) }))
        .sort((a, b) => b.views - a.views)
    });
  });
  app.post('/api/admin/opps/:id/visibility', requireAdmin, (req, res) => {
    const o = find(req.params.id);
    if (!o) return res.status(404).json({ error: 'Esa oportunidad no existe.' });
    if (req.body.hidden) db.prepare('INSERT OR IGNORE INTO opp_hidden (opp_id) VALUES (?)').run(o.id); else db.prepare('DELETE FROM opp_hidden WHERE opp_id = ?').run(o.id);
    logEvent(req.session.user.id, 'moderacion', `Oportunidad "${o.title}" -> ${req.body.hidden ? 'oculta' : 'visible'}`);
    if (io) io.emit('opp:changed');
    res.json({ ok: true });
  });
  const clip = (v, n) => String(v ?? '').trim().slice(0, n), isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
  app.post('/api/admin/opps/save', requireAdmin, (req, res) => {
    const b = req.body || {}, bad = (error) => res.status(400).json({ error });
    const reqs = (Array.isArray(b.reqs) ? b.reqs : String(b.reqs || '').split('\n')).map((r) => clip(r, 120)).filter(Boolean).slice(0, 8);
    const o = { title: clip(b.title, 120), org: clip(b.org, 80), cat: b.cat, tipo: b.tipo, desc: clip(b.desc, 400), reqs, url: clip(b.url, 300), source: clip(b.source, 80) || clip(b.org, 80),
      verified: clip(b.verified, 10) || null, opens: clip(b.opens, 10) || null, closes: clip(b.closes, 10) || null, icon: clip(b.icon, 4) || '⭐', level: b.level, cost: clip(b.cost, 40) || 'Gratis', who: clip(b.who, 120) };
    if (o.title.length < 3) return bad('Escribe un título de al menos 3 letras.');
    if (o.org.length < 2) return bad('Escribe la institución.');
    if (!CATS.includes(o.cat)) return bad('Elige una categoría.');
    if (!TIPOS.includes(o.tipo)) return bad('Elige el tipo de apoyo.');
    if (!LEVELS.includes(o.level)) return bad('Elige la dificultad.');
    if (o.desc.length < 10) return bad('La descripción es muy corta.');
    if (!reqs.length) return bad('Agrega al menos un requisito.');
    if (!/^https?:\/\/[^\s]+$/i.test(o.url)) return bad('El enlace oficial debe empezar con http:// o https://');
    for (const k of ['verified', 'opens', 'closes']) if (o[k] && !isDate(o[k])) return bad('Las fechas deben tener el formato AAAA-MM-DD.');
    if (o.opens && o.closes && o.closes < o.opens) return bad('La fecha de cierre no puede ser antes de la de apertura.');
    const isNew = !b.id;
    let id = String(b.id || '');
    if (isNew) id = o.title.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '-' + crypto.randomBytes(2).toString('hex');
    else if (!find(id)) return res.status(404).json({ error: 'Esa oportunidad no existe.' });
    db.prepare('INSERT INTO opp_items (id, data, demo) VALUES (?,?,0) ON CONFLICT(id) DO UPDATE SET data = excluded.data, demo = 0').run(id, JSON.stringify(o));
    logEvent(req.session.user.id, 'moderacion', `Oportunidad "${o.title}" ${isNew ? 'creada' : 'editada'}`);
    if (io) io.emit('opp:changed', { id, isNew, title: o.title });
    res.json({ ok: true, id });
  });
  app.post('/api/admin/opps/:id/delete', requireAdmin, (req, res) => {
    const o = find(req.params.id);
    if (!o) return res.status(404).json({ error: 'Esa oportunidad no existe.' });
    for (const t of ['opp_items WHERE id', 'opp_track WHERE opp_id', 'opp_checks WHERE opp_id', 'opp_hidden WHERE opp_id', 'opp_alerts WHERE opp_id']) db.prepare(`DELETE FROM ${t} = ?`).run(o.id);
    logEvent(req.session.user.id, 'moderacion', `Oportunidad "${o.title}" eliminada`);
    if (io) io.emit('opp:changed');
    res.json({ ok: true });
  });
};
