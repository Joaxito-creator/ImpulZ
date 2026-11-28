/* IMPULZ - /acceso: entrar o crear cuenta y, al iniciar sesión, la animación:
   cae un rayo -> en la chispa aparece el logo (símbolo) -> se achica -> aparece el nombre -> los 4 módulos giran 2 veces -> quedan fijos para elegir.
   Rendimiento: WAAPI (opacity/transform) para el rayo y el logo; un solo requestAnimationFrame para la órbita, que solo escribe `transform`
   (4 elementos, sin leer el layout en cada cuadro). "Reducir animaciones" salta directo al selector. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.motion === 'reduced';

  /* ---------------- Fondo shader (el mismo de la landing) ---------------- */
  const shaderRoot = $('#shader-gradient-root');
  import('/shader/shader-gradient.js').then(() => window.mountShaderGradient?.(shaderRoot)).catch(console.error);

  /* ---------------- Entrar / Crear cuenta ---------------- */
  const form = $('#ac-form'), note = $('#acErr'), go = $('#acGo'), goTxt = $('#acGoTxt');
  const tabsBox = $('.ac-tabs'), tabs = $$('.ac-tabs [role=tab]');
  const p2wrap = $('#p2wrap');
  let mode = 'login';
  let accountType = 'entrepreneur';
  const typeOptions = $$('.ac-type-option');
  typeOptions.forEach((b) => b.addEventListener('click', () => {
    accountType = b.dataset.accountType;
    typeOptions.forEach((x) => { const on = x === b; x.classList.toggle('selected', on); x.setAttribute('aria-pressed', String(on)); });
    say(accountType === 'buyer' ? 'Entrarás directamente al Mercado de productos.' : HINT[mode]);
  }));
  const HINT = {
    login: 'Al entrar podrás elegir por dónde empezar.',
    register: 'Usuario: 3 a 30 letras, números o guion bajo. Clave: mínimo 6 caracteres.'
  };
  function say(msg, isErr) { note.textContent = msg; note.classList.toggle('err', !!isErr); }

  // El recuadro mantiene siempre el mismo tamaño: la 2ª clave ocupa su lugar pero solo se ve al crear cuenta
  function setMode(m, focus) {
    mode = m;
    const reg = m === 'register';
    tabsBox.classList.toggle('reg', reg);
    tabs.forEach((t) => { const on = t.dataset.mode === m; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    form.setAttribute('aria-labelledby', 'tab-' + m);
    $('#acTitle').textContent = reg ? 'Crea tu cuenta' : 'Bienvenido de vuelta';
    $('#acSub').textContent = reg ? 'Gratis y listo en un minuto.' : 'Entra con tu usuario y tu clave.';
    goTxt.textContent = reg ? 'Crear mi cuenta' : 'Entrar';
    p2wrap.classList.toggle('off', !reg); p2wrap.inert = !reg; $('#slotbox').classList.toggle('login', !reg);
    if (!reg) $('#p2').value = '';
    $('#p').autocomplete = reg ? 'new-password' : 'current-password';
    say(HINT[m]);
    try { history.replaceState(null, '', reg ? '#crear' : location.pathname); } catch (e) { /* sin historial */ }
    if (focus) $('#u').focus();
  }
  tabs.forEach((t, i) => {
    t.onclick = () => setMode(t.dataset.mode, true);
    t.onkeydown = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = tabs[(i + 1) % 2]; n.focus(); setMode(n.dataset.mode); }
    };
  });
  setMode(location.hash === '#crear' ? 'register' : 'login');

  const eye = $('.ac-eye');
  eye.onclick = () => {
    const p = $('#p'), show = p.type === 'password';
    p.type = show ? 'text' : 'password';
    eye.setAttribute('aria-pressed', show); eye.setAttribute('aria-label', show ? 'Ocultar clave' : 'Mostrar clave');
    eye.firstElementChild.firstElementChild.setAttribute('href', show ? '#i-eye-off' : '#i-eye');
  };

  function fail(msg, field) {
    say(msg, true);
    form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
    if (field) field.focus();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = $('#u').value.trim(), password = $('#p').value;
    say(HINT[mode]);
    if (!username) return fail('Escribe tu usuario.', $('#u'));
    if (mode === 'register') {
      if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) return fail('El usuario debe tener 3 a 30 letras, números o guion bajo.', $('#u'));
      if (password.length < 6) return fail('La clave debe tener al menos 6 caracteres.', $('#p'));
      if (password !== $('#p2').value) return fail('Las dos claves no coinciden.', $('#p2'));
    } else if (!password) return fail('Escribe tu clave.', $('#p'));

    go.disabled = true; goTxt.textContent = mode === 'register' ? 'Creando…' : 'Entrando…';
    try {
      const r = await fetch('/api/' + mode, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password, accountType }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Ocurrió un error. Intenta de nuevo.');
      play(d.user, true);
    } catch (x) {
      go.disabled = false; goTxt.textContent = mode === 'register' ? 'Crear mi cuenta' : 'Entrar';
      fail(x instanceof TypeError ? 'Sin conexión con el servidor. Revisa tu red.' : x.message);
    }
  });

  /* ---------------- Escenario ---------------- */
  const NS = 'http://www.w3.org/2000/svg';
  const stage = $('#acStage'), auth = $('#acAuth'), top = $('#acTop');
  const dim = $('#aDim'), bolt = $('#aBolt'), burst = $('#aBurst'), sparks = $('#aSparks');
  const core = $('#aCore'), markEl = $('#aMark'), nameEl = $('#aName');
  const mods = $$('.ac-mod').map((el, i) => ({ el, base: -Math.PI / 2 + i * Math.PI / 2, soon: el.classList.contains('soon') }));

  let rx = 300, ry = 200, hitY = -27, settled = false, token = 0, anims = [], raf = 0;

  // Tamaño de la órbita según la pantalla (solo se calcula al iniciar y al cambiar el tamaño)
  function geo() {
    const w = innerWidth, h = innerHeight, small = w < 640;
    rx = small ? Math.min(w * 0.33, 150) : Math.min(w * 0.34, 400);
    ry = small ? Math.min(h * 0.22, 180) : Math.min(h * 0.225, 220);
    // punto donde cae el rayo: el centro del símbolo del logo
    hitY = core.offsetTop + markEl.offsetTop + markEl.offsetHeight / 2;
    burst.style.transform = sparks.style.transform = 'translate3d(0,' + hitY + 'px,0)';
    burst.style.top = burst.style.left = '-130px';
  }
  addEventListener('resize', () => { geo(); if (settled) place(1); }, { passive: true });

  // Ritmo medio y parejo: ni arranca lento ni frena de golpe (mezcla de lineal y seno)
  const easeSpin = (t) => 0.4 * t + 0.6 * (0.5 - Math.cos(Math.PI * t) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  // p: 0 = módulos dentro del logo; 1 = posición final. En medio dan exactamente 2 vueltas.
  function place(p) {
    const turn = easeSpin(p) * Math.PI * 4;         // 2 vueltas
    const grow = easeOut(Math.min(1, p / 0.38));    // se alejan del logo al empezar
    const sc = (0.25 + 0.75 * grow).toFixed(3);
    for (const m of mods) {
      const a = m.base + turn;
      m.el.style.transform = 'translate3d(' + (Math.cos(a) * rx * grow).toFixed(1) + 'px,' + (Math.sin(a) * ry * grow).toFixed(1) + 'px,0) scale(' + sc + ')';
    }
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function anim(el, frames, opts) {
    const a = el.animate(frames, Object.assign({ fill: 'forwards' }, opts));
    anims.push(a); return a.finished.catch(() => {});
  }

  /* ----- Rayo real: línea quebrada (desplazamiento del punto medio) con ramas; se dibuja de arriba hacia abajo ----- */
  function jag(ax, ay, bx, by, disp, depth) {
    if (!depth) return [[bx, by]];
    const mx = (ax + bx) / 2 + (Math.random() - 0.5) * 2 * disp, my = (ay + by) / 2 + (Math.random() - 0.5) * disp * 0.5;
    return jag(ax, ay, mx, my, disp / 2, depth - 1).concat(jag(mx, my, bx, by, disp / 2, depth - 1));
  }
  const toD = (pts) => 'M' + pts.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L');
  function strokePath(d, w, color, extra) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d); p.setAttribute('pathLength', '1');
    p.setAttribute('fill', 'none'); p.setAttribute('stroke', color); p.setAttribute('stroke-width', w);
    p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    p.style.strokeDasharray = '1'; p.style.strokeDashoffset = '1';
    if (extra) p.setAttribute('opacity', extra);
    bolt.appendChild(p); return p;
  }
  // Devuelve una función que dibuja el rayo y una promesa cuando llega al suelo
  function drawBolt(dur) {
    bolt.textContent = '';
    const startY = -(innerHeight / 2) - 30, startX = (Math.random() - 0.5) * innerWidth * 0.16;
    const len = Math.hypot(startX, hitY - startY);
    const main = [[startX, startY]].concat(jag(startX, startY, 0, hitY, len * 0.2, 6));
    const bolts = [{ pts: main, delay: 0, dur, k: 1 }];
    // ramas: nacen de puntos de la línea principal cuando el rayo pasa por ahí
    [0.28, 0.5, 0.7].forEach((f) => {
      const i = Math.floor(main.length * f), o = main[i], dir = Math.random() < 0.5 ? -1 : 1;
      const ex = o[0] + dir * (60 + Math.random() * 90), ey = o[1] + 70 + Math.random() * 90;
      const pts = [o].concat(jag(o[0], o[1], ex, ey, 26, 4));
      bolts.push({ pts, delay: dur * (i / main.length), dur: dur * 0.3, k: 0.55 });
    });
    const layers = [[16, 'rgba(244,185,66,.26)'], [6, '#FFD25A'], [2.2, '#FFFBE6']];
    const ps = [];
    for (const b of bolts) {
      const d = toD(b.pts);
      for (const [w, c] of layers) ps.push({ el: strokePath(d, (w * b.k).toFixed(1), c), b });
    }
    return Promise.all(ps.map(({ el, b }) => anim(el, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: b.dur, delay: b.delay, easing: b === bolts[0] ? 'cubic-bezier(.35,0,.5,1)' : 'ease-out' })));
  }

  // Chispas que salen disparadas del punto de impacto
  function spawnSparks() {
    sparks.textContent = '';
    const N = 16;
    for (let i = 0; i < N; i++) {
      const el = document.createElement('i'); el.className = 'ac-sp'; sparks.appendChild(el);
      const a = (i / N) * 360 + (Math.random() - 0.5) * 18, r = 70 + Math.random() * 120, d = 700 + Math.random() * 500;
      anim(el, [
        { transform: 'rotate(' + a + 'deg) translateY(-12px) scaleY(.5)', opacity: 1 },
        { transform: 'rotate(' + a + 'deg) translateY(-' + (r * 0.7) + 'px) scaleY(1.5)', opacity: 1, offset: 0.35 },
        { transform: 'rotate(' + a + 'deg) translateY(-' + r + 'px) scaleY(.2)', opacity: 0 }
      ], { duration: d, easing: 'cubic-bezier(.1,.7,.3,1)' });
    }
  }

  function finalState() {
    token++; cancelAnimationFrame(raf);
    anims.forEach((a) => a.cancel()); anims = [];
    stage.classList.remove('intro');
    bolt.textContent = ''; sparks.textContent = '';
    for (const m of mods) m.el.style.opacity = '';
    geo(); place(1); settled = true;
    stage.classList.add('ready');
    const first = mods.find((m) => !m.soon);
    // el foco pasa al primer módulo para poder elegir con el teclado
    if (first) first.el.focus({ preventScroll: true });
  }

  async function intro() {
    const tk = ++token, alive = () => tk === token;
    geo(); place(0);
    stage.classList.add('intro');

    // 0) La pantalla se oscurece un poco para que luzca el rayo
    anim(dim, [{ opacity: 0 }, { opacity: 1 }], { duration: 800, easing: 'ease-out' });
    await wait(900); if (!alive()) return;

    // 1) Cae el rayo: se forma de arriba hacia abajo, quebrándose y echando ramas
    anim(bolt, [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1 }], { duration: 1200, easing: 'linear' });
    await drawBolt(1300);
    if (!alive()) return;
    // llegó al suelo: la energía parpadea un instante antes de explotar
    await anim(bolt, [{ opacity: 1 }, { opacity: 0.35, offset: 0.2 }, { opacity: 1, offset: 0.4 }, { opacity: 0.55, offset: 0.65 }, { opacity: 1 }], { duration: 650, easing: 'linear' });
    if (!alive()) return;

    // 2) La chispa explota (amarilla) y en ella aparece el logo
    anim(burst, [{ opacity: 1, transform: 'translate3d(0,' + hitY + 'px,0) scale(.15)' }, { opacity: 0.9, offset: 0.25 }, { opacity: 0, transform: 'translate3d(0,' + hitY + 'px,0) scale(1.7)' }], { duration: 750, easing: 'cubic-bezier(.1,.7,.2,1)' });
    spawnSparks();
    anim(bolt, [{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'ease-out' });
    anim(core, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(1.5)' }], { duration: 650, easing: 'cubic-bezier(.2,.9,.3,1)' });
    anim(dim, [{ opacity: 1 }, { opacity: 0 }], { duration: 2200, delay: 400, easing: 'ease-in-out' });
    await wait(1100); if (!alive()) return;

    // 3) El logo se achica hasta su tamaño final
    await anim(core, [{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 1100, easing: 'cubic-bezier(.65,0,.25,1)' });
    if (!alive()) return;

    // 4) Abajo del logo aparece el nombre
    await anim(nameEl, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 800, easing: 'ease-out' });
    if (!alive()) return;
    await wait(300); if (!alive()) return;

    // 5) Los módulos salen del logo y giran 2 veces hasta quedar en su lugar
    await new Promise((resolve) => {
      const DUR = 6000, t0 = performance.now();
      let shown = false;
      const frame = (now) => {
        if (!alive()) return resolve();
        const p = Math.min(1, (now - t0) / DUR);
        place(p);
        if (!shown) { shown = true; stage.classList.remove('intro'); }
        for (const m of mods) m.el.style.opacity = Math.min(1, p / 0.12);
        if (p < 1) raf = requestAnimationFrame(frame); else resolve();
      };
      raf = requestAnimationFrame(frame);
    });
    if (!alive()) return;
    finalState();
  }

  // withAnim=true solo justo después de entrar o crear la cuenta; si ya había sesión, se muestra directo el logo y los módulos
  function play(user, withAnim) {
    if (user.accountType === 'buyer') { location.replace('/app#mercado'); return; }
    $('#aHi').textContent = 'Hola, ' + user.username;
    auth.classList.add('leaving'); top.style.opacity = 0; top.style.pointerEvents = 'none';
    const start = () => {
      auth.hidden = true; stage.hidden = false;
      if (withAnim && !calm()) intro();
      else { geo(); finalState(); if (!withAnim) stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: 'ease-out' }); }
    };
    if (withAnim && !calm()) setTimeout(start, 420); else start();
  }

  /* ---------------- Elegir módulo ---------------- */
  const out = document.createElement('div'); out.className = 'ac-out'; document.body.appendChild(out);
  mods.forEach((m) => {
    m.el.addEventListener('click', (e) => {
      e.preventDefault();
      if (!settled) return;
      if (m.soon) {
        $('#aSub').textContent = 'El Centro de oportunidades estará disponible pronto. Elige otro módulo por ahora.';
        return;
      }
      m.el.classList.add('sel'); stage.classList.add('choosing');
      setTimeout(() => out.classList.add('on'), 220);
      setTimeout(() => { location.href = m.el.dataset.go; }, 520);
    });
  });

  /* ---------------- Si ya hay sesión: va directo al selector (sin animación) ---------------- */
  auth.style.visibility = 'hidden';
  fetch('/api/me').then((r) => r.json()).then((d) => {
    if (d.user) { auth.style.visibility = ''; play(d.user, false); } else auth.style.visibility = '';
  }).catch(() => { auth.style.visibility = ''; });
})();
