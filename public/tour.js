/* IMPULZ - tour guiado de "Mi negocio".
   Se abre solo la primera vez que una cuenta entra, y se puede repetir con el botón "Guía" de la barra superior.
   No cambia datos: solo navega entre secciones y resalta cada parte. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const root = document.documentElement;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.motion === 'reduced';
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } } };

  // tab = sección del menú; sel = parte que se resalta (sin sel: tarjeta centrada)
  const STEPS = [
    { title: '¡Bienvenido a tu negocio!', text: 'Te muestro en un minuto dónde registrar lo que vendes, lo que gastas y lo que tienes guardado. Puedes salir cuando quieras.' },
    { tab: 'panel', sel: '#kpis', title: 'Panel: tu resumen', text: 'Aquí ves de un vistazo cuánto vendiste, cuánto gastaste y cuánto ganaste. Se actualiza solo cada vez que registras algo.' },
    { tab: 'ventas', sel: '#sale-form', title: 'Ventas', text: 'Elige el producto, la cantidad y el precio. El total se calcula solo y el inventario baja automáticamente.' },
    { tab: 'gastos', sel: '#exp-form', title: 'Gastos', text: 'Anota lo que compras para tu negocio: materiales, transporte, empaque. Así sabrás cuánto te queda de ganancia real.' },
    { tab: 'inventario', sel: '#inv-form', title: 'Inventario', text: 'Registra tus productos con su costo y precio. Cuando queden pocas unidades, la app te avisa.' },
    { tab: 'calc', sel: '#calc-out', title: 'Costos y precios', text: 'Suma materiales y mano de obra, elige tu margen y obtén el precio justo para vender sin perder dinero.' },
    { tab: 'panel', title: '¡Listo para empezar!', text: 'Un buen primer paso: registra tu primera venta. Puedes repetir esta guía cuando quieras con el botón "Guía".', last: true }
  ];

  let i = 0, open = false, autoDone = false;
  let veil, spot, tip, btnGuide;
  let spotR = null, tipP = null, rafId = 0, lastT = 0;

  const who = () => (($('#who') || {}).textContent || '').replace(/^Sesión:\s*/, '').trim();
  const key = () => 'impulz-tour-v1-' + who();
  const loggedIn = () => { const b = $('#bell'); return !!b && !b.hidden; };
  const visible = (el) => !!el && el.getClientRects().length > 0;

  /* ---------- construcción ---------- */
  function build() {
    veil = document.createElement('div'); veil.className = 'tour-veil';
    spot = document.createElement('div'); spot.className = 'tour-spot';
    tip = document.createElement('div'); tip.className = 'tour-tip'; tip.setAttribute('role', 'dialog'); tip.setAttribute('aria-modal', 'true'); tip.setAttribute('aria-labelledby', 'tour-h');
    document.body.append(veil, spot, tip);
    veil.addEventListener('click', (e) => e.stopPropagation());
  }

  function waitFor(sel, ms = 2500) {
    return new Promise((res) => {
      const t0 = performance.now();
      (function poll() {
        const el = $(sel);
        if (visible(el)) return res(el);
        if (performance.now() - t0 > ms) return res(null);
        setTimeout(poll, 60);
      })();
    });
  }

  /* ---------- pasos ---------- */
  async function show(n) {
    i = Math.max(0, Math.min(STEPS.length - 1, n));
    const st = STEPS[i];
    if (st.tab) {
      const b = $(`nav [data-t="${st.tab}"]`);
      if (b && b.getAttribute('aria-current') !== 'page') b.click();
    }
    let el = null;
    if (st.sel) {
      el = await waitFor(st.sel);
      if (el) el.scrollIntoView({ block: window.innerWidth < 760 ? 'start' : 'center', behavior: calm() ? 'auto' : 'smooth' });
    } else { await new Promise((r) => setTimeout(r, st.tab ? 250 : 0)); }
    if (!open) return;
    st.el = el;
    const dots = STEPS.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
    tip.innerHTML = `<div class="tour-in"><div class="tour-dots" aria-hidden="true">${dots}</div>
      <h3 id="tour-h">${st.title}</h3><p>${st.text}</p>
      <div class="tour-btns">
        ${st.last ? '' : '<button type="button" class="tour-skip" data-a="skip">Omitir</button>'}
        <span class="tour-sp"></span>
        ${i > 0 && !st.last ? '<button type="button" class="btn alt" data-a="back">Atrás</button>' : ''}
        ${st.last ? '<button type="button" class="btn alt" data-a="end">Cerrar</button><button type="button" class="btn gold" data-a="sale">Registrar mi primera venta</button>' : '<button type="button" class="btn gold" data-a="next">' + (i === 0 ? 'Empezar' : 'Siguiente') + '</button>'}
      </div></div>`;
    const main = tip.querySelector('.btn.gold'); if (main) main.focus({ preventScroll: true });
  }

  /* ---------- foco y globo: se deslizan suavemente hacia el objetivo ---------- */
  function targetRect() {
    const el = STEPS[i].el;
    if (!el || !visible(el)) { const w = innerWidth, h = innerHeight; return { x: w / 2, y: h / 2.2, w: 0, h: 0 }; }
    const r = el.getBoundingClientRect(), p = 8;
    return { x: r.left - p, y: r.top - p, w: r.width + p * 2, h: r.height + p * 2 };
  }
  function place(r) {
    const vw = innerWidth, vh = innerHeight, tw = tip.offsetWidth, th = tip.offsetHeight, m = 14;
    if (vw < 760) return { dock: true };
    if (!r.w) return { x: (vw - tw) / 2, y: (vh - th) / 2 };
    const clampY = (y) => Math.max(m, Math.min(vh - th - m, y)), clampX = (x) => Math.max(m, Math.min(vw - tw - m, x));
    if (r.x + r.w + m + tw <= vw - m) return { x: r.x + r.w + m, y: clampY(r.y) };
    if (r.x - m - tw >= m) return { x: r.x - m - tw, y: clampY(r.y) };
    if (r.y + r.h + m + th <= vh - m) return { x: clampX(r.x), y: r.y + r.h + m };
    if (r.y - m - th >= m) return { x: clampX(r.x), y: r.y - m - th };
    return { x: (vw - tw) / 2, y: vh - th - m };
  }
  function loop(t) {
    if (!open) return;
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
    const k = calm() ? 1 : 1 - Math.exp(-dt * 12);
    const tr = targetRect();
    if (!spotR) spotR = { ...tr };
    for (const p of ['x', 'y', 'w', 'h']) spotR[p] += (tr[p] - spotR[p]) * k;
    spot.classList.toggle('none', tr.w === 0);
    spot.style.cssText = `transform:translate(${spotR.x}px,${spotR.y}px);width:${Math.max(0, spotR.w)}px;height:${Math.max(0, spotR.h)}px`;
    const want = place(tr);
    if (want.dock) { tip.classList.add('dock'); tip.style.transform = ''; tipP = null; }
    else {
      tip.classList.remove('dock');
      if (!tipP) tipP = { x: want.x, y: want.y };
      tipP.x += (want.x - tipP.x) * k; tipP.y += (want.y - tipP.y) * k;
      tip.style.transform = `translate(${tipP.x}px,${tipP.y}px)`;
    }
    rafId = requestAnimationFrame(loop);
  }

  /* ---------- abrir / cerrar ---------- */
  function start() {
    if (open || !loggedIn()) return;
    if (!veil) build();
    open = true; spotR = null; tipP = null; lastT = performance.now();
    document.body.classList.add('touring');
    veil.hidden = spot.hidden = tip.hidden = false;
    rafId = requestAnimationFrame(loop);
    show(0);
  }
  function finish(markDone = true) {
    if (!open) return;
    open = false; cancelAnimationFrame(rafId);
    veil.hidden = spot.hidden = tip.hidden = true;
    document.body.classList.remove('touring');
    if (markDone) store.set(key(), '1');
    if (btnGuide) btnGuide.focus({ preventScroll: true });
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-a]'); if (!a || !tip || !tip.contains(a)) return;
    const act = a.dataset.a;
    if (act === 'next') { if (i >= STEPS.length - 1) finish(); else show(i + 1); }
    else if (act === 'back') show(i - 1);
    else if (act === 'skip' || act === 'end') finish();
    else if (act === 'sale') { finish(); const b = $('nav [data-t="ventas"]'); if (b) b.click(); setTimeout(() => { const f = $('#sp'); if (f) f.focus({ preventScroll: false }); }, 400); }
  });
  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); finish(); }
    else if (e.key === 'ArrowRight' && i < STEPS.length - 1) { e.preventDefault(); show(i + 1); }
    else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); show(i - 1); }
    else if (e.key === 'Tab') { // el foco se queda dentro del globo
      const f = Array.from(tip.querySelectorAll('button')); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- botón "Guía" en la barra superior + inicio automático ---------- */
  const theme = $('#theme');
  if (theme) {
    btnGuide = document.createElement('button');
    btnGuide.className = 'btn alt'; btnGuide.id = 'tourbtn'; btnGuide.type = 'button'; btnGuide.textContent = 'Guía'; btnGuide.hidden = true;
    btnGuide.setAttribute('aria-label', 'Ver la guía de Mi negocio'); btnGuide.onclick = start;
    theme.insertAdjacentElement('beforebegin', btnGuide);
  }
  const sync = () => { if (btnGuide) btnGuide.hidden = !loggedIn(); };
  const bell = $('#bell'); if (bell) new MutationObserver(sync).observe(bell, { attributes: true, attributeFilter: ['hidden'] });
  sync();

  const kpis = $('#kpis');
  if (kpis) new MutationObserver(() => {
    if (autoDone || open || !loggedIn() || !kpis.children.length || store.get(key())) return;
    autoDone = true; setTimeout(() => { if (!open && !store.get(key())) start(); }, 1400); // después de que terminan las animaciones de entrada
  }).observe(kpis, { childList: true });
})();
