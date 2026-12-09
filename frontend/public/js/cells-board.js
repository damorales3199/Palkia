(function initParkingCellsBoard() {
  const root = document.querySelector('#cells-board-root');
  if (!root) {
    return;
  }

  const mode = root.dataset.mode || 'dashboard';
  const role = root.dataset.role || 'public';
  const endpoint = root.dataset.endpoint || '/api/spaces/map';
  const csrfMeta = document.querySelector('meta[name="csrf-token"]');
  const initialScript = root.querySelector('#cells-board-initial');

  const lotTabsEl = root.querySelector('[data-lot-tabs]');
  const canvasEl = root.querySelector('[data-cells-canvas]');
  const searchInput = root.querySelector('[data-cells-search]');
  const resultCountEl = root.querySelector('[data-cells-result-count]');
  const refreshBtn = root.querySelector('[data-refresh-cells]');
  const autoSyncToggle = root.querySelector('[data-auto-sync]');
  const liveIndicator = root.querySelector('[data-live-indicator]');
  const lastUpdatedEl = root.querySelector('[data-last-updated]');

  const donutAvailable = root.querySelector('[data-donut-available]');
  const donutOccupied = root.querySelector('[data-donut-occupied]');
  const donutReserved = root.querySelector('[data-donut-reserved]');
  const occupancyPctEl = root.querySelector('[data-occupancy-pct]');
  const countAvailableEl = root.querySelector('[data-count-available]');
  const countOccupiedEl = root.querySelector('[data-count-occupied]');
  const countReservedEl = root.querySelector('[data-count-reserved]');
  const countTotalEl = root.querySelector('[data-count-total]');
  const autoSummaryEl = root.querySelector('[data-auto-summary]');
  const motoSummaryEl = root.querySelector('[data-moto-summary]');
  const autoBarEl = root.querySelector('[data-auto-bar]');
  const motoBarEl = root.querySelector('[data-moto-bar]');

  const inspectorDialog = document.querySelector('#cell-inspector-dialog');
  const inspectorTitle = inspectorDialog?.querySelector('[data-inspector-title]');
  const inspectorSubtitle = inspectorDialog?.querySelector('[data-inspector-subtitle]');
  const inspectorBadge = inspectorDialog?.querySelector('[data-inspector-badge]');
  const inspectorDetails = inspectorDialog?.querySelector('[data-inspector-details]');
  const inspectorActions = inspectorDialog?.querySelector('[data-inspector-actions]');
  const closeInspectorBtn = inspectorDialog?.querySelector('[data-close-inspector]');

  const CIRCUMFERENCE = 2 * Math.PI * 54; // r=54 -> ~339.292

  const state = {
    data: { lots: [], spaces: [], hourlyRates: {}, availableVehicles: [], updatedAt: null },
    selectedLotId: 'all',
    statusFilter: 'all',
    typeFilter: 'all',
    searchQuery: '',
    syncTimer: null,
    isFetching: false
  };

  function getCsrfToken() {
    return csrfMeta ? csrfMeta.content : '';
  }

  async function apiFetch(url, options = {}) {
    const response = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers: {
        ...(options.headers || {}),
        'X-CSRF-Token': getCsrfToken()
      }
    });
    let payload = {};
    try {
      payload = await response.json();
    } catch {
      payload = {};
    }
    if (!response.ok) {
      throw new Error(payload.message || 'No se pudo completar la operación.');
    }
    return payload;
  }

  function animateNumber(el, targetValue, suffix = '') {
    if (!el) return;
    const end = Number(targetValue) || 0;
    const currentText = el.textContent.replace(/[^\d.-]/g, '');
    const start = Number(currentText) || 0;
    if (start === end) {
      el.textContent = `${end}${suffix}`;
      return;
    }

    const duration = 420;
    const startTime = performance.now();
    function step(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(start + (end - start) * eased);
      el.textContent = `${value}${suffix}`;
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    }
    requestAnimationFrame(step);
  }

  function formatDuration(minutes) {
    const mins = Math.max(0, Number(minutes) || 0);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m} min`;
    return `${h} h ${m} min`;
  }

  function formatCurrency(amount) {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0
    }).format(amount);
  }

  function getFilteredSpacesForLot(lotId) {
    return state.data.spaces.filter((space) => {
      if (lotId !== 'all' && Number(space.parqueadero_id) !== Number(lotId)) return false;
      if (state.statusFilter !== 'all' && space.estado !== state.statusFilter) return false;
      if (state.typeFilter !== 'all' && space.tipo !== state.typeFilter) return false;
      if (state.searchQuery) {
        const q = state.searchQuery.toLowerCase();
        const idMatch = String(space.id).includes(q) || `#${space.id}`.includes(q);
        const plateMatch = space.placa && space.placa.toLowerCase().includes(q);
        if (!idMatch && !plateMatch) return false;
      }
      return true;
    });
  }

  function updateAnalytics() {
    const scopedSpaces = state.selectedLotId === 'all'
      ? state.data.spaces
      : state.data.spaces.filter((s) => Number(s.parqueadero_id) === Number(state.selectedLotId));

    const total = scopedSpaces.length;
    const available = scopedSpaces.filter((s) => s.estado === 'disponible').length;
    const occupied = scopedSpaces.filter((s) => s.estado === 'ocupado').length;
    const reserved = scopedSpaces.filter((s) => s.estado === 'reservado').length;
    const occupancyPct = total > 0 ? Math.round(((occupied + reserved) / total) * 100) : 0;

    animateNumber(occupancyPctEl, occupancyPct, '%');
    animateNumber(countAvailableEl, available);
    animateNumber(countOccupiedEl, occupied);
    animateNumber(countReservedEl, reserved);
    animateNumber(countTotalEl, total);

    const safeTotal = total || 1;
    const availLen = (available / safeTotal) * CIRCUMFERENCE;
    const resLen = (reserved / safeTotal) * CIRCUMFERENCE;
    const occLen = (occupied / safeTotal) * CIRCUMFERENCE;

    if (donutAvailable) {
      donutAvailable.style.strokeDasharray = `${availLen} ${CIRCUMFERENCE}`;
      donutAvailable.style.strokeDashoffset = '0';
    }
    if (donutReserved) {
      donutReserved.style.strokeDasharray = `${resLen} ${CIRCUMFERENCE}`;
      donutReserved.style.strokeDashoffset = String(-availLen);
    }
    if (donutOccupied) {
      donutOccupied.style.strokeDasharray = `${occLen} ${CIRCUMFERENCE}`;
      donutOccupied.style.strokeDashoffset = String(-(availLen + resLen));
    }

    const autos = scopedSpaces.filter((s) => s.tipo === 'auto');
    const autosFree = autos.filter((s) => s.estado === 'disponible').length;
    const motos = scopedSpaces.filter((s) => s.tipo === 'moto');
    const motosFree = motos.filter((s) => s.estado === 'disponible').length;

    if (autoSummaryEl) autoSummaryEl.textContent = `${autosFree} / ${autos.length} libres`;
    if (motoSummaryEl) motoSummaryEl.textContent = `${motosFree} / ${motos.length} libres`;

    if (autoBarEl) {
      const pct = autos.length ? Math.round((autosFree / autos.length) * 100) : 0;
      autoBarEl.style.width = `${pct}%`;
    }
    if (motoBarEl) {
      const pct = motos.length ? Math.round((motosFree / motos.length) * 100) : 0;
      motoBarEl.style.width = `${pct}%`;
    }

    if (lastUpdatedEl && state.data.updatedAt) {
      const time = new Date(state.data.updatedAt).toLocaleTimeString('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      lastUpdatedEl.textContent = `Actualizado a las ${time}`;
    }

    window.dispatchEvent(new CustomEvent('palkia:occupancy', {
      detail: { available, occupied, reserved, total }
    }));
  }

  function renderLotTabs() {
    if (!lotTabsEl) return;
    const lots = state.data.lots || [];
    if (!lots.length) {
      lotTabsEl.innerHTML = '';
      return;
    }

    const tabs = [
      { id: 'all', label: `Todos (${state.data.spaces.length})` },
      ...lots.map((lot) => {
        const count = state.data.spaces.filter((s) => Number(s.parqueadero_id) === Number(lot.id)).length;
        return { id: String(lot.id), label: `${lot.nombre} (${count})` };
      })
    ];

    lotTabsEl.innerHTML = '';
    tabs.forEach((tab) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = `lot-tab${String(state.selectedLotId) === tab.id ? ' is-active' : ''}`;
      btn.setAttribute('aria-selected', String(String(state.selectedLotId) === tab.id));
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        state.selectedLotId = tab.id;
        render();
      });
      lotTabsEl.appendChild(btn);
    });
  }

  function vehicleSvg(type) {
    if (type === 'moto') {
      return `<svg class="cell-vehicle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="5.5" cy="16.5" r="3"></circle>
        <circle cx="18.5" cy="16.5" r="3"></circle>
        <path d="M8.5 16.5h4l2.5-6h3"></path>
        <path d="M11 10.5l-2.5 3h-3"></path>
        <path d="M14 7.5h2.5"></path>
      </svg>`;
    }
    return `<svg class="cell-vehicle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M5 16l1.5-5.5A2 2 0 0 1 8.4 9h7.2a2 2 0 0 1 1.9 1.5L19 16"></path>
      <rect x="3" y="15" width="18" height="4.5" rx="1.5"></rect>
      <circle cx="7" cy="19.5" r="1.3"></circle>
      <circle cx="17" cy="19.5" r="1.3"></circle>
    </svg>`;
  }

  function createCellButton(space, index, lotName) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `parking-cell is-${space.estado} type-${space.tipo}`;
    btn.style.setProperty('--cell-index', String(Math.min(index, 24)));
    const prefix = space.tipo === 'moto' ? 'M' : 'A';
    const code = `${prefix}-${String(space.id).padStart(2, '0')}`;
    const statusLabel = {
      disponible: 'Libre',
      ocupado: 'Ocupado',
      reservado: 'Reservado'
    }[space.estado] || space.estado;

    btn.setAttribute('aria-label', `${lotName} Celda ${code}, ${space.tipo}, ${statusLabel}`);

    const metaText = space.placa
      ? space.placa
      : space.reservation_time
        ? space.reservation_time.split(' ')[1] || 'Reservada'
        : statusLabel;

    btn.innerHTML = `
      <span class="cell-top">
        <span class="cell-code">${code}</span>
        <span class="cell-beacon" aria-hidden="true"></span>
      </span>
      <span class="cell-center">${vehicleSvg(space.tipo)}</span>
      <span class="cell-bottom">
        <span class="cell-status-text">${metaText}</span>
      </span>
    `;

    btn.addEventListener('click', () => openInspector(space, lotName, code));
    return btn;
  }

  function renderCanvas() {
    if (!canvasEl) return;
    const lots = state.data.lots || [];
    if (!lots.length || !state.data.spaces.length) {
      if (resultCountEl) resultCountEl.textContent = 'Sin celdas configuradas';
      canvasEl.innerHTML = `
        <div class="cells-empty-state">
          <strong>Aún no hay celdas configuradas en el sistema.</strong>
          <p>${role === 'administrador'
            ? 'Crea un parqueadero en el módulo Parqueaderos para generar las celdas automáticamente.'
            : 'Cuando el administrador configure un parqueadero, verás aquí el plano interactivo de celdas.'}</p>
        </div>
      `;
      return;
    }

    const visibleLots = state.selectedLotId === 'all'
      ? lots
      : lots.filter((l) => String(l.id) === String(state.selectedLotId));

    const fragment = document.createDocumentFragment();
    let totalRendered = 0;

    visibleLots.forEach((lot) => {
      const lotSpaces = getFilteredSpacesForLot(lot.id);
      if (!lotSpaces.length) return;
      totalRendered += lotSpaces.length;

      const lotSection = document.createElement('section');
      lotSection.className = 'parking-lot-block';

      const freeInLot = lotSpaces.filter((s) => s.estado === 'disponible').length;
      lotSection.innerHTML = `
        <header class="lot-block-header">
          <div>
            <h3>${escapeHtml(lot.nombre)}</h3>
            <p>${escapeHtml(lot.direccion || '')}</p>
          </div>
          <div class="lot-block-badges">
            <span class="lot-badge is-free">${freeInLot} libres</span>
            <span class="lot-badge">${lotSpaces.length} mostradas</span>
          </div>
        </header>
      `;

      const autoSpaces = lotSpaces.filter((s) => s.tipo === 'auto');
      const motoSpaces = lotSpaces.filter((s) => s.tipo === 'moto');

      if (autoSpaces.length) {
        const zone = document.createElement('div');
        zone.className = 'parking-zone';
        zone.innerHTML = `
          <div class="zone-lane-bar">
            <span class="zone-title">Zona Automóviles (${autoSpaces.length})</span>
            <span class="zone-gate">Entrada ➔ · ⇠ Salida</span>
          </div>
        `;
        const grid = document.createElement('div');
        grid.className = 'cells-grid';
        autoSpaces.forEach((space, idx) => grid.appendChild(createCellButton(space, idx, lot.nombre)));
        zone.appendChild(grid);
        lotSection.appendChild(zone);
      }

      if (motoSpaces.length) {
        const zone = document.createElement('div');
        zone.className = 'parking-zone';
        zone.innerHTML = `
          <div class="zone-lane-bar">
            <span class="zone-title">Zona Motocicletas (${motoSpaces.length})</span>
            <span class="zone-gate">Carril Exclusivo Motos</span>
          </div>
        `;
        const grid = document.createElement('div');
        grid.className = 'cells-grid is-moto-grid';
        motoSpaces.forEach((space, idx) => grid.appendChild(createCellButton(space, idx, lot.nombre)));
        zone.appendChild(grid);
        lotSection.appendChild(zone);
      }

      fragment.appendChild(lotSection);
    });

    if (!totalRendered) {
      if (resultCountEl) resultCountEl.textContent = '0 celdas coinciden con los filtros';
      canvasEl.innerHTML = `
        <div class="cells-empty-state">
          <strong>No hay celdas que coincidan con el filtro actual.</strong>
          <p>Prueba cambiando el estado, tipo de vehículo o término de búsqueda.</p>
        </div>
      `;
      return;
    }

    canvasEl.innerHTML = '';
    canvasEl.appendChild(fragment);
    if (resultCountEl) {
      resultCountEl.textContent = `${totalRendered} de ${state.data.spaces.length} celdas visibles`;
    }
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function openInspector(space, lotName, code) {
    if (!inspectorDialog) return;

    const statusLabels = {
      disponible: 'Disponible',
      ocupado: 'Ocupado',
      reservado: 'Reservado'
    };

    inspectorBadge.className = `inspector-badge is-${space.estado}`;
    inspectorBadge.textContent = statusLabels[space.estado] || space.estado;
    inspectorTitle.textContent = `Celda ${code}`;
    inspectorSubtitle.textContent = `${lotName} · ${space.tipo === 'moto' ? 'Motocicleta' : 'Automóvil'}`;

    const rows = [
      ['Identificador', `#${space.id}`],
      ['Tipo de vehículo', space.tipo === 'moto' ? 'Motocicleta' : 'Automóvil'],
      ['Estado actual', statusLabels[space.estado] || space.estado]
    ];

    if (space.estado === 'ocupado' && space.placa) {
      const rate = state.data.hourlyRates?.[space.tipo];
      const billedHours = Math.max(1, Math.ceil((Number(space.elapsed_minutes) || 1) / 60));
      rows.push(['Vehículo', `${space.placa}${space.marca ? ` · ${space.marca} ${space.modelo || ''}` : ''}`]);
      rows.push(['Hora de entrada', space.hora_entrada || '—']);
      rows.push(['Tiempo transcurrido', formatDuration(space.elapsed_minutes)]);
      if (rate) {
        rows.push(['Tarifa estimada actual', `${formatCurrency(rate * billedHours)} (${billedHours} h)`]);
      }
    } else if (space.reservation_time) {
      rows.push(['Próxima reserva', space.reservation_time]);
    }

    inspectorDetails.innerHTML = rows.map(([label, value]) => `
      <div class="inspector-detail-row">
        <span>${escapeHtml(label)}</span>
        <strong>${escapeHtml(String(value))}</strong>
      </div>
    `).join('');

    inspectorActions.innerHTML = '';

    if (role === 'operador' && space.estado === 'disponible') {
      const compatibleVehicles = (state.data.availableVehicles || []).filter((v) => v.tipo === space.tipo);
      if (compatibleVehicles.length) {
        const form = document.createElement('form');
        form.className = 'inspector-action-form';
        form.innerHTML = `
          <label for="quick-checkin-vehicle">Registrar ingreso en ${escapeHtml(code)}</label>
          <select id="quick-checkin-vehicle" name="vehicleId" required>
            ${compatibleVehicles.map((v) => `
              <option value="${v.id}">${escapeHtml([v.placa, v.marca, v.modelo].filter(Boolean).join(' · '))}</option>
            `).join('')}
          </select>
          <button type="submit" class="button button-primary">Registrar ingreso</button>
        `;
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = form.querySelector('button[type="submit"]');
          btn.disabled = true;
          try {
            await apiFetch('/api/operator/access', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                vehicleId: form.vehicleId.value,
                parkingId: space.parqueadero_id,
                spaceId: space.id
              })
            });
            inspectorDialog.close();
            await fetchLatestMap();
            showToast(`Ingreso registrado en ${code}.`);
          } catch (err) {
            showToast(err.message, true);
            btn.disabled = false;
          }
        });
        inspectorActions.appendChild(form);
      } else {
        inspectorActions.innerHTML = `<p class="inspector-note">No hay vehículos tipo ${space.tipo} disponibles para ingresar.</p>`;
      }
    } else if (role === 'operador' && space.estado === 'ocupado' && space.movement_id) {
      const form = document.createElement('form');
      form.className = 'inspector-action-form';
      form.innerHTML = `
        <label for="quick-checkout-method">Método de pago para salida</label>
        <select id="quick-checkout-method" name="paymentMethod" required>
          <option value="efectivo">Efectivo</option>
          <option value="tarjeta">Tarjeta</option>
          <option value="transferencia">Transferencia</option>
        </select>
        <button type="submit" class="button button-primary">Registrar salida y facturar</button>
      `;
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('button[type="submit"]');
        btn.disabled = true;
        try {
          const result = await apiFetch(`/api/operator/access/${space.movement_id}/checkout`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paymentMethod: form.paymentMethod.value })
          });
          inspectorDialog.close();
          await fetchLatestMap();
          const totalMsg = result.invoice?.total ? ` Total: $${result.invoice.total}` : '';
          showToast(`Salida registrada en ${code}.${totalMsg}`);
        } catch (err) {
          showToast(err.message, true);
          btn.disabled = false;
        }
      });
      inspectorActions.appendChild(form);
    } else if (role === 'cliente' && space.estado === 'disponible') {
      const link = document.createElement('a');
      link.className = 'button button-primary';
      link.href = `/cliente/reservas?spaceId=${encodeURIComponent(space.id)}`;
      link.textContent = `Reservar celda ${code}`;
      inspectorActions.appendChild(link);
    } else if (mode === 'public' && space.estado === 'disponible') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'button button-primary';
      btn.textContent = 'Iniciar sesión para reservar';
      btn.addEventListener('click', () => {
        inspectorDialog.close();
        const openAuthBtn = document.querySelector('[data-open-auth]');
        if (openAuthBtn) openAuthBtn.click();
      });
      inspectorActions.appendChild(btn);
    }

    inspectorDialog.showModal();
  }

  function showToast(message, isError = false) {
    const existing = document.querySelector('.cells-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = `cells-toast${isError ? ' is-error' : ''}`;
    toast.setAttribute('role', isError ? 'alert' : 'status');
    toast.textContent = message;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    setTimeout(() => {
      toast.classList.remove('is-visible');
      setTimeout(() => toast.remove(), 300);
    }, 3600);
  }

  function render() {
    renderLotTabs();
    updateAnalytics();
    renderCanvas();
  }

  async function fetchLatestMap() {
    if (state.isFetching) return;
    state.isFetching = true;
    if (refreshBtn) refreshBtn.classList.add('is-spinning');
    if (liveIndicator) liveIndicator.classList.add('is-syncing');

    try {
      const payload = await apiFetch(endpoint);
      state.data = payload;
      render();
    } catch (err) {
      if (!state.data.updatedAt && canvasEl) {
        canvasEl.innerHTML = `
          <div class="cells-empty-state">
            <strong>No se pudo cargar el mapa de celdas.</strong>
            <p>${escapeHtml(err.message || 'Verifica que el servidor esté actualizado y conectado.')}</p>
          </div>
        `;
      }
    } finally {
      state.isFetching = false;
      if (refreshBtn) refreshBtn.classList.remove('is-spinning');
      if (liveIndicator) liveIndicator.classList.remove('is-syncing');
    }
  }

  function startAutoSync() {
    stopAutoSync();
    if (autoSyncToggle && !autoSyncToggle.checked) return;
    state.syncTimer = setInterval(() => {
      if (!document.hidden) {
        fetchLatestMap();
      }
    }, 15000);
  }

  function stopAutoSync() {
    if (state.syncTimer) {
      clearInterval(state.syncTimer);
      state.syncTimer = null;
    }
  }

  root.querySelectorAll('[data-filter-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-filter-status]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.statusFilter = btn.dataset.filterStatus;
      renderCanvas();
    });
  });

  root.querySelectorAll('[data-filter-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-filter-type]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.typeFilter = btn.dataset.filterType;
      renderCanvas();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value.trim();
      renderCanvas();
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', fetchLatestMap);
  }

  if (autoSyncToggle) {
    autoSyncToggle.addEventListener('change', () => {
      if (autoSyncToggle.checked) {
        fetchLatestMap();
        startAutoSync();
      } else {
        stopAutoSync();
      }
    });
  }

  if (closeInspectorBtn && inspectorDialog) {
    closeInspectorBtn.addEventListener('click', () => inspectorDialog.close());
    inspectorDialog.addEventListener('click', (e) => {
      if (e.target === inspectorDialog) inspectorDialog.close();
    });
  }

  if (initialScript) {
    try {
      state.data = JSON.parse(initialScript.textContent);
      render();
    } catch {
      fetchLatestMap();
    }
  } else {
    fetchLatestMap();
  }

  startAutoSync();
})();
