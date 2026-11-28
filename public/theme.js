// Apariencia: fija. Lo único que se puede cambiar es oscuro <-> claro (botón con icono en la barra superior).
// La preferencia se guarda en el navegador y se comparte con la landing. Sin preferencia guardada, arranca en oscuro.
// "Reducir animaciones" y "Reducir transparencias" del sistema operativo se siguen respetando por CSS.
(function () {
  const root = document.documentElement;
  const get = () => { try { return localStorage.getItem('theme'); } catch (e) { return null; } };
  const put = (v) => { try { localStorage.setItem('theme', v); } catch (e) { /* no se recuerda */ } };

  function apply() {
    root.dataset.theme = get() === 'light' ? 'light' : 'dark';
    root.dataset.palette = 'impulz';
    root.dataset.style = 'agua';
    root.dataset.contrast = 'normal';
    root.dataset.textsize = 'normal';
    root.dataset.motion = 'normal';
    root.style.setProperty('--r', '14px'); root.style.setProperty('--r-sm', '8px'); root.style.setProperty('--r-lg', '16px'); root.style.setProperty('--dens', 1);
  }
  apply(); // antes de dibujar, para evitar parpadeos

  const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  const MOON = '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>';

  window.addEventListener('DOMContentLoaded', () => {
    const tb = document.getElementById('theme');
    if (!tb) return; // páginas sin barra superior (acceso admin) solo aplican lo guardado
    const paint = () => {
      const dark = root.dataset.theme !== 'light';
      tb.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (dark ? SUN : MOON) + '</svg>';
      tb.setAttribute('aria-label', dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro');
      tb.setAttribute('aria-pressed', String(!dark));
      const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#0B2D39' : '#E2F6F4';
    };
    tb.onclick = () => {
      const next = root.dataset.theme === 'light' ? 'dark' : 'light';
      root.classList.add('theme-switch'); // sin transiciones durante el cambio de tema
      put(next); apply(); paint();
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switch')));
    };
    paint();
  });
})();
