/* IMPULZ - Academia (IMPULZ CRECE V38) dentro de IMPULZ.
   1) Las llamadas /api/... de Crece se redirigen a /api/crece/... (servidor Node de IMPULZ).
   2) No hay segundo inicio de sesión: se pregunta quién es la persona a la sesión de IMPULZ (/acceso) y se prepara el estado que Crece espera.
      Sin sesión, se vuelve a /acceso.
   3) Recién entonces se cargan los scripts de Crece, en orden (comparten variables globales como antes). */
(function () {
  const nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    if (typeof input === 'string' && input.startsWith('/api/') && !input.startsWith('/api/crece/') && input !== '/api/logout') input = '/api/crece' + input.slice(4);
    return nativeFetch(input, Object.assign({ credentials: 'same-origin' }, init || {})).then((r) => {
      if (r.status === 401 && typeof input === 'string' && input.startsWith('/api/crece/') && !/\/(session|ai\/)/.test(input)) {
        // la sesión de IMPULZ caducó (8 h): se vuelve a la pantalla de acceso
        setTimeout(() => location.replace('/acceso'), 50);
      }
      return r;
    });
  };

  const SCRIPTS = ['app.js', 'v19.js', 'v20.js', 'v33_boot.js', 'v38_arcade.js', 'crece-after.js'];
  function load(i) {
    if (i >= SCRIPTS.length) return;
    const s = document.createElement('script');
    s.src = '/academia/' + SCRIPTS[i] + '?v=38i'; s.async = false;
    s.onload = () => load(i + 1);
    s.onerror = () => { console.error('No se pudo cargar ' + SCRIPTS[i]); load(i + 1); };
    document.body.appendChild(s);
  }

  nativeFetch('/api/crece/session', { credentials: 'same-origin', cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      const T = 'sesion-impulz';
      ['impulz_learner_api_token', 'impulz_current_user', 'impulz_user_role', 'impulz_admin_session', 'impulz_admin_api_token'].forEach((k) => sessionStorage.removeItem(k));
      sessionStorage.setItem('impulz_current_user', d.username);
      // La Academia siempre se muestra como estudiante (también para cuentas admin): sin panel de administración ni datos de otras personas
      sessionStorage.setItem('impulz_learner_api_token', T); sessionStorage.setItem('impulz_user_role', 'learner');
      window.IMPULZ_USER = d;
      load(0);
    })
    .catch(() => location.replace('/acceso'));
})();
