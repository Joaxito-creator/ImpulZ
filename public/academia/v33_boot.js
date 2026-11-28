/* V35 startup watchdog: prevents an empty/black page if a legacy script fails. */
(function(){
 const guard=document.getElementById('v33BootGuard');
 const hide=()=>{if(guard)guard.classList.add('is-hidden');};
 const showFallback=(message)=>{
   hide(); document.body.classList.add('gate-mode');
   const root=document.getElementById('authRoot'); if(!root)return;
   root.innerHTML=`<main class="auth-screen v14-auth is-visible"><section class="auth-panel"><form class="auth-card" id="v33SafeLogin"><div class="auth-eyebrow">IMPULZ CRECE · RECUPERACIÓN DE INICIO</div><h2>Entrar a tu espacio</h2><p class="auth-intro">El inicio habitual tuvo un problema. Puedes intentar ingresar desde este acceso seguro.</p><label for="v33User">Usuario</label><div class="auth-input-wrap"><input id="v33User" required autocomplete="username" placeholder="Tu usuario"></div><label for="v33Pass">Contraseña</label><div class="auth-input-wrap"><input id="v33Pass" type="password" required autocomplete="current-password" placeholder="Tu contraseña"></div><div id="v33Error" role="alert" class="auth-error">${String(message||'El inicio automático no respondió.').replace(/[<>&]/g,'')}</div><button class="auth-submit" type="submit">Ingresar</button><p class="v14-auth-note">Si el problema continúa, comparte una captura de la terminal con el equipo técnico.</p></form></section><section class="auth-visual"><div class="v14-auth-copy"><h1>Tu emprendimiento<br><em>merece crecer.</em></h1><p>Aprende, experimenta y convierte tus ideas en decisiones.</p></div></section></main>`;
   document.getElementById('v33SafeLogin').addEventListener('submit',async e=>{
     e.preventDefault(); const user=document.getElementById('v33User').value.trim(),pass=document.getElementById('v33Pass').value,err=document.getElementById('v33Error');
     try{const r=await fetch('/api/learner/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:user,password:pass})});const d=await r.json();if(!r.ok)throw new Error(d.error||'No se pudo iniciar sesión.');sessionStorage.setItem('impulz_learner_api_token',d.token);sessionStorage.setItem('impulz_current_user',d.username);sessionStorage.setItem('impulz_user_role','learner');location.reload();}catch(x){err.textContent=x.message;}
   });
 };
 window.addEventListener('error',e=>{if(guard&&!guard.classList.contains('is-hidden'))showFallback('Error al cargar un componente: '+(e.message||'JavaScript'));});
 window.addEventListener('unhandledrejection',e=>{if(guard&&!guard.classList.contains('is-hidden'))showFallback('No se pudo completar el inicio: '+(e.reason?.message||'error inesperado'));});
 const hasGateway=()=>!!document.querySelector('#authRoot .v19-cinematic-intro, #authRoot .v19-auth-screen, #authRoot .auth-screen, #authRoot .v14-splash, #authRoot .v19-onboard-backdrop, #authRoot .v15-onboard-backdrop, #authRoot [class*=onboard]');
 const hasApp=()=>!!(document.querySelector('#vista')?.children?.length);
 // V35: el acceso cinematográfico de V19 también cuenta como pantalla de inicio.
 // No volver a ejecutar startGateway si ya existe la intro o el formulario.
 setTimeout(()=>{
   if(hasGateway()||hasApp()){hide();return;}
   try{
     if(typeof startGateway==='function'){
       startGateway();
       setTimeout(()=>{
         if(hasGateway()||hasApp())hide();
         else showFallback('No se pudo mostrar la pantalla de acceso.');
       },1100);
     }else showFallback('No se pudo cargar el módulo principal de la aplicación.');
   }catch(e){showFallback(e.message||'Error inesperado al iniciar.');}
 },2600);
 setTimeout(()=>{
   if(!guard||guard.classList.contains('is-hidden'))return;
   if(hasGateway()||hasApp())hide();
   else showFallback('El inicio tardó demasiado. Vuelve a cargar la página o comparte el error de la terminal.');
 },9000);
})();
