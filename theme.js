(() => {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let choice;
  try { choice = localStorage.getItem('rr-theme'); } catch {}
  const apply = () => {
    const dark = choice === 'dark' || (choice !== 'light' && media.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#17191f' : '#ffffff';
    const button = document.getElementById('theme-toggle');
    if (button) {
      button.textContent = dark ? 'Tema chiaro' : 'Tema scuro';
      button.setAttribute('aria-label', dark ? 'Attiva tema chiaro' : 'Attiva tema scuro');
      button.setAttribute('aria-pressed', String(dark));
    }
  };
  apply();
  media.addEventListener('change', apply);
  window.addEventListener('storage', event => {
    if (event.key === 'rr-theme' || event.key === null) { choice = event.newValue; apply(); }
  });
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.getElementById('theme-toggle').addEventListener('click', () => {
      choice = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('rr-theme', choice); } catch {}
      apply();
    });
  });
})();
