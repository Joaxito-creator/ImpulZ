// Academia = IMPULZ CRECE (V38). Backend portado de server.py a Node.
// Usa la MISMA cuenta de IMPULZ (sesion de /acceso): no hay segundo inicio de sesion.
// Todas las rutas viven bajo /api/crece/... (el navegador las reescribe en public/academia/crece-bridge.js).
//   - Progreso, plan, modalidad, mensajes y solicitudes de cambio de nivel se guardan en app.db (tablas crece_*).
//   - El administrador de IMPULZ (role = 'admin') ve el panel de Crece; no hay un administrador aparte.
const LEVELS = ['nuevo', 'avanzado'];
const UNAME = /^[A-Za-z0-9_.-]{3,24}$/;

// ---------- Ayuda local de ImpulZ IA (sin depender de una API externa) ----------
function localProductIdeas(name, facts, level = 'nuevo') {
  name = String(name || 'Tu producto').trim().slice(0, 100);
  facts = String(facts || '').trim().slice(0, 1200);
  const audience = level === 'nuevo' ? 'clientes que valoran una solución práctica' : 'segmentos prioritarios con necesidades y disposición de pago por validar';
  return {
    title: `Ideas para presentar ${name}`,
    content:
      `PROPUESTA DE VALOR\n${name} ayuda a ${audience}. Describe el beneficio concreto que has confirmado: ${facts}\n\n` +
      'TRES ENFOQUES DE MENSAJE\n' +
      `1. Beneficio: explica qué necesidad atiende ${name} y cómo facilita la vida del cliente.\n` +
      '2. Diferenciación: comunica una característica comprobable de tu producto, sin afirmar que es el mejor.\n' +
      '3. Confianza: muestra materiales, proceso, cuidados o testimonios autorizados que puedas demostrar.\n\n' +
      'IDEAS DE SLOGAN (borradores)\n' +
      `• ${name}: pensado para lo que necesitas.\n• Una forma más sencilla de resolver tu día.\n• Conoce ${name}: descubre sus detalles y beneficios.\n\n` +
      `PUBLICACIÓN PARA REDES\n¿Buscas una opción que responda a tus necesidades? Conoce ${name}. ${facts} Escríbenos para conocer disponibilidad y detalles.\n\n` +
      'SIGUIENTE EXPERIMENTO\nHabla con 5 posibles clientes del segmento elegido. Pregunta qué valoran, qué dudas tienen y qué alternativa usan hoy. Registra respuestas reales antes de decidir el precio o prometer resultados.'
  };
}

function localAiAnswer(prompt, level = 'nuevo', business = {}) {
  prompt = String(prompt || '').trim().slice(0, 3000);
  business = business && typeof business === 'object' ? business : {};
  const advanced = level === 'avanzado' || level === 'experimentado';
  const name = String(business.nombre || 'tu negocio').slice(0, 100);
  const idea = String(business.idea || '').slice(0, 300);
  let intro, method, steps;
  if (advanced) {
    intro = `Vamos a analizar ${name} desde una perspectiva estratégica.`;
    method = 'Separa hipótesis, evidencia y decisiones. Define línea base, horizonte, responsables y métricas; compara escenario base, favorable y adverso.';
    steps = '1. Diagnóstico: identifica el cuello de botella y su causa.\n2. Economía: calcula margen de contribución, capital de trabajo y flujo incremental.\n3. Opciones: compara impacto, inversión, riesgo y reversibilidad.\n4. Ejecución: establece un piloto, umbrales de avance y condiciones de pausa.\n5. Control: revisa indicadores y ajusta con datos observados.';
  } else {
    intro = `Vamos paso a paso con ${name}. No necesitas resolver todo de una vez.`;
    method = 'Primero comprueba que exista una necesidad, conversa con posibles clientes y prueba una versión pequeña antes de invertir demasiado.';
    steps = '1. Cliente: describe a quién quieres ayudar.\n2. Problema: explica qué necesidad concreta tiene.\n3. Solución: cuenta qué ofrecerás y qué beneficio real aporta.\n4. Prueba: muestra una versión sencilla y recoge opiniones y compras de prueba.\n5. Números: anota cuánto cuesta producir, cuánto cobrarías y qué gastos faltan.';
  }
  const context = idea ? `\nContexto disponible: ${idea}` : '';
  return `${intro}\n\nSobre tu consulta: ${prompt}${context}\n\nENFOQUE RECOMENDADO\n${method}\n\nPLAN DE ACCIÓN\n${steps}\n\nPREGUNTA PARA AVANZAR\n¿Qué dato real tienes hoy para comprobar esta decisión?\n\nNota: esta guía es educativa; no inventa datos de mercado ni sustituye asesoría profesional. Valida los supuestos con clientes y registros de tu negocio.`;
}

