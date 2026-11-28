/* IMPULZ - capa de movimiento (no toca la lógica de app.js).
   - Usa anime.js si está disponible (/vendor/anime.js, ver README). Si no, usa la API nativa del navegador
     (Web Animations), así que el sitio sigue funcionando sin internet y sin la librería.
   - Respeta "Reducir animaciones" del panel de Apariencia y la preferencia del sistema. */
(function () {
  'use strict';
  const root = document.documentElement;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => mq.matches || root.dataset.motion === 'reduced';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const A = window.anime;
  const V4 = !!(A && typeof A.animate === 'function'); // anime.js 4
  const V3 = !V4 && typeof A === 'function';           // anime.js 3
  const SPRING = 'cubic-bezier(.34,1.56,.64,1)';        // rebote suave
  const OUT = 'cubic-bezier(.16,1,.3,1)';

  /* =========================================================
     1. EFECTO RESORTE al pasar el borde de arriba / abajo
     ========================================================= */
  const stage = $('.content');
  /* Scroll suave con Lenis (el mismo de la landing). Si está disponible, reemplaza el deslizamiento manual y el estirado de abajo,
     que movían todo el contenido con transform en cada cuadro. Sin Lenis, se usa lo anterior. */
  if (stage && typeof window.Lenis === 'function' && !calm()) {
    const lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true });
    window.__lenis = lenis;
    const raf = (t) => { if (window.__lenis) { lenis.raf(t); requestAnimationFrame(raf); } };
    requestAnimationFrame(raf);
  }
  let raw = 0, shown = 0, vel = 0, springing = false, releaseT = 0, touchY = null;
  const MAX = 110; // píxeles máximos que se estira la página
  const atTop = () => window.scrollY <= 0;
  const atBottom = () => window.innerHeight + window.scrollY >= root.scrollHeight - 1;
  const curve = (x) => Math.sign(x) * MAX * (1 - Math.exp(-Math.abs(x) / 220)); // más difícil de estirar cuanto más lejos
  function paint() { stage.style.transform = shown ? `translate3d(0,${shown.toFixed(2)}px,0)` : ''; }
  function stretch(dy) {
    if (springing) { springing = false; }
    raw += dy; shown = curve(raw); vel = 0; paint();
    clearTimeout(releaseT); releaseT = setTimeout(release, 90);
  }
  function release() {
    if (!shown) { raw = 0; return; }
    springing = true; let last = performance.now();
    const k = 190, c = 15; // rigidez y amortiguación del resorte
    const tick = (t) => {
      if (!springing) return;
      const dt = Math.min(0.032, (t - last) / 1000); last = t;
      vel += (-k * shown - c * vel) * dt; shown += vel * dt;
      if (Math.abs(shown) < 0.15 && Math.abs(vel) < 0.5) { shown = 0; raw = 0; springing = false; paint(); return; }
      paint(); requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  if (stage && !window.__lenis) {
    /* Scroll suave con inercia: solo para la rueda del mouse (el touchpad y el dedo ya son suaves).
       Al llegar al borde, el empuje sobrante se convierte en el efecto resorte. */
    let tgt = 0, cur = 0, gliding = false, gLast = 0;
    const maxY = () => Math.max(0, root.scrollHeight - window.innerHeight);
    const isMouseWheel = (e) => e.deltaX === 0 && (e.deltaMode === 1 || (e.wheelDeltaY && e.wheelDeltaY % 120 === 0));
    const innerScroll = (e) => { // si debajo del cursor hay una lista con su propio scroll, se respeta
      for (let el = e.target; el && el !== document.body && el !== root; el = el.parentElement) {
        if (el.nodeType !== 1) continue;
        const oy = getComputedStyle(el).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
          if (e.deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
        }
      }
      return false;
    };
    const glide = (t) => {
      if (!gliding) return;
      const dt = Math.min(0.05, (t - gLast) / 1000); gLast = t;
      cur += (tgt - cur) * (1 - Math.exp(-dt * 9));
      if (Math.abs(tgt - cur) < 0.4) { cur = tgt; gliding = false; }
      window.scrollTo({ top: cur, behavior: 'instant' });
      if (gliding) requestAnimationFrame(glide);
    };
    window.addEventListener('wheel', (e) => {
      if (calm() || e.ctrlKey) return;
      if (isMouseWheel(e) && !innerScroll(e)) {
        e.preventDefault();
        if (!gliding) { cur = window.scrollY; tgt = cur; }
        const step = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY, down = step > 0;
        const pulling = (tgt <= 0 && !down) || (tgt >= maxY() - 1 && down);
        if (pulling && Math.abs(tgt - cur) < 2) { stretch(-step * 0.6); return; }
        if (shown) { raw = 0; release(); }
        tgt = Math.min(maxY(), Math.max(0, tgt + step));
        if (!gliding) { gliding = true; gLast = performance.now(); requestAnimationFrame(glide); }
        return;
      }
      const pullingTop = atTop() && e.deltaY < 0, pullingBottom = atBottom() && e.deltaY > 0; // touchpad
      if (pullingTop || pullingBottom) { stretch(-e.deltaY * 0.6); }
      else if (shown) { raw = 0; release(); }
    }, { passive: false });
    window.addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; raw = 0; springing = false; }, { passive: true });
    window.addEventListener('touchmove', (e) => {
      if (calm() || touchY == null) return;
      const dy = e.touches[0].clientY - touchY;
      if ((atTop() && dy > 0) || (atBottom() && dy < 0)) { raw = dy * 0.9; shown = curve(raw); vel = 0; paint(); }
    }, { passive: true });
    const end = () => { touchY = null; release(); };
    window.addEventListener('touchend', end, { passive: true });
    window.addEventListener('touchcancel', end, { passive: true });
  }

  /* =========================================================
     3. Entrada escalonada de tarjetas al cambiar de sección
     ========================================================= */
  function rise(els, base = 0) {
    if (!els.length) return;
    const clean = () => els.forEach((e) => { e.style.opacity = ''; e.style.transform = ''; });
    try {
      if (V4) {
        els.forEach((e) => { e.style.opacity = '0'; });
        A.animate(els, { opacity: [0, 1], translateY: [26, 0], scale: [0.97, 1], delay: A.stagger(55, { start: base }), duration: 700, ease: 'outExpo', onComplete: clean });
        return;
      }
      if (V3) {
        els.forEach((e) => { e.style.opacity = '0'; });
        A({ targets: els, opacity: [0, 1], translateY: [26, 0], scale: [0.97, 1], delay: A.stagger(55, { start: base }), duration: 700, easing: 'easeOutExpo', complete: clean });
        return;
      }
    } catch (err) { clean(); }
    els.forEach((el, i) => { // sin librería: Web Animations
      el.style.opacity = '';
      el.animate([{ opacity: 0, transform: 'translateY(26px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: base + i * 55, easing: OUT, fill: 'backwards' });
    });
  }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
    const vis = es.filter((e) => e.isIntersecting);
    vis.forEach((e) => io.unobserve(e.target));
    rise(vis.map((e) => e.target));
  }, { threshold: 0.06 }) : null;

  function host() { const b = $('#biz'); return b && !b.hidden ? $('.view:not([hidden])', b) : $('#view'); }
  function enter() {
    const h = host(); if (!h) return 0;
    const els = $$('.hero,.card,.stat', h).filter((e) => !e.dataset.fx && !e.parentElement.closest('.card'));
    els.forEach((e) => (e.dataset.fx = '1'));
    const inView = [], below = [];
    els.forEach((e) => (e.getBoundingClientRect().top < innerHeight * 0.95 ? inView : below).push(e));
    rise(inView.slice(0, 30));
    if (io) below.forEach((e) => { e.style.opacity = '0'; io.observe(e); }); else below.forEach((e) => { e.style.opacity = ''; });
    return els.length;
  }

  /* =========================================================
     4. Gráficos que se dibujan solos
     ========================================================= */
  function charts() {
    const h = host(); if (!h) return;
    $$('.card2 svg:not([data-fx])', h).forEach((svg) => {
      if (!svg.getClientRects().length) return; // oculto: se anima cuando se muestre
      svg.dataset.fx = '1';
      const grow = (el, axis, i) => {
        el.style.transformBox = 'fill-box'; el.style.transformOrigin = axis === 'y' ? '50% 100%' : '0% 50%';
        el.animate([{ transform: axis === 'y' ? 'scaleY(0)' : 'scaleX(0)' }, { transform: 'none' }], { duration: 800, delay: 80 + i * 45, easing: SPRING, fill: 'backwards' });
      };
      $$('rect[rx="2"]', svg).forEach((r, i) => grow(r, 'y', i));  // columnas (ver columns() en app.js)
      $$('rect[rx="3"]', svg).forEach((r, i) => grow(r, 'x', i));  // barras horizontales (ver hBars())
      $$('path[stroke-width="2.5"]', svg).forEach((p, i) => {      // líneas
        let L = 0; try { L = p.getTotalLength(); } catch (e) { return; }
        p.animate([{ strokeDasharray: L, strokeDashoffset: L }, { strokeDasharray: L, strokeDashoffset: 0 }], { duration: 1200, delay: i * 160, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'backwards' });
      });
      $$('path[style*="opacity:.16"]', svg).forEach((p) => p.animate([{ opacity: 0 }, { opacity: 0.16 }], { duration: 900, delay: 500, fill: 'backwards' }));
      $$('circle[r]', svg).forEach((c, i) => {                     // puntos de las líneas
        if (c.closest('.donut')) return;
        c.style.transformBox = 'fill-box'; c.style.transformOrigin = 'center';
        c.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, delay: 700 + i * 25, easing: SPRING, fill: 'backwards' });
      });
      if (svg.closest('.donut')) svg.animate([{ transform: 'rotate(-110deg) scale(.55)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 1000, easing: SPRING });
    });
  }

  /* =========================================================
     5. Observa lo que dibuja app.js
     ========================================================= */
  const title = $('#title'); let lastTitle = title ? title.textContent : '', fresh = false, freshT = 0, queued = false;
  if (title) new MutationObserver(() => {
    if (title.textContent === lastTitle) return;
    lastTitle = title.textContent; fresh = true; clearTimeout(freshT); freshT = setTimeout(() => (fresh = false), 1800);
  }).observe(title, { childList: true, characterData: true, subtree: true });

  const ignorable = (r) => { const el = r.target.nodeType === 1 ? r.target : r.target.parentElement; return !el || !!el.closest('.stat b,.fx-ripple,#fxcanvas,#toast'); };
  const flush = () => {
    queued = false;
    if (calm()) return;
    if (fresh && enter() >= 2) fresh = false;
    charts();
  };
  const watch = (el) => el && new MutationObserver((recs) => {
    if (recs.every(ignorable) || queued) return;
    queued = true; requestAnimationFrame(flush);
  }).observe(el, { childList: true, subtree: true });
  watch($('#view')); watch($('#biz'));

  /* =========================================================
     6. Botones: ripple + presión con rebote
     ========================================================= */
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('.btn');
    if (!b || b.disabled || calm()) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement('span'); s.className = 'fx-ripple';
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.appendChild(s);
    s.animate([{ transform: 'scale(0)', opacity: 0.35 }, { transform: 'scale(1)', opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => s.remove();
  });

  /* =========================================================
     7. Avisos con rebote y celebración con monedas
     ========================================================= */
  const toastEl = $('#toast'); let toastQ = false;
  const WIN = /registrad|publicad|completad|aprobad|creada|importaron|iniciada/i;
  function onToast() {
    toastQ = false;
    if (calm() || toastEl.style.display === 'none') return;
    const err = toastEl.classList.contains('err');
    toastEl.animate(err
      ? [{ transform: 'translateX(-50%)' }, { transform: 'translateX(calc(-50% - 9px))' }, { transform: 'translateX(calc(-50% + 9px))' }, { transform: 'translateX(calc(-50% - 5px))' }, { transform: 'translateX(-50%)' }]
      : [{ transform: 'translate(-50%,34px) scale(.88)', opacity: 0 }, { transform: 'translate(-50%,0) scale(1)', opacity: 1 }],
    { duration: err ? 380 : 520, easing: err ? 'ease-out' : SPRING });
    if (toastEl.classList.contains('ok') && WIN.test(toastEl.textContent)) coins();
  }
  if (toastEl) new MutationObserver(() => { if (toastQ) return; toastQ = true; requestAnimationFrame(onToast); })
    .observe(toastEl, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });

  function coins() {
    const cv = document.createElement('canvas'); cv.id = 'fxcanvas';
    cv.width = innerWidth; cv.height = innerHeight; document.body.appendChild(cv);
    const g = cv.getContext('2d'), cs = getComputedStyle(root);
    const cols = ['--gold', '--emerald', '--accent-lt', '--c3'].map((v) => cs.getPropertyValue(v).trim() || '#F4B942');
    const ox = innerWidth / 2, oy = innerHeight - 60;
    const ps = Array.from({ length: 34 }, (_, i) => ({
      x: ox, y: oy, vx: (Math.random() - 0.5) * 11, vy: -(8 + Math.random() * 9), r: 6 + Math.random() * 5,
      c: cols[i % cols.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, coin: i % 3 === 0
    }));
    const t0 = performance.now();
    (function frame(t) {
      const age = t - t0; g.clearRect(0, 0, cv.width, cv.height);
      ps.forEach((p) => {
        p.vy += 0.38; p.x += p.vx; p.y += p.vy; p.vx *= 0.99; p.rot += p.vr;
        g.save(); g.globalAlpha = Math.max(0, 1 - age / 1700); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.c;
        if (p.coin) { g.beginPath(); g.arc(0, 0, p.r + 3, 0, 7); g.fill(); g.fillStyle = '#142B45'; g.font = `bold ${p.r + 3}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S/', 0, 1); }
        else g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
        g.restore();
      });
      if (age < 1700) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }
})();
