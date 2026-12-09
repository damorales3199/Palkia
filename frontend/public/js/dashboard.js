const logoutButton = document.querySelector('[data-logout]');
const csrfToken = document.querySelector('meta[name="csrf-token"]');
const content = document.querySelector('.dashboard-content');

async function requestJson(url, options) {
  let response;
  try {
    response = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers: {
        ...(options.headers || {}),
        'X-CSRF-Token': csrfToken ? csrfToken.content : ''
      }
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor. Comprueba que esté iniciado.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('El servidor devolvió una respuesta no válida.');
  }

  if (!response.ok) {
    throw new Error(payload.message || 'No se pudo completar la solicitud.');
  }

  return payload;
}

function showNotice(message, isError) {
  const notice = document.createElement('p');
  notice.className = isError ? 'dashboard-notice is-error' : 'dashboard-notice';
  notice.setAttribute('role', isError ? 'alert' : 'status');
  notice.textContent = message;
  content.prepend(notice);
}

function payloadForForm(form) {
  const payload = Object.fromEntries(new FormData(form).entries());
  const spaceSelect = form.querySelector('[data-space-select]');
  if (spaceSelect && spaceSelect.selectedOptions[0]) {
    payload.parkingId = spaceSelect.selectedOptions[0].dataset.parkingId;
  }
  return payload;
}

