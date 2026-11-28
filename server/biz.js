// Gestion del negocio de cada emprendedor: ventas, gastos, inventario (con kardex) y migracion de datos locales.
// Cada usuario solo ve y modifica sus propios datos. Toda la validacion se hace aqui, no en el navegador.
const INV_CATS = ['Alimentos', 'Artesanías', 'Ropa y textiles', 'Calzado', 'Cuidado personal', 'Hogar', 'Otros'];
const EXP_CATS = ['Materiales', 'Transporte', 'Servicios', 'Alquiler', 'Sueldos', 'Marketing', 'Otros'];

module.exports = function (app, { db, requireAuth, logEvent }) {
  const clean = (v, max) => String(v ?? '').trim().slice(0, max);
  const money = (v) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) && n >= 0 && n <= 1e7 ? Math.round(n * 100) / 100 : null; };
  const whole = (v, min) => { const n = Number(v); return v !== '' && v != null && Number.isInteger(n) && n >= min && n <= 100000 ? n : null; };
  const today = () => new Date().toISOString().slice(0, 10);
  // Fecha valida AAAA-MM-DD, no mas de 1 dia en el futuro (zonas horarias) ni de 5 anos atras
  const dateOf = (v) => {
    const s = String(v ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const t = Date.parse(s + 'T00:00:00Z');
    if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) return null;
    const now = Date.now();
    return t > now + 2 * 864e5 || t < now - 5 * 365 * 864e5 ? null : s;
  };
  const ts = (created) => Date.parse(String(created).replace(' ', 'T') + 'Z') || Date.now();
  const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });

  function state(uid) {
    const q = (sql) => db.prepare(sql).all(uid);
    return {
      inv: q('SELECT id, item AS name, category AS cat, stock AS qty, min_stock AS min, cost, price FROM inventory WHERE user_id = ? ORDER BY item COLLATE NOCASE'),
      sales: q('SELECT id, sale_date AS date, item AS name, inv_id AS inv, qty, unit_price AS price, created_at FROM sales WHERE user_id = ? ORDER BY id').map((s) => ({ id: s.id, ts: ts(s.created_at), date: s.date, name: s.name, inv: s.inv, qty: s.qty, price: s.price, total: Math.round(s.qty * s.price * 100) / 100 })),
      expenses: q('SELECT id, exp_date AS date, concept, category AS cat, amount, created_at FROM expenses WHERE user_id = ? ORDER BY id').map((x) => ({ id: x.id, ts: ts(x.created_at), date: x.date, concept: x.concept, cat: x.cat, amount: x.amount })),
      moves: q('SELECT id, move_date AS date, inv_id AS inv, name, type, qty, note, auto, created_at FROM inventory_moves WHERE user_id = ? ORDER BY id').map((m) => ({ id: m.id, ts: ts(m.created_at), date: m.date, inv: m.inv, name: m.name, type: m.type, qty: m.qty, note: m.note, auto: !!m.auto }))
    };
  }
  const addMove = (uid, p, type, qty, note, auto, date) =>
    db.prepare('INSERT INTO inventory_moves (user_id, inv_id, name, type, qty, note, auto, move_date) VALUES (?,?,?,?,?,?,?,?)')
      .run(uid, p.id, p.item, type, qty, note || '', auto ? 1 : 0, date || today());
  const ok = (req, res) => res.json({ ok: true, state: state(req.session.user.id) });
  const own = (uid, id) => db.prepare('SELECT * FROM inventory WHERE id = ? AND user_id = ?').get(Number(id), uid);

  app.get('/api/biz/state', requireAuth, (req, res) => res.json({ state: state(req.session.user.id), invCats: INV_CATS, expCats: EXP_CATS }));

  // ---------- Inventario ----------
  function readProduct(b) {
    const name = clean(b.name, 60), cat = INV_CATS.includes(b.cat) ? b.cat : 'Otros';
    const min = whole(b.min ?? 0, 0), cost = money(b.cost ?? 0), price = money(b.price ?? 0);
    if (name.length < 2) return { error: 'Escribe el nombre del producto (mínimo 2 letras).' };
    if (min === null || cost === null || price === null) return { error: 'Mínimo, costo y precio deben ser números válidos (0 o más).' };
    return { name, cat, min, cost, price };
  }
  app.post('/api/biz/inv', requireAuth, (req, res) => {
    const uid = req.session.user.id, d = readProduct(req.body), qty = whole(req.body.qty ?? 0, 0);
    if (d.error) return bad(res, d.error);
    if (qty === null) return bad(res, 'La cantidad inicial debe ser un entero (0 o más).');
    if (db.prepare('SELECT 1 FROM inventory WHERE user_id = ? AND LOWER(item) = LOWER(?)').get(uid, d.name)) return bad(res, 'Ya tienes un producto con ese nombre.', 409);
    try {
      db.transaction(() => {
        const info = db.prepare('INSERT INTO inventory (user_id, item, category, stock, min_stock, cost, price) VALUES (?,?,?,?,?,?,?)')
          .run(uid, d.name, d.cat, qty, d.min, d.cost, d.price);
        if (qty > 0) addMove(uid, { id: Number(info.lastInsertRowid), item: d.name }, 'entrada', qty, 'Stock inicial');
      })();
    } catch (e) { return bad(res, 'Ya tienes un producto con ese nombre.', 409); }
    logEvent(uid, 'inventario', `Agrego el producto "${d.name}"`);
    ok(req, res);
  });
  app.put('/api/biz/inv/:id', requireAuth, (req, res) => {
    const uid = req.session.user.id, p = own(uid, req.params.id), d = readProduct(req.body);
    if (!p) return bad(res, 'Ese producto ya no existe.', 404);
    if (d.error) return bad(res, d.error);
    if (db.prepare('SELECT 1 FROM inventory WHERE user_id = ? AND LOWER(item) = LOWER(?) AND id <> ?').get(uid, d.name, p.id)) return bad(res, 'Ya tienes un producto con ese nombre.', 409);
    try { db.prepare('UPDATE inventory SET item=?, category=?, min_stock=?, cost=?, price=? WHERE id=?').run(d.name, d.cat, d.min, d.cost, d.price, p.id); }
    catch (e) { return bad(res, 'Ya tienes un producto con ese nombre.', 409); }
    logEvent(uid, 'inventario', `Edito el producto "${d.name}"`);
    ok(req, res);
  });
  app.delete('/api/biz/inv/:id', requireAuth, (req, res) => {
    const uid = req.session.user.id, p = own(uid, req.params.id);
    if (!p) return bad(res, 'Ese producto ya no existe.', 404);
    db.prepare('DELETE FROM inventory WHERE id = ?').run(p.id);
    logEvent(uid, 'inventario', `Elimino el producto "${p.item}"`);
    ok(req, res);
  });
  app.post('/api/biz/inv/:id/move', requireAuth, (req, res) => {
    const uid = req.session.user.id, type = req.body.type, note = clean(req.body.note, 80), q = whole(req.body.qty, 0);
    if (!['entrada', 'salida', 'ajuste'].includes(type)) return bad(res, 'Tipo de movimiento no válido.');
    if (q === null || (type !== 'ajuste' && q < 1)) return bad(res, 'Ingresa una cantidad válida.');
    let msg = null;
    try {
      db.transaction(() => {
        const p = own(uid, req.params.id);
        if (!p) { msg = ['Ese producto ya no existe.', 404]; return; }
        if (type === 'entrada') { db.prepare('UPDATE inventory SET stock = stock + ? WHERE id = ?').run(q, p.id); addMove(uid, p, type, q, note); }
        else if (type === 'salida') {
          if (q > p.stock) { msg = [`Solo hay ${p.stock} unidades registradas.`, 409]; return; }
          db.prepare('UPDATE inventory SET stock = stock - ? WHERE id = ?').run(q, p.id); addMove(uid, p, type, q, note);
        } else {
          const diff = q - p.stock;
          if (diff === 0) { msg = [`Ya hay ${q} unidades registradas.`, 400]; return; }
          db.prepare('UPDATE inventory SET stock = ? WHERE id = ?').run(q, p.id);
          addMove(uid, p, type, diff, `Ajuste a ${q}${note ? ' · ' + note : ''}`);
        }
      })();
    } catch (e) { return bad(res, 'No se pudo registrar el movimiento.', 500); }
    if (msg) return bad(res, msg[0], msg[1]);
    logEvent(uid, 'inventario', `Registro un movimiento (${type}) de inventario`);
    ok(req, res);
  });

  // ---------- Ventas ----------
  app.post('/api/biz/sales', requireAuth, (req, res) => {
    const uid = req.session.user.id, qty = whole(req.body.qty, 1), price = money(req.body.price), date = dateOf(req.body.date);
    if (!date) return bad(res, 'Elige una fecha válida.');
    if (qty === null) return bad(res, 'La cantidad debe ser un entero de al menos 1.');
    if (price === null) return bad(res, 'Ingresa un precio válido (0 o más).');
    let out = null;
    try {
      db.transaction(() => {
        let name, invId = null;
        if (req.body.inv_id) {
          const p = own(uid, req.body.inv_id);
          if (!p) { out = ['Ese producto ya no existe en tu inventario.', 404]; return; }
          if (qty > p.stock) { out = [`Solo hay ${p.stock} unidades de ${p.item}.`, 409]; return; }
          db.prepare('UPDATE inventory SET stock = stock - ? WHERE id = ?').run(qty, p.id);
          addMove(uid, p, 'salida', qty, 'Venta', true, date);
          name = p.item; invId = p.id;
        } else {
          name = clean(req.body.name, 60);
          if (name.length < 2) { out = ['Escribe el nombre del producto.', 400]; return; }
        }
        db.prepare('INSERT INTO sales (user_id, item, qty, unit_price, sale_date, inv_id) VALUES (?,?,?,?,?,?)').run(uid, name, qty, price, date, invId);
        out = { name };
      })();
    } catch (e) { return bad(res, 'No se pudo registrar la venta.', 500); }
    if (Array.isArray(out)) return bad(res, out[0], out[1]);
    logEvent(uid, 'venta', `Registro una venta de ${qty} x ${out.name}`);
    ok(req, res);
  });
  app.delete('/api/biz/sales/:id', requireAuth, (req, res) => {
    const uid = req.session.user.id, s = db.prepare('SELECT * FROM sales WHERE id = ? AND user_id = ?').get(Number(req.params.id), uid);
    if (!s) return bad(res, 'Esa venta ya no existe.', 404);
    db.transaction(() => {
      const p = s.inv_id && own(uid, s.inv_id);
      if (p) { db.prepare('UPDATE inventory SET stock = stock + ? WHERE id = ?').run(s.qty, p.id); addMove(uid, p, 'entrada', s.qty, 'Venta anulada', true); }
      db.prepare('DELETE FROM sales WHERE id = ?').run(s.id);
    })();
    logEvent(uid, 'venta', `Anulo una venta de ${s.qty} x ${s.item}`);
    ok(req, res);
  });

  // ---------- Gastos ----------
  app.post('/api/biz/expenses', requireAuth, (req, res) => {
    const uid = req.session.user.id, concept = clean(req.body.concept, 80), amount = money(req.body.amount), date = dateOf(req.body.date);
    const cat = EXP_CATS.includes(req.body.cat) ? req.body.cat : 'Otros';
    if (!date) return bad(res, 'Elige una fecha válida.');
    if (concept.length < 2) return bad(res, 'Escribe el concepto del gasto.');
    if (amount === null || amount <= 0) return bad(res, 'Ingresa un monto mayor a 0.');
    db.prepare('INSERT INTO expenses (user_id, concept, amount, category, exp_date) VALUES (?,?,?,?,?)').run(uid, concept, amount, cat, date);
    logEvent(uid, 'gasto', `Registro un gasto (${cat})`);
    ok(req, res);
  });
  app.delete('/api/biz/expenses/:id', requireAuth, (req, res) => {
    const uid = req.session.user.id;
    const r = db.prepare('DELETE FROM expenses WHERE id = ? AND user_id = ?').run(Number(req.params.id), uid);
    if (!r.changes) return bad(res, 'Ese gasto ya no existe.', 404);
    logEvent(uid, 'gasto', 'Elimino un gasto');
    ok(req, res);
  });

  // ---------- Importar datos guardados antes en el navegador (version sin cuentas) ----------
  app.post('/api/biz/import', requireAuth, (req, res) => {
    const uid = req.session.user.id, b = req.body || {};
    const arr = (v) => (Array.isArray(v) ? v.slice(0, 2000) : []);
    const inv = arr(b.inv), sales = arr(b.sales), expenses = arr(b.expenses), moves = arr(b.moves);
    if (!inv.length && !sales.length && !expenses.length) return bad(res, 'No hay datos para importar.');
    const map = new Map(); let n = 0;
    try {
      db.transaction(() => {
        for (const p of inv) {
          const d = readProduct({ name: p.name, cat: p.cat, min: p.min, cost: p.cost, price: p.price }), qty = whole(p.qty ?? 0, 0);
          if (d.error || qty === null) continue;
          const ex = db.prepare('SELECT id FROM inventory WHERE user_id = ? AND LOWER(item) = LOWER(?)').get(uid, d.name);
          if (ex) { map.set(p.id, ex.id); continue; }
          const info = db.prepare('INSERT INTO inventory (user_id, item, category, stock, min_stock, cost, price) VALUES (?,?,?,?,?,?,?)').run(uid, d.name, d.cat, qty, d.min, d.cost, d.price);
          map.set(p.id, Number(info.lastInsertRowid)); n++;
        }
        for (const m of moves) {
          const id = map.get(m.inv), type = m.type, q = Number(m.qty), date = dateOf(m.date);
          if (!id || !['entrada', 'salida', 'ajuste'].includes(type) || !Number.isInteger(q) || !date) continue;
          db.prepare('INSERT INTO inventory_moves (user_id, inv_id, name, type, qty, note, auto, move_date) VALUES (?,?,?,?,?,?,?,?)').run(uid, id, clean(m.name, 60) || 'Producto', type, q, clean(m.note, 80), m.auto ? 1 : 0, date);
        }
        for (const s of sales) {
          const qty = whole(s.qty, 1), price = money(s.price), date = dateOf(s.date), name = clean(s.name, 60);
          if (qty === null || price === null || !date || name.length < 2) continue;
          db.prepare('INSERT INTO sales (user_id, item, qty, unit_price, sale_date, inv_id) VALUES (?,?,?,?,?,?)').run(uid, name, qty, price, date, map.get(s.inv) || null); n++;
        }
        for (const x of expenses) {
          const amount = money(x.amount), date = dateOf(x.date), concept = clean(x.concept, 80);
          if (amount === null || amount <= 0 || !date || concept.length < 2) continue;
          db.prepare('INSERT INTO expenses (user_id, concept, amount, category, exp_date) VALUES (?,?,?,?,?)').run(uid, concept, amount, EXP_CATS.includes(x.cat) ? x.cat : 'Otros', date); n++;
        }
      })();
    } catch (e) { return bad(res, 'No se pudo importar: ' + e.message, 500); }
    logEvent(uid, 'inventario', `Importo ${n} registros guardados en el navegador`);
    res.json({ ok: true, imported: n, state: state(uid) });
  });

  return { INV_CATS, EXP_CATS };
};
