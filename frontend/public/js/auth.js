const authDialog = document.querySelector('#auth-dialog');

if (authDialog) {
  const loginForm = authDialog.querySelector('#login-form');
  const registerForm = authDialog.querySelector('#register-form');
  const forgotPasswordForm = authDialog.querySelector('#forgot-password-form');
  const resetPasswordForm = authDialog.querySelector('#reset-password-form');
  const title = authDialog.querySelector('#auth-title');
  const intro = authDialog.querySelector('#auth-intro');
  const status = authDialog.querySelector('#auth-status');
  const accountPanel = authDialog.querySelector('#auth-account');
  const accountMessage = authDialog.querySelector('#auth-account-message');
  const dashboardLink = authDialog.querySelector('#dashboard-link');
  const logoutButton = authDialog.querySelector('#logout-button');
  const openButtons = document.querySelectorAll('[data-open-auth]');
  let formBusy = false;

  function showForm(formName, focusForm) {
    const forms = {
      login: loginForm,
      register: registerForm,
      forgot: forgotPasswordForm,
      reset: resetPasswordForm
    };
    const activeForm = forms[formName] || loginForm;
    Object.values(forms).forEach((form) => {
      form.hidden = form !== activeForm;
    });
    accountPanel.hidden = true;
    title.textContent = {
      register: 'Crea tu cuenta',
      forgot: 'Recupera tu contraseña',
      reset: 'Elige una contraseña nueva'
    }[formName] || 'Inicia sesión';
    intro.textContent = {
      register: 'Completa tus datos para crear una cuenta.',
      forgot: 'Te enviaremos un enlace de recuperación si la cuenta está activa.',
      reset: 'El enlace de recuperación tiene un solo uso y vence en 30 minutos.'
    }[formName] || 'Accede con tu correo electrónico y contraseña.';
    setStatus('');

    if (focusForm) {
      activeForm.querySelector('input, select').focus();
    }
  }

  function showAccount(user) {
    loginForm.hidden = true;
    registerForm.hidden = true;
    forgotPasswordForm.hidden = true;
    resetPasswordForm.hidden = true;
    accountPanel.hidden = false;
    title.textContent = 'Sesión iniciada';
    intro.textContent = 'Tu cuenta está conectada a Palkia Unova.';
    accountMessage.textContent = `${user.name} · ${user.email}`;
    dashboardLink.href = user.dashboardUrl || '/dashboard';
    setStatus('');
  }

  function setStatus(message, state) {
    status.textContent = message;
    status.hidden = !message;
    if (state) {
      status.dataset.state = state;
    } else {
      delete status.dataset.state;
    }
  }

  const loginEmail = loginForm.querySelector('[name="email"]');
  const loginPassword = loginForm.querySelector('[name="password"]');
  const loginEmailFeedback = loginForm.querySelector('[data-field-feedback="email"]');
  const loginPasswordFeedback = loginForm.querySelector('[data-field-feedback="password"]');

  function updateLoginField(input, feedback, showEmptyError) {
    let message = '';
    let hasError = false;

    if (!input.value) {
      hasError = showEmptyError;
      message = showEmptyError ? 'Este campo es obligatorio.' : '';
    } else if (input.validity.typeMismatch) {
      hasError = true;
      message = 'Escribe un correo electrónico válido.';
    } else if (input.validity.tooShort) {
      hasError = true;
      message = `Usa al menos ${input.minLength} caracteres.`;
    } else if (input.type === 'password' && input.value.length < 1) {
      hasError = true;
      message = 'Ingresa tu contraseña.';
    } else {
      message = 'Listo; se verificará de forma segura al ingresar.';
    }

    input.parentElement.classList.toggle('has-error', hasError);
    input.parentElement.classList.toggle('is-valid', Boolean(input.value) && !hasError);
    feedback.textContent = message;
  }

  function resetLoginFeedback() {
    [loginEmail, loginPassword].forEach((input) => {
      input.parentElement.classList.remove('has-error', 'is-valid');
    });
    loginEmailFeedback.textContent = '';
    loginPasswordFeedback.textContent = '';
  }

  [[loginEmail, loginEmailFeedback], [loginPassword, loginPasswordFeedback]]
    .forEach(([input, feedback]) => {
      input.addEventListener('input', () => {
        updateLoginField(input, feedback, false);
        if (status.dataset.state === 'error') {
          setStatus('');
        }
      });
      input.addEventListener('blur', () => updateLoginField(input, feedback, true));
    });

  async function requestJson(url, options = {}) {
    let response;
    try {
      response = await fetch(url, {
        credentials: 'same-origin',
        ...options,
        headers: {
          ...(options.headers || {}),
          'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content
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
      const error = new Error(payload.message || 'No se pudo completar la solicitud.');
      error.status = response.status;
      throw error;
    }

    return payload;
  }

  function setFormsDisabled(disabled) {
    authDialog.querySelectorAll('.auth-form input, .auth-form select, .auth-form button')
      .forEach((element) => {
        element.disabled = disabled;
      });
  }

  openButtons.forEach((openButton) => {
    openButton.addEventListener('click', async () => {
      showForm('login', false);
      authDialog.showModal();
      setFormsDisabled(true);
      setStatus('Comprobando tu sesión...', 'pending');

      try {
        const result = await requestJson('/api/auth/me');
        if (result.user) {
          showAccount(result.user);
        } else {
          setStatus('');
          loginForm.querySelector('input').focus();
        }
      } catch (error) {
        setStatus(error.message, 'error');
        loginForm.querySelector('input').focus();
      } finally {
        setFormsDisabled(false);
      }
    });
  });

  authDialog.querySelectorAll('[data-switch-auth]').forEach((button) => {
    button.addEventListener('click', () => {
      showForm(button.dataset.switchAuth, true);
    });
  });

  authDialog.querySelector('[data-close-auth]').addEventListener('click', () => {
    authDialog.close();
  });

  authDialog.addEventListener('close', () => {
    loginForm.reset();
    resetLoginFeedback();
    registerForm.reset();
    forgotPasswordForm.reset();
    resetPasswordForm.reset();
    showForm('login', false);
  });

  [loginForm, registerForm].forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (formBusy) {
        return;
      }

      formBusy = true;
      const submitButton = form.querySelector('[type="submit"]');
      const originalLabel = submitButton.textContent;
      submitButton.disabled = true;
      submitButton.textContent = 'Procesando...';

      const endpoint = form === registerForm ? '/api/auth/register' : '/api/auth/login';
      setStatus(
        form === registerForm
          ? 'Creando la cuenta con el servidor...'
          : 'Validando tus credenciales con el servidor...',
        'pending'
      );
      try {
        const result = await requestJson(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(new FormData(form).entries()))
        });
        window.location.assign(result.user.dashboardUrl || '/dashboard');
      } catch (error) {
        setStatus(error.message, 'error');
      } finally {
        formBusy = false;
        submitButton.disabled = false;
        submitButton.textContent = originalLabel;
      }
    });
  });

  forgotPasswordForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitButton = forgotPasswordForm.querySelector('[type="submit"]');
    submitButton.disabled = true;
    setStatus('Solicitando instrucciones...', 'pending');

    try {
      const result = await requestJson('/api/auth/password-reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(forgotPasswordForm).entries()))
      });
      setStatus(result.message, 'success');
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      submitButton.disabled = false;
    }
  });

  resetPasswordForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitButton = resetPasswordForm.querySelector('[type="submit"]');
    submitButton.disabled = true;
    setStatus('Actualizando la contraseña...', 'pending');

    try {
      const result = await requestJson('/api/auth/password-reset/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(resetPasswordForm).entries()))
      });
      showForm('login', false);
      setStatus(result.message, 'success');
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      submitButton.disabled = false;
    }
  });

  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    setStatus('Cerrando sesión...', 'pending');

    try {
      const result = await requestJson('/api/auth/logout', { method: 'POST' });
      showForm('login', false);
      setStatus(result.message, 'success');
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      logoutButton.disabled = false;
    }
  });

  if (new URLSearchParams(window.location.search).get('login') === 'required') {
    openButtons[0].click();
  }

  const resetToken = new URLSearchParams(window.location.hash.slice(1)).get('reset');
  if (resetToken) {
    authDialog.querySelector('#reset-token').value = resetToken;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    showForm('reset', false);
    if (!authDialog.open) {
      authDialog.showModal();
    }
    resetPasswordForm.querySelector('input[type="password"]').focus();
  }
}
