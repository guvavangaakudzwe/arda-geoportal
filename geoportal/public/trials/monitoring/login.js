const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const el = {
  tabLogin: document.getElementById("tabLogin"),
  tabSignup: document.getElementById("tabSignup"),
  authForm: document.getElementById("authForm"),
  emailInput: document.getElementById("emailInput"),
  passwordInput: document.getElementById("passwordInput"),
  submitBtn: document.getElementById("submitBtn"),
  status: document.getElementById("status"),
  forgotBtn: document.getElementById("forgotBtn"),
  recoveryPanel: document.getElementById("recoveryPanel"),
  recoveryEmailInput: document.getElementById("recoveryEmailInput"),
  recoverySubmitBtn: document.getElementById("recoverySubmitBtn"),
  goAppBtn: document.getElementById("goAppBtn"),
  adminPanel: document.getElementById("adminPanel"),
  refreshAdminBtn: document.getElementById("refreshAdminBtn"),
  pendingUsersList: document.getElementById("pendingUsersList"),
  resetRequestsList: document.getElementById("resetRequestsList"),
};

function normalizeOrigin(value) {
  return String(value || "").trim().replace(/\/+$/, "");
}

function deployedApiBase() {
  if (window.location.protocol === "file:") return "";
  return normalizeOrigin(`${window.location.origin}/trials/monitoring`);
}

function currentApiBase() {
  if (window.location.protocol === "file:") return "";
  const path = String(window.location.pathname || "/");
  const match = path.match(/^(.*?)(?:\/(?:app|login|reset-password|index|app-index)\.html)?\/?$/i);
  const basePath = (match && match[1]) || "";
  const current = normalizeOrigin(`${window.location.origin}${basePath}`);
  return current.includes("/trials/monitoring") ? current : deployedApiBase();
}

function apiOrigins() {
  const params = new URLSearchParams(window.location.search);
  const override = normalizeOrigin(params.get("api")) || deployedApiBase();
  const fromSession = normalizeOrigin(localStorage.getItem("api_origin"));
  const current = currentApiBase();
  const list = [override, current, fromSession, "http://127.0.0.1:8000", "http://localhost:8000"].filter(Boolean);
  return [...new Set(list)];
}

const state = {
  mode: "login",
  token: localStorage.getItem("auth_token") || null,
  apiOrigin: normalizeOrigin(localStorage.getItem("api_origin")) || null,
  user: null,
};

function rememberApiOrigin(origin) {
  const normalized = normalizeOrigin(origin);
  if (!normalized) return;
  state.apiOrigin = normalized;
  localStorage.setItem("api_origin", normalized);
}

function apiUrl(path, originOverride = null) {
  if (path.startsWith("http")) return path;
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

function setMode(mode) {
  state.mode = mode;
  const login = mode === "login";
  el.tabLogin.classList.toggle("active", login);
  el.tabSignup.classList.toggle("active", !login);
  el.submitBtn.textContent = login ? "Login" : "Signup";
  setStatus("");
}

function validate(email, password) {
  if (!EMAIL_REGEX.test(email)) throw new Error("Use a valid email address.");
  if (!password || password.length < 8) throw new Error("Password must be at least 8 characters.");
}

function setSession(auth) {
  state.token = auth.token;
  state.user = auth.user;
  localStorage.setItem("auth_token", state.token);
}

function clearSession() {
  state.token = null;
  state.user = null;
  localStorage.removeItem("auth_token");
  hideAdminPanel();
}

async function api(path, method = "GET", body = null) {
  const headers = { "Content-Type": "application/json" };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  const origins = state.apiOrigin
    ? [state.apiOrigin, ...apiOrigins().filter((o) => o !== state.apiOrigin)]
    : apiOrigins();

  for (const origin of origins) {
    try {
      const res = await fetch(apiUrl(path, origin), { method, headers, body: body ? JSON.stringify(body) : null });
      const txt = await res.text();
      const data = parseMaybeJson(txt);

      if (res.status === 404 && path.startsWith("/api/")) {
        continue;
      }
      if (!res.ok) throw new Error(data.error || `API ${res.status}`);

      rememberApiOrigin(origin);
      return data;
    } catch (err) {
      if (err instanceof TypeError) {
        continue;
      }
      throw err;
    }
  }

  const checked = origins.join(", ") || "http://127.0.0.1:8000";
  throw new Error(`Cannot reach API. Start backend with: python ./backend/server.py (checked: ${checked})`);
}

function renderPendingUsers(items) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) {
    el.pendingUsersList.className = "admin-list empty";
    el.pendingUsersList.textContent = "No pending accounts.";
    return;
  }
  el.pendingUsersList.className = "admin-list";
  el.pendingUsersList.innerHTML = list
    .map(
      (user) => `
        <div class="admin-row">
          <div class="admin-meta">
            <strong>${user.email}</strong>
            <small>Requested: ${new Date(user.created_at).toLocaleString()}</small>
          </div>
          <div class="admin-actions">
            <button class="mini-btn" data-user-id="${user.id}" data-action="approve" type="button">Approve</button>
            <button class="mini-btn reject" data-user-id="${user.id}" data-action="reject" type="button">Reject</button>
          </div>
        </div>
      `,
    )
    .join("");
}

