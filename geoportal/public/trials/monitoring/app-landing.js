const el = {
  homeUser: document.getElementById("homeUser"),
  homeLoginBtn: document.getElementById("homeLoginBtn"),
  homeSignupBtn: document.getElementById("homeSignupBtn"),
  homeLogoutBtn: document.getElementById("homeLogoutBtn"),
  openPlatformBtn: document.getElementById("openPlatformBtn"),
  heroOpenBtn: document.getElementById("heroOpenBtn"),
};

function normalizeOrigin(value) {
  return String(value || "").trim().replace(/\/+$/, "");
}

function deployedApiBase() {
  if (window.location.protocol === "file:") return "http://127.0.0.1:8000";
  return normalizeOrigin(`${window.location.origin}/trials/monitoring`);
}

function currentApiBase() {
  if (window.location.protocol === "file:") return "http://127.0.0.1:8000";
  const path = String(window.location.pathname || "/");
  const match = path.match(/^(.*?)(?:\/(?:app|login|reset-password|index|app-index)\.html)?\/?$/i);
  const basePath = (match && match[1]) || "";
  const current = normalizeOrigin(`${window.location.origin}${basePath}`);
  return current.includes("/trials/monitoring") ? current : deployedApiBase();
}

const params = new URLSearchParams(window.location.search);
const apiOverride = normalizeOrigin(params.get("api")) || deployedApiBase();
if (apiOverride) {
  localStorage.setItem("api_origin_override", apiOverride);
  localStorage.setItem("api_origin", apiOverride);
}

function apiUrl(path) {
  return path.startsWith("http") ? path : `${currentApiBase()}${path}`;
}

const state = {
  token: localStorage.getItem("auth_token") || null,
  user: null,
};

function setUi() {
  const loggedIn = !!state.user;
  el.homeUser.textContent = loggedIn ? state.user.email : "Not logged in";
  el.homeLoginBtn.style.display = loggedIn ? "none" : "inline-flex";
  el.homeSignupBtn.style.display = loggedIn ? "none" : "inline-flex";
  el.homeLogoutBtn.style.display = loggedIn ? "inline-flex" : "none";
}

async function api(path, method = "GET", body = null) {
  const headers = { "Content-Type": "application/json" };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  try {
    const res = await fetch(apiUrl(path), { method, headers, body: body ? JSON.stringify(body) : null });
    const txt = await res.text();
    const data = txt ? JSON.parse(txt) : {};
    if (!res.ok) throw new Error(data.error || `API ${res.status}`);
    return data;
  } catch (err) {
    if (err instanceof TypeError) {
      throw new Error("Failed to fetch API. Start the backend with: python ./backend/server.py");
    }
    throw err;
  }
}

function openPlatform() {
  const apiQuery = apiOverride ? `?api=${encodeURIComponent(apiOverride)}` : "";
  if (!state.token || !state.user) {
    window.location.href = `./login.html${apiQuery}`;
    return;
  }
  window.location.href = `./app.html${apiQuery}`;
}

function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem("auth_token");
  setUi();
}

async function restore() {
  if (!state.token) {
    setUi();
    return;
  }

  try {
    const me = await api("/api/auth/me");
    state.user = me.user;
  } catch {
    state.token = null;
    state.user = null;
    localStorage.removeItem("auth_token");
  }

  setUi();
}

function bind() {
  el.openPlatformBtn.addEventListener("click", openPlatform);
  el.heroOpenBtn.addEventListener("click", openPlatform);
  el.homeLogoutBtn.addEventListener("click", logout);
}

bind();
restore();
