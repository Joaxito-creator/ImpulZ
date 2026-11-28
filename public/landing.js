/* IMPULZ - landing: scroll suave (Lenis), menú, pestañas de módulos, preguntas animadas y animaciones de entrada.
   Lenis se sirve desde /vendor/lenis.js (npm i lenis); sin él, la página usa el scroll suave del navegador.
   Respeta "Reducir animaciones" (Apariencia) y la preferencia del sistema. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
    const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.motion === 'reduced';
  
  /* ---------------- Scroll suave (Lenis) ----------------
     Lenis mueve el scroll de la página con inercia (rueda del mouse y también los enlaces internos). El resto de la
     página (barra, progreso, fondo) solo escucha el scroll normal, así que funciona igual con o sin Lenis. */
  const navH = () => ($('#nav') ? $('#nav').offsetHeight : 68);
  const maxY = () => Math.max(0, root.scrollHeight - innerHeight);
  let lenis = null;
  if (typeof window.Lenis === 'function' && !calm()) {
    lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true });
    const raf = (t) => { if (lenis) { lenis.raf(t); requestAnimationFrame(raf); } };
    requestAnimationFrame(raf);
  }
  // Si el visitante activa "Reducir animaciones" con la página abierta, se apaga Lenis
  new MutationObserver(() => { if (lenis && calm()) { lenis.destroy(); lenis = null; } }).observe(root, { attributes: true, attributeFilter: ['data-motion'] });

  function scrollToY(y) {
    y = Math.min(maxY(), Math.max(0, y));
    if (lenis) lenis.scrollTo(y, { duration: Math.min(2.4, 0.9 + Math.abs(y - scrollY) / 2400), easing: (t) => 1 - Math.pow(1 - t, 4) });
    else scrollTo({ top: y, behavior: calm() ? 'instant' : 'smooth' });
  }
  // Enlaces internos: bajan hasta la sección dejando espacio para la barra fija
  function go(hash, push) {
    const el = hash === '#inicio' || hash === '#' ? null : $(hash);
    if (hash !== '#inicio' && hash !== '#' && !el) return false;
    scrollToY(el ? el.getBoundingClientRect().top + scrollY - navH() + 1 : 0);
    if (push) { try { history.pushState(null, '', hash === '#' ? '#inicio' : hash); } catch (e) { /* sin historial */ } }
    return true;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    if (go(a.getAttribute('href'), true)) { e.preventDefault(); closeMenu(); }
  });
  addEventListener('popstate', () => go(location.hash || '#inicio', false));
  if (location.hash) addEventListener('load', () => setTimeout(() => go(location.hash, false), 60));

  /* ---------------- Barra superior y sección activa ---------------- */
  const nav = $('#nav'), links = $('#links'), burger = $('#burger');
  const stepsEl = $('#steps'), stepLis = $$('#steps li');
  let ticking = false, solid = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = scrollY;
      // 1) lecturas
      let p = 0, done = null;
      if (stepsEl) {
        const r = stepsEl.getBoundingClientRect(), fill = innerHeight * 0.62;
        if (r.bottom > -200 && r.top < innerHeight + 200) {
          p = calm() ? 1 : Math.min(1, Math.max(0, (fill - (r.top + 20)) / Math.max(1, r.height - 40)));
          done = stepLis.map((li) => calm() || li.getBoundingClientRect().top + 20 <= fill);
        }
      }
      // 2) escrituras
      const s2 = y > 12;
      if (s2 !== solid) { solid = s2; nav.classList.toggle('solid', s2); }
      if (window.setShaderScroll) window.setShaderScroll(y / 900); // el agua avanza con la página, más despacio que el contenido
      if (done) { stepsEl.style.setProperty('--p', p.toFixed(4)); stepLis.forEach((li, k) => li.classList.toggle('done', done[k])); }
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  const secIds = ['problema', 'solucion', 'modulos', 'como', 'publico', 'preguntas'];
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      $$('#links > a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  secIds.forEach((id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  new IntersectionObserver((en) => { if (en[0].isIntersecting) $$('#links > a').forEach((a) => a.classList.remove('on')); }, { rootMargin: '0px 0px -80% 0px' }).observe($('#inicio'));

  // Menú en pantallas pequeñas
  function closeMenu() { links.classList.remove('open'); nav.classList.remove('menu'); burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Abrir menú'); }
  burger.onclick = () => {
    const open = !links.classList.contains('open');
    links.classList.toggle('open', open); nav.classList.toggle('menu', open);
    burger.setAttribute('aria-expanded', String(open)); burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  addEventListener('resize', () => { if (innerWidth > 980) closeMenu(); });

  /* ---------------- Tema claro / oscuro ----------------
     Es lo único que se puede cambiar en la landing (paleta, estilo y formas son fijos). Comparte la preferencia con la app.
     El fondo shader lee html[data-theme] y mezcla sus colores con suavidad. */
  const themeBtn = $('#themeBtn'), themeIco = $('#themeIco'), metaTheme = $('#metaTheme');
  function paintTheme() {
    const dark = root.dataset.theme !== 'light';
    themeIco.innerHTML = '<use href="#i-' + (dark ? 'sun' : 'moon') + '"/>';
    themeBtn.setAttribute('aria-label', dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro');
    themeBtn.setAttribute('aria-pressed', String(!dark));
    if (metaTheme) metaTheme.content = dark ? '#0B2D39' : '#E2F6F4';
  }
  themeBtn.onclick = () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.classList.add('theme-switch'); // sin transiciones durante el cambio
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switch')));
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* no se recuerda */ }
    paintTheme();
  };
  paintTheme();

  /* ---------------- Fondo shader (WebGL, /shader/shader-gradient.js) ---------------- */
  const shaderRoot = document.getElementById('shader-gradient-root');
  if (shaderRoot) {
    import('/shader/shader-gradient.js')
      .then(() => { window.mountShaderGradient?.(shaderRoot); onScroll(); })
      .catch(console.error);
  }

  /* ---------------- Pestañas de módulos (flechas, Inicio y Fin del teclado) ---------------- */
  const tabs = $$('#tabs [role=tab]');
  function pick(tab, focus) {
    // el panel entra deslizándose en la dirección del movimiento (hacia abajo si la pestaña nueva está más abajo)
    const prev = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'), dir = tabs.indexOf(tab) >= prev ? 1 : -1;
    $$('.lp-panel').forEach((p) => p.style.setProperty('--pan', dir * 18 + 'px'));
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      const p = document.getElementById(t.getAttribute('aria-controls'));
      p.hidden = !on; p.classList.toggle('show', on);
    });
    if (focus) tab.focus();
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (k) { e.preventDefault(); pick(tabs[(i + k + tabs.length) % tabs.length], true); }
      else if (e.key === 'Home') { e.preventDefault(); pick(tabs[0], true); }
      else if (e.key === 'End') { e.preventDefault(); pick(tabs[tabs.length - 1], true); }
    });
  });

  /* ---------------- Preguntas frecuentes: abren y cierran con animación ----------------
     El alto del <details> se anima con la Web Animations API; el texto aparece con un pequeño desplazamiento y el icono gira. */
  const EASE = 'cubic-bezier(.16,1,.3,1)';
  $$('.lp-faq details').forEach((d) => {
    const sum = d.querySelector('summary'), body = d.querySelector('summary + div');
    let anim = null, bodyAnim = null;
    const stop = () => { if (anim) anim.cancel(); if (bodyAnim) bodyAnim.cancel(); anim = bodyAnim = null; };
    const done = (open) => {
      d.open = open; d.classList.remove('is-opening', 'is-closing');
      d.style.height = d.style.overflow = ''; anim = bodyAnim = null;
    };
    function run(open) {
      stop();
      d.style.overflow = 'hidden';
      const from = d.offsetHeight;
      if (open) { d.open = true; d.classList.add('is-opening'); } else d.classList.add('is-closing');
      const edge = d.offsetHeight - d.clientHeight; // grosor del borde
      const to = (open ? sum.offsetHeight + body.offsetHeight : sum.offsetHeight) + edge;
      anim = d.animate({ height: [from + 'px', to + 'px'] }, { duration: open ? 650 : 420, easing: EASE });
      bodyAnim = body.animate(
        open ? { opacity: [0, 1], transform: ['translateY(-10px)', 'none'] } : { opacity: [1, 0], transform: ['none', 'translateY(-8px)'] },
        { duration: open ? 520 : 260, delay: open ? 110 : 0, easing: open ? EASE : 'ease-in', fill: 'both' });
      anim.onfinish = () => done(open);
      anim.oncancel = () => { /* una nueva animación toma el relevo */ };
    }
    sum.addEventListener('click', (e) => {
      e.preventDefault();
      if (calm() || !d.animate) { d.open = !d.open; return; }
      run(d.classList.contains('is-closing') || !d.open);
    });
  });

  /* ---------------- Si ya hay sesión, los botones llevan directo al panel ---------------- */
  fetch('/api/me').then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d || !d.user) return;
    $$('[data-auth]').forEach((a) => { a.href = '/app'; a.textContent = a.dataset.auth === 'login' ? 'Ir a mi cuenta' : 'Abrir mi panel'; });
    $$('[data-auth=login]').forEach((a) => a.hidden = true);
  }).catch(() => { /* sin servidor: los botones siguen apuntando a crear cuenta */ });

  /* ---------------- Animaciones de entrada ----------------
     .rh  titular: cada palabra sube desde una máscara.   .rv  bloque: sube y se aclara una sola vez.
     .lp-sec  su línea superior se dibuja.  Todo ocurre una vez, al llegar al área visible. */
  function splitWords(el) {
    let n = 0;
    const span = (cls) => { const s = document.createElement('span'); s.className = cls; return s; };
    const unit = (child) => { const w = span('w'), i = span('wi'); i.style.setProperty('--i', n++); w.appendChild(i); i.appendChild(child); return w; };
    const walk = (node) => {
      [...node.childNodes].forEach((ch) => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          ch.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
            else frag.appendChild(unit(document.createTextNode(part)));
          });
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1) {
          if (ch.classList.contains('lp-hl')) {
            // la frase destacada entra completa (junto con la puntuación pegada a ella)
            const next = ch.nextSibling, m = next && next.nodeType === 3 ? next.textContent.match(/^\S+/) : null;
            const w = unit(document.createDocumentFragment());
            ch.replaceWith(w); w.firstChild.appendChild(ch);
            if (m) { next.textContent = next.textContent.slice(m[0].length); w.firstChild.appendChild(document.createTextNode(m[0])); }
          } else walk(ch);
        }
      });
    };
    walk(el);
    el.classList.add('is-split');
  }

  // Cada bloque (.rv) y titular (.rh) entra al aparecer y sale al desaparecer, cada vez que pasa por la pantalla.
  // Al salir guarda por qué lado se fue (arriba o abajo): al volver, entra desde ese mismo lado.
  let io = null;
  const OFF = '-26px', ON = '26px';
  function reveal(list) {
    if (!list.length) return;
    if (!io) {
      io = new IntersectionObserver((entries) => {
        const entering = entries.filter((en) => en.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
        entries.filter((en) => !en.isIntersecting).forEach((en) => {
          const el = en.target, above = en.boundingClientRect.top < innerHeight / 2;
          if (el.classList.contains('rv')) el.style.setProperty('--ty', above ? OFF : ON);
          if (el.classList.contains('rh')) el.style.setProperty('--wy', above ? '-108%' : '108%');
          el.classList.remove('in');
        });
        entering.forEach((en, k) => { // los que entran juntos lo hacen en cascada corta
          const el = en.target;
          if (el.classList.contains('rv')) el.style.setProperty('--d', Math.min(k, 5) * 0.08 + 's');
          el.classList.add('in');
        });
      }, { rootMargin: '-6% 0px -6% 0px', threshold: 0 });
    }
    list.forEach((el) => io.observe(el));
  }
  $$('.rh').forEach(splitWords);
  const animated = [...$$('.rh'), ...$$('.rv'), ...$$('.lp-sec')];
  if ('IntersectionObserver' in window && !calm()) reveal(animated);
  else animated.forEach((el) => el.classList.add('in'));
})();
