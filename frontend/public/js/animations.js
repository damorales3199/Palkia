const revealItems = document.querySelectorAll('[data-reveal]');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add('is-visible'));
}

function runCountUp(el) {
  const target = Number(el.dataset.countUp);
  if (!Number.isFinite(target) || el.dataset.counted === 'true') {
    return;
  }
  el.dataset.counted = 'true';
  if (target === 0) {
    el.textContent = '0';
    return;
  }

  const duration = 680;
  const startTime = performance.now();
  function frame(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = String(Math.round(target * eased));
    if (progress < 1) {
      requestAnimationFrame(frame);
    } else {
      el.textContent = String(target);
    }
  }
  requestAnimationFrame(frame);
}

const countUpItems = document.querySelectorAll('[data-count-up]');
if (countUpItems.length) {
  if ('IntersectionObserver' in window) {
    const countObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          runCountUp(entry.target);
          countObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });
    countUpItems.forEach((item) => countObserver.observe(item));
  } else {
    countUpItems.forEach(runCountUp);
  }
}

document.querySelectorAll('.role-preview-card').forEach((card) => {
  card.addEventListener('toggle', () => {
    if (!card.open) {
      return;
    }
    card.parentElement.querySelectorAll('.role-preview-card').forEach((otherCard) => {
      if (otherCard !== card) {
        otherCard.open = false;
      }
    });
  });
});

document.querySelectorAll('.metric-card, .quick-link-card, .home-highlight, .service-card').forEach((card) => {
  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    card.style.setProperty('--pointer-x', `${x.toFixed(1)}%`);
    card.style.setProperty('--pointer-y', `${y.toFixed(1)}%`);
  });
});

document.querySelectorAll('[data-hero-map-filter]').forEach((action) => {
  action.addEventListener('click', () => {
    const board = document.querySelector('#cells-board-root');
    if (!board) return;
    board.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const filter = board.querySelector(`[data-filter-status="${action.dataset.heroMapFilter}"]`);
    if (filter) {
      window.setTimeout(() => filter.click(), 250);
    }
  });
});

window.addEventListener('palkia:occupancy', (event) => {
  const counts = event.detail || {};
  document.querySelectorAll('[data-hero-count="available"]').forEach((el) => {
    el.textContent = String(counts.available ?? '—');
  });
  document.querySelectorAll('[data-hero-count="occupied"]').forEach((el) => {
    el.textContent = String(counts.occupied ?? '—');
  });
});
