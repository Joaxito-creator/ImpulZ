require('dotenv').config();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const http = require('http');
const express = require('express');
const multer = require('multer');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { Server } = require('socket.io');
const db = require('./db');

const CATEGORIES = ['Alimentos', 'Artesanias', 'Ropa', 'Agricola', 'Servicios', 'Otros'];
const PORT = process.env.PORT || 3000;

// Imagenes en memoria: se guardan como datos en SQLite para no depender del disco efimero de Railway.
const imageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 3 * 1024 * 1024 }, fileFilter: (req, file, cb) => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return cb(new Error('Solo se permiten imagenes JPG, PNG o WEBP.'));
  cb(null, true);
} });

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const isProd = process.env.NODE_ENV === 'production';
if (isProd) app.set('trust proxy', 1); // detras del proxy HTTPS del hosting

const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: 1000 * 60 * 60 * 8 }
});
app.use('/api/crece', express.json({ limit: '8mb' })); // la Academia guarda el progreso y fotos del plan (mas grande)
app.use(express.json({ limit: '50kb' }));
app.use(sessionMiddleware);
io.engine.use(sessionMiddleware);

// ---------- Helpers ----------
const clean = (v, max) => String(v ?? '').trim().slice(0, max);
const requireAuth = (req, res, next) =>
  req.session.user ? next() : res.status(401).json({ error: 'Inicia sesion para continuar.' });
const requireAdmin = (req, res, next) =>
  req.session.user?.role === 'admin' ? next() : res.status(403).json({ error: 'Acceso solo para administradores.' });
const requireEntrepreneur = (req, res, next) => {
  if (!req.session.user) return res.status(401).json({ error: 'Inicia sesion para continuar.' });
  if (req.session.user.accountType === 'buyer') return res.status(403).json({ error: 'Esta funcion es exclusiva para emprendedores.' });
  next();
};

// Registra una accion y la envia en vivo al panel admin (identificador no sensible: "Usuario #id")
function logEvent(userId, type, detail = '') {
  const info = db.prepare('INSERT INTO events (user_id, type, detail) VALUES (?,?,?)').run(userId, type, detail);
  const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(info.lastInsertRowid));
  io.to('admins').emit('event', ev);
  io.to('admins').emit('stats', getStats());
}
// Conexiones de visitantes (no cuenta las del panel admin). Ojo: cada pestana abierta es una conexion.
function visitorCount() {
  return [...io.sockets.sockets.values()].filter((s) => s.request.session?.user?.role !== 'admin').length;
}
function getStats() {
  const n = (sql) => db.prepare(sql).get().n;
  return {
    users: n("SELECT COUNT(*) n FROM users WHERE role='user'"),
    products: n("SELECT COUNT(*) n FROM products WHERE status='active'"),
    requests: n('SELECT COUNT(*) n FROM contact_requests'),
    sales: n('SELECT COUNT(*) n FROM sales'),
    online: visitorCount()
  };
}

// Cifras reales para la landing (solo conteos agregados, sin datos personales)
app.get('/api/public/stats', (req, res) => {
  const s = getStats();
  res.json({ entrepreneurs: s.users, products: s.products, requests: s.requests, online: s.online });
});

app.get('/health', (req, res) => res.json({ ok: true })); // para comprobar que la version publica esta viva

// ---------- Cuentas ----------
app.post('/api/register', (req, res) => {
  const username = clean(req.body.username, 30);
  const password = String(req.body.password ?? '');
  const accountType = req.body.accountType === 'buyer' ? 'buyer' : 'entrepreneur';
  if (!/^[a-zA-Z0-9_]{3,30}$/.test(username))
    return res.status(400).json({ error: 'El usuario debe tener 3 a 30 letras, numeros o guion bajo.' });
  if (password.length < 6 || password.length > 100)
    return res.status(400).json({ error: 'La clave debe tener al menos 6 caracteres.' });
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username))
    return res.status(409).json({ error: 'Ese usuario ya existe. Elige otro.' });
  const info = db.prepare('INSERT INTO users (username, pass_hash, account_type) VALUES (?,?,?)')
    .run(username, bcrypt.hashSync(password, 10), accountType);
  const newId = Number(info.lastInsertRowid);
  req.session.user = { id: newId, username, role: 'user', accountType };
  logEvent(newId, 'registro', 'Nueva cuenta creada');
  res.json({ user: req.session.user });
});

