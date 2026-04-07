const emailEl = document.getElementById('email');
const passwordEl = document.getElementById('password');
const loginBtn = document.getElementById('loginBtn');
const registerEmailEl = document.getElementById('registerEmail');
const registerPasswordEl = document.getElementById('registerPassword');
const registerConfirmPasswordEl = document.getElementById('registerConfirmPassword');
const registerBtn = document.getElementById('registerBtn');
const statusEl = document.getElementById('status');

const setStatus = (message, isError = false) => {
  statusEl.textContent = message;
  statusEl.style.color = isError ? '#b42318' : '#18303d';
};

const apiFetch = async (url, options = {}) => {
  const resp = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const text = await resp.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text || "Unexpected server response." };
  }
  if (!resp.ok) throw new Error(data.message || `Request failed with ${resp.status}`);
  return data;
};

const tryAutoLogin = async () => {
  const token = localStorage.getItem('geodb_token');
  if (!token) return;

  try {
    const resp = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
    if (!resp.ok) {
      localStorage.removeItem('geodb_token');
      return;
    }
    window.location.href = './app.html';
  } catch {
    localStorage.removeItem('geodb_token');
  }
};

const login = async () => {
  const email = emailEl.value.trim().toLowerCase();
  const password = passwordEl.value;

  if (!email.endsWith('@arda.co.zw')) {
    setStatus('Use your ARDA email address ending with @arda.co.zw.', true);
    return;
  }

  if (!password) {
    setStatus('Enter your password.', true);
    return;
  }

  try {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    localStorage.setItem('geodb_token', data.token);
    setStatus('Login successful. Redirecting...');
    window.location.href = './app.html';
  } catch (error) {
    setStatus(error.message, true);
  }
};

const register = async () => {
  const email = registerEmailEl.value.trim().toLowerCase();
  const password = registerPasswordEl.value;
  const confirmPassword = registerConfirmPasswordEl.value;

  if (!email.endsWith('@arda.co.zw')) {
    setStatus('Account email must end with @arda.co.zw.', true);
    return;
  }

  if (password.length < 8) {
    setStatus('Password must be at least 8 characters long.', true);
    return;
  }

  if (password !== confirmPassword) {
    setStatus('Passwords do not match.', true);
    return;
  }

  try {
    await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    emailEl.value = email;
    passwordEl.value = '';
    registerEmailEl.value = '';
    registerPasswordEl.value = '';
    registerConfirmPasswordEl.value = '';

    setStatus('Account created. You can now sign in.');
  } catch (error) {
    setStatus(error.message, true);
  }
};

loginBtn.addEventListener('click', login);
registerBtn.addEventListener('click', register);

tryAutoLogin();
