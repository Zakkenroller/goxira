/* Light (Washi) and dark (Obsidian) themes. Follows the device until the person picks one, then remembers it.
   Loaded in <head> without defer, so the page never flashes the wrong theme. */
(() => {
  const KEY = 'goxira-theme', root = document.documentElement, device = matchMedia('(prefers-color-scheme: dark)');
  const saved = () => { try { const t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : null; } catch { return null; } };
  const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>';
  const MOON = '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>';
  function apply(t) {
    root.dataset.theme = t; const next = t === 'dark' ? 'light' : 'dark';
    for (const b of document.querySelectorAll('[data-theme-toggle]')) {
      b.setAttribute('aria-label', `Switch to ${next} mode`); b.title = `Switch to ${next} mode`;
      b.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t === 'dark' ? SUN : MOON}</svg>`;
    }
    dispatchEvent(new CustomEvent('themechange', { detail: t }));
  }
  const now = () => saved() || (device.matches ? 'dark' : 'light');
  apply(now());
  device.addEventListener('change', () => { if (!saved()) apply(now()); });
  addEventListener('storage', e => { if (e.key === KEY) apply(now()); });
  addEventListener('DOMContentLoaded', () => {
    apply(root.dataset.theme);
    for (const b of document.querySelectorAll('[data-theme-toggle]')) b.addEventListener('click', () => { const t = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem(KEY, t); } catch {} apply(t); });
  });
})();