async function gemini(text, { temperature, maxOutputTokens, timeout }) {
  const key = String(process.env.GEMINI_API_KEY || '').trim();
  const model = String(process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { temperature, maxOutputTokens } }),
    signal: AbortSignal.timeout(timeout)
  });
  if (!r.ok) { const e = new Error('http'); e.http = true; throw e; }
  const d = await r.json();
  return (d.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').filter(Boolean).join('\n');
}

module.exports = function (app, { db, requireAuth, requireAdmin, logEvent, hash }) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS crece_learners (
    user_id INTEGER PRIMARY KEY REFERENCES users(id),
    state TEXT NOT NULL DEFAULT '{}',
    profile_level TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    last_seen INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS crece_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    sender TEXT NOT NULL CHECK (sender IN ('learner','admin')),
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    read_by_admin INTEGER NOT NULL DEFAULT 0,
    read_by_user INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS crece_level_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    from_level TEXT NOT NULL,
    to_level TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Pendiente',
    admin_message TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    reviewed_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_crece_msg_user ON crece_messages(user_id);`);

  const now = () => Date.now();
  const jparse = (s) => { try { const v = JSON.parse(s || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } };
  const me = (req) => req.session.user;
  const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
  const userByName = (name) => db.prepare('SELECT id, username FROM users WHERE username = ?').get(String(name || '').trim());
  const ensure = (uid) => {
    db.prepare('INSERT OR IGNORE INTO crece_learners (user_id, state, created_at, last_seen) VALUES (?,?,?,?)').run(uid, JSON.stringify({ profileLevel: '' }), now(), now());
    return db.prepare('SELECT * FROM crece_learners WHERE user_id = ?').get(uid);
  };
  const A = '/api/crece';

  // El navegador de Crece pregunta quien es: se responde con la sesion de IMPULZ (sin segundo login)
  app.get(`${A}/session`, requireAuth, (req, res) => {
    const u = me(req);
    res.json({ ok: true, username: u.username, role: 'learner', token: 'sesion-impulz' });
  });
  app.get(`${A}/health`, (req, res) => res.json({ ok: true, service: 'IMPULZ CRECE V38 (Academia)', version: '38' }));

  // ---------- Progreso del emprendedor ----------
  app.get(`${A}/state/:username`, requireAuth, (req, res) => {
    const u = me(req);
    if (!same(req.params.username, u.username)) return res.status(401).json({ error: 'Sesión no válida' });
    const row = ensure(u.id);
    const st = jparse(row.state); st.profileLevel = row.profile_level || '';
    res.json({ state: st, profileLevel: row.profile_level || '' });
  });

  app.post(`${A}/state`, requireAuth, (req, res) => {
    const u = me(req), incoming = req.body?.state;
    if (!same(req.body?.username, u.username)) return res.status(401).json({ error: 'Sesión no válida' });
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return res.status(400).json({ error: 'Estado no válido' });
    const row = ensure(u.id);
    const level = row.profile_level || '';       // la modalidad la decide el servidor, no el navegador
    const safe = { ...incoming, profileLevel: level };
    db.prepare('UPDATE crece_learners SET state = ?, last_seen = ? WHERE user_id = ?').run(JSON.stringify(safe), now(), u.id);
    res.json({ ok: true, savedAt: now(), profileLevel: level });
  });

  app.post(`${A}/presence`, requireAuth, (req, res) => {
    ensure(me(req).id);
    db.prepare('UPDATE crece_learners SET last_seen = ? WHERE user_id = ?').run(now(), me(req).id);
    res.json({ ok: true });
  });

  app.post(`${A}/learner/set-level`, requireAuth, (req, res) => {
    const u = me(req), level = req.body?.level;
    if (!LEVELS.includes(level)) return res.status(400).json({ error: 'Modalidad no válida' });
    const row = ensure(u.id);
    if (row.profile_level) return res.status(409).json({ error: 'La modalidad inicial ya fue elegida. Solicita autorización al administrador.' });
    const st = jparse(row.state); st.profileLevel = level; st.levelChangedAt = now();
    db.prepare('UPDATE crece_learners SET state = ?, profile_level = ?, last_seen = ? WHERE user_id = ?').run(JSON.stringify(st), level, now(), u.id);
    logEvent(u.id, 'academia', `Eligio la modalidad "${level}" en la Academia`);
    res.json({ ok: true, level, changedAt: st.levelChangedAt });
  });

  app.post(`${A}/learner/logout`, (req, res) => res.json({ ok: true })); // la sesion es la de IMPULZ (/api/logout)

  // ---------- Cambio de modalidad (requiere autorizacion del administrador) ----------
  app.get(`${A}/level-request`, requireAuth, (req, res) => {
    const u = me(req), row = ensure(u.id);
    const r = db.prepare('SELECT id, from_level, to_level, reason, status, admin_message, created_at, reviewed_at FROM crece_level_requests WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(u.id);
    res.json({ request: r ? { ...r, username: u.username } : null, profileLevel: row.profile_level || '', levelChangedAt: jparse(row.state).levelChangedAt || 0 });
  });

  app.post(`${A}/level-request`, requireAuth, (req, res) => {
    const u = me(req), to = req.body?.to_level, reason = String(req.body?.reason || '').trim().slice(0, 500);
    if (!LEVELS.includes(to)) return res.status(400).json({ error: 'Modalidad no válida' });
    const cur = ensure(u.id).profile_level || '';
    if (!LEVELS.includes(cur)) return res.status(409).json({ error: 'No se encontró tu modalidad actual.' });
    if (cur === to) return res.status(409).json({ error: 'Ya tienes activa esa modalidad.' });
    if (db.prepare("SELECT 1 FROM crece_level_requests WHERE user_id = ? AND status = 'Pendiente'").get(u.id)) return res.status(409).json({ error: 'Ya tienes una solicitud pendiente.' });
    db.prepare('INSERT INTO crece_level_requests (user_id, from_level, to_level, reason, created_at) VALUES (?,?,?,?,?)').run(u.id, cur, to, reason, now());
    logEvent(u.id, 'academia', 'Pidio cambiar su modalidad en la Academia');
    res.json({ ok: true });
  });

  // ---------- Mensajes con el administrador ----------
  app.get(`${A}/messages`, requireAuth, (req, res) => {
    const u = me(req);
    const rows = db.prepare('SELECT id, sender, body, created_at FROM crece_messages WHERE user_id = ? ORDER BY id').all(u.id).map((r) => ({ ...r, username: u.username }));
    db.prepare("UPDATE crece_messages SET read_by_user = 1 WHERE user_id = ? AND sender = 'admin'").run(u.id);
    res.json({ messages: rows });
  });

  app.post(`${A}/messages`, requireAuth, (req, res) => {
    const u = me(req), sender = req.body?.sender === 'admin' ? 'admin' : 'learner';
    const body = String(req.body?.body ?? '').trim();
    if (!body || body.length > 1500) return res.status(400).json({ error: 'El mensaje debe tener entre 1 y 1500 caracteres' });
    let target = u;
    if (sender === 'admin') {
      if (u.role !== 'admin') return res.status(401).json({ error: 'No autorizado' });
      target = userByName(req.body?.username);
      if (!target) return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    ensure(target.id);
    const info = db.prepare('INSERT INTO crece_messages (user_id, sender, body, created_at) VALUES (?,?,?,?)').run(target.id, sender, body, now());
    if (sender === 'learner') db.prepare('UPDATE crece_learners SET last_seen = ? WHERE user_id = ?').run(now(), target.id);
    res.json({ ok: true, id: Number(info.lastInsertRowid), created_at: now() });
  });

  // ---------- ImpulZ IA ----------
  app.post(`${A}/ai/chat`, requireAuth, async (req, res) => {
    const prompt = String(req.body?.prompt || '').trim().slice(0, 3000);
    if (!prompt) return res.status(400).json({ error: 'Escribe una consulta.' });
    const level = ['avanzado', 'experimentado'].includes(req.body?.level) ? 'avanzado' : 'nuevo';
    const business = req.body?.business && typeof req.body.business === 'object' ? req.body.business : {};
    if (!String(process.env.GEMINI_API_KEY || '').trim()) return res.json({ ok: true, source: 'local', answer: localAiAnswer(prompt, level, business) });
    const ctx = JSON.stringify(Object.fromEntries(['nombre', 'idea', 'clientes', 'valor', 'precio', 'metas'].filter((k) => k in business).map((k) => [k, String(business[k]).slice(0, 300)])));
    const system = 'Eres ImpulZ IA, asistente educativo de emprendimiento. Responde en español claro y prudente. ' +
      `El usuario es emprendedor ${level}. Si es nuevo, explica desde lo básico hasta nivel medio; si es experimentado, usa análisis avanzado y conceptos complejos. ` +
      'No inventes cifras ni garantías. Explica supuestos y recomienda validar decisiones con datos reales. No solicites contraseñas ni datos bancarios. ' +
      `Contexto del negocio: ${ctx}. Consulta: ${prompt}`;
    try {
      const answer = await gemini(system, { temperature: 0.65, maxOutputTokens: 1200, timeout: 35000 });
      if (!answer) return res.status(502).json({ error: 'Gemini no devolvió una respuesta utilizable.' });
      res.json({ ok: true, answer });
    } catch (e) {
      res.status(502).json({ error: e.http ? 'Gemini rechazó la solicitud. Comprueba la clave y el modelo configurados.' : 'No se pudo conectar con Gemini. Inténtalo más tarde.' });
    }
  });

  app.post(`${A}/ai/product`, requireAuth, async (req, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 100), facts = String(req.body?.facts || '').trim().slice(0, 1200);
    if (!name || !facts) return res.status(400).json({ error: 'Escribe el nombre y una descripción del producto.' });
    const level = ensure(me(req).id).profile_level || 'nuevo';
    const local = localProductIdeas(name, facts, level);
    if (!String(process.env.GEMINI_API_KEY || '').trim()) return res.json({ ok: true, source: 'local', title: local.title, content: local.content });
    const prompt = 'Eres ImpulZ IA, asistente educativo de emprendimiento. Crea slogans y mensajes comerciales prudentes en español. ' +
      'No inventes atributos, certificaciones, resultados, cifras ni garantías. Usa solo los hechos entregados. ' +
      `Nombre: ${name}. Características declaradas por el usuario: ${facts}. Nivel: ${level}. ` +
      'Entrega una propuesta de valor, tres slogans, una publicación breve y un experimento de validación.';
    try {
      const answer = await gemini(prompt, { temperature: 0.55, maxOutputTokens: 1000, timeout: 30000 });
      if (answer) return res.json({ ok: true, source: 'gemini', title: local.title, content: answer });
    } catch (e) { /* se usa la ayuda local */ }
    res.json({ ok: true, source: 'local-fallback', title: local.title, content: local.content });
  });

  // ---------- Administracion (solo role = admin de IMPULZ) ----------
  app.get(`${A}/admin/data`, requireAdmin, (req, res) => {
    const rows = db.prepare('SELECT l.*, u.username FROM crece_learners l JOIN users u ON u.id = l.user_id ORDER BY l.last_seen DESC').all();
    const unread = db.prepare("SELECT u.username, COUNT(*) n FROM crece_messages m JOIN users u ON u.id = m.user_id WHERE m.sender = 'learner' AND m.read_by_admin = 0 GROUP BY m.user_id").all();
    const messages = db.prepare('SELECT m.id, u.username, m.sender, m.body, m.created_at FROM crece_messages m JOIN users u ON u.id = m.user_id ORDER BY m.id DESC LIMIT 200').all().reverse();
    const users = rows.filter((r) => r.username).map((r) => {
      const st = jparse(r.state); st.profileLevel = r.profile_level || '';
      return {
        username: r.username, lastSeen: r.last_seen, createdAt: r.created_at, state: st,
        completedCourses: (st.completedCourses || []).length, completedChallenges: (st.completedChallenges || []).length,
        completedLessons: Object.values(st.completedLessons || {}).reduce((a, x) => a + (Number(x) || 0), 0),
        planStatus: (st.planSubmission || {}).status || 'Sin enviar', online: now() - r.last_seen < 40000
      };
    });
    res.json({ users, messages, unread: Object.fromEntries(unread.map((r) => [r.username, r.n])) });
  });

  app.get(`${A}/admin/level-requests`, requireAdmin, (req, res) => {
    const rows = db.prepare(`SELECT r.id, u.username, r.from_level, r.to_level, r.reason, r.status, r.admin_message, r.created_at, r.reviewed_at
      FROM crece_level_requests r JOIN users u ON u.id = r.user_id ORDER BY CASE r.status WHEN 'Pendiente' THEN 0 ELSE 1 END, r.id DESC`).all();
    res.json({ requests: rows });
  });

  app.post(`${A}/admin/level-review`, requireAdmin, (req, res) => {
    const id = Number(req.body?.request_id), decision = req.body?.decision;
    if (!['approve', 'reject'].includes(decision)) return res.status(400).json({ error: 'Decisión no válida' });
    const r = db.prepare('SELECT * FROM crece_level_requests WHERE id = ?').get(id);
    if (!r) return res.status(404).json({ error: 'Solicitud no encontrada' });
    if (r.status !== 'Pendiente') return res.status(409).json({ error: 'Esta solicitud ya fue resuelta.' });
    const status = decision === 'approve' ? 'Aprobada' : 'Rechazada';
    const message = decision === 'approve' ? 'El administrador autorizó tu cambio de modalidad.' : 'El administrador no autorizó el cambio solicitado.';
    db.transaction(() => {
      if (decision === 'approve') {
        const row = ensure(r.user_id), st = jparse(row.state); st.profileLevel = r.to_level; st.levelChangedAt = now();
        db.prepare('UPDATE crece_learners SET state = ?, profile_level = ?, last_seen = ? WHERE user_id = ?').run(JSON.stringify(st), r.to_level, now(), r.user_id);
      }
      db.prepare('UPDATE crece_level_requests SET status = ?, admin_message = ?, reviewed_at = ? WHERE id = ?').run(status, message, now(), id);
      db.prepare("INSERT INTO crece_messages (user_id, sender, body, created_at) VALUES (?, 'admin', ?, ?)").run(r.user_id, message, now());
    })();
    res.json({ ok: true, status });
  });

  app.post(`${A}/admin/read`, requireAdmin, (req, res) => {
    const t = userByName(req.body?.username);
    if (t) db.prepare("UPDATE crece_messages SET read_by_admin = 1 WHERE user_id = ? AND sender = 'learner'").run(t.id);
    res.json({ ok: true });
  });

  app.post(`${A}/admin/review`, requireAdmin, (req, res) => {
    const action = req.body?.status, message = String(req.body?.message || '').slice(0, 2000);
    if (!['Aprobado', 'Cambios solicitados', 'Rechazado'].includes(action)) return res.status(400).json({ error: 'Decisión no válida' });
    const t = userByName(req.body?.username);
    const row = t && db.prepare('SELECT state FROM crece_learners WHERE user_id = ?').get(t.id);
    if (!row) return res.status(404).json({ error: 'Usuario no encontrado' });
    const st = jparse(row.state), sub = st.planSubmission;
    if (!sub) return res.status(404).json({ error: 'No hay un plan enviado' });
    sub.status = action;
    sub.adminMessage = message || (action === 'Aprobado' ? '¡Felicitaciones! Tu plan ha sido aprobado.' : '');
    sub.reviewedAt = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    db.prepare('UPDATE crece_learners SET state = ?, last_seen = ? WHERE user_id = ?').run(JSON.stringify(st), now(), t.id);
    res.json({ ok: true });
  });

  // El administrador crea cuentas de emprendedor: son cuentas normales de IMPULZ (sirven en todos los modulos)
  app.post(`${A}/admin/create-learner`, requireAdmin, (req, res) => {
    const username = String(req.body?.username || '').trim(), password = String(req.body?.password || ''), level = req.body?.level || '';
    if (!UNAME.test(username)) return res.status(400).json({ error: 'Nombre de usuario no válido.' });
    if (password.length < 8 || password.length > 100) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres.' });
    if (!['', ...LEVELS].includes(level)) return res.status(400).json({ error: 'Modalidad no válida.' });
    if (userByName(username)) return res.status(409).json({ error: 'Ese usuario ya existe.' });
    const info = db.prepare("INSERT INTO users (username, pass_hash, role) VALUES (?,?,'user')").run(username, hash(password));
    const uid = Number(info.lastInsertRowid);
    db.prepare('INSERT INTO crece_learners (user_id, state, profile_level, created_at, last_seen) VALUES (?,?,?,?,?)').run(uid, JSON.stringify({ profileLevel: level }), level, now(), now());
    logEvent(me(req).id, 'academia', `Creo la cuenta "${username}" desde la Academia`);
    res.status(201).json({ ok: true, username, profileLevel: level });
  });

  // Resumen para el panel de IMPULZ (opcional)
  return {
    stats: () => ({
      learners: db.prepare('SELECT COUNT(*) n FROM crece_learners').get().n,
      pendingLevels: db.prepare("SELECT COUNT(*) n FROM crece_level_requests WHERE status = 'Pendiente'").get().n
    })
  };
};
