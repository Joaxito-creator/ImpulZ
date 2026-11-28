/* IMPULZ - Academia: "Cerrar sesión" cierra la sesión de IMPULZ y vuelve a /acceso (Crece ya no tiene su propio inicio de sesión). */
(function () {
  const old = document.getElementById('learnerLogout');
  if (!old) return;
  const btn = old.cloneNode(true);
  old.replaceWith(btn);
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try { await fetch('/api/logout', { method: 'POST' }); } catch (e) { /* la sesión ya no existía */ }
    ['impulz_learner_api_token', 'impulz_current_user', 'impulz_user_role', 'impulz_admin_session', 'impulz_admin_api_token'].forEach((k) => sessionStorage.removeItem(k));
    location.replace('/acceso');
  });
})();

/* La sesión es la de IMPULZ: si Crece llegara a mostrar su propio inicio de sesión, se vuelve a /acceso */
(function () {
  const root = document.getElementById('authRoot');
  if (!root) return;
  new MutationObserver(() => {
    if (root.querySelector('#v19Auth, .v19-auth-screen, #v19Intro, #v33SafeLogin')) location.replace('/acceso');
  }).observe(root, { childList: true, subtree: true });
})();