document.querySelectorAll('[data-list-root]').forEach((listRoot) => {
  const table = listRoot.querySelector('[data-list-table]');
  const body = table.tBodies[0];
  const search = listRoot.querySelector('[data-list-search]');
  const pageSizeSelect = listRoot.querySelector('[data-list-page-size]');
  const countLabel = listRoot.querySelector('[data-list-count]');
  const emptyState = listRoot.querySelector('[data-list-empty]');
  const pagination = listRoot.querySelector('[data-list-pagination]');
  const pageLabel = listRoot.querySelector('[data-list-page-label]');
  const previousButton = listRoot.querySelector('[data-list-prev]');
  const nextButton = listRoot.querySelector('[data-list-next]');
  const clearButton = listRoot.querySelector('[data-list-clear]');
  const exportButton = listRoot.querySelector('[data-list-export]');
  const userFilterButtons = Array.from(listRoot.querySelectorAll('[data-user-filter]'));
  const userViewButtons = Array.from(listRoot.querySelectorAll('[data-user-view]'));
  const userCards = Array.from(listRoot.querySelectorAll('[data-user-card]'));
  const sortButtons = Array.from(listRoot.querySelectorAll('[data-list-sort]'));
  const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
  const originalOrder = new Map(Array.from(body.rows, (row, index) => [row, index]));
  let page = 1;
  let sortColumn = -1;
  let sortDirection = 1;
  let activeUserFilter = 'all';

  function renderList() {
    const query = search.value.trim().toLocaleLowerCase('es');
    const matchingRows = Array.from(body.rows).filter((row) => {
      const matchesQuery = row.textContent.toLocaleLowerCase('es').includes(query);
      if (activeUserFilter === 'all') {
        return matchesQuery;
      }
      const [filterType, filterValue] = activeUserFilter.split(':');
      const rowValue = filterType === 'role' ? row.dataset.userRole : row.dataset.userStatus;
      return matchesQuery && rowValue === filterValue;
    });
    const pageSize = Number(pageSizeSelect.value);
    const pageCount = Math.max(1, Math.ceil(matchingRows.length / pageSize));
    page = Math.min(page, pageCount);

    const visibleStart = (page - 1) * pageSize;
    const visibleEnd = Math.min(visibleStart + pageSize, matchingRows.length);
    const visibleRows = new Set(matchingRows.slice(visibleStart, visibleEnd));

    Array.from(body.rows).forEach((row) => {
      row.hidden = !visibleRows.has(row);
    });

    if (userCards.length) {
      const visibleUserIds = new Set(Array.from(visibleRows, (row) => row.dataset.userId));
      userCards.forEach((card) => {
        card.hidden = !visibleUserIds.has(card.dataset.userId);
      });
    }

    emptyState.hidden = matchingRows.length > 0;
    clearButton.hidden = !search.value;
    pagination.hidden = matchingRows.length <= pageSize;
    countLabel.textContent = matchingRows.length === 0
      ? '0 registros'
      : `${visibleStart + 1}–${visibleEnd} de ${matchingRows.length} registros`;
    pageLabel.textContent = `Página ${page} de ${pageCount}`;
    previousButton.disabled = page <= 1;
    nextButton.disabled = page >= pageCount;
  }

  sortButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const selectedColumn = Number(button.dataset.listSort);
      sortDirection = selectedColumn === sortColumn ? sortDirection * -1 : 1;
      sortColumn = selectedColumn;

      Array.from(body.rows)
        .sort((left, right) => {
          const leftValue = left.cells[selectedColumn].textContent.trim();
          const rightValue = right.cells[selectedColumn].textContent.trim();
          const result = collator.compare(leftValue, rightValue) * sortDirection;
          return result || originalOrder.get(left) - originalOrder.get(right);
        })
        .forEach((row) => body.appendChild(row));

      sortButtons.forEach((sortButton) => {
        const header = sortButton.closest('th');
        const isCurrent = sortButton === button;
        header.setAttribute(
          'aria-sort',
          isCurrent ? (sortDirection === 1 ? 'ascending' : 'descending') : 'none'
        );
        sortButton.querySelector('.table-sort-icon').textContent = isCurrent
          ? (sortDirection === 1 ? '↑' : '↓')
          : '↕';
      });

      page = 1;
      renderList();
    });
  });

  search.addEventListener('input', () => {
    page = 1;
    renderList();
  });

  pageSizeSelect.addEventListener('change', () => {
    page = 1;
    renderList();
  });

  clearButton.addEventListener('click', () => {
    search.value = '';
    search.focus();
    page = 1;
    renderList();
  });

  userFilterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      activeUserFilter = button.dataset.userFilter;
      userFilterButtons.forEach((filterButton) => {
        filterButton.classList.toggle('is-active', filterButton === button);
      });
      page = 1;
      renderList();
    });
  });

  userViewButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const tableView = button.dataset.userView === 'table';
      listRoot.classList.toggle('is-table-view', tableView);
      userViewButtons.forEach((viewButton) => {
        viewButton.classList.toggle('is-active', viewButton === button);
      });
    });
  });

  if (exportButton) {
    exportButton.addEventListener('click', () => {
      const query = search.value.trim().toLocaleLowerCase('es');
      const headerCells = Array.from(table.tHead.rows[0].cells)
        .filter((cell) => !/^acciones$/i.test(cell.textContent.trim()));
      const headers = headerCells
        .map((cell) => cell.querySelector('button span')?.textContent.trim() || cell.textContent.trim());
      const matchingRows = Array.from(body.rows).filter((row) => {
        const matchesQuery = row.textContent.toLocaleLowerCase('es').includes(query);
        if (activeUserFilter === 'all') return matchesQuery;
        const [filterType, filterValue] = activeUserFilter.split(':');
        const rowValue = filterType === 'role' ? row.dataset.userRole : row.dataset.userStatus;
        return matchesQuery && rowValue === filterValue;
      });
      const csvEscape = (value) => `"${String(value).replace(/"/g, '""')}"`;
      const lines = [headers.map(csvEscape).join(',')];
      matchingRows.forEach((row) => {
        lines.push(Array.from(row.cells).slice(0, headers.length).map((cell) => csvEscape(cell.textContent.trim())).join(','));
      });
      const blob = new Blob([`\ufeff${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${document.title.split('|')[0].trim().toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'listado'}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    });
  }

  previousButton.addEventListener('click', () => {
    page -= 1;
    renderList();
  });

  nextButton.addEventListener('click', () => {
    page += 1;
    renderList();
  });

  renderList();
});

function bindResourceForm(form, endpoint, method) {
  if (!form) {
    return;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (form.dataset.confirm && !window.confirm(form.dataset.confirm)) {
      return;
    }
    const submitButton = form.querySelector('[type="submit"]');
    const originalLabel = submitButton.textContent;
    submitButton.disabled = true;
    submitButton.textContent = 'Procesando…';
    form.setAttribute('aria-busy', 'true');

    try {
      await requestJson(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadForForm(form))
      });
      window.location.reload();
    } catch (error) {
      showNotice(error.message, true);
      submitButton.disabled = false;
      submitButton.textContent = originalLabel;
      form.removeAttribute('aria-busy');
    }
  });
}

if (logoutButton) {
  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    try {
      await requestJson('/api/auth/logout', { method: 'POST' });
      window.location.assign('/');
    } catch (error) {
      logoutButton.disabled = false;
      showNotice(error.message, true);
    }
  });
}

document.querySelectorAll('[data-space-select]').forEach((select) => {
  const form = select.closest('form');
  const parkingInput = form.querySelector('[name="parkingId"]');
  const params = new URLSearchParams(window.location.search);
  const preselectedSpaceId = params.get('spaceId');
  if (preselectedSpaceId && select.querySelector(`option[value="${CSS.escape(preselectedSpaceId)}"]`)) {
    select.value = preselectedSpaceId;
  }
  const updateParking = () => {
    const selectedOption = select.selectedOptions[0];
    parkingInput.value = selectedOption ? selectedOption.dataset.parkingId : '';
  };
  select.addEventListener('change', updateParking);
  updateParking();
});

bindResourceForm(
  document.querySelector('#client-vehicle-create'),
  '/api/client/vehicles',
  'POST'
);
bindResourceForm(
  document.querySelector('#client-reservation-create'),
  '/api/client/reservations',
  'POST'
);
bindResourceForm(
  document.querySelector('#operator-check-in'),
  '/api/operator/access',
  'POST'
);
bindResourceForm(
  document.querySelector('#vigilante-incident-create'),
  '/api/vigilante/incidents',
  'POST'
);
bindResourceForm(
  document.querySelector('#admin-tariff-create'),
  '/api/admin/tariffs',
  'POST'
);
bindResourceForm(
  document.querySelector('#admin-parking-create'),
  '/api/admin/parking',
  'POST'
);

document.querySelectorAll('.resource-action-form').forEach((form) => {
  bindResourceForm(form, form.dataset.endpoint, form.dataset.method || 'POST');
});

document.querySelectorAll('.resource-delete-form').forEach((form) => {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (form.dataset.confirm && !window.confirm(form.dataset.confirm)) {
      return;
    }
    const submitButton = form.querySelector('[type="submit"]');
    const originalLabel = submitButton.textContent;
    submitButton.disabled = true;
    submitButton.textContent = 'Eliminando…';
    form.setAttribute('aria-busy', 'true');

    try {
      await requestJson(form.dataset.endpoint, { method: 'DELETE' });
      window.location.reload();
    } catch (error) {
      showNotice(error.message, true);
      submitButton.disabled = false;
      submitButton.textContent = originalLabel;
      form.removeAttribute('aria-busy');
    }
  });
});

const createUserForm = document.querySelector('#admin-user-create');

const passwordInput = document.querySelector('[data-password-strength]');
const passwordStrengthBar = document.querySelector('[data-password-strength-bar]');
const passwordStrengthLabel = document.querySelector('[data-password-strength-label]');
if (passwordInput && passwordStrengthBar && passwordStrengthLabel) {
  passwordInput.addEventListener('input', () => {
    const value = passwordInput.value;
    const score = [
      value.length >= 8,
      /[A-Z]/.test(value),
      /[0-9]/.test(value),
      /[^A-Za-z0-9]/.test(value)
    ].filter(Boolean).length;
    const levels = [
      ['Escribe una contraseña segura', 'is-empty', '0%'],
      ['Débil · añade más caracteres', 'is-weak', '25%'],
      ['Aceptable · añade mayúsculas y números', 'is-medium', '55%'],
      ['Fuerte · casi lista', 'is-strong', '78%'],
      ['Excelente · contraseña robusta', 'is-excellent', '100%']
    ];
    const [label, state, width] = levels[score];
    passwordStrengthLabel.textContent = label;
    passwordStrengthBar.className = state;
    passwordStrengthBar.style.width = width;
  });
}

document.querySelectorAll('[data-toggle-password]').forEach((toggle) => {
  toggle.addEventListener('click', () => {
    const input = toggle.closest('.password-input-wrap')?.querySelector('input');
    if (!input) return;
    const isVisible = input.type === 'text';
    input.type = isVisible ? 'password' : 'text';
    toggle.textContent = isVisible ? 'Mostrar' : 'Ocultar';
    toggle.setAttribute('aria-label', isVisible ? 'Mostrar contraseña' : 'Ocultar contraseña');
  });
});

const userPreviewName = document.querySelector('[data-user-preview-name]');
const userPreviewEmail = document.querySelector('[data-user-preview-email]');
const userPreviewRole = document.querySelector('[data-user-preview-role]');
const userPreviewAvatar = document.querySelector('[data-user-preview-avatar]');
const userNameInput = document.querySelector('#managed-user-first-name');
const userLastNameInput = document.querySelector('#managed-user-last-name');
const userEmailInput = document.querySelector('#managed-user-email');
const userRoleInput = document.querySelector('#managed-user-role');
if (userPreviewName && userPreviewEmail && userPreviewRole && userPreviewAvatar) {
  const updateUserPreview = () => {
    const name = [userNameInput?.value.trim(), userLastNameInput?.value.trim()].filter(Boolean).join(' ') || 'Nuevo usuario';
    const email = userEmailInput?.value.trim() || 'correo@ejemplo.com';
    const role = userRoleInput?.selectedOptions[0]?.textContent || 'administrador';
    userPreviewName.textContent = name;
    userPreviewEmail.textContent = email;
    userPreviewRole.textContent = role;
    userPreviewAvatar.textContent = name.charAt(0).toUpperCase();
  };
  [userNameInput, userLastNameInput, userEmailInput, userRoleInput].filter(Boolean).forEach((input) => {
    input.addEventListener('input', updateUserPreview);
    input.addEventListener('change', updateUserPreview);
  });
}

if (createUserForm) {
  createUserForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitButton = createUserForm.querySelector('[type="submit"]');
    submitButton.disabled = true;

    try {
      await requestJson('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(managedUserPayload())
      });
      window.location.reload();
    } catch (error) {
      showNotice(error.message, true);
      submitButton.disabled = false;
    }
  });
}

document.querySelectorAll('.admin-user-update').forEach((form) => {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;

    try {
      await requestJson(`/api/admin/users/${encodeURIComponent(form.dataset.userId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form).entries()))
      });
      window.location.reload();
    } catch (error) {
      showNotice(error.message, true);
      submitButton.disabled = false;
    }
  });
});

