const resetEmailEl = document.getElementById('resetEmail');
const requestResetBtn = document.getElementById('requestResetBtn');
const tokenEl = document.getElementById('token');
const newPasswordEl = document.getElementById('newPassword');
const confirmPasswordEl = document.getElementById('confirmPassword');
const resetPasswordBtn = document.getElementById('resetPasswordBtn');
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

const requestReset = async () => {
  const email = resetEmailEl.value.trim().toLowerCase();

  if (!email.endsWith('@arda.co.zw')) {
    setStatus('Use an @arda.co.zw address.', true);
    return;
  }

  try {
    const data = await apiFetch('/api/auth/request-reset', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });

    if (data.resetToken) {
      tokenEl.value = data.resetToken;
      setStatus(`Reset token generated. Paste/use token now: ${data.resetToken}`);
      return;
    }

    setStatus(data.message || 'If the account exists, a reset token has been issued.');
  } catch (error) {
    setStatus(error.message, true);
  }
};

const resetPassword = async () => {
  const token = tokenEl.value.trim();
  const newPassword = newPasswordEl.value;
  const confirmPassword = confirmPasswordEl.value;

  if (!token) {
    setStatus('Enter the reset token.', true);
    return;
  }

  if (newPassword.length < 8) {
    setStatus('Password must be at least 8 characters.', true);
    return;
  }

  if (newPassword !== confirmPassword) {
    setStatus('Passwords do not match.', true);
    return;
  }

  try {
    const data = await apiFetch('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
    setStatus(data.message || 'Password reset successful. Return to login.');
  } catch (error) {
    setStatus(error.message, true);
  }
};

requestResetBtn.addEventListener('click', requestReset);
resetPasswordBtn.addEventListener('click', resetPassword);