// Limite de intentos de acceso por IP: 10 fallos cada 10 minutos (protege la clave del administrador)
const attempts = new Map();
const tooMany = (ip) => { const a = attempts.get(ip); return a && a.n >= 10 && Date.now() - a.t < 600000; };
const fail = (ip) => { const a = attempts.get(ip); attempts.set(ip, a && Date.now() - a.t < 600000 ? { n: a.n + 1, t: a.t } : { n: 1, t: Date.now() }); };
setInterval(() => { for (const [k, a] of attempts) if (Date.now() - a.t > 600000) attempts.delete(k); }, 600000).unref();

app.post('/api/login', (req, res) => {
  if (tooMany(req.ip)) return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos e intenta de nuevo.' });
  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(clean(req.body.username, 30));
  const requestedType = req.body.accountType === 'buyer' ? 'buyer' : 'entrepreneur';
  if (!row || !bcrypt.compareSync(String(req.body.password ?? ''), row.pass_hash)) {
    fail(req.ip);
    return res.status(401).json({ error: 'Usuario o clave incorrectos.' });
  }
  attempts.delete(req.ip);
  const accountType = row.role === 'admin' ? 'entrepreneur' : (row.account_type || 'entrepreneur');
  if (row.role !== 'admin' && accountType !== requestedType)
    return res.status(403).json({ error: accountType === 'buyer' ? 'Esta cuenta está registrada como comprador. Selecciona “Busco productos”.' : 'Esta cuenta está registrada como emprendedor. Selecciona “Soy emprendedor”.' });
  const user = { id: row.id, username: row.username, role: row.role, accountType };
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: 'No se pudo iniciar la sesion.' });
    req.session.user = user;
    logEvent(row.id, 'login', 'Inicio de sesion');
    res.json({ user });
  });
});

app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/me', (req, res) => res.json({ user: req.session.user || null, categories: CATEGORIES, invCats: biz.INV_CATS, expCats: biz.EXP_CATS }));


// ---------- Generador de descripciones con IA (OpenAI Vision) ----------
app.post('/api/ai/product-description', requireEntrepreneur, imageUpload.single('image'), async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return res.status(503).json({
      error: 'Falta configurar OPENAI_API_KEY en Railway.'
    });
  }

  const name = clean(req.body.name, 80);
  const category = clean(req.body.category, 30);
  const features = clean(req.body.features, 600);

  if (name.length < 3) {
    return res.status(400).json({ error: 'Escribe el nombre del producto.' });
  }

  if (!req.file && features.length < 10) {
    return res.status(400).json({
      error: 'Sube una imagen o escribe algunas caracteristicas.'
    });
  }

  try {
    const prompt = `Redacta una descripcion comercial clara y atractiva en espanol para publicar en el mercado de IMPULZ.

Nombre: ${name}.
Categoria: ${category}.
Caracteristicas indicadas: ${features || 'Observa la imagen y describe solo lo que sea visible'}.

No inventes materiales, medidas, marcas, certificaciones ni beneficios que no esten confirmados.
Maximo 500 caracteres.
Devuelve solamente la descripcion, sin titulo ni comillas.`;

    const content = [{ type: 'text', text: prompt }];

    if (req.file) {
      const base64Image = req.file.buffer.toString('base64');
      const imageUrl = `data:${req.file.mimetype};base64,${base64Image}`;

      content.push({
        type: 'image_url',
        image_url: {
          url: imageUrl,
          detail: 'auto'
        }
      });
    }

    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'user',
            content
          }
        ],
        temperature: 0.5,
        max_tokens: 220
      })
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('Error de OpenAI:', result.error?.message || result);
      return res.status(502).json({
        error: result.error?.message || 'OpenAI no pudo generar la descripcion.'
      });
    }

    const description = result.choices?.[0]?.message?.content
      ?.trim()
      .slice(0, 500);

    if (!description) {
      return res.status(502).json({
        error: 'La IA no devolvio una descripcion. Intenta otra vez.'
      });
    }

    res.json({ description });

  } catch (error) {
    console.error('Error generando descripcion:', error.message);

    res.status(502).json({
      error: 'No se pudo conectar con OpenAI. Revisa la conexion e intenta otra vez.'
    });
  }
});


// ---------- Mercado ----------
app.get('/api/products', (req, res) => {
  const q = `%${clean(req.query.q, 50).replace(/[\\%_]/g, '\\$&')}%`;
  const cat = clean(req.query.category, 30);
  const rows = db.prepare(`
    SELECT p.id, p.name, p.description, p.price, p.category, p.image_data AS image, p.created_at, p.user_id,
           'Emprendedor #' || p.user_id AS seller
    FROM products p
    WHERE p.status='active' AND (p.name LIKE ? ESCAPE '\\' OR p.description LIKE ? ESCAPE '\\')
      AND (? = '' OR p.category = ?)
    ORDER BY p.id DESC LIMIT 100`).all(q, q, cat, cat);
  res.json({ products: rows });
});

