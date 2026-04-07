const el = {
  tokenState: document.getElementById("tokenState"),
  resetForm: document.getElementById("resetForm"),
  newPassword: document.getElementById("newPassword"),
  confirmPassword: document.getElementById("confirmPassword"),
  status: document.getElementById("status"),
  loginLink: document.getElementById("loginLink"),
};

const state = {
  token: "",
  apiOrigin: (localStorage.getItem("api_origin") || "").trim().replace(/\/+$/, ""),
};

function normalizeOrigin(value) {
  return String(value || "").trim().replace(/\/+$/, "");
}

function deployedApiBase() {
  if (window.location.protocol === "file:") return "";
  return normalizeOrigin(`${window.location.origin}/trials/monitoring`);
}

function apiOrigins() {
  const params = new URLSearchParams(window.location.search);
  const override = normalizeOrigin(params.get("api")) || deployedApiBase();
  const fromSession = normalizeOrigin(localStorage.getItem("api_origin"));
  const current = window.location.protocol === "file:" ? "" : deployedApiBase();
  const list = [override, current, state.apiOrigin, fromSession, "http://127.0.0.1:8000", "http://localhost:8000"].filter(Boolean);
  return [...new Set(list)];
}

function rememberApiOrigin(origin) {
  const normalized = normalizeOrigin(origin);
  if (!normalized) return;
  state.apiOrigin = normalized;
  localStorage.setItem("api_origin", normalized);
}

function apiUrl(path, originOverride = null) {
  const origin = normalizeOrigin(originOverride || state.apiOrigin || apiOrigins()[0] || "http://127.0.0.1:8000");
  return `${origin}${path}`;
}

function parseMaybeJson(text) {
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

function setStatus(message, isError = false) {
  el.status.textContent = message || "";
  el.status.classList.toggle("error", !!isError);
}

function setTokenState(message, isError = false) {
  el.tokenState.textContent = message || "";
  el.tokenState.classList.toggle("error", !!isError);
}

async function api(path, method = "GET", body = null) {
  const headers = { "Content-Type": "application/json" };
  const origins = apiOrigins();

  for (const origin of origins) {
    try {
      const res = await fetch(apiUrl(path, origin), { method, headers, body: body ? JSON.stringify(body) : null });
      const txt = await res.text();
      const data = parseMaybeJson(txt);
      if (res.status === 404 && path.startsWith("/api/")) continue;
      if (!res.ok) throw new Error(data.error || `API ${res.status}`);
      rememberApiOrigin(origin);
      return data;
    } catch (err) {
      if (err instanceof TypeError) continue;
      throw err;
    }
  }

  throw new Error("Cannot reach API. Start backend with: python ./backend/server.py");
}

async function validateToken() {
  const params = new URLSearchParams(window.location.search);
  const token = String(params.get("token") || "").trim();
  state.token = token;

  if (!token) {
    setTokenState("Reset link is missing token.", true);
    return;
  }

  try {
    const res = await api(`/api/auth/reset-password/validate?token=${encodeURIComponent(token)}`);
    if (!res.valid) {
      setTokenState(res.error || "Reset link is invalid or expired.", true);
      return;
    }
    setTokenState(`Reset link verified for ${res.email}`);
    el.resetForm.hidden = false;
  } catch (err) {
    setTokenState(err.message || "Failed to validate reset link.", true);
  }
}

async function submitReset(event) {
  event.preventDefault();
  const password = String(el.newPassword.value || "");
  const confirm = String(el.confirmPassword.value || "");

  if (password.length < 8) {
    setStatus("Password must be at least 8 characters.", true);
    return;
  }
  if (password !== confirm) {
    setStatus("Passwords do not match.", true);
    return;
  }
  if (!state.token) {
    setStatus("Reset token is missing.", true);
    return;
  }

  try {
    const res = await api("/api/auth/reset-password", "POST", {
      token: state.token,
      new_password: password,
    });
    setStatus(res.message || "Password updated successfully.");
    el.resetForm.hidden = true;
    el.loginLink.hidden = false;
    setTokenState("Password reset completed.");
  } catch (err) {
    setStatus(err.message || "Failed to reset password.", true);
  }
}

el.resetForm.addEventListener("submit", submitReset);
validateToken();
