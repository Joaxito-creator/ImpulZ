/* IMPULZ - interfaz principal.
   Dos grupos de secciones:
   - Negocio (Panel, Ventas, Gastos, Inventario, Costos y precios, Historial): datos de cada cuenta guardados en el servidor.
   - Comunidad (Mercado, Publicar, Solicitudes, Oportunidades): se dibujan dentro de #view.
   La Academia (IMPULZ CRECE) se integra como módulo dentro de la navegación principal. */
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let me = null, categories = [], INV_CATS = [], EXP_CATS = [], socket = null, tab = 'resumen';

function toast(msg, kind = 'info') {
  const t = $('#toast'); t.textContent = msg; t.className = kind; t.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.style.display = 'none'), 3500);
}
const warn = (m) => toast(m, 'err');
async function api(url, method = 'GET', body) {
  try {
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (r.status === 401 && me) sessionLost();
      throw new Error(data.error || 'Ocurrió un error. Intenta de nuevo.');
    }
    return data;
  } catch (e) {
    if (e instanceof TypeError) throw new Error('Sin conexión con el servidor. Revisa tu red.');
    throw e;
  }
}
function sessionLost() { // la sesión caduca a las 8 h: se vuelve a la pantalla de acceso sin perder la página
  me = null; bizLoaded = false; tab = 'entrar'; connectSocket(); render();
}

/* ---------- Avisos y tiempo real ---------- */
let notifs = [], unreadCount = 0, reloadMarket = null;
const fresh = new Set();
function setBadge(n) { unreadCount = n; const b = $('#badge'); b.textContent = n; b.hidden = !(n > 0); }
async function refreshNotifs() {
  if (!me) return setBadge(0);
  try { const d = await api('/api/notifications'); notifs = d.items; setBadge(d.unread); } catch (e) { /* sin avisos por ahora */ }
}
function drawNotifs() {
  $('#notif').innerHTML = notifs.length ? notifs.map((n) => `<button class="nitem ${n.is_read ? '' : 'unread'}" data-l="${esc(n.link || '')}">${esc(n.text)}<small>${esc(n.created_at)}</small></button>`).join('')
    : '<p class="muted" style="padding:.7rem">Sin avisos todavía.</p>';
  $('#notif').querySelectorAll('.nitem').forEach((b) => (b.onclick = () => { if (b.dataset.l) { tab = b.dataset.l; render(); } $('#notif').hidden = true; }));
}
function connectSocket() {
  if (socket) socket.disconnect();
  socket = io();
  const c = $('#conn');
  socket.on('connect', () => { c.textContent = 'En vivo'; c.className = 'pill up'; refreshNotifs(); if (reloadMarket) reloadMarket(); });
  socket.on('disconnect', () => { c.textContent = 'Sin conexión - reintentando'; c.className = 'pill down'; toast('Conexión perdida. Reintentando...', 'err'); });
  socket.on('opp:live', (e) => window.oppLive && window.oppLive(e)); // Centro de oportunidades en tiempo real
  socket.on('opp:changed', (e) => window.oppChanged && window.oppChanged(e));
  socket.on('presence', (n) => { $('#online').textContent = n + ' en línea'; });
  socket.on('notificacion', (n) => {
    toast(n.text, 'info'); setBadge(n.unread);
    notifs.unshift({ id: n.id, text: n.text, link: n.link, is_read: 0, created_at: 'ahora' });
    if (!$('#notif').hidden) drawNotifs();
    if (tab === 'solicitudes') render();
  });
  socket.on('product:new', (p) => {
    fresh.add(p.id); setTimeout(() => fresh.delete(p.id), 6000);
    if (reloadMarket) { reloadMarket(); if (!me || me.id !== p.user_id) toast('Nuevo producto en el mercado: ' + p.name, 'info'); }
  });
  socket.on('product:status', () => { if (reloadMarket) reloadMarket(); });
}
$('#bell').onclick = async (e) => {
  e.stopPropagation(); const p = $('#notif'); p.hidden = !p.hidden;
  if (!p.hidden) { drawNotifs(); if (unreadCount) { try { await api('/api/notifications/read', 'POST'); setBadge(0); notifs.forEach((n) => (n.is_read = 1)); } catch (er) { /* se reintenta al abrir */ } } }
};
document.addEventListener('click', (e) => { if (!e.target.closest('#notif') && !e.target.closest('#bell')) $('#notif').hidden = true; });

/* ---------- Navegación ---------- */
/* ---------- Iconos SVG (reemplazan a los emojis; heredan el color del texto con currentColor) ---------- */
const ICO = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 7H6"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1H5a2 2 0 0 1-2-1z"/><circle cx="16.5" cy="14" r="1.2"/>',
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.3"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  store: '<path d="M3 9l2-5h14l2 5"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8M10 20v-5h4v5"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  warn: '<path d="M12 3L2 20h20z"/><path d="M12 10v4.5M12 17.2v.1"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  download: '<path d="M12 3v12M7 10.5l5 5 5-5M4 20h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  logout: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M15 8l4 4-4 4M19 12H9"/>',
  arrowleft: '<path d="M20 12H5M11 6l-6 6 6 6"/>'
};
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICO[n] || ''}</svg>`;
const lbl = (n, t) => `<span class="nl">${ic(n)}<span>${t}</span></span>`;
const BIZ = ['panel', 'ventas', 'gastos', 'inventario', 'calc', 'historial'];
const MOD = { mercado: 'mercado', publicar: 'mercado', solicitudes: 'mercado', oportunidades: 'oportunidades', academia: 'academia' };
BIZ.forEach((k) => (MOD[k] = 'negocio'));
const TITLES = { resumen: 'Resumen', academia: 'Academia · IMPULZ CRECE', panel: 'Panel', ventas: 'Ventas', gastos: 'Gastos', inventario: 'Inventario', calc: 'Costos y precios', historial: 'Historial',
  mercado: 'Mercado', publicar: 'Publicar producto', oportunidades: 'Centro de oportunidades', solicitudes: 'Solicitudes', entrar: 'Entrar o crear cuenta' };
const NAVLBL = { resumen: lbl('home', 'Resumen'), academia: lbl('cap', 'Academia'), panel: lbl('chart', 'Panel'), ventas: lbl('cart', 'Ventas'), gastos: lbl('wallet', 'Gastos'), inventario: lbl('box', 'Inventario'),
  calc: lbl('tag', 'Costos y precios'), historial: lbl('receipt', 'Historial'), mercado: lbl('store', 'Mercado'), publicar: lbl('plus', 'Publicar'),
  solicitudes: lbl('mail', 'Solicitudes'), oportunidades: lbl('compass', 'Oportunidades'), entrar: lbl('key', 'Entrar') };
const GO = { costos: 'calc', negocio: 'calc' }; // nombres antiguos de secciones (por ejemplo, retos de la Academia)
const go = (t) => { tab = GO[t] || t; render(); scrollTo(0, 0); };
const counts = {}; // avisos por sección (globo rojo en el menú)
function applyCounts() {
  BIZ.forEach((k) => { const el = $('#n-' + k); if (!el) return; const n = counts[k] || 0; el.textContent = n; el.hidden = !n; });
}
function renderNav() {
  const btn = (k) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}"${tab === k ? ' aria-current="page"' : ''}>${NAVLBL[k]}${BIZ.includes(k) && k !== 'panel' ? `<i class="cnt" id="n-${k}" hidden></i>` : ''}</button>`;
  let h;
  if (me?.accountType === 'buyer') h = `<span class="grp">Explorar</span>${btn('mercado')}`;
  else if (me) h = `<span class="grp">Mi negocio</span>${BIZ.map(btn).join('')}<span class="grp">Comunidad</span>${['mercado', 'publicar', 'solicitudes', 'oportunidades'].map(btn).join('')}<span class="grp">Aprendizaje</span>${btn('academia')}`;
  else h = ['resumen', 'mercado', 'entrar'].map(btn).join('');
  $('#nav').innerHTML = h + (me ? '<span class="grp">Cuenta</span>' : '') +
    (me?.role === 'admin' ? '<a href="/admin">' + lbl('shield', 'Panel admin') + '</a>' : '') +
    (me ? '<button id="out">' + lbl('logout', 'Cerrar sesión') + '</button>' : '') +
    (me && me.accountType !== 'buyer' ? '<a href="/acceso#modulos" class="navhome">' + lbl('home', 'Elegir módulo') + '</a>' : '') +
    (me?.accountType === 'buyer' ? '' : '<a href="/" class="navhome">' + lbl('arrowleft', 'Página de inicio') + '</a>');
  $('#bell').hidden = !me || me.accountType === 'buyer';
  $('#who').textContent = me ? 'Sesión: ' + me.username : 'Visitante';
  $('#title').textContent = TITLES[tab] || '';
  document.title = (TITLES[tab] ? TITLES[tab] + ' · ' : '') + 'IMPULZ';
  document.querySelectorAll('nav [data-t]').forEach((b) => (b.onclick = () => { tab = b.dataset.t; render(); scrollTo(0, 0); }));
  if ($('#out')) $('#out').onclick = async () => {
    try { await api('/api/logout', 'POST'); } catch (e) { /* la sesión ya no existía */ }
    me = null; bizLoaded = false; tab = 'resumen'; connectSocket(); render(); toast('Sesión cerrada', 'ok');
  };
  applyCounts();
}

async function render() {
  reloadMarket = null;
  if (!me && BIZ.includes(tab)) tab = 'entrar';
  if (me?.accountType === 'buyer' && tab !== 'mercado') tab = 'mercado';
  if (me && me.accountType !== 'buyer' && (tab === 'entrar' || tab === 'resumen')) tab = 'panel';
  const v = $('#view'), b = $('#biz'), isBiz = BIZ.includes(tab);
  if (tab !== 'academia') v.classList.remove('academy-host');
  v.dataset.mod = MOD[tab] || '';
  renderNav();
  v.hidden = isBiz; b.hidden = !isBiz;
  if (isBiz) {
    document.querySelectorAll('#biz .view').forEach((s) => (s.hidden = s.id !== 'v-' + tab));
    if (!bizLoaded) { try { await loadBiz(); } catch (e) { return warn(e.message); } }
    return renderBiz();
  }
  if (tab === 'entrar') { location.replace('/acceso'); return; } // el acceso vive en su propia página
  if (tab === 'publicar' && me && me.accountType !== 'buyer') return viewPublish(v);
  if (tab === 'academia' && me && me.accountType !== 'buyer') return viewAcademia(v);
  if (tab === 'oportunidades' && me && me.accountType !== 'buyer') return window.viewOpps(v);
  if (tab === 'solicitudes' && me && me.accountType !== 'buyer') return viewRequests(v);
  if (tab === 'mercado') return viewMarket(v);
  return viewHome(v);
}

/* ---------- Academia integrada ---------- */
function viewAcademia(v) {
  v.classList.add('academy-host');
  v.innerHTML = `<section class="academy-intro"><div><span class="eyebrow">APRENDIZAJE · IMPULZ CRECE</span><h2>Tu espacio para aprender y hacer crecer tu negocio</h2><p>Clases, simuladores, retos y herramientas de IA, integrados en IMPULZ.</p></div><span class="academy-mark">✦</span></section><iframe id="academy-frame" class="academy-frame" src="/academia/?embed=1" title="Academia IMPULZ CRECE" loading="eager" allow="clipboard-read; clipboard-write"></iframe>`;
  const frame = $('#academy-frame');
  frame.addEventListener('load', () => { frame.contentWindow.postMessage({ type: 'impulz:academy-resize-request' }, location.origin); });
}
window.addEventListener('message', (event) => {
  if (event.origin !== location.origin || event.source !== $('#academy-frame')?.contentWindow) return;
  if (event.data?.type === 'impulz:academy-height') {
    const frame = $('#academy-frame');
    if (frame) frame.style.height = Math.max(760, Math.min(6000, Number(event.data.height) || 900)) + 'px';
  }
});