app.post('/api/products', requireEntrepreneur, imageUpload.single('image'), (req, res) => {
  const name = clean(req.body.name, 80);
  const description = clean(req.body.description, 500);
  const price = Number(req.body.price);
  const category = clean(req.body.category, 30);
  if (name.length < 3) return res.status(400).json({ error: 'El nombre debe tener al menos 3 caracteres.' });
  if (!Number.isFinite(price) || price < 0 || price > 1e6)
    return res.status(400).json({ error: 'Ingresa un precio valido.' });
  if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'Elige una categoria de la lista.' });
  const imageData = req.file ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}` : null;
  const info = db.prepare('INSERT INTO products (user_id,name,description,price,category,image_data) VALUES (?,?,?,?,?,?)')
    .run(req.session.user.id, name, description, price, category, imageData);
  logEvent(req.session.user.id, 'producto', `Publico "${name}"`);
  io.emit('product:new', { id: Number(info.lastInsertRowid), name, user_id: req.session.user.id }); // el mercado de todos se actualiza en vivo
  res.json({ id: Number(info.lastInsertRowid) });
});

app.post('/api/products/:id/contact', requireAuth, (req, res) => {
  const product = db.prepare("SELECT * FROM products WHERE id = ? AND status='active'").get(req.params.id);
  if (!product) return res.status(404).json({ error: 'El producto ya no esta disponible.' });
  if (product.user_id === req.session.user.id)
    return res.status(400).json({ error: 'No puedes contactarte a ti mismo.' });
  const message = clean(req.body.message, 300);
  if (message.length < 5) return res.status(400).json({ error: 'Escribe un mensaje de al menos 5 caracteres.' });
  try {
    db.prepare('INSERT INTO contact_requests (product_id, from_user, message) VALUES (?,?,?)')
      .run(product.id, req.session.user.id, message);
  } catch (e) {
    return res.status(409).json({ error: 'Ya enviaste una solicitud para este producto.' });
  }
  live.notify(product.user_id, `Emprendedor #${req.session.user.id} quiere contactarte por "${product.name}"`, 'solicitudes');
  logEvent(req.session.user.id, 'solicitud', `Solicito contacto por "${product.name}"`);
  res.json({ ok: true });
});

app.get('/api/my/requests', requireEntrepreneur, (req, res) => {
  const rows = db.prepare(`
    SELECT r.id, r.message, r.created_at, p.name AS product, 'Emprendedor #' || r.from_user AS buyer
    FROM contact_requests r JOIN products p ON p.id = r.product_id
    WHERE p.user_id = ? ORDER BY r.id DESC`).all(req.session.user.id);
  res.json({ requests: rows });
});

// ---------- Gestion del negocio (ventas, gastos, inventario): ver server/biz.js ----------
const biz = require('./biz')(app, { db, requireAuth: requireEntrepreneur, logEvent });

