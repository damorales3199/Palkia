(() => {
  const siteToggle = document.querySelector('[data-site-menu-toggle]');
  const siteNav = document.querySelector('[data-site-navigation]');
  if (siteToggle && siteNav) {
    siteToggle.addEventListener('click', () => {
      const isOpen = siteNav.classList.toggle('is-open');
      siteToggle.setAttribute('aria-expanded', String(isOpen));
      siteToggle.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
    });
    siteNav.querySelectorAll('a, button').forEach((item) => item.addEventListener('click', () => {
      siteNav.classList.remove('is-open');
      siteToggle.setAttribute('aria-expanded', 'false');
      siteToggle.setAttribute('aria-label', 'Abrir menú');
    }));
    document.addEventListener('click', (event) => {
      if (!siteNav.contains(event.target) && !siteToggle.contains(event.target)) {
        siteNav.classList.remove('is-open');
        siteToggle.setAttribute('aria-expanded', 'false');
        siteToggle.setAttribute('aria-label', 'Abrir menú');
      }
    });
  }
  const dashboardToggle = document.querySelector('[data-dashboard-menu-toggle]');
  const dashboardNav = document.querySelector('[data-dashboard-navigation]');
  if (dashboardToggle && dashboardNav) {
    dashboardToggle.addEventListener('click', () => {
      const isOpen = dashboardNav.classList.toggle('is-open');
      dashboardToggle.setAttribute('aria-expanded', String(isOpen));
    });
    dashboardNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
      dashboardNav.classList.remove('is-open');
      dashboardToggle.setAttribute('aria-expanded', 'false');
    }));
  }
})();
