// Modulo 4 - Centro de Oportunidades (interfaz Liquid Glass). Todo se toca o se desliza: no hay formularios ni cuestionarios.
// Usa de app.js: api, esc, toast, me, tab, render.
(function () {
  window.IMPULZ_MARK = window.IMPULZ_MARK || '<span class="opp-mark" role="img" aria-label="IMPULZ"></span>';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GROUPS = {
    dinero: { label: 'Dinero', ask: 'Necesito dinero', icon: '💰', help: 'Préstamos, premios y concursos para tener dinero para tu negocio.' },
    negocio: { label: 'Negocio', ask: 'Ordenar mi negocio', icon: '🏢', help: 'Trámites sencillos para que tu negocio sea reconocido y protegido.' },
    clases: { label: 'Clases', ask: 'Aprender gratis', icon: '📚', help: 'Cursos y ayuda de expertos para que tu negocio mejore.' },
    venta: { label: 'Vender', ask: 'Vender más', icon: '🛍️', help: 'Lugares y formas de encontrar más clientes.' }
  };
  const LEVEL = { 'Fácil': ['🟢', 'Fácil'], 'Medio': ['🟡', 'Medio'], 'Avanzado': ['🔴', 'Más difícil'] };
  const STAGES = [['saved', 'Guardada'], ['preparing', 'Preparando'], ['applied', 'Ya postulé']];
  const S = { view: 'home', items: [], alerts: [], about: null, stats: null };
  let root = null;

  // ---------- Datos: con cuenta se guardan en el servidor; sin cuenta, en este dispositivo ----------
  const LS = 'impulz_opp_local';
  const local = {
    read() { try { return JSON.parse(localStorage.getItem(LS)) || { stage: {}, checks: {} }; } catch (e) { return { stage: {}, checks: {} }; } },
    write(d) { try { localStorage.setItem(LS, JSON.stringify(d)); } catch (e) { /* sin almacenamiento */ } }
  };
  async function load() {
    const d = await api('/api/opps'); S.items = d.items; S.alerts = d.alerts || []; S.about = d.about; S.stats = d.stats;
    if (!me) { const l = local.read(); S.items.forEach((o) => { o.stage = l.stage[o.id] || null; o.checks = l.checks[o.id] || []; }); }
  }
  async function setStage(o, stage) {
    if (me) await api(`/api/opps/${o.id}/stage`, 'POST', { stage: stage || 'none' });
    else { const d = local.read(); if (stage) d.stage[o.id] = stage; else delete d.stage[o.id]; local.write(d); }
    o.stage = stage;
  }
  async function setCheck(o, i, on) {
    if (me) await api(`/api/opps/${o.id}/check`, 'POST', { req: i, on });
    else { const d = local.read(), a = new Set(d.checks[o.id] || []); on ? a.add(i) : a.delete(i); d.checks[o.id] = [...a]; local.write(d); }
    o.checks = on ? [...new Set([...o.checks, i])] : o.checks.filter((x) => x !== i);
  }

  // ---------- Textos simples ----------
  const fmt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('es-PE', { day: 'numeric', month: 'long' });
  const timeText = (o) => o.status === 'proxima' ? `Abre en ${o.opensIn} días` : o.status === 'permanente' ? 'Siempre abierta' : o.daysLeft < 0 ? 'Ya cerró' : o.daysLeft === 0 ? 'Cierra hoy' : `Cierra en ${o.daysLeft} día${o.daysLeft === 1 ? '' : 's'}`;
  const costShort = (o) => (/^Gratis/.test(o.cost) ? 'Gratis' : /préstamo/i.test(o.cost) ? 'Se devuelve' : 'Pago pequeño');
  const first = (t) => { const s = String(t || '').split('. ')[0]; return s.endsWith('.') ? s : s + '.'; };
  const parseReq = (r) => { const [head, help = ''] = String(r).split('|').map((s) => s.trim()); const m = head.match(/^(\S+)\s+(.+)$/u); return m && !/^[A-Za-zÁÉÍÓÚÑáéíóúñ0-9]/.test(m[1]) ? { icon: m[1], name: m[2], help } : { icon: '📌', name: head, help }; };
  const steps = (o) => (o.steps && o.steps.length ? o.steps : ['Lee con calma lo que necesitas', 'Reúne tus documentos y datos', 'Usa la guía de IMPULZ para preparar lo que necesitarás y verificar las condiciones']);
  const ready = (o) => o.checks.length;
  const ring = (p, txt, cls = '') => `<svg class="rg ${cls}" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18"/><circle class="v" cx="22" cy="22" r="18" stroke-dasharray="${(Math.max(0.04, Math.min(1, p)) * 113).toFixed(1)} 113" transform="rotate(-90 22 22)"/><text x="22" y="26.5" text-anchor="middle">${txt}</text></svg>`;
  const chips = (o) => `<span class="ch">${LEVEL[o.level][0]} ${LEVEL[o.level][1]}</span><span class="ch">${costShort(o)}</span><span class="ch ${o.status === 'pronto' ? 'warn' : ''}">${timeText(o)}</span>${o.stage ? '<span class="ch ok">⭐ Guardada</span>' : ''}`;
  const order = (a, b) => ['Fácil', 'Medio', 'Avanzado'].indexOf(a.level) - ['Fácil', 'Medio', 'Avanzado'].indexOf(b.level) || (a.daysLeft ?? 999) - (b.daysLeft ?? 999);

  function reveal(scope) {
    const els = (scope || document).querySelectorAll('[data-reveal]:not(.in)');
    if (reduce || !('IntersectionObserver' in window)) return els.forEach((e) => e.classList.add('in'));
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
    els.forEach((e) => io.observe(e));
  }
  if (!window.__lgGlow) { // brillo de cristal que sigue al dedo o al mouse
    window.__lgGlow = 1;
    document.addEventListener('pointermove', (e) => { const g = e.target.closest && e.target.closest('.glass'); if (!g) return; const r = g.getBoundingClientRect(); g.style.setProperty('--mx', e.clientX - r.left + 'px'); g.style.setProperty('--my', e.clientY - r.top + 'px'); }, { passive: true });
  }

  // ---------- Barra superior ----------
  const chrome = () => `<nav class="lg-tabs glass" aria-label="Secciones del Centro de oportunidades">${[['home','Inicio','🏠'],...Object.entries(GROUPS).map(([k,g])=>[k,g.label,g.icon]),['pasos','Mis pasos','⭐']].map(([k,l,i])=>`<button data-v="${k}" aria-current="${S.view===k}"><i>${i}</i><span>${l}</span></button>`).join('')}</nav>`;
  function bindChrome(scope) { scope.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => window.goTo(b.dataset.v))); }
  window.oppAuthChrome = () => {};
  window.goTo = (k) => { S.view = GROUPS[k] || k === 'pasos' ? k : 'home'; tab = 'oportunidades'; render(); window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); }; window.goToOpp = window.goTo;
  window.oppLive = () => {};
  window.oppChanged = () => { if (!root || !root.isConnected || tab !== 'oportunidades' || document.querySelector('.sheet-ov')) return; load().then(draw).catch(() => {}); };

  window.viewOpps = async function (v) {
    root = v;
    if (!S.items.length) v.innerHTML = chrome() + '<div class="lg-wrap"><p class="lg-load">Buscando oportunidades para ti…</p></div>';
    try { await load(); } catch (e) { toast(e.message, 'err'); }
    draw();
  };
  function draw() {
    root.innerHTML = chrome() + '<div class="lg-wrap" id="lgm"></div>';
    ({ home, pasos })[S.view] ? ({ home, pasos })[S.view]() : group(S.view);
    bindChrome(root); reveal(root);
  }
  const openers = (scope) => scope.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => openSheet(S.items.find((x) => x.id === b.dataset.o), b)));

  // ---------- Inicio ----------
  function home() {
    const soon = S.items.filter((o) => o.status === 'pronto').sort((a, b) => a.daysLeft - b.daysLeft);
    const A = S.about, st = S.stats, li = (a) => a.map((x) => `<li>${esc(x)}</li>`).join('');
    $('#lgm').innerHTML = `
      <section class="lg-hero glass" data-reveal><div class="hero-mark">${window.IMPULZ_MARK}</div>
        <div><h1>Oportunidades explicadas desde cero</h1><p>No necesitas saber de negocios ni trámites. Cada tarjeta te explica qué es, para quién sirve, qué puedes conseguir y cómo prepararte, con palabras sencillas.</p><div class="hero-note">✨ Empieza por una opción que te interese. Todo se abre en esta misma interfaz.</div><div class="hero-actions"><button class="btn-pri" id="routeStart">Encontrar mi ruta <span aria-hidden="true">↗</span></button><span class="hero-caption">3 preguntas · recomendaciones orientativas</span></div></div></section>
      <h2 class="sec" data-reveal>¿Qué necesitas hoy?</h2>
      <div class="tiles">${Object.entries(GROUPS).map(([k, g], i) => `<button class="tile glass t-${k}" data-v="${k}" data-reveal style="--i:${i}"><span class="ti">${g.icon}</span><b>${g.ask}</b><span>${g.help}</span><em>${S.items.filter((o) => o.tipo === k).length} opciones</em></button>`).join('')}</div>
      ${soon.length ? `<h2 class="sec" data-reveal>Cierran pronto <small>No las dejes pasar</small></h2><div class="hscroll">${soon.map((o) => `<button class="sn glass t-${o.tipo}" data-o="${o.id}" data-reveal>${ring(o.daysLeft / 45, o.daysLeft, 'warn')}<span><b>${o.icon} ${esc(o.title)}</b><small>${timeText(o)}</small></span></button>`).join('')}</div>` : ''}
      <h2 class="sec" data-reveal>Así funciona</h2>
      <div class="how">${[['👆', 'Elige', 'Toca lo que necesitas hoy: dinero, negocio, clases o dónde vender.'], ['👀', 'Mira qué necesitas', 'Te mostramos qué datos o papeles piden, y qué significa cada uno.'], ['🚶', 'Sigue los pasos', 'Te explicamos cómo prepararte con palabras sencillas, dentro de IMPULZ.']]
        .map(([e, t, d], i) => `<div class="hw glass" data-reveal style="--i:${i}"><span class="hn">${i + 1}</span><i>${e}</i><b>${t}</b><span>${d}</span></div>`).join('')}</div>
      <h2 class="sec" data-reveal>Cuidado con las estafas <small>Desliza →</small></h2>
      <div class="hscroll" tabindex="0" aria-label="Avisos contra estafas">${S.alerts.map((a) => `<article class="al glass" data-reveal><i>${a.icon}</i><b>${esc(a.title)}</b><span>${esc(a.text)}</span></article>`).join('')}</div>
      ${A ? `<details class="why glass" data-reveal><summary>¿Por qué existe esto?</summary><div class="why-g"><div><h4>El problema</h4><p>${esc(A.problem)}</p></div><div><h4>A quiénes ayuda</h4><ul>${li(A.affects)}</ul></div>
        <div><h4>ODS ${A.ods.num}: ${esc(A.ods.name)}</h4><p>${esc(A.ods.target)}</p></div><div><h4>Lo que no hacemos</h4><ul>${li(A.limits)}</ul></div>
        <div class="why-k"><h4>Datos reales de IMPULZ</h4><span><b>${st.views}</b> consultas</span><span><b>${st.people}</b> personas</span><span><b>${st.saved}</b> guardadas</span><span><b>${st.checks}</b> requisitos listos</span></div></div></details>` : ''}`;
    $('#lgm').querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => window.goTo(b.dataset.v)));
    openers($('#lgm'));
    const routeStart = $('#routeStart'); if (routeStart) routeStart.onclick = advisor;
  }

  // ---------- Orientador de ruta: recomendaciones locales, sin recopilar datos personales ----------
  function advisor() {
    const modal = document.createElement('div'); modal.className = 'route-ov';
    const choices = [
      {q:'¿Qué quieres conseguir ahora?', opts:[['dinero','Encontrar financiamiento o concursos'],['negocio','Ordenar o formalizar mi negocio'],['clases','Aprender una habilidad'],['venta','Encontrar clientes y vender']]},
      {q:'¿En qué etapa estás?', opts:[['idea','Solo tengo una idea'],['inicio','Estoy empezando'],['ventas','Ya vendo'],['crecimiento','Quiero crecer o mejorar']]},
      {q:'¿Cómo quieres empezar?', opts:[['simple','Con algo sencillo y gratuito'],['guia','Necesito una guía paso a paso'],['investigar','Puedo revisar requisitos y preparar documentos']]}
    ];
    let step=0, selected=[];
    function paint(){
      const q=choices[step]; modal.innerHTML=`<section class="route-dialog glass" role="dialog" aria-modal="true" aria-labelledby="routeQ"><button class="route-close" aria-label="Cerrar">×</button><div class="route-progress"><i style="width:${(step+1)/3*100}%"></i></div><span class="route-kicker">ORIENTADOR IMPULZ · ${step+1}/3</span><h2 id="routeQ">${q.q}</h2><div class="route-options">${q.opts.map(([v,t])=>`<button data-choice="${v}" class="route-option${selected[step]===v?' chosen':''}">${t}<span>›</span></button>`).join('')}</div><div class="route-foot"><button class="btn-sec" id="routeBack" ${step===0?'disabled':''}>Atrás</button><span>Sin datos personales</span></div></section>`;
      modal.querySelector('.route-close').onclick=close; modal.onclick=e=>{if(e.target===modal)close()};
      modal.querySelector('#routeBack').onclick=()=>{if(step){step--;paint()}};
      modal.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{selected[step]=b.dataset.choice;if(step<2){step++;paint()}else result()});
    }
    function result(){
      const kind=selected[0],stage=selected[1],effort=selected[2];
      const list=S.items.filter(o=>o.tipo===kind).sort(order).slice(0,4);
      const intro=stage==='idea'?'Prioriza aprendizaje y preparación antes de comprometer dinero.':stage==='inicio'?'Busca opciones simples y reúne información básica.':stage==='ventas'?'Ordena tus gastos, requisitos y registros antes de postular.':'Compara alternativas y prepara un plan que puedas comprobar.';
      modal.innerHTML=`<section class="route-dialog glass" role="dialog" aria-modal="true"><button class="route-close" aria-label="Cerrar">×</button><span class="route-kicker">TU RUTA SUGERIDA</span><h2>Una ruta para empezar</h2><p class="route-summary">${esc(intro)} ${effort==='simple'?'Empieza por pasos gratuitos y de bajo riesgo.':effort==='guia'?'Usa la orientación de cada ficha para preparar tu siguiente paso.':'Prepara una lista y verifica condiciones vigentes antes de postular.'}</p><div class="route-results">${list.length?list.map(o=>`<button class="route-result" data-o="${o.id}"><span class="route-icon">${o.icon}</span><span><b>${esc(o.title)}</b><small>${esc(o.what)}</small></span><i>›</i></button>`).join(''):'<p>No hay recomendaciones disponibles en este grupo ahora.</p>'}</div><div class="route-disclaimer">Las sugerencias son orientativas. Los ejemplos y convocatorias deben comprobarse en la institución que los publica. IMPULZ no confirma elegibilidad ni resultados.</div><button class="btn-pri route-reset" id="routeRestart">Volver a empezar</button></section>`;
      modal.querySelector('.route-close').onclick=close; modal.onclick=e=>{if(e.target===modal)close()};
      modal.querySelector('#routeRestart').onclick=()=>{step=0;selected=[];paint()};
      modal.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{close();openSheet(S.items.find(x=>x.id===b.dataset.o),null)});
    }
    function close(){modal.remove();document.body.classList.remove('lg-lock')}
    document.body.classList.add('lg-lock');document.body.append(modal);paint();
  }

  // ---------- Un grupo: camino ordenado de lo mas facil a lo mas dificil ----------
  function group(k) {
    const g = GROUPS[k], list = S.items.filter((o) => o.tipo === k).sort(order);
    $('#lgm').innerHTML = `<section class="ghead glass t-${k}" data-reveal><span class="ti">${g.icon}</span><div><h1>${g.ask}</h1><p>${g.help}</p><small>Sigue el camino: empieza por la 1, que es la más fácil.</small></div></section>
      <ol class="path">${list.map((o, i) => `<li class="stop t-${k}" data-reveal style="--i:${i}"><span class="num">${i + 1}</span>
        <button class="oc glass" data-o="${o.id}"><span class="ci">${o.icon}</span><span class="cb"><b>${esc(o.title)}</b><span class="cs">${esc(o.what)}</span><span class="chs">${chips(o)}</span></span><span class="go">Ver cómo se hace</span></button></li>`).join('')}</ol>`;
    openers($('#lgm'));
  }

  // ---------- Mis pasos ----------
  function pasos() {
    const mine = S.items.filter((o) => o.stage && o.stage !== 'skip');
    if (!mine.length) { $('#lgm').innerHTML = `<section class="empty glass" data-reveal><span class="float">⭐</span><h1>Aquí verás lo que guardes</h1><p>Abre una oportunidad y toca "Guardar en mis pasos". Así sabrás siempre qué sigue.</p><button class="btn-pri" data-v="home">Ver oportunidades</button></section>`; $('#lgm').querySelector('[data-v]').onclick = () => window.goTo('home'); return; }
    const tot = mine.reduce((n, o) => n + o.reqs.length, 0), got = mine.reduce((n, o) => n + ready(o), 0);
    $('#lgm').innerHTML = `<section class="ghead glass t-negocio" data-reveal><span class="ti">⭐</span><div><h1>Mis pasos</h1><p>Vas ${got} de ${tot} requisitos listos en ${mine.length} oportunidad${mine.length === 1 ? '' : 'es'}.</p></div></section>
      <div class="mines">${mine.map((o, i) => { const rq = o.reqs.map(parseReq), miss = rq.find((_, j) => !o.checks.includes(j)); return `<article class="mine glass t-${o.tipo}" data-reveal style="--i:${i}">${ring(ready(o) / o.reqs.length, Math.round((ready(o) / o.reqs.length) * 100) + '%')}
        <div><b>${o.icon} ${esc(o.title)}</b><p class="muted">${miss ? 'Te falta: ' + esc(miss.name) : '¡Ya tienes todo! Entra a la página oficial.'}</p>
        <div class="seg" role="group" aria-label="En qué paso vas">${STAGES.map(([s, l]) => `<button data-m="${o.id}" data-s="${s}" aria-pressed="${o.stage === s}">${l}</button>`).join('')}</div>
        <div class="row2"><button class="btn-sec" data-o="${o.id}">Ver detalle</button><button class="btn-sec" data-q="${o.id}">Quitar</button></div></div></article>`; }).join('')}</div>`;
    openers($('#lgm'));
    $('#lgm').querySelectorAll('[data-m]').forEach((b) => (b.onclick = async () => { try { await setStage(S.items.find((x) => x.id === b.dataset.m), b.dataset.s); if (b.dataset.s === 'applied' && window.confetti) window.confetti(innerWidth / 2, innerHeight / 3); pasos(); reveal(root); } catch (e) { toast(e.message, 'err'); } }));
    $('#lgm').querySelectorAll('[data-q]').forEach((b) => (b.onclick = async () => { try { await setStage(S.items.find((x) => x.id === b.dataset.q), null); pasos(); reveal(root); } catch (e) { toast(e.message, 'err'); } }));
  }

  // ---------- Ficha: explicada con movimiento, de arriba hacia abajo ----------
  function timeline(o) {
    if (o.status === 'permanente') return '<div class="tl"><p><b>Siempre abierta.</b> Puedes empezar hoy mismo, sin apuro.</p></div>';
    if (o.status === 'proxima') return `<div class="tl"><p><b>Abre en ${o.opensIn} días</b> (el ${fmt(o.opens)}).</p></div>`;
    const total = Math.max(1, Math.round((Date.parse(o.closes) - Date.parse(o.opens)) / 864e5)), p = Math.min(96, Math.max(4, ((total - o.daysLeft) / total) * 100));
    return `<div class="tl"><div class="pgb"><i style="--p:${p}%"></i><span class="pin" style="left:${p}%">Hoy</span></div><div class="tl-dates"><span>Abrió el ${fmt(o.opens)}</span><span>Cierra el ${fmt(o.closes)}</span></div><p class="${o.daysLeft <= 7 ? 'warnt' : ''}"><b>${timeText(o)}.</b>${o.daysLeft <= 7 ? ' Empieza hoy.' : ''}</p></div>`;
  }
  function openSheet(o, opener) {
    if (!o) return;
    api(`/api/opps/${o.id}/view`, 'POST').catch(() => {});
    const el = document.createElement('div'); el.className = 'sheet-ov';
    const paint = (keep) => {
      const rq = o.reqs.map(parseReq), got = ready(o), all = got === rq.length;
      el.innerHTML = `<div class="sheet glass t-${o.tipo}" role="dialog" aria-modal="true" aria-label="${esc(o.title)}"><button class="x" aria-label="Cerrar">✕</button>
        <div class="sh-head"><span class="big-ic">${o.icon}</span><div><h2>${esc(o.title)}</h2><p class="muted">${esc(o.org)}. ${esc(o.who || '')}.</p></div></div>
        <div class="chs">${chips(o)}</div>
        <section data-reveal><h3>¿Qué es?</h3><p>${esc(o.what)}</p></section>
        ${o.gets ? `<section data-reveal><h3>¿Qué te dan?</h3><p class="gets">🎁 ${esc(o.gets)}</p></section>` : ''}
        <section data-reveal><h3>¿Cuándo?</h3>${timeline(o)}</section>
        <section data-reveal><h3>Lo que necesitas <small>Toca una tarjeta para ver qué es</small></h3>
          <div class="rqs">${rq.map((r, i) => `<div class="rq${keep && keep.has(i) ? ' flip' : ''}" data-i="${i}"><button class="rq-card" aria-label="${esc(r.name)}. Toca para ver qué significa"><span class="rq-in"><span class="rq-f"><i>${r.icon}</i><b>${esc(r.name)}</b><small>Toca para ver qué es</small></span><span class="rq-b"><p>${esc(r.help || 'Sin más detalles.')}</p></span></span></button>
            <button class="have" data-h="${i}" aria-pressed="${o.checks.includes(i)}">${o.checks.includes(i) ? '✓ Ya lo tengo' : 'Me falta'}</button></div>`).join('')}</div>
          <div class="rdy"><div class="pgb"><i style="--p:${(got / rq.length) * 100}%"></i></div><p><b>${all ? '¡Ya tienes todo!' : `Tienes ${got} de ${rq.length}`}</b>${all ? ' Ahora sigue los pasos.' : ''}</p></div></section>
        <section data-reveal><h3>Así se hace, paso a paso</h3><ol class="steps">${steps(o).map((s, i) => `<li data-reveal style="--i:${i}"><button class="sp" aria-pressed="false"><span class="n">${i + 1}</span><span>${esc(s)}</span></button></li>`).join('')}</ol></section>
        <p class="fine">${o.verified ? 'Información verificada el ' + esc(fmt(o.verified)) + '. ' : 'Dato de ejemplo: confirma fechas y requisitos en la página oficial antes de hacer algo. '}IMPULZ solo te orienta: no da dinero, no hace trámites por ti y no asegura que te acepten.</p>
        <div class="sh-bar"><button class="btn-sec" id="sv">${o.stage ? '✓ Guardada (toca para quitar)' : '⭐ Guardar en mis pasos'}</button><button class="btn-pri" id="guide">Ver ruta dentro de IMPULZ</button></div><div id="guidebox" class="guidebox glass" hidden><div class="orient-head"><span>🧭</span><div><b>Orientación práctica: empieza desde cero</b><small>Una ruta que puedes seguir aquí mismo, sin salir de IMPULZ.</small></div></div><div class="orient-grid"><article><h4>1. Aclara tu objetivo</h4><p>${esc(o.who || 'Piensa qué quieres conseguir con esta oportunidad.')}</p><p><b>Escribe:</b> ¿qué quiero conseguir y para qué lo usaría?</p></article><article><h4>2. Prepara una carpeta</h4><p>Reúne tus datos y documentos en una carpeta. No compartas contraseñas, claves bancarias ni códigos por chat.</p></article><article><h4>3. Haz un borrador</h4><p>Antes de llenar algo, escribe una descripción de tu negocio, qué vendes, quién compra y qué necesitas mejorar.</p></article><article><h4>4. Comprueba antes de decidir</h4><p>Revisa que la institución, los requisitos, las fechas y los costos sean reales. Esta ficha es orientativa y no confirma una convocatoria activa.</p></article></div><div class="orient-template"><b>✍️ Plantilla para organizarte</b><p>Mi negocio o idea: ______</p><p>Lo que quiero conseguir: ______</p><p>¿En qué lo usaría?: ______</p><p>Lo que ya tengo listo: ______</p><p>Mi siguiente paso: ______</p></div><div class="orient-foot">IMPULZ no cobra, no recibe tus documentos ni garantiza resultados. Si eres menor de edad, pide apoyo de un adulto de confianza para cualquier trámite, cuenta o decisión financiera.</div></div></div>`;
      const sh = el.querySelector('.sheet'); if (keep && keep.top) sh.scrollTop = keep.top;
      el.querySelector('.x').onclick = close; el.querySelector('.x').focus({ preventScroll: true });
      el.querySelectorAll('.rq-card').forEach((b) => (b.onclick = () => b.closest('.rq').classList.toggle('flip')));
      el.querySelectorAll('.sp').forEach((b) => (b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')));
      el.querySelectorAll('.have').forEach((b) => (b.onclick = async () => {
        const i = Number(b.dataset.h), on = !o.checks.includes(i), flips = new Set([...el.querySelectorAll('.rq.flip')].map((x) => Number(x.dataset.i))), top = sh.scrollTop;
        try { await setCheck(o, i, on); const k = flips; k.top = top; paint(k); el.querySelectorAll('[data-reveal]').forEach((x) => x.classList.add('in')); if (on && ready(o) === rq.length && window.confetti) window.confetti(innerWidth / 2, innerHeight / 2); } catch (e) { toast(e.message, 'err'); }
      }));
      el.querySelector('#guide').onclick = () => { const gb=el.querySelector('#guidebox'); gb.hidden=!gb.hidden; };
      el.querySelector('#sv').onclick = async () => { try { await setStage(o, o.stage ? null : 'saved'); toast(o.stage ? 'Guardada en Mis pasos' : 'Quitada de Mis pasos', 'ok'); if (o.stage && window.confetti) window.confetti(innerWidth / 2, innerHeight / 2); const t = sh.scrollTop; paint(new Set([...el.querySelectorAll('.rq.flip')].map((x) => Number(x.dataset.i)))); el.querySelector('.sheet').scrollTop = t; el.querySelectorAll('[data-reveal]').forEach((x) => x.classList.add('in')); } catch (e) { toast(e.message, 'err'); } };
      reveal(el);
    };
    const key = (e) => { if (e.key === 'Escape') close(); };
    function close() { el.classList.add('out'); setTimeout(() => el.remove(), 220); document.removeEventListener('keydown', key); document.body.classList.remove('lg-lock'); if (root && root.isConnected) { const y = window.scrollY; draw(); window.scrollTo(0, y); } if (opener && opener.focus) opener.focus({ preventScroll: true }); }
    el.onclick = (e) => { if (e.target === el) close(); };
    document.addEventListener('keydown', key); document.body.classList.add('lg-lock'); document.body.appendChild(el); paint();
  }
})();