// ---------- Admin (API protegida en el servidor) ----------
app.get('/api/admin/stats', requireAdmin, (req, res) => res.json(getStats()));
app.get('/api/admin/events', requireAdmin, (req, res) =>
  res.json({ events: db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 100').all() }));
app.get('/api/admin/products', requireAdmin, (req, res) =>
  res.json({ products: db.prepare('SELECT id, user_id, name, price, category, status, created_at FROM products ORDER BY id DESC LIMIT 100').all() }));
app.post('/api/admin/products/:id/status', requireAdmin, (req, res) => {
  const status = req.body.status === 'hidden' ? 'hidden' : 'active';
  const prod = db.prepare('SELECT user_id, name FROM products WHERE id = ?').get(req.params.id);
  if (!prod) return res.status(404).json({ error: 'Ese producto no existe.' });
  db.prepare('UPDATE products SET status = ? WHERE id = ?').run(status, req.params.id);
  io.emit('product:status', { id: Number(req.params.id), status });
  if (status === 'hidden') live.notify(prod.user_id, `Tu producto "${prod.name}" fue ocultado por moderacion.`, 'mercado');
  logEvent(req.session.user.id, 'moderacion', `Producto #${req.params.id} -> ${status}`);
  res.json({ ok: true });
});

const live = require('./live')(app, { db, io, requireAuth: requireEntrepreneur, logEvent });
// Academia = IMPULZ CRECE V38 (reemplaza a la Academia anterior); comparte la sesion de IMPULZ
require('./crece')(app, { db, requireAuth: requireEntrepreneur, requireAdmin, logEvent, hash: (p) => bcrypt.hashSync(p, 10) });
// Centro de oportunidades (antes proyecto aparte): catalogo, ruta personal, requisitos, detector y gestion del admin
require('./opportunities')(app, { db, io, requireAuth: requireEntrepreneur, requireAdmin, notify: live.notify, logEvent });
const extras = require('./admin-extras')(app, { db, io, requireAdmin, logEvent, visitorCount, port: PORT });

// Paginas del admin: separadas de la interfaz publica
const view = (f) => path.join(__dirname, 'views', f);
app.get('/admin/login', (req, res) => res.sendFile(view('admin-login.html')));
app.get('/admin', (req, res) =>
  req.session.user?.role === 'admin' ? res.sendFile(view('admin.html')) : res.redirect('/admin/login'));

// anime.js (npm i animejs): se sirve localmente para que el sitio siga funcionando sin Internet
app.get('/vendor/anime.js', (req, res) => {
  const base = path.join(__dirname, '..', 'node_modules', 'animejs');
  const file = ['dist/bundles/anime.umd.min.js', 'lib/anime.min.js'].map((f) => path.join(base, f)).find((f) => fs.existsSync(f));
  return file ? res.type('js').sendFile(file) : res.status(404).end();
});
// Lenis (npm i lenis): scroll suave de la landing, tambien servido en local
app.get('/vendor/lenis.js', (req, res) => {
  const base = path.join(__dirname, '..', 'node_modules', 'lenis');
  const file = ['dist/lenis.min.js', 'dist/lenis.js'].map((f) => path.join(base, f)).find((f) => fs.existsSync(f));
  return file ? res.type('js').sendFile(file) : res.status(404).end();
});
// Landing publica en "/" y la aplicacion (la parte que funciona) en "/app"
const pub = (f) => path.join(__dirname, '..', 'public', f);
app.get('/', (req, res) => res.sendFile(pub('landing.html')));
app.get('/app', (req, res) => res.sendFile(pub('index.html')));
app.get('/acceso', (req, res) => res.sendFile(pub('acceso.html'))); // entrar / crear cuenta + animación de módulos
// Academia (IMPULZ CRECE): pagina propia, solo con sesion; sin sesion vuelve a /acceso
app.get(['/academia', '/academia/'], (req, res) => { if (!req.session.user) return res.redirect('/acceso'); if (req.session.user.accountType === 'buyer') return res.redirect('/app#mercado'); if (!req.query.embed) return res.redirect('/app#academia'); return res.sendFile(pub('academia/index.html')); }); // La Academia se integra en la aplicación principal; embed solo se usa dentro del módulo.
app.use('/academia', (req, res, next) => req.session.user?.accountType === 'buyer' ? res.redirect('/app#mercado') : next());
app.use(express.static(path.join(__dirname, '..', 'public'), { index: false }));

// ---------- Tiempo real ----------
io.on('connection', (socket) => {
  const user = socket.request.session?.user;
  if (user) socket.join('user:' + user.id);
  if (user?.role === 'admin') socket.join('admins');
  extras.bumpPeak();
  io.emit('presence', visitorCount());
  io.to('admins').emit('stats', getStats());
  socket.on('disconnect', () => { io.emit('presence', visitorCount()); io.to('admins').emit('stats', getStats()); });
});

// ---------- Admin inicial desde .env ----------
if (process.env.ADMIN_USER && process.env.ADMIN_PASS) {
  if (!db.prepare('SELECT 1 FROM users WHERE username = ?').get(process.env.ADMIN_USER))
    db.prepare("INSERT INTO users (username, pass_hash, role) VALUES (?,?, 'admin')")
      .run(process.env.ADMIN_USER, bcrypt.hashSync(process.env.ADMIN_PASS, 10));
} else console.warn('Aviso: define ADMIN_USER y ADMIN_PASS en .env para crear el administrador.');

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'La imagen supera el limite de 3 MB.' });
  if (err && /Solo se permiten imagenes/.test(err.message)) return res.status(400).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Ocurrio un error en el servidor.' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor listo en http://localhost:${PORT}`);
  console.log('Otros dispositivos de la red local: usa http://<IP-de-esta-laptop>:' + PORT);
});
