/* IMPULZ - calendario propio para los campos de fecha (reemplaza el calendario del navegador).
   Convierte cada <input type="date"> en un campo de solo lectura (el valor sigue siendo AAAA-MM-DD) y abre un calendario grande
   con el tema de la página. Al elegir un día dispara 'input' y 'change', así que el resto del código no cambia.
   Respeta max= / min=, resalta el rango cuando hay un par data-pfrom / data-pto y se cierra con Esc o al tocar fuera. */
(function () {
  'use strict';
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIA = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; };
  const todayISO = () => { const t = new Date(); return iso(t.getFullYear(), t.getMonth(), t.getDate()); };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';
  const fmt = (s) => { const p = parse(s); return p ? `${p.d} de ${MES[p.m].slice(0, 3)}. ${p.y}` : ''; };

  let pop = null, target = null, view = null, lastFocus = null;

  function upgrade(inp) {
    if (inp.dataset.dp) return;
    inp.dataset.dp = '1';
    inp._max = inp.getAttribute('max') || ''; inp._min = inp.getAttribute('min') || '';
    inp.type = 'text'; inp.readOnly = true; inp.setAttribute('inputmode', 'none'); inp.setAttribute('autocomplete', 'off');
    inp.classList.add('dp-input'); if (!inp.placeholder) inp.placeholder = 'Elegir fecha';
    inp.setAttribute('aria-haspopup', 'dialog');
  }
  const scan = (root) => (root.querySelectorAll ? root.querySelectorAll('input[type=date]') : []).forEach(upgrade);
  scan(document);
  new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches && n.matches('input[type=date]')) upgrade(n); scan(n); } }))).observe(document.documentElement, { childList: true, subtree: true });

  function limits() { return { max: target._max || '', min: target._min || '' }; }
  function rangeOf() { // si el campo es parte de Desde/Hasta, devuelve el otro extremo para pintar el rango
    const box = target.closest('.pbar-r'); if (!box) return null;
    const f = box.querySelector('[data-pfrom]'), t = box.querySelector('[data-pto]');
    if (!f || !t || !f.value || !t.value) return null;
    return f.value <= t.value ? [f.value, t.value] : [t.value, f.value];
  }

  function build() {
    pop = document.createElement('div');
    pop.className = 'dp-back'; pop.setAttribute('data-lenis-prevent', '');
    pop.innerHTML = '<div class="dp" role="dialog" aria-modal="true" aria-label="Elegir fecha"><div class="dp-head"><button type="button" class="dp-nav" data-dp="prev" aria-label="Mes anterior">‹</button><div class="dp-title"><select data-dp="month" aria-label="Mes"></select><select data-dp="year" aria-label="Año"></select></div><button type="button" class="dp-nav" data-dp="next" aria-label="Mes siguiente">›</button></div><div class="dp-week"></div><div class="dp-grid" role="grid"></div><div class="dp-foot"><span class="dp-sel"></span><span><button type="button" class="dp-btn" data-dp="today">Hoy</button><button type="button" class="dp-btn" data-dp="close">Cerrar</button></span></div></div>';
    pop.querySelector('.dp-week').innerHTML = DIA.map((d) => `<span>${d}</span>`).join('');
    pop.querySelector('[data-dp=month]').innerHTML = MES.map((m, i) => `<option value="${i}">${m[0].toUpperCase() + m.slice(1)}</option>`).join('');
    pop.addEventListener('mousedown', (e) => { if (e.target === pop) close(); });
    pop.addEventListener('click', onClick);
    pop.addEventListener('change', (e) => { const k = e.target.dataset.dp; if (k === 'month') view.m = +e.target.value; else if (k === 'year') view.y = +e.target.value; draw(); });
    pop.addEventListener('keydown', onKey);
    document.body.appendChild(pop);
  }

  function draw() {
    const { max, min } = limits(), sel = target.value, rg = rangeOf(), tod = todayISO();
    const mon = pop.querySelector('[data-dp=month]'), yr = pop.querySelector('[data-dp=year]');
    const y0 = Math.min(view.y, 2020), y1 = Math.max(view.y, parse(max) ? parse(max).y : new Date().getFullYear() + 1);
    let opts = ''; for (let y = y1; y >= y0; y--) opts += `<option value="${y}">${y}</option>`;
    yr.innerHTML = opts; yr.value = view.y; mon.value = view.m;
    const first = (new Date(view.y, view.m, 1).getDay() + 6) % 7, days = new Date(view.y, view.m + 1, 0).getDate();
    let h = '';
    for (let i = 0; i < first; i++) h += '<span class="dp-empty"></span>';
    for (let d = 1; d <= days; d++) {
      const v = iso(view.y, view.m, d), off = (max && v > max) || (min && v < min);
      const cls = ['dp-day', v === sel ? 'sel' : '', v === tod ? 'today' : '', rg && v > rg[0] && v < rg[1] ? 'in' : '', rg && v === rg[0] ? 'edge-l' : '', rg && v === rg[1] ? 'edge-r' : ''].filter(Boolean).join(' ');
      h += `<button type="button" class="${cls}" data-day="${v}" ${off ? 'disabled' : ''} ${v === sel ? 'aria-pressed="true"' : ''} aria-label="${d} de ${MES[view.m]} de ${view.y}">${d}</button>`;
    }
    pop.querySelector('.dp-grid').innerHTML = h;
    pop.querySelector('.dp-sel').textContent = sel ? 'Elegido: ' + fmt(sel) : 'Elige un día';
    const nx = pop.querySelector('[data-dp=next]'); const nm = new Date(view.y, view.m + 1, 1);
    nx.disabled = !!(max && iso(nm.getFullYear(), nm.getMonth(), 1) > max);
  }

  function pick(v) {
    target.value = v;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
    close();
  }
  function onClick(e) {
    const day = e.target.closest('[data-day]'); if (day) return pick(day.dataset.day);
    const b = e.target.closest('button[data-dp]'); if (!b) return;
    const k = b.dataset.dp;
    if (k === 'prev' || k === 'next') { const d = new Date(view.y, view.m + (k === 'next' ? 1 : -1), 1); view.y = d.getFullYear(); view.m = d.getMonth(); draw(); }
    else if (k === 'today') { const { max, min } = limits(), t = todayISO(); pick(max && t > max ? max : min && t < min ? min : t); }
    else if (k === 'close') close();
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    const cur = document.activeElement;
    if (!cur || !cur.dataset || !cur.dataset.day) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!step) return;
    e.preventDefault();
    const p = parse(cur.dataset.day), d = new Date(p.y, p.m, p.d + step), v = iso(d.getFullYear(), d.getMonth(), d.getDate()), { max, min } = limits();
    if ((max && v > max) || (min && v < min)) return;
    view = { y: d.getFullYear(), m: d.getMonth() }; draw();
    const el = pop.querySelector(`[data-day="${v}"]`); if (el) el.focus();
  }

  function open(inp) {
    target = inp; lastFocus = inp;
    const p = parse(inp.value) || parse(todayISO()); view = { y: p.y, m: p.m };
    if (!pop) build();
    draw();
    pop.classList.add('show'); pop.classList.remove('out');
    document.documentElement.classList.add('dp-open');
    const f = pop.querySelector('.dp-day.sel:not([disabled])') || pop.querySelector('.dp-day.today:not([disabled])') || pop.querySelector('.dp-day:not([disabled])');
    (f || pop.querySelector('[data-dp=close]')).focus({ preventScroll: true });
  }
  function close() {
    if (!pop || !pop.classList.contains('show')) return;
    pop.classList.add('out');
    const fin = () => { pop.classList.remove('show', 'out'); document.documentElement.classList.remove('dp-open'); };
    if (calm()) fin(); else setTimeout(fin, 220);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  document.addEventListener('click', (e) => { const i = e.target.closest && e.target.closest('input.dp-input'); if (i && !i.disabled) { e.preventDefault(); open(i); } });
  document.addEventListener('keydown', (e) => { const i = e.target; if (i && i.classList && i.classList.contains('dp-input') && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) { e.preventDefault(); open(i); } });
})();