function renderResetRequests(items) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) {
    el.resetRequestsList.className = "admin-list empty";
    el.resetRequestsList.textContent = "No recovery requests yet.";
    return;
  }

  el.resetRequestsList.className = "admin-list";
  el.resetRequestsList.innerHTML = list
    .map(
      (req) => `
      <div class="admin-row">
        <div class="admin-meta">
          <strong>${req.email}</strong>
          <small>Status: ${req.status} | Requested: ${new Date(req.requested_at).toLocaleString()}</small>
        </div>
      </div>
    `,
    )
    .join("");
}

function hideAdminPanel() {
  el.adminPanel.hidden = true;
  el.pendingUsersList.className = "admin-list empty";
  el.pendingUsersList.textContent = "No pending accounts.";
  el.resetRequestsList.className = "admin-list empty";
  el.resetRequestsList.textContent = "No recovery requests yet.";
}

async function loadAdminData() {
  if (!state.user?.is_admin || !state.token) {
    hideAdminPanel();
    return;
  }

  el.adminPanel.hidden = false;
  try {
    const [pendingUsers, resetRequests] = await Promise.all([
      api("/api/admin/pending-users"),
      api("/api/admin/reset-requests?status=link_sent"),
    ]);
    renderPendingUsers(pendingUsers.items || []);
    renderResetRequests(resetRequests.items || []);
  } catch (err) {
    setStatus(`Admin panel error: ${err.message}`, true);
  }
}

async function submitAuth(event) {
  event.preventDefault();
  const email = el.emailInput.value.trim().toLowerCase();
  const password = el.passwordInput.value;

  try {
    validate(email, password);

    if (state.mode === "signup") {
      const response = await api("/api/auth/register", "POST", { email, password });
      if (response.pending) {
        setStatus(response.message || "Signup submitted. Await admin approval.");
        el.goAppBtn.style.display = "none";
        hideAdminPanel();
        return;
      }
      if (response.token && response.user) {
        setSession(response);
        setStatus(`Signup successful for ${response.user.email}`);
        el.goAppBtn.style.display = "inline-block";
        await loadAdminData();
        return;
      }
      setStatus("Signup submitted. Await admin approval.");
      return;
    }

    const auth = await api("/api/auth/login", "POST", { email, password });
    if (!auth.token || !auth.user) {
      throw new Error("Login response incomplete.");
    }
    setSession(auth);
    setStatus(`Login successful for ${auth.user.email}`);
    el.goAppBtn.style.display = "inline-block";
    await loadAdminData();
  } catch (err) {
    setStatus(err.message || "Authentication failed.", true);
    el.goAppBtn.style.display = "none";
  }
}

async function submitRecoveryRequest() {
  const email = (el.recoveryEmailInput.value || el.emailInput.value || "").trim().toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    setStatus("Enter a valid email address for password reset.", true);
    return;
  }

  try {
    const res = await api("/api/auth/recovery-request", "POST", { email });
    setStatus(res.message || "If this account exists, a reset link was sent by email.");
  } catch (err) {
    setStatus(err.message || "Failed to request password reset.", true);
  }
}

async function handleAdminClick(event) {
  const userId = event.target?.getAttribute("data-user-id");
  const action = event.target?.getAttribute("data-action");

  if (!action || !userId) return;

  try {
    await api(`/api/admin/users/${userId}/${action}`, "POST", {});
    setStatus(`User request ${action}d.`);
    await loadAdminData();
  } catch (err) {
    setStatus(err.message || "Admin action failed.", true);
  }
}

async function restore() {
  if (!state.token) return;
  try {
    const me = await api("/api/auth/me");
    state.user = me.user;
    setStatus(`Session active: ${me.user.email}`);
    el.goAppBtn.style.display = "inline-block";
    await loadAdminData();
  } catch {
    clearSession();
    el.goAppBtn.style.display = "none";
  }
}

function bind() {
  el.tabLogin.addEventListener("click", () => setMode("login"));
  el.tabSignup.addEventListener("click", () => setMode("signup"));
  el.authForm.addEventListener("submit", submitAuth);
  el.forgotBtn.addEventListener("click", () => {
    el.recoveryPanel.hidden = !el.recoveryPanel.hidden;
  });
  el.recoverySubmitBtn.addEventListener("click", submitRecoveryRequest);
  el.goAppBtn.addEventListener("click", () => {
    window.location.href = "./app.html";
  });
  el.refreshAdminBtn.addEventListener("click", () => {
    loadAdminData();
  });
  el.pendingUsersList.addEventListener("click", handleAdminClick);
}

const params = new URLSearchParams(window.location.search);
if ((params.get("mode") || "").toLowerCase() === "signup") {
  setMode("signup");
} else {
  setMode("login");
}

bind();
restore();