/* ---------- Piezas comunes de la comunidad ---------- */
const S = (n) => 'S/ ' + Number(n).toFixed(2);
const hero = (title, sub) => `<section class="hero"><div><h2>${title}</h2><p>${sub || 'Vende, organiza tu negocio y aprende, todo en un solo lugar.'}</p></div><img src="/logo-white.svg" alt="IMPULZ" width="150" height="60"></section>`;
const empty = (t, x) => `<div class="card empty-state"><svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><circle cx="32" cy="32" r="28" style="fill:var(--tint)"/><path d="M19 40l9-11 7 8 10-15" fill="none" style="stroke:var(--emerald)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46" cy="21" r="3.5" style="fill:var(--gold)"/></svg><b>${t}</b><span>${x}</span></div>`;
// Los números de las tarjetas cuentan hacia arriba al aparecer (se omite si la persona prefiere menos animación)
function countUp(root) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced') return;
  root.querySelectorAll('.stat b').forEach((el) => {
    const m = el.textContent.match(/^(S\/ )?(-?\d+(?:\.\d+)?)$/); if (!m) return;
    const end = parseFloat(m[2]), dec = m[2].includes('.') ? 2 : 0, pre = m[1] || '', t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 700);
      el.textContent = pre + (k < 1 ? end * (1 - Math.pow(1 - k, 3)) : end).toFixed(dec);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
const kpi = (value, label) => `<div class="card stat"><b>${value}</b><small>${label}</small></div>`;

async function viewHome(v) {
  try {
    const mk = await api('/api/products');
    v.innerHTML = hero('Bienvenido a IMPULZ') + `<div class="stats">${kpi(mk.products.length, 'Productos en el mercado')}${kpi(categories.length, 'Categorías')}</div>
      <div class="card"><h3>Todo para tu emprendimiento</h3><p>Controla tus <b>ventas, gastos e inventario</b>, calcula el precio justo de tus productos, publica en el mercado y aprende en la Academia. Los datos de tu negocio quedan guardados en tu cuenta.</p>
      <div class="row"><button class="btn gold" data-go="entrar">Crear cuenta o entrar</button><button class="btn alt" data-go="mercado">Ver el mercado</button></div></div>`;
    v.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => go(b.dataset.go)));
    countUp(v);
  } catch (e) { toast(e.message, 'err'); }
}

function viewAuth(v) {
  v.innerHTML = `<div class="authwrap"><div class="authhead"><img src="/logo-white.svg" alt="IMPULZ - Tecnología y código" width="170" height="68"></div>
  <form id="f" class="card"><h3>Entrar o crear cuenta</h3>
  <label>Usuario<input name="username" required minlength="3" maxlength="30" autocomplete="username"></label>
  <label>Clave (mínimo 6 caracteres)<input name="password" type="password" required minlength="6" autocomplete="current-password"></label>
  <div class="bar" style="margin:0"><button class="btn" data-a="login">Entrar</button><button class="btn alt" data-a="register">Crear cuenta</button></div></form></div>`;
  $('#f').onsubmit = (e) => e.preventDefault();
  v.querySelectorAll('[data-a]').forEach((b) => (b.onclick = async () => {
    const f = $('#f'); if (!f.reportValidity()) return;
    b.disabled = true;
    try {
      const d = await api('/api/' + b.dataset.a, 'POST', { username: f.username.value, password: f.password.value });
      me = d.user; bizLoaded = false; tab = 'panel'; connectSocket();
      toast(b.dataset.a === 'register' ? 'Cuenta creada. Ya puedes registrar tu negocio.' : 'Sesión iniciada.', 'ok'); render();
    } catch (e) {
      toast(e.message, 'err'); b.disabled = false;
      f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); // sacudida para que el error se note
    }
  }));
}

