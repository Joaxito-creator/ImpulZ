// Funciones extra del panel admin: explorador de registros, estado del sistema, respaldo y exportacion CSV.
// Todas las rutas exigen sesion de administrador. Nunca se exponen claves ni nombres de usuario.
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const os = require('os');
const path = require('path');

module.exports = function (app, { db, io, requireAdmin, logEvent, visitorCount, port }) {
  const dataDir = path.join(__dirname, '..', 'data');
  const backupDir = path.join(dataDir, 'backups');
  db.exec('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)'); // no depende de db.js
  const dbFile = process.env.DB_PATH || path.join(dataDir, 'app.db');

  // Cada tipo: consulta base (con id) y columnas donde busca el texto
  const RECORDS = {
    usuarios: { cols: ['participante', 'rol', 'creado', 'productos', 'ventas'], sql: `
      SELECT u.id, 'Usuario #' || u.id AS participante, u.role AS rol, u.created_at AS creado,
        (SELECT COUNT(*) FROM products p WHERE p.user_id = u.id) AS productos,
        (SELECT COUNT(*) FROM sales s WHERE s.user_id = u.id) AS ventas FROM users u` },
    productos: { cols: ['vendedor', 'nombre', 'categoria', 'estado'], sql: `
      SELECT id, 'Usuario #' || user_id AS vendedor, name AS nombre, category AS categoria, price AS precio, status AS estado, created_at AS creado FROM products` },
    solicitudes: { cols: ['producto', 'de', 'para', 'mensaje'], sql: `
      SELECT r.id, p.name AS producto, 'Usuario #' || r.from_user AS de, 'Usuario #' || p.user_id AS para, r.message AS mensaje, r.created_at AS creado
      FROM contact_requests r JOIN products p ON p.id = r.product_id` },
    ventas: { cols: ['vendedor', 'articulo'], sql: `
      SELECT id, 'Usuario #' || user_id AS vendedor, item AS articulo, qty AS cantidad, unit_price AS precio_unitario, ROUND(qty * unit_price, 2) AS total, IFNULL(sale_date, date(created_at)) AS fecha FROM sales` },
    gastos: { cols: ['usuario', 'concepto', 'categoria'], sql: `
      SELECT id, 'Usuario #' || user_id AS usuario, concept AS concepto, category AS categoria, amount AS monto, IFNULL(exp_date, date(created_at)) AS fecha FROM expenses` },
    inventario: { cols: ['usuario', 'producto', 'categoria'], sql: `
      SELECT id, 'Usuario #' || user_id AS usuario, item AS producto, category AS categoria, stock AS existencias, min_stock AS minimo, cost AS costo, price AS precio FROM inventory` },
    movimientos: { cols: ['usuario', 'producto', 'tipo'], sql: `
      SELECT id, 'Usuario #' || user_id AS usuario, name AS producto, type AS tipo, qty AS cantidad, note AS nota, move_date AS fecha FROM inventory_moves` },
    oportunidades: { cols: ['oportunidad', 'participante'], sql: `
      SELECT id, opp_id AS oportunidad, IFNULL('Usuario #' || user_id, 'Visitante') AS participante, created_at AS creado FROM opp_views` },
    academia: { cols: ['participante', 'modalidad'], sql: `
      SELECT user_id AS id, 'Usuario #' || user_id AS participante, IFNULL(NULLIF(profile_level,''),'sin elegir') AS modalidad,
        json_array_length(json_extract(state,'$.completedCourses')) AS clases, json_array_length(json_extract(state,'$.completedChallenges')) AS retos,
        datetime(last_seen/1000,'unixepoch') AS visto FROM crece_learners` },
    eventos: { cols: ['participante', 'tipo', 'detalle'], sql: `
      SELECT id, IFNULL('Usuario #' || user_id, 'Sistema') AS participante, type AS tipo, detail AS detalle, created_at AS creado FROM events` }
  };
  const textOf = (cols) => cols.map((c) => `IFNULL(CAST(${c} AS TEXT),'')`).join(" || ' ' || ");

  function run(type, q, limit, offset) {
    const r = RECORDS[type], like = `%${String(q || '').slice(0, 60)}%`;
    const where = `FROM (${r.sql}) WHERE (${textOf(r.cols)}) LIKE ?`;
    return {
      total: db.prepare(`SELECT COUNT(*) n ${where}`).get(like).n,
      rows: db.prepare(`SELECT * ${where} ORDER BY id DESC LIMIT ? OFFSET ?`).all(like, limit, offset)
    };
  }

  app.get('/api/admin/records/:type', requireAdmin, (req, res) => {
    if (!RECORDS[req.params.type]) return res.status(404).json({ error: 'Tipo de registro desconocido.' });
    const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
    res.json({ ...run(req.params.type, req.query.q, 20, offset), limit: 20 });
  });

  const csvCell = (v) => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // evita formulas al abrir en Excel
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  app.get('/api/admin/export/:type', requireAdmin, (req, res) => {
    if (!RECORDS[req.params.type]) return res.status(404).json({ error: 'Tipo de registro desconocido.' });
    const { rows } = run(req.params.type, req.query.q, 10000, 0);
    const head = rows.length ? Object.keys(rows[0]) : ['sin_datos'];
    const body = rows.map((r) => head.map((k) => csvCell(r[k])).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.type}-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send('\uFEFF' + [head.join(','), ...body].join('\r\n'));
    logEvent(req.session.user.id, 'exportacion', `Exporto ${req.params.type} (${rows.length} filas)`);
  });

  // ---- Pico de conexiones simultaneas (se guarda, sobrevive a reinicios) ----
  const getPeak = () => Number(db.prepare("SELECT value v FROM meta WHERE key = 'peak'").get()?.v || 0);
  const setPeak = (n) => db.prepare("INSERT INTO meta (key, value) VALUES ('peak', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(String(n));
  const bumpPeak = () => { const n = visitorCount(); if (n > getPeak()) setPeak(n); };

  const backups = () => fs.existsSync(backupDir)
    ? fs.readdirSync(backupDir).filter((f) => f.endsWith('.db')).sort().reverse().slice(0, 8)
        .map((f) => ({ name: f, kb: Math.round(fs.statSync(path.join(backupDir, f)).size / 1024), date: fs.statSync(path.join(backupDir, f)).mtime.toISOString() }))
    : [];

  app.get('/api/admin/system', requireAdmin, (req, res) => {
    const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal).map((i) => `http://${i.address}:${port}`);
    res.json({
      peak: getPeak(), online: visitorCount(), uptime: Math.round(process.uptime()), node: process.version,
      dbKb: fs.existsSync(dbFile) ? Math.round(fs.statSync(dbFile).size / 1024) : 0, ips, backups: backups()
    });
  });

  app.post('/api/admin/peak/reset', requireAdmin, (req, res) => {
    setPeak(visitorCount());
    logEvent(req.session.user.id, 'sistema', 'Reinicio el pico de conexiones');
    res.json({ ok: true });
  });

  app.post('/api/admin/backup', requireAdmin, (req, res) => {
    try {
      fs.mkdirSync(backupDir, { recursive: true });
      const name = `app-${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
      const file = path.join(backupDir, name);
      db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
      // Verificacion: el archivo debe abrirse como SQLite y tener sus tablas. Un boton sin errores no basta.
      const chk = new DatabaseSync(file, { readOnly: true });
      let tables;
      try {
        tables = chk.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type = 'table'").get().n;
        chk.prepare('SELECT COUNT(*) n FROM users').get();
      } finally { chk.close(); }
      logEvent(req.session.user.id, 'respaldo', `Creo el respaldo ${name}`);
      res.json({ ok: true, name, kb: Math.round(fs.statSync(file).size / 1024), tables });
    } catch (e) { res.status(500).json({ error: 'No se pudo crear o verificar el respaldo: ' + e.message }); }
  });

  return { bumpPeak };
};