function managedUserPayload() {
  const data = Object.fromEntries(new FormData(createUserForm).entries());
  data.fullName = [data.firstName, data.lastName].filter(Boolean).join(' ').trim();
  delete data.firstName;
  delete data.lastName;
  return data;
}

function validateManagedField(input) {
  const field = input.closest('.form-field');
  if (!field) return;
  let valid = input.checkValidity();
  let message = '';
  if (input.name === 'firstName' || input.name === 'lastName') {
    valid = /^[\p{L}][\p{L}\s'’-]{1,39}$/u.test(input.value.trim());
    message = valid ? 'Correcto.' : 'Ingresa al menos 2 letras.';
  } else if (input.name === 'phone') {
    const digits = input.value.replace(/\D/g, '');
    valid = digits.length >= 7 && digits.length <= 15 && /^[0-9\s+()\-]+$/.test(input.value);
    message = valid ? 'Celular válido.' : 'Ingresa entre 7 y 15 dígitos.';
  } else if (input.name === 'email') {
    valid = input.validity.valid;
    message = valid ? 'Correo válido.' : 'Escribe un correo válido.';
  } else if (input.name === 'documentType') {
    valid = Boolean(input.value);
    message = valid ? 'Tipo seleccionado.' : 'Selecciona un tipo de documento.';
  }
  input.setCustomValidity(input.value && !valid ? message : '');
  field.classList.toggle('has-error', Boolean(input.value) && !valid);
  field.classList.toggle('is-valid', Boolean(input.value) && valid);
  let feedback = field.querySelector('[data-validation-feedback]');
  if (!feedback) {
    feedback = document.createElement('small');
    feedback.className = 'field-validation-message';
    feedback.dataset.validationFeedback = '';
    feedback.setAttribute('aria-live', 'polite');
    field.appendChild(feedback);
  }
  feedback.textContent = input.value || input.tagName === 'SELECT' ? message : '';
}
if (createUserForm) {
  createUserForm.querySelectorAll('input:not([type="password"]), select').forEach((input) => {
    input.addEventListener('input', () => validateManagedField(input));
    input.addEventListener('change', () => validateManagedField(input));
    input.addEventListener('blur', () => {
      if (!input.value) {
        validateManagedField(input);
        input.closest('.form-field')?.classList.add('has-error');
      }
    });
  });
}
