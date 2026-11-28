/* IMPULZ CRECE V20 — ajustes solicitados sobre V19 */
const v20Name = () => String(state?.displayName || '').trim() || 'emprendedor';
v19Name = v20Name;

/* Onboarding: nombre real + modalidad inicial, solo una vez. */
showExperienceSetup = function(user){
  const root=document.getElementById('authRoot');
  if(!root) return;
  document.body.classList.add('gate-mode');
  root.innerHTML=`<div class="v19-onboard-backdrop v20-onboard-backdrop"><section class="v19-onboard v20-onboard">
    <span class="v19-auth-eyebrow">TU PRIMER PASO EN IMPULZ</span>
    <h1>¿En qué etapa está tu emprendimiento?</h1>
    <p>Elige una modalidad. Toda la academia, sus clases y sus retos se adaptarán a esta decisión.</p>
    <div class="v19-onboard-grid v20-level-grid">
      <button type="button" data-level="nuevo"><span>🌱</span><b>Emprendedor nuevo</b><small>Desde los conceptos básicos hasta un nivel intermedio.</small><i>Elegir esta ruta ↗</i></button>
      <button type="button" data-level="avanzado"><span>🚀</span><b>Emprendedor experimentado</b><small>Estrategia, finanzas, operaciones y crecimiento avanzado.</small><i>Elegir esta ruta ↗</i></button>
    </div>
    <small class="v20-onboard-note">Esta elección inicial se realiza una sola vez. Para cambiarla después, solicita autorización al administrador.</small>
    <div id="v20OnboardError" role="alert" aria-live="polite"></div>
  </section></div>`;
  const buttons=[...root.querySelectorAll('button[data-level]')];
  buttons.forEach(button=>button.addEventListener('click',async()=>{
    if(buttons.some(x=>x.dataset.busy==='1')) return;
    const level=button.dataset.level;
    buttons.forEach(x=>{x.dataset.busy='1';x.disabled=true;});
    const error=root.querySelector('#v20OnboardError');
    try{
      const response=await fetch('/api/learner/set-level',{method:'POST',headers:{'Content-Type':'application/json','X-Learner-Token':sessionStorage.getItem('impulz_learner_api_token')||''},body:JSON.stringify({level})});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||'No se pudo guardar tu modalidad.');
      const confirmedLevel=result.level||level;
      if(!['nuevo','avanzado'].includes(confirmedLevel)) throw new Error('El servidor no confirmó una modalidad válida.');
      // Do not render from stale in-memory state: reload and let the authenticated
      // startup path fetch the canonical profile before opening the dashboard.
      requestLearnerAppReload(confirmedLevel);
    }catch(exception){
      if(error) error.textContent=exception.message||'Ocurrió un error al guardar la modalidad.';
      buttons.forEach(x=>{x.disabled=false;delete x.dataset.busy;});
    }
  }));
};

/* Saludo: nunca extraer el nombre del correo. */
function v20RefreshGreeting(){
  const h=vista?.querySelector('.v19-dashboard-hero h1');
  if(h){const name=v20Name();h.innerHTML=`Hola, ${esc(name)}.<br><em>Es momento de impulsar.</em>`;}
}
const v20RenderHome=renderHome;
renderHome=function(){v20RenderHome();v20RefreshGreeting();};