async function viewMarket(v) {
  v.innerHTML = `${me?.accountType === 'buyer' ? '<section class="hero"><h2>Encuentra lo que buscas</h2><p>Explora productos y contacta directamente con emprendedores.</p></section>' : ''}<div class="bar"><input id="q" type="search" placeholder="Buscar producto..." aria-label="Buscar">
  <select id="cat" aria-label="Categoría"><option value="">Todas las categorías</option>${categories.map((c) => `<option>${esc(c)}</option>`).join('')}</select></div>
  <p class="muted">Se actualiza en vivo: los productos nuevos aparecen solos.</p><div id="list" class="grid"></div>`;
  const load = async () => {
    if (!$('#list')) return;
    try {
      const d = await api(`/api/products?q=${encodeURIComponent($('#q').value)}&category=${encodeURIComponent($('#cat').value)}`);
      $('#list').innerHTML = d.products.length ? d.products.map((p) => `<article class="card${fresh.has(p.id) ? ' fresh' : ''}">
        <span class="tag">${esc(p.category)}</span>${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" style="width:100%;max-height:190px;object-fit:contain;border-radius:12px" loading="lazy">` : ''}<h3>${esc(p.name)}</h3>
        <div class="price">S/ ${p.price.toFixed(2)}</div><p>${esc(p.description)}</p>
        <p class="muted">${esc(p.seller)}</p>
        ${me && me.id === p.user_id ? '<span class="muted">Tu producto</span>' : `<button class="btn gold" data-id="${p.id}">Solicitar contacto</button>`}</article>`).join('')
        : empty('Sin productos', me?.accountType === 'buyer' ? 'Todavía no hay productos publicados. Vuelve a intentarlo más tarde.' : 'No hay productos con esos filtros. Prueba otra búsqueda o publica el primero.');
      $('#list').querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => contact(b.dataset.id)));
    } catch (e) { toast(e.message, 'err'); }
  };
  reloadMarket = load;
  $('#q').oninput = () => { clearTimeout(load.t); load.t = setTimeout(load, 250); };
  $('#cat').onchange = load; load();
}

async function contact(id) {
  if (!me) { tab = 'entrar'; render(); return toast('Entra para contactar al emprendedor.', 'info'); }
  const message = prompt('Escribe tu mensaje para el emprendedor:');
  if (!message) return;
  try { await api(`/api/products/${id}/contact`, 'POST', { message }); toast('Solicitud enviada. El emprendedor fue notificado.', 'ok'); }
  catch (e) { toast(e.message, 'err'); }
}

function viewPublish(v) {
  v.innerHTML = `<form id="f" class="card" style="max-width:560px">
  <label>Nombre<input name="name" required minlength="3" maxlength="80" placeholder="Ej. Pulsera artesanal"></label>
  <label>Fotografia del producto<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label>
  <p class="muted">JPG, PNG o WEBP. Maximo 3 MB.</p>
  <div id="imagePreview" hidden style="margin:.5rem 0"><img id="previewPhoto" alt="Vista previa" style="max-width:100%;max-height:220px;border-radius:12px;object-fit:contain"></div>
  <label>Caracteristicas<textarea name="features" maxlength="600" rows="3" placeholder="Materiales, colores, tamano, beneficios..."></textarea></label>
  <button type="button" class="btn alt" id="generateDescription">✨ Generar descripcion con IA</button>
  <label>Descripcion<textarea name="description" maxlength="500" rows="4" placeholder="Puedes editar la descripcion generada..."></textarea></label>
  <label>Precio (S/)<input name="price" type="number" min="0" step="0.01" required inputmode="decimal"></label>
  <label>Categoria<select name="category">${categories.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>
  <button class="btn gold" type="submit">Publicar producto</button></form>`;
  const f = $('#f');
  f.elements.image.onchange = () => {
    const file = f.elements.image.files[0];
    if (!file) { $('#imagePreview').hidden = true; return; }
    if (file.size > 3 * 1024 * 1024) { f.elements.image.value = ''; $('#imagePreview').hidden = true; return toast('La imagen supera el limite de 3 MB.', 'err'); }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { f.elements.image.value = ''; $('#imagePreview').hidden = true; return toast('Selecciona JPG, PNG o WEBP.', 'err'); }
    $('#previewPhoto').src = URL.createObjectURL(file); $('#imagePreview').hidden = false;
  };
  $('#generateDescription').onclick = async () => {
    const name = f.elements.name.value.trim();
    if (name.length < 3) return toast('Escribe primero el nombre del producto.', 'err');
    if (!f.elements.image.files[0] && f.elements.features.value.trim().length < 10) return toast('Sube una imagen o escribe algunas caracteristicas.', 'err');
    const data = new FormData();
    data.append('name', name); data.append('category', f.elements.category.value); data.append('features', f.elements.features.value);
    if (f.elements.image.files[0]) data.append('image', f.elements.image.files[0]);
    const btn = $('#generateDescription'); btn.disabled = true; btn.textContent = 'Analizando imagen...';
    try {
      const r = await fetch('/api/ai/product-description', { method: 'POST', body: data });
      const result = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(result.error || 'No se pudo generar la descripcion.');
      f.elements.description.value = result.description; toast('Descripcion generada. Puedes editarla.', 'ok');
    } catch (e) { toast(e.message, 'err'); }
    finally { btn.disabled = false; btn.textContent = '✨ Generar descripcion con IA'; }
  };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const data = new FormData(f);
    try {
      const r = await fetch('/api/products', { method: 'POST', body: data });
      const result = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(result.error || 'No se pudo publicar el producto.');
      toast('Producto publicado.', 'ok'); tab = 'mercado'; render();
    } catch (er) { toast(er.message, 'err'); }
  };
}

async function viewRequests(v) {
  v.innerHTML = '<h3>Recibidas</h3><div id="rec" class="grid"></div><h3 style="margin-top:1.5rem">Enviadas por mí</h3><div id="sent" class="grid"></div>';
  try {
    const [r, s] = await Promise.all([api('/api/my/received'), api('/api/my/sent')]);
    $('#rec').innerHTML = r.requests.length ? r.requests.map((x) => `<article class="card"><h3>${esc(x.product)}</h3>
      <p>${esc(x.message)}</p><p class="muted">${esc(x.buyer)} - ${esc(x.created_at)}</p>
      ${x.reply ? `<div class="reply">Tu respuesta: ${esc(x.reply)}</div>`
        : `<form data-r="${x.id}"><input maxlength="300" required placeholder="Escribe tu respuesta" aria-label="Respuesta"><button class="btn">Responder</button></form>`}</article>`).join('')
      : empty('Sin solicitudes recibidas', 'Cuando alguien te escriba, te avisaremos al instante.');
    $('#sent').innerHTML = s.requests.length ? s.requests.map((x) => `<article class="card"><h3>${esc(x.product)}</h3>
      <p>${esc(x.message)}</p><p class="muted">${esc(x.seller)} - ${esc(x.created_at)}</p>
      ${x.reply ? `<div class="reply">Respuesta del vendedor: ${esc(x.reply)}</div>` : '<p class="muted">Esperando respuesta...</p>'}</article>`).join('')
      : empty('Sin solicitudes enviadas', 'Ve al Mercado y contacta a un emprendedor.');
    v.querySelectorAll('form[data-r]').forEach((f) => (f.onsubmit = async (e) => {
      e.preventDefault();
      try { await api(`/api/requests/${f.dataset.r}/reply`, 'POST', { message: f.querySelector('input').value }); toast('Respuesta enviada. El comprador fue avisado.', 'ok'); viewRequests(v); }
      catch (er) { toast(er.message, 'err'); }
    }));
  } catch (e) { toast(e.message, 'err'); }
}

/* =====================================================================
   NEGOCIO: datos y utilidades
   ===================================================================== */
const LEGACY_KEY = 'impulz-gestion-m2'; // clave de la versión anterior (datos guardados solo en el navegador)
const CALC_KEY = 'impulz-calc';
const num = (v) => parseFloat(v) || 0;
const money = (n) => 'S/ ' + (Number(n) || 0).toFixed(2);
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fdate = (s) => new Date(s + 'T00:00:00').toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento: no se recuerda */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* nada que borrar */ } }
};

let db = { sales: [], expenses: [], inv: [], moves: [] };
let bizLoaded = false, editInv = null, busy = false;

async function loadBiz() {
  const d = await api('/api/biz/state');
  db = d.state; INV_CATS = d.invCats; EXP_CATS = d.expCats; bizLoaded = true;
  $('#icat').innerHTML = INV_CATS.map((c) => `<option>${esc(c)}</option>`).join('');
  $('#ecat').innerHTML = EXP_CATS.map((c) => `<option>${esc(c)}</option>`).join('');
}
// Envía un cambio al servidor y redibuja con el estado que devuelve. Evita dobles envíos.
async function mutate(method, url, body, okMsg) {
  if (busy) return null;
  busy = true;
  try {
    const d = await api(url, method, body);
    if (d.state) db = d.state;
    renderBiz();
    if (okMsg) toast(okMsg, 'ok');
    return d;
  } catch (e) { warn(e.message); return null; }
  finally { busy = false; }
}

const lowItems = () => db.inv.filter((p) => p.qty <= p.min);

/* ---------- Inventario ---------- */
$('#inv-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('#in').value.trim();
  if (!name) return warn('Falta el nombre del producto');
  const d = { name, cat: $('#icat').value, min: Math.max(0, Math.floor(num($('#im').value))), cost: Math.max(0, num($('#ic').value)), price: Math.max(0, num($('#ip').value)) };
  const r = editInv
    ? await mutate('PUT', '/api/biz/inv/' + editInv, d, 'Producto actualizado')
    : await mutate('POST', '/api/biz/inv', { ...d, qty: Math.max(0, Math.floor(num($('#iq').value))) }, 'Producto agregado');
  if (r) resetInvForm();
});
function resetInvForm() {
  editInv = null; $('#inv-form').reset(); $('#im').value = 3; $('#iq').value = 0; $('#iq').disabled = false;
  $('#iform-title').textContent = 'Nuevo producto'; $('#isave').textContent = 'Agregar producto'; $('#icancel').hidden = true;
}
$('#icancel').addEventListener('click', resetInvForm);

$('#mov-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const p = db.inv.find((x) => x.id === +$('#mp').value);
  if (!p) return warn('Primero agrega un producto al inventario');
  const t = $('#mt').value, q = Math.floor(num($('#mq').value));
  if (q < 0 || (t !== 'ajuste' && q < 1)) return warn('Ingresa una cantidad válida');
  if (t === 'salida' && q > p.qty) return warn('Solo hay ' + p.qty + ' unidades registradas');
  const r = await mutate('POST', `/api/biz/inv/${p.id}/move`, { type: t, qty: q, note: $('#mn').value.trim() }, 'Movimiento registrado');
  if (r) $('#mn').value = '';
});

$('#inv').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const ed = b.dataset.edit, del = b.dataset.del;
  if (ed) {
    const p = db.inv.find((x) => x.id === +ed); if (!p) return;
    editInv = p.id;
    $('#in').value = p.name; $('#icat').value = p.cat || 'Otros'; $('#iq').value = p.qty; $('#iq').disabled = true; $('#im').value = p.min; $('#ic').value = p.cost; $('#ip').value = p.price;
    $('#iform-title').textContent = 'Editar producto'; $('#isave').textContent = 'Guardar cambios'; $('#icancel').hidden = false;
    $('#inv-form').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('#in').focus();
  }
  if (del && confirm('¿Eliminar este producto del inventario? Sus ventas y movimientos pasados se conservan.')) {
    if (editInv === +del) resetInvForm(); // si se estaba editando, se limpia el formulario
    mutate('DELETE', '/api/biz/inv/' + del, null, 'Producto eliminado');
  }
});

function renderInv() {
  const low = lowItems();
  $('#inv-alerts').innerHTML = low.length ? `<div class="alert" role="alert"><strong>Stock bajo:</strong> ${low.map((p) => `${esc(p.name)} (${p.qty})`).join(', ')}</div>` : '';
  const val = db.inv.reduce((t, p) => t + p.qty * p.cost, 0);
  $('#inv-sum').textContent = db.inv.length ? `${db.inv.length} producto(s) · dinero invertido en stock: ${money(val)}` : '';
  $('#inv').innerHTML = db.inv.length ? db.inv.map((p) => `
    <div class="item ${p.qty <= p.min ? 'low' : ''}">
      <div><strong>${esc(p.name)}</strong> ${p.qty <= p.min ? `<span class="badge low">${p.qty === 0 ? 'Agotado' : 'Pocas unidades'}</span>` : ''}<br>
        <span class="mut">${esc(p.cat || 'Sin categoría')} · ${p.qty} en stock · costo ${money(p.cost)} · venta ${money(p.price)}</span></div>
      <div class="row"><button class="btn alt sm" data-edit="${p.id}" aria-label="Editar ${esc(p.name)}">Editar</button><button class="btn alt sm dng" data-del="${p.id}" aria-label="Eliminar ${esc(p.name)}">Eliminar</button></div>
    </div>`).join('') : `<div class="empty">Aún no tienes productos. Agrega el primero con el formulario.</div>`;
  const cur = $('#mp').value; // conserva el producto elegido al redibujar
  $('#mp').innerHTML = db.inv.map((p) => `<option value="${p.id}">${esc(p.name)} (${p.qty})</option>`).join('') || `<option value="">Sin productos</option>`;
  if ([...$('#mp').options].some((o) => o.value === cur)) $('#mp').value = cur;
}

/* ---------- Ventas ---------- */
function fillSaleSelect() {
  const cur = $('#sp').options.length ? $('#sp').value : null; // primera vez: se elige el primer producto, no "Otro"
  $('#sp').innerHTML = db.inv.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('') + `<option value="">Otro producto (escribir)</option>`;
  if (cur !== null && [...$('#sp').options].some((o) => o.value === cur)) $('#sp').value = cur;
  syncSale();
}
function syncSale() {
  $('#sfree').hidden = $('#sp').value !== '';
  const p = db.inv.find((x) => x.id === +$('#sp').value);
  if (p && $('#spr').value === '') $('#spr').value = p.price || '';
  saleTotal();
}
function saleTotal() { $('#stotal').textContent = money(num($('#sq').value) * num($('#spr').value)); }
$('#sp').addEventListener('change', () => {
  const p = db.inv.find((x) => x.id === +$('#sp').value);
  $('#spr').value = p ? p.price || '' : '';
  syncSale();
});
['sq', 'spr'].forEach((id) => $('#' + id).addEventListener('input', saleTotal));

$('#sale-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const qty = Math.floor(num($('#sq').value)), price = num($('#spr').value), date = $('#sd').value;
  const p = db.inv.find((x) => x.id === +$('#sp').value);
  const name = p ? p.name : $('#sn').value.trim();
  if (!date) return warn('Elige la fecha');
  if (!name) return warn('Escribe el nombre del producto');
  if (qty < 1) return warn('La cantidad debe ser al menos 1');
  if ($('#spr').value === '' || price < 0) return warn('Ingresa el precio unitario (0 o más)');
  if (p && qty > p.qty) return warn('Solo hay ' + p.qty + ' unidades de ' + p.name);
  const r = await mutate('POST', '/api/biz/sales', { date, inv_id: p ? p.id : null, name, qty, price });
  if (r) {
    $('#sq').value = 1; $('#sn').value = ''; saleTotal();
    const left = p && db.inv.find((x) => x.id === p.id);
    toast('Venta registrada' + (left && left.qty <= left.min ? '. Quedan pocas unidades' : ''), 'ok');
  }
});
$('#sales').addEventListener('click', (e) => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  const s = db.sales.find((x) => x.id === +b.dataset.del); if (!s) return;
  if (confirm('¿Eliminar esta venta?' + (s.inv && db.inv.some((p) => p.id === s.inv) ? ' Las unidades vuelven al stock.' : ''))) mutate('DELETE', '/api/biz/sales/' + s.id, null, 'Venta eliminada');
});
function renderSales() {
  const a = [...db.sales].sort((x, y) => y.date.localeCompare(x.date) || y.ts - x.ts);
  $('#sales-sum').textContent = a.length ? `${a.length} venta(s) · total vendido: ${money(a.reduce((t, s) => t + s.total, 0))}` : '';
  $('#sales').innerHTML = a.length ? a.slice(0, 100).map((s) => `
    <div class="item"><div><strong>${s.qty} × ${esc(s.name)}</strong><br><span class="mut">${fdate(s.date)} · ${money(s.price)} c/u</span></div>
    <div class="row"><span class="pos">${money(s.total)}</span><button class="btn alt sm dng" data-del="${s.id}" aria-label="Eliminar venta de ${esc(s.name)}">Eliminar</button></div></div>`).join('') + (a.length > 100 ? `<p class="mut">Se muestran las 100 más recientes. El historial completo está en Historial.</p>` : '')
    : `<div class="empty">Todavía no registraste ventas.</div>`;
}

/* ---------- Gastos ---------- */
$('#exp-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const amount = num($('#ea').value), concept = $('#ec').value.trim(), date = $('#ed').value;
  if (!date) return warn('Elige la fecha');
  if (!concept) return warn('Escribe el concepto del gasto');
  if (!(amount > 0)) return warn('Ingresa un monto mayor a 0');
  const r = await mutate('POST', '/api/biz/expenses', { date, concept, cat: $('#ecat').value, amount }, 'Gasto registrado');
  if (r) { $('#ec').value = ''; $('#ea').value = ''; }
});
$('#exps').addEventListener('click', (e) => {
  const b = e.target.closest('[data-del]');
  if (b && confirm('¿Eliminar este gasto?')) mutate('DELETE', '/api/biz/expenses/' + b.dataset.del, null, 'Gasto eliminado');
});
function renderExps() {
  const a = [...db.expenses].sort((x, y) => y.date.localeCompare(x.date) || y.ts - x.ts);
  $('#exps-sum').textContent = a.length ? `${a.length} gasto(s) · total: ${money(a.reduce((t, x) => t + x.amount, 0))}` : '';
  $('#exps').innerHTML = a.length ? a.slice(0, 100).map((x) => `
    <div class="item"><div><strong>${esc(x.concept)}</strong><br><span class="mut">${fdate(x.date)} · ${esc(x.cat)}</span></div>
    <div class="row"><span class="neg">${money(x.amount)}</span><button class="btn alt sm dng" data-del="${x.id}" aria-label="Eliminar gasto ${esc(x.concept)}">Eliminar</button></div></div>`).join('') + (a.length > 100 ? `<p class="mut">Se muestran los 100 más recientes. El historial completo está en Historial.</p>` : '')
    : `<div class="empty">Todavía no registraste gastos.</div>`;
}

/* =====================================================================
   PANEL: gráficos SVG sin librerías
   ===================================================================== */
const FIXED = ['Alquiler', 'Servicios', 'Sueldos'];
const LOW_MARGIN = 15;
const DASH_KEY = 'impulz-periodo';
const dash = (() => { // el periodo elegido se recuerda en este navegador
  const d = { range: '30', gran: 'auto', from: '', to: '' };
  try { const r = JSON.parse(store.get(DASH_KEY)); if (r) { if (['7', '30', '90', '180', '365', 'all', 'custom'].includes(r.range)) d.range = r.range; if (['auto', 'day', 'week', 'month'].includes(r.gran)) d.gran = r.gran; d.from = String(r.from || ''); d.to = String(r.to || ''); } } catch (e) { /* sin preferencia guardada */ }
  return d;
})();
const saveDash = () => store.set(DASH_KEY, JSON.stringify(dash));
const PAL = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)'];
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const weekStart = (s) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); };
const monthsBack = (n) => { const o = []; for (let i = n - 1; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); o.push({ k: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, l: d.toLocaleDateString('es-PE', { month: 'short' }) }); } return o; };
const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const compact = (v) => (v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'k' : String(Math.round(v * 10) / 10));
const nice = (max) => { if (max <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(max))), f = max / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const sum = (a) => a.reduce((t, v) => t + v, 0);
const pct = (v) => Math.round(v * 100) + '%';

function frame(W, H, max) {
  const ml = 44, mr = 12, mt = 12, mb = 28, pw = W - ml - mr, ph = H - mt - mb;
  const Y = (v) => mt + ph - v / max * ph;
  const grid = [0, .5, 1].map((f) => `<line x1="${ml}" x2="${W - mr}" y1="${Y(max * f)}" y2="${Y(max * f)}"/><text x="${ml - 6}" y="${Y(max * f) + 4}" text-anchor="end">${compact(max * f)}</text>`).join('');
  return { ml, mt, pw, ph, Y, grid };
}
const curve = (P, yMin, yMax) => {
  if (P.length < 3) return 'M' + P.map((p) => p.join(',')).join(' L');
  const cl = (y) => Math.min(yMax, Math.max(yMin, y));
  let d = `M${P[0][0]},${P[0][1]}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${cl(p1[1] + (p2[1] - p0[1]) / 6)} ${p2[0] - (p3[0] - p1[0]) / 6},${cl(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]},${p2[1]}`;
  }
  return d;
};
const grad = (c) => ({ 'var(--c1)': 'url(#gc1)', 'var(--c2)': 'url(#gc2)', 'var(--c3)': 'url(#gc3)' }[c] || c);
function lineChart({ labels, series, fmt = money, W = 560, H = 240, label = 'Gráfico de líneas' }) {
  const n = labels.length, max = nice(Math.max(1, ...series.flatMap((s) => s.vals)));
  const f = frame(W, H, max), X = (i) => f.ml + (n > 1 ? i * f.pw / (n - 1) : f.pw / 2), step = Math.ceil(n / 7);
  let g = f.grid + labels.map((l, i) => (i % step === 0 ? `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>` : '')).join('');
  series.forEach((s) => {
    const P = s.vals.map((v, i) => [X(i), f.Y(v)]), d = curve(P, f.Y(max), f.Y(0));
    if (s.area) g += `<path d="${d} L${X(n - 1)},${f.Y(0)} L${X(0)},${f.Y(0)} Z" style="fill:${s.color};opacity:.16"/>`;
    g += `<path d="${d}" fill="none" stroke-width="2.5" stroke-linecap="round" style="stroke:${s.color}"/>`;
    s.vals.forEach((v, i) => {
      const fl = s.flags && s.flags[i], pk = s.peak === i, plain = !fl && !pk, hid = n > 14 && plain;
      g += `<circle cx="${X(i)}" cy="${f.Y(v)}" r="${hid ? 6 : fl || pk ? 5.5 : 3.5}" style="fill:${hid ? 'transparent' : fl ? 'var(--red)' : pk ? 'var(--c2)' : s.color}"><title>${esc(labels[i] + ' · ' + s.name + ': ' + fmt(v) + (fl ? ' — ' + fl : pk ? ' — tu mejor periodo' : ''))}</title></circle>`;
    });
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(label)}">${g}</svg>`;
}
function hBars(items, fmt, label = 'Ranking') {
  const W = 560, rh = 30, ml = 120, mr = 64, H = items.length * rh + 8, max = Math.max(1, ...items.map((i) => i.v));
  const g = items.map((it, i) => {
    const y = 4 + i * rh, w = Math.max(2, (W - ml - mr) * it.v / max);
    return `<text x="${ml - 8}" y="${y + 19}" text-anchor="end">${esc(short(it.label, 16))}</text><rect x="${ml}" y="${y + 4}" width="${w}" height="20" rx="3" style="fill:${it.red ? 'var(--red)' : 'url(#gh)'}"><title>${esc(it.tip)}</title></rect><text x="${ml + w + 6}" y="${y + 19}">${fmt(it.v)}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(label)}">${g}</svg>`;
}
function columns({ cats, stacked = false, connect = false, W0 = 560, H = 250, label = 'Gráfico de columnas' }) {
  const n = cats.length, W = Math.max(W0, n * 58 + 60);
  const tot = (c) => (stacked ? sum(c.bars.map((b) => b.v)) : Math.max(0, ...c.bars.map((b) => b.v)));
  const max = nice(Math.max(1, ...cats.map((c) => Math.max(tot(c), c.mark ? c.mark.v : 0))));
  const f = frame(W, H, max), slot = f.pw / n; let g = f.grid; const pts = [];
  cats.forEach((c, i) => {
    const cx = f.ml + slot * i + slot / 2, k = c.bars.length, bw = stacked ? Math.min(40, slot * .6) : Math.min(30, slot * .8 / k);
    let acc = 0;
    c.bars.forEach((b, j) => {
      const x = stacked ? cx - bw / 2 : cx - bw * k / 2 + j * bw, y = stacked ? f.Y(acc + b.v) : f.Y(b.v); acc += b.v;
      g += `<rect x="${x}" y="${y}" width="${bw - (stacked ? 0 : 2)}" height="${Math.max(0, b.v / max * f.ph)}" rx="2" style="fill:${b.red ? 'var(--red)' : grad(b.color)}"><title>${esc(b.tip)}</title></rect>`;
    });
    if (c.mark) { const y = f.Y(c.mark.v), half = slot * .42; g += `<line class="mk" x1="${cx - half}" x2="${cx + half}" y1="${y}" y2="${y}"><title>${esc(c.mark.tip)}</title></line>`; pts.push(`${cx},${y}`); }
    g += `<text x="${cx}" y="${H - 10}" text-anchor="middle">${esc(short(c.label, 9))}<title>${esc(c.label)}</title></text>`;
  });
  if (connect && pts.length > 1) g += `<polyline class="mkl" points="${pts.join(' ')}"/>`;
  return `<div class="scroll"><svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:${W > W0 ? W : 0}px" role="img" aria-label="${esc(label)}">${g}</svg></div>`;
}
function donut(items, label = 'Gráfico circular') {
  const tot = sum(items.map((i) => i.v)); let acc = 0, g = '';
  const arc = (r, sw, color, a, b, tip) => { const C = 2 * Math.PI * r; return `<circle cx="90" cy="90" r="${r}" fill="none" stroke-width="${sw}" stroke-dasharray="${C * (b - a)} ${C}" stroke-dashoffset="${-C * a}" transform="rotate(-90 90 90)" style="stroke:${color}"><title>${esc(tip)}</title></circle>`; };
  items.forEach((i) => { const a = acc / tot, b = (acc + i.v) / tot; acc += i.v; g += arc(60, 28, i.color, a, b, i.tip); if (i.red) g += arc(79, 4, 'var(--red)', a, b, i.tip); });
  const lg = items.map((i) => `<li class="${i.red ? 'bad' : ''}" title="${esc(i.tip)}"><span class="dot" style="background:${i.color}"></span>${esc(i.label)} <b>${pct(i.v / tot)}</b> <span class="mut">${money(i.v)}</span></li>`).join('');
  return `<div class="donut"><svg viewBox="0 0 180 180" width="190" role="img" aria-label="${esc(label)}">${g}</svg><ul class="lg">${lg}</ul></div>`;
}
function bubble({ pts, xline, yline }) {
  const W = 560, H = 310, ml = 46, mr = 16, mt = 16, mb = 34, pw = W - ml - mr, ph = H - mt - mb;
  const xmax = nice(Math.max(1, xline * 1.6, ...pts.map((p) => p.x))), ys = pts.map((p) => p.y);
  const ymin = Math.min(0, Math.floor(Math.min(...ys) / 10) * 10), ymax = Math.max(60, Math.ceil(Math.max(...ys) / 10) * 10);
  const X = (v) => ml + v / xmax * pw, Y = (v) => mt + ph - (v - ymin) / (ymax - ymin) * ph, maxS = Math.max(1, ...pts.map((p) => p.size));
  let g = [ymin, (ymin + ymax) / 2, ymax].map((v) => `<line x1="${ml}" x2="${W - mr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${ml - 6}" y="${Y(v) + 4}" text-anchor="end">${Math.round(v)}%</text>`).join('');
  g += [0, .5, 1].map((f) => `<text x="${X(xmax * f)}" y="${H - 16}" text-anchor="middle">${compact(xmax * f)}</text>`).join('');
  g += `<text x="${ml + pw / 2}" y="${H - 3}" text-anchor="middle">Unidades vendidas</text>`;
  g += `<line class="qd" x1="${X(xline)}" x2="${X(xline)}" y1="${mt}" y2="${mt + ph}"/><line class="qd" x1="${ml}" x2="${W - mr}" y1="${Y(yline)}" y2="${Y(yline)}"/>`;
  g += `<text x="${W - mr - 4}" y="${mt + 12}" text-anchor="end">Estrellas</text><text x="${ml + 4}" y="${mt + 12}">Margen alto, poco volumen</text><text x="${W - mr - 4}" y="${mt + ph - 6}" text-anchor="end">Mucho volumen, poco margen</text><text x="${ml + 4}" y="${mt + ph - 6}">Revisar</text>`;
  pts.forEach((p) => {
    const r = 7 + 13 * Math.sqrt(p.size / maxS), c = p.red ? 'var(--red)' : 'var(--c1)', right = X(p.x) + r + 70 < W;
    g += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${r}" style="fill:${c};fill-opacity:.7;stroke:${c}"><title>${esc(p.tip)}</title></circle><text x="${right ? X(p.x) + r + 3 : X(p.x) - r - 3}" y="${Y(p.y) + 4}" text-anchor="${right ? 'start' : 'end'}">${esc(short(p.name, 12))}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Margen contra volumen de venta por producto">${g}</svg>`;
}
const leg = (a) => `<div class="legend">${a.map(([c, l]) => `<span class="dot" style="background:${c}"></span>${l}`).join(' ')}</div>`;
const emptyMsg = (m) => `<div class="empty">${m}</div>`;
const card = (title, how, body, al, { extra = '', cap = '', wide = false, mini = null, xl = null } = {}) => ({ title, how, body, al, extra, cap, wide, mini, xl });
const badge = (al) => (al.length ? `<span class="flag" tabindex="0" data-tip="${esc(al.join('\n'))}" aria-label="${al.length} alerta(s): ${esc(al.join(' '))}">${ic('warn')} ${al.length}</span>` : `<span class="okb" tabindex="0" data-tip="Sin problemas detectados" aria-label="Sin problemas detectados">${ic('check')}</span>`);
const xlBtn = (c) => (c.xl && c.id ? `<button type="button" class="btn alt sm xlbtn" data-xl="${c.id}" title="Descargar este gráfico y sus datos en Excel" aria-label="Descargar ${esc(c.title)} en Excel">${ic('download')} Excel</button>` : '');
const full = (c) => `<article class="card card2 ${c.wide ? 'wide' : ''}"><header><h3>${c.title}</h3><span class="hdr-r">${xlBtn(c)}${badge(c.al)}</span></header><p class="how">${c.how}</p>${c.extra}${c.body}${c.cap ? `<p class="cap">${c.cap}</p>` : ''}</article>`;
const miniCard = (c, sec, span) => `<article class="card card2 ov s${span}" data-go="${sec}" tabindex="0" role="link" aria-label="Ver detalle: ${esc(c.title)}"><header><h3>${c.title}</h3>${badge(c.al)}</header>${c.mini || c.body}<p class="go">Ver detalle ›</p></article>`;

/* --- Periodo y agrupación: controlan todos los gráficos del panel --- */
function period() {
  const t = today(), isD = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  let a, b = t;
  if (dash.range === 'custom' && isD(dash.from) && isD(dash.to)) { a = dash.from; b = dash.to; if (a > b) [a, b] = [b, a]; }
  else if (dash.range === 'all') { const ds = [...db.sales, ...db.expenses, ...db.moves].map((x) => x.date).sort(); a = ds[0] || addDays(t, -29); }
  else a = addDays(t, -((+dash.range || 30) - 1));
  if (a > b) a = b;
  const days = Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5) + 1;
  return { from: a, to: b, days };
}
function granOf(p, min) {
  let g = dash.gran === 'auto' ? (p.days <= 45 ? 'day' : p.days <= 210 ? 'week' : 'month') : dash.gran;
  if (g === 'day' && p.days > 400) g = 'week';
  if (min === 'week' && g === 'day') g = 'week';
  return g;
}
const GNAME = { day: 'días', week: 'semanas', month: 'meses' };
function buckets(p, g) {
  const keys = [], labels = [], yrs = p.from.slice(0, 4) !== p.to.slice(0, 4);
  const lab = (d) => d.slice(8) + '/' + d.slice(5, 7) + (yrs ? '/' + d.slice(2, 4) : '');
  if (g === 'day') for (let d = p.from; d <= p.to; d = addDays(d, 1)) { keys.push(d); labels.push(lab(d)); }
  else if (g === 'week') for (let d = weekStart(p.from); d <= p.to; d = addDays(d, 7)) { keys.push(d); labels.push('sem ' + lab(d)); }
  else {
    let y = +p.from.slice(0, 4), m = +p.from.slice(5, 7); const end = p.to.slice(0, 7);
    for (;;) {
      const k = `${y}-${pad(m)}`; if (k > end) break;
      keys.push(k); labels.push(new Date(y, m - 1, 1).toLocaleDateString('es-PE', { month: 'short' }).replace('.', '') + (yrs ? ' ' + String(y).slice(2) : ''));
      if (++m > 12) { m = 1; y++; }
    }
  }
  const ix = new Map(keys.map((k, i) => [k, i])), keyOf = (d) => (g === 'day' ? d : g === 'week' ? weekStart(d) : d.slice(0, 7));
  const at = (d) => { const i = ix.get(keyOf(d)); return i === undefined ? -1 : i; };
  return { keys, labels, g, at, head: { t: g === 'week' ? 'Semana (inicio)' : g === 'month' ? 'Mes' : 'Día', f: g === 'month' ? 'text' : 'date' } };
}
const inRange = (p) => (d) => d >= p.from && d <= p.to;

/* --- 1. Ventas --- */
function secVentas(p) {
  const t = today(), g = granOf(p), B = buckets(p, g), ok = inRange(p), S = db.sales.filter((s) => ok(s.date));
  const vals = B.keys.map(() => 0), units = B.keys.map(() => 0), cnt = B.keys.map(() => 0);
  S.forEach((s) => { const i = B.at(s.date); if (i >= 0) { vals[i] += s.total; units[i] += s.qty; cnt[i]++; } });
  const nz = vals.filter((v) => v > 0), avg = nz.length ? sum(nz) / nz.length : 0, last = vals.length - 1, open = p.to >= t;
  const flags = vals.map((v, i) => (nz.length >= 3 && (i < last || !open) && v < .4 * avg && (g !== 'day' || v > 0) ? `Periodo flojo: ${money(v)}, menos del 40% de tu promedio (${money(avg)}).` : null));
  const peak = nz.length >= 3 ? vals.indexOf(Math.max(...vals)) : null;
  const rng = (a, b) => sum(db.sales.filter((s) => s.date >= a && s.date <= b).map((s) => s.total));
  const l7 = rng(addDays(t, -6), t), p7 = rng(addDays(t, -13), addDays(t, -7)), al = [];
  if (p7 > 0 && l7 < p7 * .75) al.push(`Últimos 7 días: ${money(l7)} frente a ${money(p7)} de la semana anterior (−${Math.round((1 - l7 / p7) * 100)}%).`);
  const nf = flags.filter(Boolean).length; if (nf) al.push(`${nf} periodo(s) flojo(s) marcados en rojo en el gráfico.`);
  const c1 = card('Tendencia de ventas', 'Cuánto dinero entró en cada día, semana o mes. Sirve para ver tus picos de venta y tus días flojos. Punto grande resaltado: tu mejor periodo. Punto rojo: un periodo muy por debajo de tu promedio.',
    S.length ? lineChart({ labels: B.labels, series: [{ name: 'Ingresos', color: 'var(--c1)', vals, flags, peak, area: true }], label: 'Tendencia de ingresos por ventas' }) : emptyMsg(db.sales.length ? 'No hay ventas en este periodo. Prueba con un periodo más amplio.' : 'Registra ventas para ver la tendencia.'),
    al, { cap: S.length ? `En el periodo: ${money(sum(vals))} en ${S.length} venta(s). Promedio por periodo con ventas: ${money(avg)}.${open ? ' El periodo en curso no se marca como flojo porque aún no termina.' : ''}` : '', wide: true,
      xl: { name: 'Tendencia de ventas', head: [B.head, { t: 'Ingresos', f: 'money' }, { t: 'Unidades', f: 'int' }, { t: 'N.º de ventas', f: 'int' }], rows: B.keys.map((k, i) => [k, vals[i], units[i], cnt[i]]), chart: { type: 'line', title: 'Ingresos por ventas', cat: 0, ser: [1] } } });

  const byM = {}, byU = {}; S.forEach((s) => { byM[s.name] = (byM[s.name] || 0) + s.total; byU[s.name] = (byU[s.name] || 0) + s.qty; });
  const allM = Object.entries(byM).sort((a, b) => b[1] - a[1]), topM = allM.slice(0, 6), topU = Object.entries(byU).sort((a, b) => b[1] - a[1]).slice(0, 6), totM = sum(Object.values(byM)), al2 = [];
  const itM = topM.map(([n, v], i) => { const sh = totM ? v / totM : 0, red = i === 0 && Object.keys(byM).length >= 3 && sh > .5; if (red) al2.push(`${n} aporta el ${pct(sh)} de tus ingresos: dependes demasiado de un solo producto.`); return { label: n, v, red, tip: `${n}: ${money(v)} (${pct(sh)} de tus ventas)` + (red ? ' — dependes demasiado de este producto' : '') }; });
  const itU = topU.map(([n, v]) => ({ label: n, v, tip: `${n}: ${v} unidades vendidas` }));
  const c2 = card('Top productos', 'Ranking de lo que más vendes, en dinero (izquierda) y en unidades (derecha). Te dice qué productos sostienen tu negocio. Barra roja: un producto concentra más de la mitad de tus ingresos.',
    topM.length ? `<div class="pair"><div><h4>Por dinero</h4>${hBars(itM, money, 'Top productos por dinero')}</div><div><h4>Por unidades</h4>${hBars(itU, (v) => v + ' u.', 'Top productos por unidades')}</div></div>` : emptyMsg('No hay ventas en este periodo.'), al2,
    { wide: true, mini: topM.length ? hBars(itM, money, 'Top productos por dinero') : null,
      xl: { name: 'Top productos', head: [{ t: 'Producto' }, { t: 'Ingresos', f: 'money' }, { t: 'Unidades', f: 'int' }, { t: '% de ingresos', f: 'pct' }], rows: allM.slice(0, 20).map(([n, v]) => [n, v, byU[n], totM ? v / totM : 0]), chart: { type: 'bar', title: 'Productos que más ingresan', cat: 0, ser: [1] } } });
  return { intro: 'Mide cuánto y qué tan rápido salen tus productos.', cards: [c1, c2], n: al.length + al2.length };
}

/* --- 2. Gastos --- */
function secGastos(p) {
  const g = granOf(p, 'week'), B = buckets(p, g), ok = inRange(p), n = B.keys.length, last = n - 1, t = today();
  const fx = B.keys.map(() => 0), vr = B.keys.map(() => 0), inc = B.keys.map(() => 0), prov = B.keys.map(() => 0);
  const E = db.expenses.filter((x) => ok(x.date));
  E.forEach((x) => { const i = B.at(x.date); if (i < 0) return; (FIXED.includes(x.cat) ? fx : vr)[i] += x.amount; if (x.cat === 'Materiales') prov[i] += x.amount; });
  db.sales.filter((s) => ok(s.date)).forEach((s) => { const i = B.at(s.date); if (i >= 0) inc[i] += s.total; });
  const vnz = vr.filter((v) => v > 0), avgV = vnz.length ? sum(vnz) / vnz.length : 0, al = [], L = B.labels;
  const spike = vr.map((v, i) => (vnz.length >= 3 && v > 1.5 * avgV ? `Gasto variable extraordinario en ${L[i]}: ${money(v)} frente a un promedio de ${money(avgV)}.` : null));
  spike.forEach((s) => s && al.push(s));
  B.keys.forEach((k, i) => { const tot = fx[i] + vr[i]; if (g === 'month' && inc[i] > 0 && tot > inc[i]) al.push(`En ${L[i]} gastaste ${money(tot)} y vendiste ${money(inc[i])}.`); });
  const cats = B.keys.map((k, i) => ({ label: L[i], bars: [{ v: fx[i], color: 'var(--c3)', tip: `${L[i]} · Fijos: ${money(fx[i])} (alquiler, servicios, sueldos)` }, { v: vr[i], color: 'var(--c2)', red: !!spike[i], tip: `${L[i]} · Variables: ${money(vr[i])}` + (spike[i] ? ' — ' + spike[i] : '') }] }));
  const has = E.length > 0, tf = sum(fx), tv = sum(vr);
  const c1 = card('Gastos fijos vs. variables', `Cada columna es ${g === 'month' ? 'un mes' : 'una semana'}. Los gastos fijos (alquiler, servicios, sueldos) se repiten; los variables (materiales, transporte, marketing, otros) cambian. Columna roja: gastos variables extraordinarios.`,
    has ? columns({ cats, stacked: true, label: 'Gastos fijos y variables por periodo' }) : emptyMsg(db.expenses.length ? 'No hay gastos en este periodo. Prueba con un periodo más amplio.' : 'Registra gastos para ver este gráfico.'), al,
    { extra: leg([['var(--c3)', 'Fijos'], ['var(--c2)', 'Variables'], ['var(--red)', 'Atención']]), cap: has ? `En el periodo — Fijos: ${money(tf)} · Variables: ${money(tv)} · Total: ${money(tf + tv)}.` : '', wide: true,
      xl: { name: 'Gastos fijos vs variables', head: [B.head, { t: 'Fijos', f: 'money' }, { t: 'Variables', f: 'money' }, { t: 'Total gastos', f: 'money' }, { t: 'Ingresos', f: 'money' }], rows: B.keys.map((k, i) => [k, fx[i], vr[i], fx[i] + vr[i], inc[i]]), chart: { type: 'stack', title: 'Gastos fijos y variables', cat: 0, ser: [1, 2] } } });

  const al2 = [], flags = prov.map((v, i) => (i === last && last > 0 && prov[last - 1] > 0 && v > 1.15 * prov[last - 1] && p.to >= t ? `Subió ${Math.round((v / prov[last - 1] - 1) * 100)}% frente al periodo anterior (${money(prov[last - 1])}).` : null));
  if (flags[last]) al2.push(`Tus compras a proveedores subieron: ${flags[last]}`);
  const c2 = card('Evolución del costo de proveedores', 'Dinero que gastas en cada periodo en mercadería e insumos (categoría Materiales). Si la línea sube sin que suban tus ventas, tus márgenes se achican. Punto rojo: subida fuerte frente al periodo anterior.',
    prov.some((v) => v > 0) ? lineChart({ labels: L, series: [{ name: 'Materiales', color: 'var(--c3)', vals: prov, flags }], label: 'Gasto en materiales por periodo' }) : emptyMsg('No hay gastos de categoría Materiales en este periodo.'), al2,
    { cap: prov.some((v) => v > 0) ? `Total en materiales durante el periodo: ${money(sum(prov))}.` : '',
      xl: { name: 'Costo de proveedores', head: [B.head, { t: 'Materiales', f: 'money' }], rows: B.keys.map((k, i) => [k, prov[i]]), chart: { type: 'line', title: 'Gasto en materiales', cat: 0, ser: [1] } } });
  return { intro: 'Controla el dinero que sale para operar tu negocio.', cards: [c1, c2], n: al.length + al2.length };
}

/* --- 3. Inventario (foto actual: no depende del periodo) --- */
function secInv() {
  const snap = 'Foto actual del inventario: no cambia con el periodo elegido. ';
  const cats = db.inv.map((p) => ({ label: p.name, bars: [{ v: p.qty, color: 'var(--c1)', red: p.qty <= p.min, tip: `${p.name}: ${p.qty} en stock, mínimo ${p.min}` + (p.qty <= p.min ? ' — repón stock de inmediato' : '') }], mark: { v: p.min, tip: `Stock mínimo de ${p.name}: ${p.min}` } }));
  const al = lowItems().map((p) => `${p.name}: ${p.qty === 0 ? 'agotado' : 'quedan ' + p.qty} (mínimo ${p.min}). Repón stock.`);
  const c1 = card('Stock actual vs. mínimo', 'Cada barra es un producto; la línea roja marca su stock mínimo. Si la barra llega a la línea o queda por debajo (barra roja), necesitas reponer de inmediato.',
    db.inv.length ? columns({ cats, connect: true, label: 'Stock actual contra stock mínimo por producto' }) : emptyMsg('Agrega productos en Inventario para ver este gráfico.'), al,
    { extra: leg([['var(--c1)', 'Stock actual'], ['var(--red)', 'Stock mínimo / bajo']]), cap: snap + (db.inv.length ? `${db.inv.length} producto(s) · ${al.length} por reponer.` : ''), wide: true,
      xl: { name: 'Stock vs minimo', snap: true, head: [{ t: 'Producto' }, { t: 'Stock actual', f: 'int' }, { t: 'Stock mínimo', f: 'int' }, { t: 'Estado' }], rows: db.inv.map((p) => [p.name, p.qty, p.min, p.qty === 0 ? 'Agotado' : p.qty <= p.min ? 'Reponer' : 'OK']), chart: { type: 'col', title: 'Stock actual contra mínimo', cat: 0, ser: [1, 2] } } });

  const by = {}; db.inv.forEach((p) => { const k = p.cat || 'Sin categoría'; by[k] = (by[k] || 0) + p.qty * p.cost; });
  const arr = Object.entries(by).filter((e) => e[1] > 0).sort((a, b) => b[1] - a[1]), tot = sum(arr.map((e) => e[1])), al2 = [];
  const items = arr.map(([k, v], i) => { const red = arr.length >= 2 && v / tot > .6; if (red) al2.push(`${pct(v / tot)} de tu dinero en stock está en ${k}: capital muy concentrado.`); return { label: k, v, color: PAL[i % PAL.length], red, tip: `${k}: ${money(v)} (${pct(v / tot)} del dinero invertido en stock)` + (red ? ' — capital muy concentrado en una categoría' : '') }; });
  const c2 = card('Valorización del inventario', 'Qué parte de tu dinero invertido en stock (cantidad × costo) está en cada categoría. Anillo rojo: más del 60% del capital está en una sola categoría.',
    items.length ? donut(items, 'Dinero invertido en stock por categoría') : emptyMsg('Agrega productos con cantidad y costo unitario para ver este gráfico.'), al2,
    { cap: snap + (items.length ? `Total invertido en stock: ${money(tot)}.` : ''),
      xl: { name: 'Valorizacion inventario', snap: true, head: [{ t: 'Categoría' }, { t: 'Dinero invertido', f: 'money' }, { t: '% del total', f: 'pct' }], rows: arr.map(([k, v]) => [k, v, tot ? v / tot : 0]), chart: { type: 'pie', title: 'Dinero invertido por categoría', cat: 0, ser: [1] } } });
  return { intro: 'Controla tus existencias y cuánto dinero tienes inmovilizado en mercadería.', cards: [c1, c2], n: al.length + al2.length };
}

/* --- 4. Costos y precios --- */
function secCostos(p) {
  const ok = inRange(p), S = db.sales.filter((s) => ok(s.date));
  const prods = db.inv.filter((q) => q.price > 0 && q.cost > 0).map((q) => {
    const ss = S.filter((s) => s.inv === q.id || (s.inv == null && s.name === q.name));
    return { p: q, units: sum(ss.map((s) => s.qty)), rev: sum(ss.map((s) => s.total)), m: (q.price - q.cost) / q.price * 100 };
  });
  const skipped = db.inv.length - prods.length, avgU = prods.length ? sum(prods.map((o) => o.units)) / prods.length : 0, al = [];
  const pts = prods.map((o) => {
    const red = o.m < LOW_MARGIN || (o.units > avgU && o.m < 30 && avgU > 0);
    const why = o.m < 0 ? 'Vendes por debajo del costo.' : o.m < LOW_MARGIN ? `Margen de solo ${o.m.toFixed(0)}%.` : 'Vendes mucho pero ganas poco.';
    if (red) al.push(`${o.p.name}: ${why}`);
    return { name: o.p.name, x: o.units, y: o.m, size: o.rev, red, tip: `${o.p.name}: margen ${o.m.toFixed(0)}%, ${o.units} u. vendidas, ingresos ${money(o.rev)}` + (red ? ' — ' + why : '') };
  });
  const c1 = card('Margen vs. volumen de venta', 'Cada burbuja es un producto (su tamaño es lo que ingresa). Arriba a la derecha están tus estrellas: ganas bien y se venden mucho. Abajo a la derecha, venden mucho pero dejan poco. Burbuja roja: margen bajo (menos de 15%) o mucho volumen con poco margen.',
    prods.length ? bubble({ pts, xline: avgU || 1, yline: 30 }) : emptyMsg('Agrega productos con costo y precio de venta en Inventario para ver este gráfico.'), al,
    { cap: prods.length ? `Ventas del periodo elegido. Líneas guía: promedio de ${avgU.toFixed(1)} u. vendidas y 30% de margen.${skipped ? ` ${skipped} producto(s) sin costo o precio no se muestran.` : ''}` : '', wide: true,
      xl: { name: 'Margen vs volumen', head: [{ t: 'Producto' }, { t: 'Margen (%)', f: 'dec' }, { t: 'Unidades vendidas', f: 'int' }, { t: 'Ingresos', f: 'money' }], rows: prods.map((o) => [o.p.name, o.m, o.units, o.rev]) } });

  const al2 = [], cats = prods.map((o) => {
    const red = o.m < LOW_MARGIN, why = o.m < 0 ? `Vendes por debajo del costo (pierdes ${money(o.p.cost - o.p.price)} por unidad).` : `Margen de solo ${o.m.toFixed(0)}%: el colchón es muy pequeño.`;
    if (red) al2.push(`${o.p.name}: ${why}`);
    return { label: o.p.name, bars: [{ v: o.p.cost, color: 'var(--c3)', tip: `${o.p.name} · Costo: ${money(o.p.cost)}` }, { v: o.p.price, color: 'var(--c1)', red, tip: `${o.p.name} · Precio: ${money(o.p.price)} (margen ${o.m.toFixed(0)}%)` + (red ? ' — ' + why : '') }] };
  });
  const c2 = card('Costo vs. precio de venta', 'Compara lo que te cuesta cada producto con el precio al que lo vendes. La diferencia es tu colchón de ganancia. Precio en rojo: margen menor a 15% o por debajo del costo.',
    cats.length ? columns({ cats, label: 'Costo contra precio de venta por producto' }) : emptyMsg('Agrega productos con costo y precio de venta en Inventario para ver este gráfico.'), al2,
    { extra: leg([['var(--c3)', 'Costo'], ['var(--c1)', 'Precio de venta'], ['var(--red)', 'Atención']]), cap: cats.length ? 'Costo y precio actuales de cada producto: no dependen del periodo.' : '', wide: true,
      xl: { name: 'Costo vs precio', snap: true, head: [{ t: 'Producto' }, { t: 'Costo', f: 'money' }, { t: 'Precio de venta', f: 'money' }, { t: 'Margen (%)', f: 'dec' }], rows: prods.map((o) => [o.p.name, o.p.cost, o.p.price, o.m]), chart: { type: 'col', title: 'Costo contra precio de venta', cat: 0, ser: [1, 2] } } });
  return { intro: 'Analiza tu estrategia de precios y qué tan rentable es cada producto.', cards: [c1, c2], n: al.length + al2.length };
}

/* --- 5. Historial (flujo de movimientos) --- */
function secHist(p) {
  const g = granOf(p), B = buckets(p, g), ok = inRange(p);
  const inn = B.keys.map(() => 0), out = B.keys.map(() => 0), mer = B.keys.map(() => 0);
  db.moves.filter((m) => ok(m.date)).forEach((m) => {
    const i = B.at(m.date); if (i < 0) return;
    if (m.type === 'entrada') inn[i] += m.qty;
    else if (m.type === 'salida') { out[i] += m.qty; if (!m.auto) mer[i] += m.qty; }
    else if (m.qty > 0) inn[i] += m.qty; else { out[i] += -m.qty; mer[i] += -m.qty; }
  });
  const tIn = sum(inn), tOut = sum(out), tMer = sum(mer), al = [], has = db.moves.some((m) => ok(m.date));
  if (tMer > 0 && tMer > .1 * tOut) al.push(`Salidas manuales o mermas: ${tMer} u., el ${pct(tMer / tOut)} de lo que salió. Revisa pérdidas o ventas sin registrar.`);
  const fl = mer.map((v) => (v > 0 && al.length ? `Salida manual o merma de ${v} u. en este periodo.` : null));
  const c1 = card('Flujo neto de movimientos', 'Unidades que entraron (compras, devoluciones, ajustes a favor) contra las que salieron (ventas, mermas) en el periodo. Te permite auditar la actividad de tu almacén por fecha. Punto rojo: salidas manuales o mermas.',
    has ? lineChart({ labels: B.labels, fmt: (v) => v + ' u.', series: [{ name: 'Entradas', color: 'var(--c1)', vals: inn, area: true }, { name: 'Salidas', color: 'var(--c2)', vals: out, flags: fl }], label: 'Entradas y salidas de inventario por periodo' }) : emptyMsg(db.moves.length ? 'No hay movimientos en este periodo.' : 'Registra movimientos de inventario o ventas para ver el flujo.'),
    al, { extra: leg([['var(--c1)', 'Entradas'], ['var(--c2)', 'Salidas'], ['var(--red)', 'Merma / salida manual']]), cap: has ? `En el periodo entraron ${tIn} u. y salieron ${tOut} u. (neto ${tIn - tOut >= 0 ? '+' : ''}${tIn - tOut}).` : '', wide: true,
      xl: { name: 'Flujo de movimientos', head: [B.head, { t: 'Entradas', f: 'int' }, { t: 'Salidas', f: 'int' }, { t: 'Mermas / salidas manuales', f: 'int' }], rows: B.keys.map((k, i) => [k, inn[i], out[i], mer[i]]), chart: { type: 'line', title: 'Entradas y salidas de inventario', cat: 0, ser: [1, 2] } } });
  return { intro: 'Resumen visual del kardex: todo lo que entra y sale de tu almacén.', cards: [c1], n: al.length };
}

/* --- Render del panel --- */
const OV = [['ventas', 0, 8], ['ventas', 1, 4], ['gastos', 0, 4], ['gastos', 1, 4], ['inventario', 1, 4], ['inventario', 0, 6], ['historial', 0, 6], ['costos', 0, 6], ['costos', 1, 6]];
const VIEW_OF = { ventas: 'ventas', gastos: 'gastos', inventario: 'inventario', costos: 'calc', historial: 'historial' };
function kpiHtml() {
  const M = monthsBack(2), cur = M[1].k, prv = M[0].k;
  const inc = (k) => sum(db.sales.filter((s) => s.date.slice(0, 7) === k).map((s) => s.total));
  const out = (k) => sum(db.expenses.filter((x) => x.date.slice(0, 7) === k).map((x) => x.amount));
  const i1 = inc(cur), i0 = inc(prv), e1 = out(cur), e0 = out(prv), low = lowItems().length;
  const dl = (a, b) => (b > 0 ? Math.round((a / b - 1) * 100) : null), de = dl(e1, e0), di = dl(i1, i0), prof = i1 - e1;
  const sign = (d) => (d > 0 ? '+' : '') + d + '%';
  return `<div class="card stat k-in" data-go="ventas" tabindex="0" role="link"><small>Ingresos del mes</small><b>${money(i1)}</b>${di === null ? '<small>Sin datos del mes anterior</small>' : `<em class="${di < 0 ? 'bad' : ''}">${sign(di)} frente al mes anterior</em>`}</div>
  <div class="card stat k-ben" data-go="gastos" tabindex="0" role="link"><small>Ganancia estimada del mes</small><b style="color:${prof < 0 ? 'var(--err)' : 'var(--leaf)'}">${money(prof)}</b><small>Ingresos menos gastos registrados</small></div>
  <div class="card stat k-gas" data-go="gastos" tabindex="0" role="link"><small>Gastos del mes</small><b>${money(e1)}</b>${de === null ? '<small>Sin datos del mes anterior</small>' : `<em class="${de > 0 ? 'bad' : ''}">${sign(de)} frente al mes anterior</em>`}</div>
  <div class="card stat k-low" data-go="inventario" tabindex="0" role="link"><small>Productos con stock bajo</small><b style="color:${low ? 'var(--err)' : 'var(--leaf)'}">${low || 'OK'}</b><small>${low ? 'Toca para ver qué reponer' : 'Todo en orden'}</small></div>`;
}
function heroPanel() {
  const first = !db.inv.length && !db.sales.length && !db.expenses.length;
  return `<section class="hero panelhero"><div><h2>Hola, ${esc(me.username)}</h2><p>${first ? 'Empieza agregando tus productos al inventario y registrando tu primera venta.' : 'Resumen de tu negocio. Toca cualquier gráfico para ver su detalle en su sección.'}</p>
    <div class="heroact"><button class="btn gold" data-go="ventas">Registrar venta</button><button class="btn alt" data-go="gastos">Registrar gasto</button><button class="btn alt" data-go="inventario">Ir al inventario</button></div></div>
    <img src="/logo-white.svg" alt="IMPULZ" width="150" height="60"></section>`;
}
/* --- Barra de periodo (aparece arriba del Panel y de cada sección con gráficos) --- */
const RANGES = [['7', '7 días'], ['30', '30 días'], ['90', '3 meses'], ['180', '6 meses'], ['365', '12 meses'], ['all', 'Todo'], ['custom', 'Personalizado']];
const GRANS = [['auto', 'Automático'], ['day', 'Por días'], ['week', 'Por semanas'], ['month', 'Por meses']];
function periodBar() {
  const p = period(), g = granOf(p), t = today(), custom = dash.range === 'custom';
  return `<div class="pbar" role="group" aria-label="Periodo de los gráficos">
    <div class="pbar-r"><span class="pbar-l">Periodo</span><div class="seg2" role="group" aria-label="Elegir periodo">${RANGES.map(([k, l]) => `<button type="button" data-range="${k}" aria-pressed="${dash.range === k}" class="${dash.range === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    ${custom ? `<div class="pbar-r"><label class="pdate">Desde<input type="date" data-pfrom value="${p.from}" max="${t}"></label><label class="pdate">Hasta<input type="date" data-pto value="${p.to}" max="${t}"></label></div>` : ''}
    <div class="pbar-r"><label class="pdate">Agrupar<select data-gransel aria-label="Agrupar gráficos">${GRANS.map(([k, l]) => `<option value="${k}"${dash.gran === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <button type="button" class="btn sm" data-xlall title="Descarga un libro de Excel con todos los gráficos y sus datos">${ic('download')} Exportar todo a Excel</button></div>
    <p class="pbar-s">Mostrando ${fdate(p.from)} – ${fdate(p.to)} (${p.days} día${p.days === 1 ? '' : 's'}) · agrupado por ${GNAME[g]}</p></div>`;
}
function setRange(k) {
  dash.range = k;
  if (k === 'custom' && !(dash.from && dash.to)) { dash.to = today(); dash.from = addDays(dash.to, -29); }
  saveDash(); renderPanel();
}

/* --- Exportar a Excel --- */
let lastAll = {};
const GNOTE = (p, g) => [`Periodo: ${p.from} a ${p.to} (${p.days} días) · agrupado por ${GNAME[g]}`, `Generado por IMPULZ el ${today()}`];
function sheetOf(c) {
  const p = period(), g = granOf(p);
  return { name: c.xl.name, title: c.title, notes: c.xl.snap ? [`Foto del inventario al ${today()} (no depende del periodo)`, `Generado por IMPULZ el ${today()}`] : GNOTE(p, g), head: c.xl.head, rows: c.xl.rows, chart: c.xl.chart };
}
const findCard = (id) => { const [k, i] = String(id).split(':'); return lastAll[k] && lastAll[k].cards[+i]; };
function xlDownload(name, sheets) {
  if (!window.XLSX_LITE) return warn('No se pudo cargar el exportador de Excel. Recarga la página.');
  try { window.XLSX_LITE.download(name, sheets); toast('Excel descargado', 'ok'); } catch (e) { warn(e.message || 'No se pudo crear el archivo de Excel'); }
}
function exportOne(id) {
  const c = findCard(id); if (!c || !c.xl) return;
  if (!c.xl.rows.length) return warn('Este gráfico no tiene datos en el periodo elegido');
  const slug = c.xl.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  xlDownload(`impulz-${slug}-${today()}.xlsx`, [sheetOf(c)]);
}
function exportAll() {
  const p = period(), g = granOf(p), ok = inRange(p), S = db.sales.filter((s) => ok(s.date)), E = db.expenses.filter((x) => ok(x.date)), M = db.moves.filter((m) => ok(m.date));
  const inc = sum(S.map((s) => s.total)), gas = sum(E.map((x) => x.amount));
  const sheets = [{
    name: 'Resumen', title: 'IMPULZ · Resumen del periodo', notes: GNOTE(p, g), head: [{ t: 'Concepto' }, { t: 'Monto (S/)', f: 'money' }, { t: 'Cantidad', f: 'int' }],
    rows: [['Ingresos por ventas', inc, S.length], ['Gastos registrados', gas, E.length], ['Ganancia estimada (ingresos − gastos)', inc - gas, null], ['Unidades vendidas', null, sum(S.map((s) => s.qty))], ['Productos en inventario', null, db.inv.length], ['Productos con stock bajo', null, lowItems().length]]
  }];
  Object.values(lastAll).forEach((s) => s.cards.forEach((c) => { if (c.xl && c.xl.rows.length) sheets.push(sheetOf(c)); }));
  if (S.length) sheets.push({ name: 'Ventas (detalle)', title: 'Ventas del periodo', notes: GNOTE(p, g).slice(0, 1), head: [{ t: 'Fecha', f: 'date' }, { t: 'Producto' }, { t: 'Cantidad', f: 'int' }, { t: 'Precio unitario', f: 'money' }, { t: 'Total', f: 'money' }], rows: [...S].sort((a, b) => a.date.localeCompare(b.date)).map((s) => [s.date, s.name, s.qty, s.price, s.total]) });
  if (E.length) sheets.push({ name: 'Gastos (detalle)', title: 'Gastos del periodo', notes: GNOTE(p, g).slice(0, 1), head: [{ t: 'Fecha', f: 'date' }, { t: 'Concepto' }, { t: 'Categoría' }, { t: 'Monto', f: 'money' }], rows: [...E].sort((a, b) => a.date.localeCompare(b.date)).map((x) => [x.date, x.concept, x.cat, x.amount]) });
  if (M.length) sheets.push({ name: 'Movimientos (detalle)', title: 'Movimientos de inventario del periodo', notes: GNOTE(p, g).slice(0, 1), head: [{ t: 'Fecha', f: 'date' }, { t: 'Producto' }, { t: 'Tipo' }, { t: 'Cantidad', f: 'int' }, { t: 'Nota' }], rows: [...M].sort((a, b) => a.date.localeCompare(b.date)).map((m) => [m.date, m.name, m.type, m.qty, m.note || '']) });
  xlDownload(`impulz-graficos-${p.from}_a_${p.to}.xlsx`, sheets);
}

function renderPanel() {
  const p = period();
  const all = { ventas: secVentas(p), gastos: secGastos(p), inventario: secInv(), costos: secCostos(p), historial: secHist(p) };
  Object.entries(all).forEach(([k, s]) => s.cards.forEach((c, i) => { c.id = k + ':' + i; }));
  lastAll = all;
  const bar = periodBar();
  $('#hero-panel').innerHTML = heroPanel() + bar;
  $('#kpis').innerHTML = kpiHtml();
  $('#ov').innerHTML = OV.map(([k, i, span]) => miniCard(all[k].cards[i], k, span)).join('');
  Object.entries(all).forEach(([k, s]) => {
    $('#d-' + k).innerHTML = `${bar}<p class="intro">${s.intro}</p><div class="cards">${s.cards.map(full).join('')}</div>`;
    counts[VIEW_OF[k]] = s.n;
  });
  applyCounts();
}
$('#biz').addEventListener('click', (e) => {
  const r = e.target.closest('[data-range]'); if (r) { setRange(r.dataset.range); return; }
  const x = e.target.closest('[data-xl]'); if (x) { exportOne(x.dataset.xl); return; }
  if (e.target.closest('[data-xlall]')) { exportAll(); return; }
  const o = e.target.closest('[data-go]'); if (o) go(VIEW_OF[o.dataset.go] || o.dataset.go);
});
$('#biz').addEventListener('change', (e) => {
  const t = e.target;
  if (t.matches('[data-gransel]')) { dash.gran = t.value; saveDash(); renderPanel(); }
  else if (t.matches('[data-pfrom],[data-pto]')) {
    const a = t.closest('.pbar-r').querySelector('[data-pfrom]').value, b = t.closest('.pbar-r').querySelector('[data-pto]').value;
    if (a && b) { dash.from = a; dash.to = b; saveDash(); renderPanel(); }
  }
});
$('#biz').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.go) go(VIEW_OF[e.target.dataset.go] || e.target.dataset.go);
});

/* ---------- Historial ---------- */
function histRows() {
  const f = $('#hfilter').value, q = $('#hq').value.trim().toLowerCase(), a = [];
  db.sales.forEach((s) => a.push({ date: s.date, ts: s.ts, kind: 'venta', text: `Venta: ${s.qty} × ${s.name}`, amt: s.total }));
  db.expenses.forEach((x) => a.push({ date: x.date, ts: x.ts, kind: 'gasto', text: `Gasto: ${x.concept} (${x.cat})`, amt: -x.amount }));
  db.moves.filter((m) => !m.auto).forEach((m) => a.push({ date: m.date, ts: m.ts, kind: 'inventario', text: `${m.type[0].toUpperCase() + m.type.slice(1)} de inventario: ${m.name} (${m.qty > 0 && m.type === 'ajuste' ? '+' : ''}${m.qty})${m.note ? ' · ' + m.note : ''}`, amt: null }));
  return a.filter((x) => (!f || x.kind === f) && (!q || x.text.toLowerCase().includes(q))).sort((x, y) => y.date.localeCompare(x.date) || y.ts - x.ts);
}
function renderHist() {
  const r = histRows(), ven = sum(r.filter((x) => x.kind === 'venta').map((x) => x.amt)), gas = -sum(r.filter((x) => x.kind === 'gasto').map((x) => x.amt));
  $('#hist-sum').textContent = r.length ? `${r.length} operación(es) · ventas ${money(ven)} · gastos ${money(gas)}` : '';
  $('#hist').innerHTML = r.length ? r.slice(0, 200).map((x) => `<div class="item"><div>${esc(x.text)}<br><span class="mut">${fdate(x.date)}</span></div>
    ${x.amt === null ? `<span class="badge">inventario</span>` : `<span class="${x.amt < 0 ? 'neg' : 'pos'}">${x.amt < 0 ? '−' : '+'}${money(Math.abs(x.amt))}</span>`}</div>`).join('') + (r.length > 200 ? `<p class="mut">Se muestran las 200 más recientes. Usa Exportar CSV para ver todo.</p>` : '')
    : `<div class="empty">No hay operaciones para mostrar.</div>`;
}
$('#hfilter').addEventListener('change', renderHist);
$('#hq').addEventListener('input', renderHist);
$('#hxl').addEventListener('click', () => {
  const r = histRows(); if (!r.length) return warn('No hay operaciones para exportar');
  xlDownload(`impulz-historial-${today()}.xlsx`, [{ name: 'Historial', title: 'Historial de operaciones', notes: [`Generado por IMPULZ el ${today()}`], head: [{ t: 'Fecha', f: 'date' }, { t: 'Tipo' }, { t: 'Detalle' }, { t: 'Monto (S/)', f: 'money' }], rows: r.map((x) => [x.date, x.kind, x.text, x.amt]) }]);
});
$('#hexp').addEventListener('click', () => {
  const r = histRows(); if (!r.length) return warn('No hay operaciones para exportar');
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = '﻿' + ['fecha,tipo,detalle,monto', ...r.map((x) => [x.date, x.kind, x.text, x.amt === null ? '' : x.amt.toFixed(2)].map(cell).join(','))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `historial-${today()}.csv`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

/* ---------- Calculadora y simulador ---------- */
let calc = { mats: [{ n: '', c: '' }], oths: [{ n: '', c: '' }] };
(function restoreCalc() { // el borrador de la calculadora se recuerda en este navegador
  try {
    const d = JSON.parse(store.get(CALC_KEY));
    if (d && Array.isArray(d.mats) && Array.isArray(d.oths)) {
      const ok = (a) => a.slice(0, 30).map((r) => ({ n: String(r.n ?? '').slice(0, 60), c: String(r.c ?? '').slice(0, 14) }));
      calc = { mats: ok(d.mats).length ? ok(d.mats) : calc.mats, oths: ok(d.oths).length ? ok(d.oths) : calc.oths };
      if (d.units) $('#units').value = Math.max(1, Math.floor(Number(d.units)) || 10);
      if (d.margin !== undefined) $('#margin').value = Math.min(95, Math.max(0, Number(d.margin) || 0));
    }
  } catch (e) { /* sin borrador guardado */ }
})();
const saveCalc = () => store.set(CALC_KEY, JSON.stringify({ ...calc, units: $('#units').value, margin: $('#margin').value }));
function renderRows() {
  ['mats', 'oths'].forEach((k) => {
    $('#' + k).innerHTML = calc[k].map((r, i) => `<div class="mrow">
      <input placeholder="${k === 'mats' ? 'Material' : 'Concepto'}" value="${esc(r.n)}" data-k="${k}" data-i="${i}" data-f="n" aria-label="Nombre" maxlength="60">
      <input type="number" min="0" step="0.01" placeholder="S/" value="${esc(r.c)}" data-k="${k}" data-i="${i}" data-f="c" aria-label="Costo en soles" inputmode="decimal">
      <button class="btn alt sm dng" data-rm="${k}" data-i="${i}" aria-label="Quitar fila">${ic('x')}</button></div>`).join('');
  });
  calcOut();
}
let lastCalc = { cpu: 0, price: 0 };
function calcOut() {
  const tot = (k) => calc[k].reduce((t, r) => t + num(r.c), 0);
  const total = tot('mats') + tot('oths'), units = Math.max(1, Math.floor(num($('#units').value)));
  const m = Math.min(95, Math.max(0, num($('#margin').value))) / 100;
  const cpu = total / units, price = cpu / (1 - m);
  lastCalc = { cpu, price };
  $('#calc-out').innerHTML = `
    <div class="res"><span>Materiales</span><strong>${money(tot('mats'))}</strong></div>
    <div class="res"><span>Otros gastos</span><strong>${money(tot('oths'))}</strong></div>
    <div class="res"><span>Costo total del lote</span><strong>${money(total)}</strong></div>
    <div class="res"><span>Costo por unidad</span><strong>${money(cpu)}</strong></div>
    <div class="res big"><span>Precio de venta sugerido</span><strong>${money(price)}</strong></div>
    <div class="res"><span>Ganancia por unidad</span><strong>${money(price - cpu)}</strong></div>`;
  const p = $('#simprice').value === '' ? price : num($('#simprice').value), sell = Math.max(0, Math.floor(num($('#simsell').value)));
  const inc = p * sell, cost = cpu * sell;
  $('#sim-out').innerHTML = `
    <div class="res"><span>Precio usado</span><strong>${money(p)}</strong></div>
    <div class="res"><span>Margen real</span><strong class="${p < cpu ? 'neg' : ''}">${p > 0 ? ((p - cpu) / p * 100).toFixed(1) : '0.0'}%</strong></div>
    <div class="res"><span>Ingresos estimados</span><strong>${money(inc)}</strong></div>
    <div class="res"><span>Costo de lo vendido</span><strong>${money(cost)}</strong></div>
    <div class="res big"><span>Ganancia estimada</span><strong class="${inc - cost < 0 ? 'neg' : ''}">${money(inc - cost)}</strong></div>
    ${p < cpu ? `<p class="neg">Con este precio vendes por debajo de tu costo.</p>` : ''}`;
}
function fillApply() {
  const cur = $('#apply-to').value;
  $('#apply-to').innerHTML = db.inv.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('') || '<option value="">Sin productos en el inventario</option>';
  if ([...$('#apply-to').options].some((o) => o.value === cur)) $('#apply-to').value = cur;
  $('#apply-btn').disabled = !db.inv.length;
}
$('#v-calc').addEventListener('input', (e) => {
  const d = e.target.dataset;
  if (d.k) calc[d.k][+d.i][d.f] = e.target.value;
  calcOut(); saveCalc();
});
$('#v-calc').addEventListener('click', (e) => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  calc[b.dataset.rm].splice(+b.dataset.i, 1); if (!calc[b.dataset.rm].length) calc[b.dataset.rm].push({ n: '', c: '' });
  renderRows(); saveCalc();
});
$('#add-mat').addEventListener('click', () => { calc.mats.push({ n: '', c: '' }); renderRows(); saveCalc(); });
$('#add-oth').addEventListener('click', () => { calc.oths.push({ n: '', c: '' }); renderRows(); saveCalc(); });
$('#calc-reset').addEventListener('click', () => {
  if (!confirm('¿Limpiar la calculadora?')) return;
  calc = { mats: [{ n: '', c: '' }], oths: [{ n: '', c: '' }] }; $('#units').value = 10; $('#margin').value = 30; $('#simprice').value = ''; renderRows(); saveCalc();
});
$('#apply-btn').addEventListener('click', async () => {
  const p = db.inv.find((x) => x.id === +$('#apply-to').value);
  if (!p) return warn('Elige un producto del inventario');
  if (!(lastCalc.cpu > 0)) return warn('Primero completa los costos del lote');
  const cost = Math.round(lastCalc.cpu * 100) / 100, price = Math.round(lastCalc.price * 100) / 100;
  if (!confirm(`¿Guardar en "${p.name}" costo ${money(cost)} y precio ${money(price)}?`)) return;
  await mutate('PUT', '/api/biz/inv/' + p.id, { name: p.name, cat: p.cat, min: p.min, cost, price }, 'Costo y precio guardados en ' + p.name);
});

/* ---------- Datos de la versión anterior (guardados solo en el navegador) ---------- */
function legacyData() {
  try {
    const raw = store.get(LEGACY_KEY); if (!raw) return null;
    const d = JSON.parse(raw), n = (d.sales?.length || 0) + (d.expenses?.length || 0) + (d.inv?.length || 0);
    return n ? { raw, d, n } : null;
  } catch (e) { return null; }
}
function renderImport() {
  const lg = legacyData(), dismissed = (() => { try { return sessionStorage.getItem('impulz-import-no') === '1'; } catch (e) { return false; } })();
  $('#import-banner').innerHTML = lg && !dismissed ? `<div class="banner" role="region" aria-label="Datos guardados en este navegador"><span>Encontramos <b>${lg.n} registros</b> guardados en este navegador por la versión anterior. ¿Quieres pasarlos a tu cuenta?</span>
    <span class="row"><button class="btn gold sm" id="imp-yes">Importar a mi cuenta</button><button class="btn alt sm" id="imp-no">Ahora no</button></span></div>` : '';
  if (!lg || dismissed) return;
  $('#imp-no').onclick = () => { try { sessionStorage.setItem('impulz-import-no', '1'); } catch (e) { /* se vuelve a preguntar */ } renderImport(); };
  $('#imp-yes').onclick = async () => {
    const r = await mutate('POST', '/api/biz/import', { inv: lg.d.inv, sales: lg.d.sales, expenses: lg.d.expenses, moves: lg.d.moves });
    if (r) { store.set(LEGACY_KEY + '-importado', lg.raw); store.del(LEGACY_KEY); toast(`Se importaron ${r.imported} registros.`, 'ok'); renderImport(); }
  };
}

/* ---------- Dibujo de todas las secciones de negocio ---------- */
function renderBiz() {
  if (!me || !bizLoaded) return;
  renderPanel(); renderSales(); renderExps(); renderInv(); renderHist(); fillSaleSelect(); fillApply(); renderImport();
  if (tab === 'panel') countUp($('#kpis'));
}
$('#sd').value = today(); $('#ed').value = today();
renderRows(); saleTotal();
['units', 'margin'].forEach((id) => $('#' + id).addEventListener('input', saveCalc));

/* ---------- Inicio ---------- */
(async () => {
  try { const d = await api('/api/me'); me = d.user; categories = d.categories; INV_CATS = d.invCats || []; EXP_CATS = d.expCats || []; } catch (e) { toast(e.message, 'err'); }
  tab = me?.accountType === 'buyer' ? 'mercado' : (me ? 'panel' : 'resumen');
  const h = location.hash.slice(1); // viene de la landing: /app#entrar, /app#mercado
  if (!me && h === 'entrar') { location.replace('/acceso'); return; }
  if (!me && h === 'mercado') tab = h;
  if (me && me.accountType !== 'buyer' && [...BIZ, 'mercado', 'publicar', 'solicitudes', 'oportunidades', 'academia'].includes(h)) tab = h;
  if (me?.accountType === 'buyer') tab = 'mercado';
  connectSocket(); render();
})();
