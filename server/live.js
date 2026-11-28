// Interaccion en vivo: avisos guardados (centro de notificaciones) y respuestas a solicitudes de contacto.
// Los avisos se guardan en la base de datos: si el usuario no esta conectado, los ve al volver.
module.exports = function (app, { db, io, requireAuth, logEvent }) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    text TEXT NOT NULL,
    link TEXT NOT NULL DEFAULT '',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS contact_replies (
    request_id INTEGER PRIMARY KEY REFERENCES contact_requests(id),
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );`);
  const clean = (v, max) => String(v ?? '').trim().slice(0, max);
  const unread = (uid) => db.prepare('SELECT COUNT(*) n FROM notifications WHERE user_id = ? AND is_read = 0').get(uid).n;

  // Guarda el aviso y, si la persona esta conectada, se lo envia al instante
  function notify(uid, text, link = '') {
    const info = db.prepare('INSERT INTO notifications (user_id, text, link) VALUES (?,?,?)').run(uid, text, link);
    io.to('user:' + uid).emit('notificacion', { id: Number(info.lastInsertRowid), text, link, unread: unread(uid) });
  }

  app.get('/api/notifications', requireAuth, (req, res) => {
    const uid = req.session.user.id;
    res.json({ items: db.prepare('SELECT id, text, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 20').all(uid), unread: unread(uid) });
  });
  app.post('/api/notifications/read', requireAuth, (req, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.session.user.id);
    res.json({ ok: true });
  });

  app.get('/api/my/received', requireAuth, (req, res) => res.json({ requests: db.prepare(`
    SELECT r.id, r.message, r.created_at, p.name AS product, 'Emprendedor #' || r.from_user AS buyer, rp.message AS reply
    FROM contact_requests r JOIN products p ON p.id = r.product_id LEFT JOIN contact_replies rp ON rp.request_id = r.id
    WHERE p.user_id = ? ORDER BY r.id DESC`).all(req.session.user.id) }));

  app.get('/api/my/sent', requireAuth, (req, res) => res.json({ requests: db.prepare(`
    SELECT r.id, r.message, r.created_at, p.name AS product, 'Emprendedor #' || p.user_id AS seller, rp.message AS reply
    FROM contact_requests r JOIN products p ON p.id = r.product_id LEFT JOIN contact_replies rp ON rp.request_id = r.id
    WHERE r.from_user = ? ORDER BY r.id DESC`).all(req.session.user.id) }));

  app.post('/api/requests/:id/reply', requireAuth, (req, res) => {
    const uid = req.session.user.id;
    const r = db.prepare('SELECT r.id, r.from_user, p.user_id AS owner, p.name FROM contact_requests r JOIN products p ON p.id = r.product_id WHERE r.id = ?').get(req.params.id);
    if (!r || r.owner !== uid) return res.status(404).json({ error: 'Esa solicitud no existe.' }); // no revela solicitudes ajenas
    const message = clean(req.body.message, 300);
    if (message.length < 2) return res.status(400).json({ error: 'Escribe tu respuesta.' });
    try { db.prepare('INSERT INTO contact_replies (request_id, message) VALUES (?,?)').run(r.id, message); }
    catch (e) { return res.status(409).json({ error: 'Ya respondiste esta solicitud.' }); }
    notify(r.from_user, `Emprendedor #${uid} respondio tu solicitud por "${r.name}"`, 'solicitudes');
    logEvent(uid, 'respuesta', `Respondio una solicitud por "${r.name}"`);
    res.json({ ok: true });
  });

  return { notify };
};