/* Creador breve: cuatro respuestas esenciales, lenguaje sencillo y guardado automático. */
renderPlan=function(){
  const p=state.plan||{};
  vista.innerHTML=`<section class="v19-page-hero"><span class="v19-eyebrow">TU IDEA, EN POCOS PASOS</span><h1>Construyamos tu <em>plan de negocio.</em></h1><p>Responde estas preguntas con tus propias palabras. No necesitas tener todo resuelto: puedes guardar y continuar después.</p></section>
  <form class="v20-plan-card" id="v20PlanForm">
    <div class="v20-plan-progress"><span>PLAN SIMPLE · 4 PASOS</span><b id="v20PlanCount">0 de 4 respuestas</b></div>
    <label><span>01</span><div><b>¿Cómo se llama tu emprendimiento?</b><small>Si aún no tiene nombre, escribe uno provisional.</small><input name="nombre" maxlength="100" value="${esc(p.nombre||'')}" placeholder="Ej. Dulce Esquina"></div></label>
    <label><span>02</span><div><b>¿Qué ofrecerás?</b><small>Cuéntanos qué producto o servicio quieres vender.</small><textarea name="idea" rows="2" maxlength="600" placeholder="Quiero ofrecer...">${esc(p.idea||'')}</textarea></div></label>
    <label><span>03</span><div><b>¿A quién ayudará o quién lo compraría?</b><small>Piensa en las personas que podrían necesitarlo.</small><textarea name="clientes" rows="2" maxlength="300" placeholder="Mis principales clientes serían...">${esc(p.clientes||'')}</textarea></div></label>
    <label><span>04</span><div><b>¿Cuánto podría costar?</b><small>Escribe un precio aproximado. Si todavía no lo sabes, puedes dejarlo vacío.</small><div class="v20-price-input"><i>S/</i><input name="precio" type="number" min="0" step="0.01" value="${esc(p.precio||'')}" placeholder="Precio estimado"></div></div></label>
    <details class="v20-plan-extra"><summary>Quiero agregar más detalles (opcional)</summary><label class="v20-extra-label">¿Qué hará diferente a tu negocio?<textarea name="valor" rows="2" maxlength="500" placeholder="Mi negocio será especial porque...">${esc(p.valor||'')}</textarea></label><label class="v20-extra-label">¿Qué te gustaría lograr?<textarea name="metas" rows="2" maxlength="300" placeholder="Mi primera meta es...">${esc(p.metas||'')}</textarea></label></details>
    <div class="v20-plan-actions"><button class="v19-primary" type="submit" name="action" value="save">Guardar mi plan ✓</button><button class="v19-secondary" type="submit" name="action" value="submit">Enviar al administrador ↗</button></div><p class="v20-plan-feedback" id="v20PlanFeedback" aria-live="polite">Tu borrador se guarda en tu cuenta.</p>
  </form>`;
  const form=$('#v20PlanForm'),count=$('#v20PlanCount'),fields=['nombre','idea','clientes','precio'];
  const update=()=>{const n=fields.filter(k=>String(form.elements[k].value||'').trim()).length;count.textContent=`${n} de 4 respuestas`;};
  form.addEventListener('input',update);update();
  form.onsubmit=e=>{e.preventDefault();const action=e.submitter?.value||'save';const data=Object.fromEntries(new FormData(form).entries());delete data.action;state.plan={...(state.plan||{}),...data};
    if(!state.plan.nombre?.trim()||!state.plan.idea?.trim()){ $('#v20PlanFeedback').textContent='Completa al menos el nombre y la idea de tu negocio para guardar el plan.';return; }
    if(action==='submit')state.planSubmission={status:'Pendiente',submittedAt:Date.now()};
    save();$('#v20PlanFeedback').textContent=action==='submit'?'¡Listo! Tu plan fue enviado al administrador para revisión.':'Tu plan quedó guardado. Puedes volver y editarlo cuando quieras.';toast(action==='submit'?'Plan enviado al administrador.':'Plan guardado.');
  };
};

/* Las 12 clases y 10 retos ya tienen mecánicas diferenciadas; V20 refuerza su presentación arcade. */
const v20OpenCourse=openCourse;
openCourse=function(id){v20OpenCourse(id);const shell=vista.querySelector('.v19-game-shell');if(shell){shell.classList.add('v20-arcade');const banner=shell.querySelector('.v19-game-banner');if(banner&&!shell.querySelector('.v20-arcade-label'))banner.insertAdjacentHTML('beforebegin','<div class="v20-arcade-label"><span>✦ IMPULZ ARCADE</span><span>EXPERIENCIA INTERACTIVA · SIN CALIFICACIONES</span></div>');}};
const v20OpenChallenge=openChallenge;
openChallenge=function(id){v20OpenChallenge(id);const shell=vista.querySelector('.v19-game-shell');if(shell){shell.classList.add('v20-arcade','v20-free-play');const banner=shell.querySelector('.v19-game-banner');if(banner&&!shell.querySelector('.v20-arcade-label'))banner.insertAdjacentHTML('beforebegin','<div class="v20-arcade-label"><span>◇ IMPULZ CHALLENGE</span><span>RETO LIBRE · SIN PISTAS NI TUTORIAL</span></div>');}};

/* Etiquetas y metadatos V20. */
document.title='IMPULZ CRECE V35 | Academia de Emprendedores';

/* Respuesta inmediata a cada movimiento: progreso de misión, sin puntos ni calificaciones. */
const v20BindClassOriginal=v19BindGame;
v19BindGame=function(c){
  v20BindClassOriginal(c);
  v20AttachMissionFeedback('class');
};
const v20BindChallengeOriginal=bindChallenge;
bindChallenge=function(r){
  v20BindChallengeOriginal(r);
  v20AttachMissionFeedback('challenge');
};
function v20AttachMissionFeedback(mode){
  const stage=vista.querySelector('.v19-game-stage');if(!stage||stage.querySelector('.v20-mission-meter'))return;
  const meter=document.createElement('div');meter.className='v20-mission-meter';meter.innerHTML=`<div><span>${mode==='class'?'PROGRESO DE LA ACTIVIDAD':'ANÁLISIS DEL ESCENARIO'}</span><b>Exploración en curso</b></div><i><b></b></i>`;
  const heading=stage.querySelector('.v19-stage-heading');if(heading)heading.insertAdjacentElement('afterend',meter);else stage.prepend(meter);
  let actions=0;const bar=meter.querySelector('i b'),feedback=stage.querySelector('.v19-game-feedback');
  const update=()=>{actions++;bar.style.width=Math.min(92,18+actions*18)+'%';meter.querySelector('b').textContent=actions===1?'Primera decisión registrada':actions===2?'Comparando alternativas':'Probando otra estrategia';if(feedback){feedback.innerHTML='<b class="v19-feedback-good">Movimiento registrado.</b> Observa el escenario, ajusta tu estrategia y continúa cuando estés listo.';}};
  stage.querySelectorAll('[data-pick],[data-flow],[data-choice]').forEach(el=>el.addEventListener('click',update,{passive:true}));
  stage.querySelectorAll('input[type="range"],select').forEach(el=>el.addEventListener('input',update,{passive:true}));
}
