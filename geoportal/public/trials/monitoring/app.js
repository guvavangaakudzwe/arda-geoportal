const map = L.map("map", { zoomControl: false, attributionControl: false, maxZoom: 19, preferCanvas: true }).setView([-17.0662, 30.8207], 14);
L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
  maxNativeZoom: 19,
  maxZoom: 19,
  crossOrigin: true,
}).addTo(map);
L.control.scale({ imperial: false }).addTo(map);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OFFLINE_AUTH_USERS_KEY = "offline_auth_users";
const OFFLINE_SESSION_USER_KEY = "offline_auth_user";
const OFFLINE_APP_STORE_KEY = "offline_app_store_v1";
const RECENT_PROJECTS_KEY = "recent_projects_v1";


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

const state = {
  token: localStorage.getItem("auth_token") || null,
  apiOrigin: normalizeOrigin(localStorage.getItem("api_origin")) || null,
  user: null,
  providerStatus: null,
  fields: [],
  seasons: [],
  currentField: null,
  currentFieldId: null,
  currentSeasonId: null,
  currentSeries: [],
  activeSeriesIndex: -1,
  fieldLayer: null,
  farmFieldsLayer: null,
  csvPointsLayer: null,
  csvPoints: [],
  overlayRects: [],
  overlayImageLayer: null,
  overlaySiblingImageLayers: [],
  chart: null,
  harvestPlan: null,
  overlayVisible: true,
  recentProjects: [],
  localWeatherWindow: null,
  overlayRenderToken: 0,
  overlayQuickCache: new Map(),
};

const el = {
  fieldName: document.getElementById("fieldName"),
  fieldMeta: document.getElementById("fieldMeta"),
  fieldSelect: document.getElementById("fieldSelect"),
  zoomToFieldBtn: document.getElementById("zoomToFieldBtn"),
  seasonSelect: document.getElementById("seasonSelect"),
  userEmail: document.getElementById("userEmail"),
  loginBtn: document.getElementById("loginBtn"),
  signupBtn: document.getElementById("signupBtn"),
  logoutBtn: document.getElementById("logoutBtn"),
  satSource: document.getElementById("satSource"),
  indexLayer: document.getElementById("indexLayer"),
  overlayMode: document.getElementById("overlayMode"),
  downloadIndexBtn: document.getElementById("downloadIndexBtn"),
  timeline: document.getElementById("timeline"),
  cloudValue: document.getElementById("cloudValue"),
  nextImageDate: document.getElementById("nextImageDate"),
  imageryDateInput: document.getElementById("imageryDateInput"),
  imageryDateApplyBtn: document.getElementById("imageryDateApplyBtn"),
  riskInfo: document.getElementById("riskInfo"),
  seasonNameInput: document.getElementById("seasonNameInput"),
  cropInput: document.getElementById("cropInput"),
  cultivarInput: document.getElementById("cultivarInput"),
  sowingDateInput: document.getElementById("sowingDateInput"),
  saveSeasonDetailsBtn: document.getElementById("saveSeasonDetailsBtn"),
  seasonSaveStatus: document.getElementById("seasonSaveStatus"),
  ndviValue: document.getElementById("ndviValue"),
  growthValue: document.getElementById("growthValue"),
  moistureValue: document.getElementById("moistureValue"),
  subsoilValue: document.getElementById("subsoilValue"),
  rainfall30Value: document.getElementById("rainfall30Value"),
  temp30Value: document.getElementById("temp30Value"),
  yieldPred: document.getElementById("yieldPred"),
  predInputs: document.getElementById("predInputs"),
  yieldSyncBtn: document.getElementById("yieldSyncBtn"),
  yieldUploadBtn: document.getElementById("yieldUploadBtn"),
  yieldExportBtn: document.getElementById("yieldExportBtn"),
  activityList: document.getElementById("activityList"),
  weatherOutput: document.getElementById("weatherOutput"),
  recentProjectsOutput: document.getElementById("recentProjectsOutput"),
  downloadChartBtn: document.getElementById("downloadChartBtn"),
  shpInput: document.getElementById("shpInput"),
  csvInput: document.getElementById("csvInput"),
  excelInput: document.getElementById("excelInput"),
  coordChip: document.getElementById("coordChip"),
  mapLegend: document.getElementById("mapLegend"),
  legendToggle: document.getElementById("legendToggle"),
  legendBody: document.getElementById("legendBody"),
  legendChevron: document.getElementById("legendChevron"),
  legendTitle: document.getElementById("legendTitle"),
  legendScaleBar: document.getElementById("legendScaleBar"),
  legendMin: document.getElementById("legendMin"),
  legendMax: document.getElementById("legendMax"),
  legendLabels: [...Array(7)].map((_, i) => document.getElementById(`legendLabel${i}`)),
  legendSwatches: [...Array(7)].map((_, i) => document.getElementById(`legendSwatch${i}`)),
  plannerCrop: document.getElementById("plannerCrop"),
  plannerVariety: document.getElementById("plannerVariety"),
  plannerPlantDate: document.getElementById("plannerPlantDate"),
  plannerSeasonName: document.getElementById("plannerSeasonName"),
  plannerEstimateBtn: document.getElementById("plannerEstimateBtn"),
  plannerSaveSeasonBtn: document.getElementById("plannerSaveSeasonBtn"),
  plannerHarvestDate: document.getElementById("plannerHarvestDate"),
  plannerHarvestWindow: document.getElementById("plannerHarvestWindow"),
  plannerMaturityDays: document.getElementById("plannerMaturityDays"),
  plannerModelNote: document.getElementById("plannerModelNote"),
  plannerFieldStatus: document.getElementById("plannerFieldStatus"),
  statusFieldName: document.getElementById("statusFieldName"),
  statusFieldMeta: document.getElementById("statusFieldMeta"),
  statusNdvi: document.getElementById("statusNdvi"),
  statusMoisture: document.getElementById("statusMoisture"),
  statusUnderground: document.getElementById("statusUnderground"),
  statusGrowth: document.getElementById("statusGrowth"),
  statusSummary: document.getElementById("statusSummary"),
  statusWarnings: document.getElementById("statusWarnings"),
};

function logActivity(message) {
  const li = document.createElement("li");
  li.textContent = `${new Date().toISOString().slice(0, 19).replace("T", " ")} - ${message}`;
  el.activityList.prepend(li);
}

function formatRecentProjectTime(iso) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso || "";
  }
}

function renderRecentProjects() {
  if (!el.recentProjectsOutput) return;
  const items = Array.isArray(state.recentProjects) ? state.recentProjects : [];
  if (!items.length) {
    el.recentProjectsOutput.textContent = "No recent projects started yet.";
    return;
  }
  el.recentProjectsOutput.innerHTML = items.map((item) => {
    const title = String(item.title || "Untitled project");
    const meta = String(item.meta || "");
    const time = formatRecentProjectTime(item.updated_at || item.created_at || "");
    return `<div class="recent-project-row"><div><strong>${escapeHtml(title)}</strong>${meta ? `<div class="recent-project-meta">${escapeHtml(meta)}</div>` : ""}</div><small>${escapeHtml(time)}</small></div>`;
  }).join("");
}

function saveRecentProjects() {
  localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(state.recentProjects || []));
}

function loadRecentProjects() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_PROJECTS_KEY) || "[]");
    state.recentProjects = Array.isArray(parsed) ? parsed : [];
  } catch {
    state.recentProjects = [];
  }
  renderRecentProjects();
}

function addRecentProject(title, meta = "") {
  const name = String(title || "").trim();
  if (!name) return;
  const details = String(meta || "").trim();
  const key = name.toLowerCase();
  const now = new Date().toISOString();
  const items = Array.isArray(state.recentProjects) ? state.recentProjects : [];
  const idx = items.findIndex((x) => String(x.key || "") === key);
  if (idx >= 0) {
    const existing = items[idx];
    items[idx] = {
      ...existing,
      title: name,
      meta: details,
      updated_at: now,
      touches: Number(existing.touches || 1) + 1,
    };
  } else {
    items.unshift({
      key,
      title: name,
      meta: details,
      created_at: now,
      updated_at: now,
      touches: 1,
    });
  }
  state.recentProjects = items
    .sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")))
    .slice(0, 30);
  saveRecentProjects();
  renderRecentProjects();
}

function showRecentProjects() {
  activateTab("activities");
  renderRecentProjects();
  if (el.riskInfo) el.riskInfo.textContent = "Recent projects loaded.";
  logActivity("Viewed recent projects.");
}
function setAuthUi() {
  const loggedIn = !!state.user;
  el.userEmail.textContent = loggedIn ? state.user.email : "Not logged in";
  el.loginBtn.style.display = loggedIn ? "none" : "inline-block";
  el.signupBtn.style.display = loggedIn ? "none" : "inline-block";
  el.logoutBtn.style.display = loggedIn ? "inline-block" : "none";
}

function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(text) {
  const binary = atob(String(text || ""));
  const bytes = new Uint8ClampedArray(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function loadOfflineAuthUsers() {
  try {
    const parsed = JSON.parse(localStorage.getItem(OFFLINE_AUTH_USERS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineAuthUsers(users) {
  localStorage.setItem(OFFLINE_AUTH_USERS_KEY, JSON.stringify(users));
}

function getOfflineSessionUser() {
  try {
    const raw = JSON.parse(localStorage.getItem(OFFLINE_SESSION_USER_KEY) || "null");
    if (!raw || !EMAIL_REGEX.test(String(raw.email || ""))) return null;
    return { id: Number(raw.id) || 1, email: String(raw.email).toLowerCase() };
  } catch {
    return null;
  }
}

function setOfflineSessionUser(user) {
  if (!user) return;
  localStorage.setItem(OFFLINE_SESSION_USER_KEY, JSON.stringify({ id: user.id, email: user.email }));
}

function clearOfflineSessionUser() {
  localStorage.removeItem(OFFLINE_SESSION_USER_KEY);
}

function loadOfflineStore() {
  try {
    const parsed = JSON.parse(localStorage.getItem(OFFLINE_APP_STORE_KEY) || "{}");
    if (!parsed || typeof parsed !== "object") return { users: {} };
    if (!parsed.users || typeof parsed.users !== "object") parsed.users = {};
    return parsed;
  } catch {
    return { users: {} };
  }
}

function saveOfflineStore(store) {
  localStorage.setItem(OFFLINE_APP_STORE_KEY, JSON.stringify(store));
}

function getOfflineUserStore(userId) {
  const store = loadOfflineStore();
  const key = String(userId);
  if (!store.users[key]) {
    store.users[key] = { fields: [], seasons: [], yields: [] };
    saveOfflineStore(store);
  }
  const userStore = store.users[key];
  if (!Array.isArray(userStore.fields)) userStore.fields = [];
  if (!Array.isArray(userStore.seasons)) userStore.seasons = [];
  if (!Array.isArray(userStore.yields)) userStore.yields = [];
  return userStore;
}

function saveOfflineUserStore(userId, userStore) {
  const store = loadOfflineStore();
  store.users[String(userId)] = userStore;
  saveOfflineStore(store);
}

function nextId(items) {
  return items.length ? Math.max(...items.map((x) => Number(x.id) || 0)) + 1 : 1;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function formatLabel(date) {
  const dd = String(date.getDate()).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd} ${months[date.getMonth()]}${yy}`;
}

function buildOfflineSeries(seed = 1) {
  const items = [];
  const start = addDays(new Date(), -35);
  let prevNdvi = 0.24 + (seed % 5) * 0.02;
  for (let i = 0; i < 8; i++) {
    const dt = addDays(start, i * 5);
    const seasonal = Math.sin((i + seed * 0.17) * 0.65) * 0.035;
    const trend = 0.025 * i;
    const ndvi = clamp01(0.22 + trend + seasonal);
    const moisture = Math.max(8, Math.min(92, 28 + i * 4 + Math.sin((i + seed) * 0.5) * 6));
    const underground = Math.max(10, Math.min(95, 34 + i * 3 + Math.cos((i + seed) * 0.35) * 5));
    const weatherScore = Math.max(0.25, Math.min(0.95, 0.58 + Math.sin((i + seed) * 0.41) * 0.2));
    const growth = i === 0 ? 0 : ndvi - prevNdvi;
    prevNdvi = ndvi;
    items.push({
      obs_date: dt.toISOString().slice(0, 10),
      label: formatLabel(dt),
      ndvi: Number(ndvi.toFixed(3)),
      moisture: Number(moisture.toFixed(2)),
      underground_moisture: Number(underground.toFixed(2)),
      weather_score: Number(weatherScore.toFixed(3)),
      growth_rate: Number(growth.toFixed(4)),
      cloudiness: Math.max(0, Math.min(95, Math.round(35 - i * 3 + Math.cos((i + seed) * 0.3) * 12))),
      rainfall_30d_mm: Number((22 + i * 3 + Math.sin((i + seed) * 0.4) * 8).toFixed(1)),
      temperature_30d_c: Number((20 + Math.cos((i + seed) * 0.38) * 3).toFixed(1)),
    });
  }
  return items;
}

function estimateOfflineYield(series, pastAvg = 0) {
  const latest = series.length
    ? series[series.length - 1]
    : { ndvi: 0.35, moisture: 35, underground_moisture: 30, weather_score: 0.6, growth_rate: 0, rainfall_30d_mm: 60, temperature_30d_c: 24 };
  const meanNdvi = series.length
    ? series.reduce((acc, row) => acc + Number(row.ndvi || 0), 0) / series.length
    : Number(latest.ndvi || 0.35);
  const ndviScore = clamp01(0.62 * Number(latest.ndvi || 0) + 0.38 * meanNdvi);
  const rainScore = clamp01(Number(latest.rainfall_30d_mm || 0) / 140);
  const soilScore = clamp01(0.52 * (Number(latest.moisture || 0) / 100) + 0.48 * (Number(latest.underground_moisture || 0) / 100));
  const growthScore = clamp01((Number(latest.growth_rate || 0) + 0.004) / 0.008);
  const tempScore = clamp01(1 - Math.abs(Number(latest.temperature_30d_c || 24) - 24) / 14);
  const biomassScore = clamp01(0.72 * ndviScore + 0.28 * growthScore);
  const terrainScore = clamp01(0.66 * soilScore + 0.34 * rainScore);
  const index = clamp01(
    0.34 * ndviScore
    + 0.22 * rainScore
    + 0.18 * soilScore
    + 0.12 * growthScore
    + 0.14 * tempScore
  );
  const adjustedIndex = clamp01(index * (0.84 + 0.22 * biomassScore) * (0.80 + 0.26 * terrainScore));
  const modelYield = 1 + 7 * adjustedIndex;
  const history = Math.max(1, Math.min(8, Number(pastAvg || 0) || 4.2));
  const predicted = pastAvg > 0 ? (0.58 * history + 0.42 * modelYield) : modelYield;
  return Number(Math.max(1, Math.min(8, predicted)).toFixed(2));
}

function squareGeometryFromPoint(lat, lon, areaHa = 1.0) {
  const areaM2 = Math.max(3000, Number(areaHa || 1) * 10000);
  const halfM = Math.sqrt(areaM2) / 2;
  const dLat = halfM / 111320.0;
  const dLon = halfM / Math.max(1.0, metersPerDegreeLon(lat));
  return {
    type: "Polygon",
    coordinates: [[
      [lon - dLon, lat - dLat],
      [lon + dLon, lat - dLat],
      [lon + dLon, lat + dLat],
      [lon - dLon, lat + dLat],
      [lon - dLon, lat - dLat],
    ]],
  };
}

function apiOffline(path, method = "GET", body = null) {
  const parsed = new URL(path.startsWith("http") ? path : `http://offline.local${path}`);
  const route = parsed.pathname;
  const query = parsed.searchParams;
  const httpMethod = String(method || "GET").toUpperCase();

  if (route === "/api/providers/status" && httpMethod === "GET") {
    return { enabled: false, fallback: true, mode: "offline" };
  }
  if (route === "/api/health" && httpMethod === "GET") {
    return { status: "offline" };
  }

  if (route === "/api/auth/register" && httpMethod === "POST") {
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    if (!EMAIL_REGEX.test(email) || password.length < 8) throw new Error("Use a valid email and password (8+ chars)");
    const users = loadOfflineAuthUsers();
    if (users.some((u) => String(u.email || "").toLowerCase() === email)) throw new Error("User already exists");
    const user = { id: nextId(users), email, password };
    users.push(user);
    saveOfflineAuthUsers(users);
    const token = `offline-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    setOfflineSessionUser(user);
    return { token, user: { id: user.id, email: user.email } };
  }

  if (route === "/api/auth/login" && httpMethod === "POST") {
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    if (!EMAIL_REGEX.test(email) || password.length < 8) throw new Error("Use a valid email and password (8+ chars)");
    const users = loadOfflineAuthUsers();
    const user = users.find((u) => String(u.email || "").toLowerCase() === email);
    if (!user || String(user.password) !== password) throw new Error("Invalid credentials");
    const token = `offline-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    setOfflineSessionUser(user);
    return { token, user: { id: user.id, email: user.email } };
  }

  if (route === "/api/auth/me" && httpMethod === "GET") {
    const user = getOfflineSessionUser();
    if (!state.token || !String(state.token).startsWith("offline-") || !user) throw new Error("Unauthorized");
    return { user };
  }

  const user = getOfflineSessionUser();
  if (!state.token || !String(state.token).startsWith("offline-") || !user) throw new Error("Unauthorized");
  const userStore = getOfflineUserStore(user.id);

  if (route === "/api/fields" && httpMethod === "GET") {
    return { items: userStore.fields };
  }

  if (route === "/api/fields/clear-all" && httpMethod === "POST") {
    const deleted = userStore.fields.length;
    userStore.fields = [];
    userStore.seasons = [];
    userStore.yields = [];
    saveOfflineUserStore(user.id, userStore);
    return { deleted_fields: deleted };
  }

  if (route === "/api/fields/create" && httpMethod === "POST") {
    const geometry = body?.geometry;
    if (!geometry || typeof geometry !== "object") throw new Error("Missing geometry");
    const farmName = String(body?.farm_name || "").trim();

    let areaHa = Number(body?.area_ha || 0);
    if (!Number.isFinite(areaHa) || areaHa <= 0) {
      const rings = getOverlayRings(geometry);
      if (rings.length) areaHa = polygonAreaHaClient(rings[0]);
    }
    const field = {
      id: nextId(userStore.fields),
      name: String(body?.name || "Drawn field"),
      farm_name: farmName,
      area_ha: Number((areaHa || 0).toFixed(2)),
      boundary_geojson: geometry,
      source: String(body?.source || "draw"),
      created_at: new Date().toISOString(),
    };
    userStore.fields.push(field);
    saveOfflineUserStore(user.id, userStore);
    return { field };
  }

  if (route === "/api/fields/import-csv" && httpMethod === "POST") {
    const text = String(body?.csv_text || "");
    const points = parseCsvPointRows(text);
    const created = [];
    points.forEach((p, i) => {
      const attrs = p.attrs || {};
      const areaEntry = Object.entries(attrs).find(([k]) => ["area_ha", "hectares", "hectrage", "size_ha"].includes(String(k).toLowerCase()));
      const areaHa = Number(areaEntry ? areaEntry[1] : 1.0);
      const geometry = squareGeometryFromPoint(Number(p.lat), Number(p.lon), Number.isFinite(areaHa) && areaHa > 0 ? areaHa : 1.0);
      const ring = geometry.coordinates[0];
      const field = {
        id: nextId(userStore.fields),
        name: p.name || `CSV Field ${i + 1}` ,
        area_ha: Number(polygonAreaHaClient(ring).toFixed(2)),
        boundary_geojson: geometry,
        source: "csv",
        created_at: new Date().toISOString(),
      };
      userStore.fields.push(field);
      created.push(field);
    });
    saveOfflineUserStore(user.id, userStore);
    return { fields: created, count: created.length };
  }

  const matchField = route.match(/^\/api\/fields\/(\d+)$/);
  if (matchField && httpMethod === "GET") {
    const fieldId = Number(matchField[1]);
    const field = userStore.fields.find((f) => Number(f.id) === fieldId);
    if (!field) throw new Error("Field not found");
    return { field };
  }

  const matchSeasons = route.match(/^\/api\/fields\/(\d+)\/seasons$/);
  if (matchSeasons && httpMethod === "GET") {
    const fieldId = Number(matchSeasons[1]);
    return { items: userStore.seasons.filter((s) => Number(s.field_id) === fieldId) };
  }

  const matchAddSeason = route.match(/^\/api\/fields\/(\d+)\/seasons\/add$/);
  if (matchAddSeason && httpMethod === "POST") {
    const fieldId = Number(matchAddSeason[1]);
    const exists = userStore.fields.some((f) => Number(f.id) === fieldId);
    if (!exists) throw new Error("Field not found");
    const season = {
      id: nextId(userStore.seasons),
      field_id: fieldId,
      season_name: String(body?.season_name || "New season"),
      crop: String(body?.crop || "Corn (Maize)"),
      cultivar: String(body?.cultivar || "-"),
      sowing_date: String(body?.sowing_date || ""),
      created_at: new Date().toISOString(),
    };
    userStore.seasons.unshift(season);
    saveOfflineUserStore(user.id, userStore);
    return { season };
  }

  const matchTs = route.match(/^\/api\/fields\/(\d+)\/timeseries$/);
  if (matchTs && httpMethod === "GET") {
    const fieldId = Number(matchTs[1]);
    const field = userStore.fields.find((f) => Number(f.id) === fieldId);
    if (!field) throw new Error("Field not found");
    const seasonId = Number(query.get("season_id") || 0);
    const indexName = String(query.get("index") || "NDVI").toUpperCase();
    const source = String(query.get("source") || "Sentinel-2");
    const seed = fieldId * 31 + seasonId * 17 + indexName.length * 11;
    const items = buildOfflineSeries(seed).map((row) => ({ ...row, index_name: indexName, source }));
    return { items, meta: { fallback: true, source: "offline-model" } };
  }

  const matchPred = route.match(/^\/api\/fields\/(\d+)\/predict$/);
  if (matchPred && httpMethod === "GET") {
    const fieldId = Number(matchPred[1]);
    const seasonId = Number(query.get("season_id") || 0);
    const seed = fieldId * 31 + seasonId * 17 + 77;
    const series = buildOfflineSeries(seed);
    const byFieldSeasonIds = new Set(userStore.seasons.filter((s) => Number(s.field_id) === fieldId).map((s) => Number(s.id)));
    const relatedYields = userStore.yields.filter((y) => byFieldSeasonIds.has(Number(y.season_id)));
    const pastAvg = relatedYields.length
      ? relatedYields.reduce((acc, y) => acc + Number(y.yield_t_ha || 0), 0) / relatedYields.length
      : 0;
    const predicted = estimateOfflineYield(series, pastAvg);
    const latest = series[series.length - 1] || {};
    const terrainProxy = Math.max(0, Math.min(100, ((Number(latest.moisture || 0) * 0.5) + (Number(latest.underground_moisture || 0) * 0.5))));
    const biomassProxy = Math.max(0, Math.min(100, (Number(latest.ndvi || 0) * 100)));
    return {
      predicted_yield_t_ha: predicted,
      inputs: {
        ndvi: Number(latest.ndvi || 0).toFixed(3),
        moisture: Number(latest.moisture || 0).toFixed(2),
        underground_moisture: Number(latest.underground_moisture || 0).toFixed(2),
        weather_score: Number(latest.weather_score || 0).toFixed(3),
        past_yield_avg_t_ha: Number(pastAvg || 0).toFixed(2),
        terrain: Number(terrainProxy).toFixed(1),
        biomass_density: Number(biomassProxy).toFixed(1),
      },
      bounds: { min_t_ha: 1, max_t_ha: 8 },
      meta: { fallback: true, source: "offline-model" },
    };
  }

  const matchYield = route.match(/^\/api\/fields\/(\d+)\/yields\/import-excel$/);
  if (matchYield && httpMethod === "POST") {
    const fieldId = Number(matchYield[1]);
    const season = userStore.seasons.find((s) => Number(s.field_id) === fieldId);
    if (!season) return { rows: 0, note: "Add a season before importing yield." };
    const fakeYield = {
      id: nextId(userStore.yields),
      season_id: Number(season.id),
      yield_t_ha: 4.8,
      harvest_date: new Date().toISOString().slice(0, 10),
      source: "offline-placeholder",
      created_at: new Date().toISOString(),
    };
    userStore.yields.push(fakeYield);
    saveOfflineUserStore(user.id, userStore);
    return { rows: 1, note: "Offline mode uses placeholder yield import." };
  }

  const matchStakeholderYield = route.match(/^\/api\/fields\/(\d+)\/seasons\/(\d+)\/yields\/add$/);
  if (matchStakeholderYield && httpMethod === "POST") {
    const fieldId = Number(matchStakeholderYield[1]);
    const seasonId = Number(matchStakeholderYield[2]);
    const field = userStore.fields.find((f) => Number(f.id) === fieldId);
    const season = userStore.seasons.find((s) => Number(s.id) === seasonId && Number(s.field_id) === fieldId);
    if (!field || !season) throw new Error("Field or season not found");
    const yieldValue = Number(body?.yield_t_ha || 0);
    if (!Number.isFinite(yieldValue) || yieldValue <= 0) throw new Error("Yield must be greater than 0");
    const source = String(body?.source || user.email || "stakeholder-upload").trim() || "stakeholder-upload";
    userStore.yields = userStore.yields.filter((y) => !(Number(y.season_id) === seasonId && String(y.source || "").toLowerCase() === source.toLowerCase()));
    const entry = {
      id: nextId(userStore.yields),
      season_id: seasonId,
      yield_t_ha: yieldValue,
      harvest_date: String(body?.harvest_date || ""),
      source,
      created_at: new Date().toISOString(),
    };
    userStore.yields.push(entry);
    saveOfflineUserStore(user.id, userStore);
    return { yield: entry, note: "Saved in offline mode." };
  }

  if (route === "/api/fields/import-shp" && httpMethod === "POST") {
    return { fields: [], count: 0, note: "SHP import requires backend service." };
  }

  throw new Error("Route not available in offline mode");
}

async function api(path, method = "GET", body = null) {
  const headers = { "Content-Type": "application/json" };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  const origins = state.apiOrigin
    ? [state.apiOrigin, ...apiOrigins().filter((o) => o !== state.apiOrigin)]
    : apiOrigins();
  let sawNotFound = false;

  for (const origin of origins) {
    try {
      const res = await fetch(apiUrl(path, origin), { method, headers, body: body ? JSON.stringify(body) : null });
      const txt = await res.text();
      const data = parseMaybeJson(txt);

      if (res.status === 404 && String(path || "").startsWith("/api/")) {
        sawNotFound = true;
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
  if (sawNotFound) {
    throw new Error(`The running backend does not have ${path}. Restart backend and hard refresh the browser (checked: ${checked})`);
  }
  throw new Error(`Cannot reach API. Start backend with: python ./backend/server.py (checked: ${checked})`);
}

function requireAuth() {
  if (!state.token || !state.user) {
    alert("Please login first.");
    return false;
  }
  return true;
}

function promptCredentials(mode) {
  const email = prompt(`${mode}: Enter email address`, "");
  if (!email) return null;
  if (!EMAIL_REGEX.test(email.trim())) {
    alert("Please use a valid email address (example@domain.com).");
    return null;
  }
  const password = prompt(`${mode}: Enter password (min 8 chars)`, "");
  return { email: email.trim().toLowerCase(), password: password || "" };
}

function validateCredentials(creds) {
  if (!creds) return false;
  if (!EMAIL_REGEX.test(creds.email)) {
    alert("Please enter a valid email address.");
    return false;
  }
  if (!creds.password || creds.password.length < 8) {
    alert("Password must be at least 8 characters.");
    return false;
  }
  return true;
}

async function handleSignup() {
  const creds = promptCredentials("Signup");
  if (!validateCredentials(creds)) return;
  const auth = await api("/api/auth/register", "POST", creds);

  if (auth.pending) {
    alert(auth.message || "Signup submitted. Await admin approval before login.");
    logActivity(`Signup request submitted for ${creds.email}.`);
    return;
  }

  if (!auth.token || !auth.user) {
    alert("Signup submitted. Await admin approval before login.");
    logActivity(`Signup request submitted for ${creds.email}.`);
    return;
  }

  state.token = auth.token;
  state.user = auth.user;
  localStorage.setItem("auth_token", state.token);
  setAuthUi();
  loadRecentProjects();
  updateMapLegend(el.overlayMode?.value || "NDVI");
  logActivity(`Signed up as ${state.user.email}.`);
  await loadAfterAuth();
}

async function handleLogin() {
  const creds = promptCredentials("Login");
  if (!validateCredentials(creds)) return;
  const auth = await api("/api/auth/login", "POST", creds);
  state.token = auth.token;
  state.user = auth.user;
  localStorage.setItem("auth_token", state.token);
  setAuthUi();
  loadRecentProjects();
  updateMapLegend(el.overlayMode?.value || "NDVI");
  logActivity(`Logged in as ${state.user.email}.`);
  await loadAfterAuth();
}


function clearFieldWorkspace(message = "") {
  state.fields = [];
  state.seasons = [];
  state.currentField = null;
  state.currentFieldId = null;
  state.currentSeasonId = null;
  state.currentSeries = [];
  state.activeSeriesIndex = -1;
  state.harvestPlan = null;
  state.localWeatherWindow = null;

  if (state.fieldLayer) {
    map.removeLayer(state.fieldLayer);
    state.fieldLayer = null;
  }
  clearFarmFieldsLayer();
  clearCsvPoints();
  clearOverlay();

  if (el.fieldName) el.fieldName.textContent = "No field selected";
  if (el.fieldMeta) el.fieldMeta.textContent = "Draw a field or import SHP/CSV";
  if (el.fieldSelect) el.fieldSelect.innerHTML = "";
  if (el.seasonSelect) el.seasonSelect.innerHTML = "";
  if (el.timeline) el.timeline.innerHTML = "";
  if (el.imageryDateInput) {
    const { minIso, maxIso } = monitoringWindowIsoBounds();
    el.imageryDateInput.value = maxIso;
    el.imageryDateInput.min = minIso;
    el.imageryDateInput.max = maxIso;
  }
  if (el.cloudValue) el.cloudValue.textContent = "-";
  if (el.nextImageDate) el.nextImageDate.textContent = "-";
  if (el.ndviValue) el.ndviValue.textContent = "NDVI value: -";
  if (el.moistureValue) el.moistureValue.textContent = "Soil moisture: -";
  if (el.subsoilValue) el.subsoilValue.textContent = "Underground moisture potential: -";
  if (el.rainfall30Value) el.rainfall30Value.textContent = "Rainfall (last 30 days): -";
  if (el.temp30Value) el.temp30Value.textContent = "Temperature (last 30 days): -";
  if (el.growthValue) el.growthValue.textContent = "Growth rate: -";
  if (el.yieldPred) el.yieldPred.textContent = "Predicted yield: -";
  if (message && el.riskInfo) el.riskInfo.textContent = message;

  setPlannerEnabled(false);
}

function handleLogout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem("auth_token");
  clearOfflineSessionUser();
  clearFieldWorkspace("Logged out. Please login/signup.");
  setAuthUi();
  loadRecentProjects();
  updateMapLegend(el.overlayMode?.value || "NDVI");
  logActivity("Logged out.");
}

async function restoreSession() {
  if (!state.token) return false;
  try {
    const me = await api("/api/auth/me");
    state.user = me.user;
    setAuthUi();
  loadRecentProjects();
  updateMapLegend(el.overlayMode?.value || "NDVI");
    logActivity(`Session restored for ${state.user.email}.`);
    return true;
  } catch {
    state.token = null;
    state.user = null;
    localStorage.removeItem("auth_token");
    setAuthUi();
  loadRecentProjects();
  updateMapLegend(el.overlayMode?.value || "NDVI");
    return false;
  }
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function hexToRgb(hex) {
  const n = hex.replace("#", "");
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16),
  };
}

function rgbToHex(r, g, b) {
  const h = (x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

function rampColor(stops, value) {
  const v = clamp01(value);
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (v >= a.pos && v <= b.pos) {
      const t = (v - a.pos) / Math.max(1e-6, b.pos - a.pos);
      const ar = hexToRgb(a.color);
      const br = hexToRgb(b.color);
      return rgbToHex(ar.r + (br.r - ar.r) * t, ar.g + (br.g - ar.g) * t, ar.b + (br.b - ar.b) * t);
    }
  }
  return stops[stops.length - 1].color;
}

function indexColor(overlayMode, value) {
  const v = clamp01(value);

  if (overlayMode === "SAVI") {
    return rampColor([
      { pos: 0.00, color: "#6f4216" },
      { pos: 0.20, color: "#b45a29" },
      { pos: 0.40, color: "#dfb64a" },
      { pos: 0.60, color: "#a7cf56" },
      { pos: 0.80, color: "#56b046" },
      { pos: 1.00, color: "#1f7d34" },
    ], v);
  }

  if (overlayMode === "SOIL_MOISTURE") {
    return rampColor([
      { pos: 0.00, color: "#e6f6ff" },
      { pos: 0.20, color: "#b8e2f7" },
      { pos: 0.40, color: "#7dc6ea" },
      { pos: 0.60, color: "#3ea7d4" },
      { pos: 0.80, color: "#1e82ad" },
      { pos: 1.00, color: "#0c5f83" },
    ], v);
  }

  if (overlayMode === "UNDERGROUND_WATER") {
    return rampColor([
      { pos: 0.00, color: "#f5fbdc" },
      { pos: 0.20, color: "#d5ebad" },
      { pos: 0.40, color: "#a8d783" },
      { pos: 0.60, color: "#6bb45c" },
      { pos: 0.80, color: "#3f8f43" },
      { pos: 1.00, color: "#1f6f2d" },
    ], v);
  }

  // NDVI: water/very low vigor red, high vigor darker green.
  return rampColor([
    { pos: 0.00, color: "#a00000" },
    { pos: 0.15, color: "#d43b2a" },
    { pos: 0.30, color: "#ec8f33" },
    { pos: 0.45, color: "#f1db67" },
    { pos: 0.60, color: "#73b946" },
    { pos: 0.75, color: "#2f8a34" },
    { pos: 1.00, color: "#0a4e1d" },
  ], v);
}

function overlayBaseValue(row, overlayMode) {
  if (overlayMode === "SOIL_MOISTURE") return clamp01(Number(row.moisture ?? 0) / 100);
  if (overlayMode === "UNDERGROUND_WATER") return clamp01(Number(row.underground_moisture ?? 0) / 100);
  if (overlayMode === "SAVI") {
    const ndvi = clamp01(Number(row.ndvi ?? 0));
    const moisture = clamp01(Number(row.moisture ?? 0) / 100);
    // SAVI proxy: slightly soil-adjusted vegetation response when red/NIR bands are unavailable.
    return clamp01((ndvi * 0.88) + (moisture * 0.12));
  }
  return clamp01(Number(row.ndvi ?? 0));
}

function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0], yi = polygon[i][1];
    const xj = polygon[j][0], yj = polygon[j][1];
    const intersect = yi > point[1] !== yj > point[1] && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function metersPerDegreeLon(latDeg) {
  return 111320.0 * Math.cos((latDeg * Math.PI) / 180.0);
}

function polygonAreaHaClient(ring) {
  if (!Array.isArray(ring) || ring.length < 4) return 0;
  const lat0 = ring.reduce((acc, p) => acc + Number(p[1] || 0), 0) / ring.length;
  const mPerDegLat = 111320.0;
  const mPerDegLon = Math.max(1.0, metersPerDegreeLon(lat0));
  let area2 = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const x1 = Number(ring[i][0]) * mPerDegLon;
    const y1 = Number(ring[i][1]) * mPerDegLat;
    const x2 = Number(ring[i + 1][0]) * mPerDegLon;
    const y2 = Number(ring[i + 1][1]) * mPerDegLat;
    area2 += x1 * y2 - x2 * y1;
  }
  const areaM2 = Math.abs(area2) / 2.0;
  return areaM2 / 10000.0;
}

function haversineMeters(aLat, aLon, bLat, bLon) {
  const R = 6371000.0;
  const toRad = Math.PI / 180.0;
  const dLat = (bLat - aLat) * toRad;
  const dLon = (bLon - aLon) * toRad;
  const lat1 = aLat * toRad;
  const lat2 = bLat * toRad;
  const x = Math.sin(dLat / 2) ** 2 + Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(x));
}

function polygonPerimeterMClient(ring) {
  if (!Array.isArray(ring) || ring.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i];
    const b = ring[i + 1];
    total += haversineMeters(Number(a[1]), Number(a[0]), Number(b[1]), Number(b[0]));
  }
  return total;
}

function clearOverlay() {
  state.overlayRects.forEach((r) => map.removeLayer(r));
  state.overlayRects = [];
  if (state.overlayImageLayer) {
    map.removeLayer(state.overlayImageLayer);
    state.overlayImageLayer = null;
  }
  if (state.overlaySiblingImageLayers.length) {
    state.overlaySiblingImageLayers.forEach((layer) => map.removeLayer(layer));
    state.overlaySiblingImageLayers = [];
  }
}

function clearCsvPoints() {
  if (state.csvPointsLayer) {
    map.removeLayer(state.csvPointsLayer);
    state.csvPointsLayer = null;
  }
  state.csvPoints = [];
}
function parseCsvLine(line) {
  const values = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === ',' && !inQuotes) {
      values.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  values.push(current);
  return values.map((x) => x.trim());
}

function parseCsvPointRows(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter((x) => x.length > 0);
  if (lines.length < 2) return [];

  const rawHeaders = parseCsvLine(lines[0]);
  const headers = rawHeaders.map((h) => h.toLowerCase());
  const idxLat = headers.findIndex((h) => ["lat", "latitude", "y"].includes(h));
  const idxLon = headers.findIndex((h) => ["lon", "lng", "long", "longitude", "x"].includes(h));
  const idxName = headers.findIndex((h) => ["farmer_name", "farmer", "name", "field", "field_name", "farm_name"].includes(h));
  if (idxLat < 0 || idxLon < 0) return [];

  const points = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const lat = Number(cols[idxLat]);
    const lon = Number(cols[idxLon]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const name = idxName >= 0 ? (cols[idxName] || `Farm ${i}`) : `Farm ${i}`;
    const attrs = {};
    rawHeaders.forEach((h, j) => {
      if (!h) return;
      attrs[h] = cols[j] ?? "";
    });
    points.push({ name, lat, lon, attrs });
  }
  return points;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function csvPointPopupHtml(point, fallbackName) {
  const attrs = point.attrs || {};
  const rows = Object.entries(attrs)
    .filter(([k, v]) => String(k).trim().length && String(v ?? "").trim().length)
    .map(([k, v]) => `<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>`)
    .join("");
  const title = escapeHtml(point.name || fallbackName);
  const coord = `${Number(point.lat).toFixed(6)}, ${Number(point.lon).toFixed(6)}`;
  const coordRow = `<div><strong>Coordinates:</strong> ${escapeHtml(coord)}</div>`;
  return `<div><strong>${title}</strong>${rows ? `<hr style="margin:6px 0;border:none;border-top:1px solid #d5e6d9;"/>${rows}` : ""}<hr style="margin:6px 0;border:none;border-top:1px solid #d5e6d9;"/>${coordRow}</div>`;
}

function renderCsvPoints(points) {
  clearCsvPoints();
  if (!points.length) return;
  state.csvPoints = points;

  const layer = L.layerGroup();
  const latlngs = [];
  points.forEach((p, idx) => {
    const ll = [p.lat, p.lon];
    latlngs.push(ll);
    L.circleMarker(ll, {
      radius: 6,
      color: "#145f2e",
      weight: 2,
      fillColor: "#74c55b",
      fillOpacity: 0.95,
    })
      .bindPopup(csvPointPopupHtml(p, `Farm ${idx + 1}`))
      .addTo(layer);
  });

  layer.addTo(map);
  state.csvPointsLayer = layer;
  const bounds = L.latLngBounds(latlngs);
  if (bounds.isValid()) map.fitBounds(bounds.pad(0.3));
}

function buildOverlay(boundary, indexName, baseValue) {
  if (!boundary || boundary.length < 4) return;
  const lons = boundary.map((x) => x[0]);
  const lats = boundary.map((x) => x[1]);
  const minLon = Math.min(...lons), maxLon = Math.max(...lons);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);

  // Adaptive density by zoom/aspect + smooth low-frequency variation.
  const zoom = Number(map?.getZoom?.() ?? 14);
  const zoomBoost = Math.max(0, zoom - 13);
  const targetCols = 28 + Math.round(zoomBoost * 6);
  const targetRows = 24 + Math.round(zoomBoost * 5);
  const lonSpan = Math.max(1e-9, maxLon - minLon);
  const latSpan = Math.max(1e-9, maxLat - minLat);
  const aspect = lonSpan / latSpan;
  const aspectScale = Math.sqrt(Math.max(0.35, Math.min(2.8, aspect)));
  const cols = Math.max(28, Math.min(72, Math.round(targetCols * aspectScale)));
  const rows = Math.max(24, Math.min(64, Math.round(targetRows / aspectScale)));
  const dLon = lonSpan / cols;
  const dLat = latSpan / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sx = cols > 1 ? c / (cols - 1) : 0;
      const sy = rows > 1 ? r / (rows - 1) : 0;
      const lon = minLon + c * dLon + dLon / 2;
      const lat = minLat + r * dLat + dLat / 2;
      if (!pointInPolygon([lon, lat], boundary)) continue;

      const wave1 = Math.sin((sx * 2.4 + sy * 1.8 + baseValue * 3.0) * Math.PI) * 0.032;
      const wave2 = Math.cos((sx * 4.0 - sy * 2.9) * Math.PI) * 0.016;
      const radial = (Math.sqrt((sx - 0.5) ** 2 + (sy - 0.5) ** 2) - 0.35) * -0.024;
      const val = clamp01(baseValue + wave1 + wave2 + radial);

      const color = indexColor(indexName, val);
      const overlayOpacity = indexName === "NDVI" ? 0.83 : 0.75;
      const rect = L.rectangle(
        [[lat - dLat * 0.515, lon - dLon * 0.515], [lat + dLat * 0.515, lon + dLon * 0.515]],
        {
          stroke: false,
          fillColor: color,
          fillOpacity: overlayOpacity,
          interactive: false,
        }
      ).addTo(map);
      state.overlayRects.push(rect);
    }
  }
}

function mapOverlayIndexName(mode) {
  const m = String(mode || "NDVI").toUpperCase();
  if (m === "SOIL_MOISTURE") return "NDWI";
  if (["NDVI", "NDRE", "PSRI", "SAVI", "UNDERGROUND_WATER", "NDWI"].includes(m)) return m;
  return "NDVI";
}

const ARCGIS_EXPORT_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export";

function overlayRasterSize(bounds, quality = "normal") {
  const spanLon = Math.max(1e-9, Number(bounds.maxLon) - Number(bounds.minLon));
  const spanLat = Math.max(1e-9, Number(bounds.maxLat) - Number(bounds.minLat));
  const aspect = spanLon / spanLat;

  const fast = String(quality || "normal").toLowerCase() === "fast";
  const maxPx = fast ? 320 : 500;
  const minPx = fast ? 200 : 300;

  if (aspect >= 1) {
    const width = maxPx;
    const height = Math.max(minPx, Math.round(width / aspect));
    return { width, height };
  }
  const height = maxPx;
  const width = Math.max(minPx, Math.round(height * aspect));
  return { width, height };
}

function overlayCacheKey(bounds, overlayMode, row, quality) {
  const rain30 = Number(row?.rainfall_30d_mm ?? 0);
  const dateIso = seriesIsoDateFromRow(row) || String(row?.date || "").slice(0, 10);
  const zoom = Number(map.getZoom() || 0);
  return [
    String(overlayMode || "NDVI").toUpperCase(),
    String(quality || "normal").toLowerCase(),
    dateIso,
    rain30.toFixed(1),
    zoom,
    Number(bounds.minLon).toFixed(5),
    Number(bounds.minLat).toFixed(5),
    Number(bounds.maxLon).toFixed(5),
    Number(bounds.maxLat).toFixed(5),
  ].join("|");
}

function readOverlayQuickCache(cacheKey) {
  const store = state.overlayQuickCache;
  if (!(store instanceof Map)) return null;
  const entry = store.get(cacheKey);
  if (!entry) return null;
  if (Date.now() - Number(entry.ts || 0) > 180000) {
    store.delete(cacheKey);
    return null;
  }
  return entry;
}

function writeOverlayQuickCache(cacheKey, imageUrl, stats = null) {
  const store = state.overlayQuickCache;
  if (!(store instanceof Map)) return;
  store.set(cacheKey, { imageUrl, stats, ts: Date.now() });
  while (store.size > 24) {
    const first = store.keys().next();
    if (first?.done) break;
    store.delete(first.value);
  }
}

function promiseWithTimeout(promise, timeoutMs, fallbackValue) {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(fallbackValue);
    }, Math.max(250, Number(timeoutMs) || 0));

    Promise.resolve(promise)
      .then((value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      })
      .catch(() => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(fallbackValue);
      });
  });
}
function arcgisDirectExportImageUrl(bounds, width, height) {
  const query = new URLSearchParams({
    bbox: `${bounds.minLon},${bounds.minLat},${bounds.maxLon},${bounds.maxLat}`,
    bboxSR: "4326",
    size: `${width},${height}`,
    imageSR: "4326",
    format: "png32",
    transparent: "false",
    f: "image",
  });
  return `${ARCGIS_EXPORT_URL}?${query.toString()}`;
}

function arcgisProxyExportImageUrl(bounds, width, height) {
  const query = new URLSearchParams({
    min_lon: String(bounds.minLon),
    min_lat: String(bounds.minLat),
    max_lon: String(bounds.maxLon),
    max_lat: String(bounds.maxLat),
    width: String(width),
    height: String(height),
  });
  return apiUrl(`/api/imagery/export?${query.toString()}`);
}

function blobToImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to decode imagery blob"));
    };
    img.src = url;
  });
}

function rgbSurfaceProxyScores(r, g, b, rainfall30Mm) {
  const rr = clamp01(Number(r) / 255);
  const gg = clamp01(Number(g) / 255);
  const bb = clamp01(Number(b) / 255);
  const eps = 1e-6;

  const maxC = Math.max(rr, gg, bb);
  const minC = Math.min(rr, gg, bb);
  const d = maxC - minC;
  let h = 0;
  if (d > eps) {
    if (maxC === rr) h = ((gg - bb) / d) % 6;
    else if (maxC === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = maxC <= eps ? 0 : d / maxC;
  const v = maxC;

  const vari = (gg - rr) / Math.max(eps, gg + rr - bb);
  const ngrdi = (gg - rr) / Math.max(eps, gg + rr);
  const exg = 2 * gg - rr - bb;
  const brightness = (rr + gg + bb) / 3;

  const greenHue = clamp01(1 - Math.abs(h - 120) / 85);
  const greenSat = clamp01((s - 0.12) / 0.68);
  const greenVal = clamp01((v - 0.10) / 0.75);

  const vegetation = clamp01(
    0.30 * clamp01((vari + 0.25) / 0.85) +
    0.22 * clamp01((ngrdi + 0.25) / 0.75) +
    0.16 * clamp01((exg + 0.20) / 1.10) +
    0.22 * greenHue * greenSat +
    0.10 * greenVal
  );

  const blueHueDist = Math.min(Math.abs(h - 210), Math.abs(h - 570));
  const blueHue = clamp01(1 - blueHueDist / 95);
  const darkWater = clamp01((0.40 - brightness) / 0.40);
  const waterChromatic = clamp01(
    0.34 * clamp01((bb - gg + 0.05) / 0.32) +
    0.24 * clamp01((bb - rr + 0.05) / 0.36) +
    0.22 * blueHue +
    0.20 * darkWater
  );

  const bareSoil = clamp01(
    0.48 * clamp01((rr + gg - 2 * bb + 0.16) / 0.92) +
    0.24 * (1.0 - s) +
    0.28 * (1.0 - vegetation)
  );

  const darkFlat = v < 0.26 && s < 0.28;
  const waterLike = (waterChromatic > 0.43 && vegetation < 0.48) || (darkFlat && bb >= gg * 0.92);
  const soilMoisture = waterLike
    ? 1.0
    : clamp01(0.56 * waterChromatic + 0.24 * (1.0 - bareSoil) + 0.20 * vegetation);

  // Keep underground potential on the same moisture-model output as soil moisture.
  const undergroundWater = waterLike ? 1.0 : soilMoisture;

  const ndviProxy = waterLike ? 0.0 : vegetation;
  const saviProxy = waterLike ? 0.0 : clamp01(0.86 * vegetation + 0.14 * (1.0 - bareSoil));
  const ndreProxy = waterLike ? 0.0 : clamp01(0.74 * vegetation + 0.26 * s);
  const psriHealthProxy = waterLike ? 0.0 : clamp01(1.0 - (0.60 * bareSoil + 0.40 * (1.0 - vegetation)));

  return {
    ndvi: ndviProxy,
    savi: saviProxy,
    ndre: ndreProxy,
    psriHealth: psriHealthProxy,
    soilMoisture,
    undergroundWater,
    waterLike,
  };
}

function applyRealtimeOverlayStatsToRow(row, stats) {
  if (!row || !stats || typeof stats !== "object") return;
  const moisture = Number(stats.moisture);
  const underground = Number(stats.underground_moisture);
  if (Number.isFinite(moisture)) row.moisture = moisture;
  if (Number.isFinite(underground)) row.underground_moisture = underground;

  if (el.moistureValue && Number.isFinite(moisture)) {
    el.moistureValue.textContent = `Soil moisture: ${moisture.toFixed(2)}%`;
  }
  if (el.subsoilValue && Number.isFinite(underground)) {
    el.subsoilValue.textContent = `Underground moisture potential: ${underground.toFixed(2)}%`;
  }
  if (el.statusMoisture && Number.isFinite(moisture)) {
    el.statusMoisture.textContent = `Soil moisture: ${moisture.toFixed(1)}%`;
  }
  if (el.statusUnderground && Number.isFinite(underground)) {
    el.statusUnderground.textContent = `Underground moisture: ${underground.toFixed(1)}%`;
  }
}

function renderOverlayImageUrl(bounds, overlayMode, imageUrl, appendLayer = false) {
  const leafletBounds = [[bounds.minLat, bounds.minLon], [bounds.maxLat, bounds.maxLon]];
  if (!appendLayer && state.overlayImageLayer) {
    map.removeLayer(state.overlayImageLayer);
    state.overlayImageLayer = null;
  }
  const layer = L.imageOverlay(imageUrl, leafletBounds, {
    opacity: overlayMode === "NDVI" ? 0.84 : 0.8,
    interactive: false,
    crossOrigin: true,
  }).addTo(map);
  if (appendLayer) state.overlaySiblingImageLayers.push(layer);
  else state.overlayImageLayer = layer;
  if (!state.overlayVisible) map.removeLayer(layer);
  return true;
}

async function renderLocalImageryApiOverlay(row, overlayMode, renderToken) {
  if (!state.fieldLayer) return false;

  const feature = state.fieldLayer.toGeoJSON()?.features?.[0];
  const rings = getOverlayRings(feature?.geometry);
  if (!rings.length) return false;

  const bounds = computeRingsBounds(rings);
  if (!bounds) return false;

  const cacheKey = overlayCacheKey(bounds, `${overlayMode}|local-api`, row, "normal");
  const cached = readOverlayQuickCache(cacheKey);
  if (cached?.imageUrl) {
    if (renderToken !== state.overlayRenderToken) return true;
    renderOverlayImageUrl(bounds, overlayMode, cached.imageUrl, false);
    applyRealtimeOverlayStatsToRow(row, cached.stats);
    return true;
  }

  const size = overlayRasterSize(bounds);
  const directUrl = arcgisDirectExportImageUrl(bounds, size.width, size.height);
  const proxyUrl = arcgisProxyExportImageUrl(bounds, size.width, size.height);

  let response = null;
  try {
    response = await fetch(directUrl, { method: "GET", mode: "cors", cache: "no-store" });
  } catch {
    response = null;
  }

  if (!response || !response.ok) {
    const headers = state.token ? { Authorization: `Bearer ${state.token}` } : {};
    response = await fetch(proxyUrl, { method: "GET", headers, cache: "no-store" });
  }
  if (!response || !response.ok) return false;

  const blob = await response.blob();
  const sourceImage = typeof createImageBitmap === "function" ? await createImageBitmap(blob) : await blobToImage(blob);
  if (renderToken !== state.overlayRenderToken) return true;

  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(sourceImage, 0, 0, size.width, size.height);
  const src = ctx.getImageData(0, 0, size.width, size.height);

  const result = await api("/api/imagery/local-overlay", "POST", {
    width: size.width,
    height: size.height,
    rgba_b64: bytesToBase64(src.data),
    bounds,
    geometry: feature?.geometry || null,
    overlay_mode: overlayMode,
    rainfall_30d_mm: Number(row?.rainfall_30d_mm ?? 0),
  });
  if (!result?.overlay?.rgba_b64 || !result?.overlay?.width || !result?.overlay?.height) return false;
  if (renderToken !== state.overlayRenderToken) return true;

  const outBytes = base64ToBytes(result.overlay.rgba_b64);
  const outCanvas = document.createElement("canvas");
  outCanvas.width = Number(result.overlay.width);
  outCanvas.height = Number(result.overlay.height);
  const outCtx = outCanvas.getContext("2d", { willReadFrequently: true });
  const imageData = outCtx.createImageData(outCanvas.width, outCanvas.height);
  imageData.data.set(outBytes);
  outCtx.putImageData(imageData, 0, 0);

  const imageUrl = outCanvas.toDataURL("image/png");
  writeOverlayQuickCache(cacheKey, imageUrl, result.stats || null);
  renderOverlayImageUrl(bounds, overlayMode, imageUrl, false);
  applyRealtimeOverlayStatsToRow(row, result.stats);
  return true;
}

async function renderRgbDerivedOverlay(row, overlayMode, renderToken) {
  if (!state.fieldLayer) return false;

  const feature = state.fieldLayer.toGeoJSON()?.features?.[0];
  const rings = getOverlayRings(feature?.geometry);
  if (!rings.length) return false;

  const bounds = computeRingsBounds(rings);
  if (!bounds) return false;

  const size = overlayRasterSize(bounds);
  const directUrl = arcgisDirectExportImageUrl(bounds, size.width, size.height);
  const proxyUrl = arcgisProxyExportImageUrl(bounds, size.width, size.height);

  let response = null;
  try {
    response = await fetch(directUrl, { method: "GET", mode: "cors", cache: "no-store" });
  } catch {
    response = null;
  }

  if (!response || !response.ok) {
    const headers = state.token ? { Authorization: `Bearer ${state.token}` } : {};
    response = await fetch(proxyUrl, { method: "GET", headers, cache: "no-store" });
  }

  if (!response || !response.ok) return false;

  const blob = await response.blob();
  let sourceImage;
  if (typeof createImageBitmap === "function") sourceImage = await createImageBitmap(blob);
  else sourceImage = await blobToImage(blob);

  if (renderToken !== state.overlayRenderToken) return true;

  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(sourceImage, 0, 0, size.width, size.height);

  const src = ctx.getImageData(0, 0, size.width, size.height);
  const out = ctx.createImageData(size.width, size.height);
  const spanLon = Math.max(1e-9, bounds.maxLon - bounds.minLon);
  const spanLat = Math.max(1e-9, bounds.maxLat - bounds.minLat);
  const rain30 = Number(row?.rainfall_30d_mm ?? 0);

  const values = new Float32Array(size.width * size.height);
  const insideMask = new Uint8Array(size.width * size.height);
  const waterMask = new Uint8Array(size.width * size.height);
  let minVal = 1.0;
  let maxVal = 0.0;

  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      const i = (y * size.width + x) * 4;
      if (src.data[i + 3] < 10) continue;

      const lon = bounds.minLon + ((x + 0.5) / size.width) * spanLon;
      const lat = bounds.maxLat - ((y + 0.5) / size.height) * spanLat;
      const inside = rings.some((ring) => pointInPolygon([lon, lat], ring));
      if (!inside) continue;

      const px = y * size.width + x;
      insideMask[px] = 1;
      const score = rgbSurfaceProxyScores(src.data[i], src.data[i + 1], src.data[i + 2], rain30);

      let value = score.ndvi;
      if (overlayMode === "SAVI") value = score.savi;
      else if (overlayMode === "SOIL_MOISTURE") value = score.soilMoisture;
      else if (overlayMode === "UNDERGROUND_WATER") value = score.undergroundWater;
      else if (overlayMode === "NDRE") value = score.ndre;
      else if (overlayMode === "PSRI") value = score.psriHealth;

      values[px] = clamp01(value);
      if (score.waterLike) waterMask[px] = 1;

      if (!score.waterLike || overlayMode === "SOIL_MOISTURE" || overlayMode === "UNDERGROUND_WATER") {
        if (value < minVal) minVal = value;
        if (value > maxVal) maxVal = value;
      }
    }
  }

  const spanVal = Math.max(1e-6, maxVal - minVal);

  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      const px = y * size.width + x;
      if (!insideMask[px]) continue;
      const i = px * 4;

      let value = values[px];
      const isWater = waterMask[px] === 1;

      if (overlayMode === "NDVI" || overlayMode === "SAVI" || overlayMode === "NDRE" || overlayMode === "PSRI") {
        if (isWater) {
          value = 0.0;
        } else if (spanVal > 0.08) {
          value = clamp01((value - minVal) / spanVal);
        }
      } else if (overlayMode === "SOIL_MOISTURE") {
        if (isWater) {
          value = 1.0;
        } else if (spanVal > 0.12) {
          value = clamp01(0.25 + 0.75 * ((value - minVal) / spanVal));
        }
      } else if (overlayMode === "UNDERGROUND_WATER") {
        if (isWater) {
          value = Math.max(0.92, value);
        } else if (spanVal > 0.10) {
          value = clamp01((value - minVal) / spanVal);
        }
      }

      const rgb = hexToRgb(indexColor(overlayMode, value));
      out.data[i] = rgb.r;
      out.data[i + 1] = rgb.g;
      out.data[i + 2] = rgb.b;
      out.data[i + 3] = 220;
    }
  
  }
  ctx.clearRect(0, 0, size.width, size.height);
  ctx.putImageData(out, 0, 0);

  if (renderToken !== state.overlayRenderToken) return true;

  if (state.overlayImageLayer) {
    map.removeLayer(state.overlayImageLayer);
    state.overlayImageLayer = null;
  }

  const leafletBounds = [[bounds.minLat, bounds.minLon], [bounds.maxLat, bounds.maxLon]];
  state.overlayImageLayer = L.imageOverlay(canvas.toDataURL("image/png"), leafletBounds, {
    opacity: overlayMode === "NDVI" ? 0.84 : 0.8,
    interactive: false,
    crossOrigin: true,
  }).addTo(map);

  if (!state.overlayVisible && state.overlayImageLayer) map.removeLayer(state.overlayImageLayer);
  return true;
}

function collectVisibleTileCanvas() {
  const container = map.getContainer();
  if (!container) return null;

  const width = Math.max(1, Math.round(container.clientWidth || 0));
  const height = Math.max(1, Math.round(container.clientHeight || 0));
  if (width < 32 || height < 32) return null;

  const tiles = [...container.querySelectorAll(".leaflet-tile-pane img.leaflet-tile")]
    .filter((tile) => tile.complete && tile.naturalWidth > 0 && tile.naturalHeight > 0);
  if (!tiles.length) return null;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const containerRect = container.getBoundingClientRect();

  for (const tile of tiles) {
    const rect = tile.getBoundingClientRect();
    const dx = rect.left - containerRect.left;
    const dy = rect.top - containerRect.top;
    const dw = rect.width || tile.naturalWidth || 256;
    const dh = rect.height || tile.naturalHeight || 256;
    if (dw <= 0 || dh <= 0) continue;
    if (dx > width || dy > height || (dx + dw) < 0 || (dy + dh) < 0) continue;
    ctx.drawImage(tile, dx, dy, dw, dh);
  }

  return { canvas, ctx, width, height };
}

async function renderVisibleTileDerivedOverlay(row, overlayMode, renderToken, quality = "fast", options = {}) {
  const appendLayer = Boolean(options.appendLayer);
  const geometry = options.geometry || state.fieldLayer?.toGeoJSON?.()?.features?.[0]?.geometry;
  const rings = getOverlayRings(geometry);
  if (!rings.length) return false;

  const bounds = computeRingsBounds(rings);
  if (!bounds) return false;

  const cacheKey = overlayCacheKey(bounds, overlayMode, row, quality);
  const cached = readOverlayQuickCache(cacheKey);
  if (cached?.imageUrl) {
    if (renderToken !== state.overlayRenderToken) return true;
    if (!appendLayer && state.overlayImageLayer) {
      map.removeLayer(state.overlayImageLayer);
      state.overlayImageLayer = null;
    }
    const leafletBounds = [[bounds.minLat, bounds.minLon], [bounds.maxLat, bounds.maxLon]];
    const layer = L.imageOverlay(cached.imageUrl, leafletBounds, {
      opacity: overlayMode === "NDVI" ? 0.84 : 0.8,
      interactive: false,
      crossOrigin: true,
    }).addTo(map);
    if (appendLayer) state.overlaySiblingImageLayers.push(layer);
    else state.overlayImageLayer = layer;
    if (!state.overlayVisible) map.removeLayer(layer);
    return true;
  }

  const tileSurface = collectVisibleTileCanvas();
  if (!tileSurface) return false;

  let mapPixels = null;
  try {
    mapPixels = tileSurface.ctx.getImageData(0, 0, tileSurface.width, tileSurface.height).data;
  } catch {
    return false;
  }
  if (!mapPixels) return false;

  const size = overlayRasterSize(bounds, quality);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const out = ctx.createImageData(size.width, size.height);

  const spanLon = Math.max(1e-9, bounds.maxLon - bounds.minLon);
  const spanLat = Math.max(1e-9, bounds.maxLat - bounds.minLat);
  const rain30 = Number(row?.rainfall_30d_mm ?? 0);
  const values = new Float32Array(size.width * size.height);
  const insideMask = new Uint8Array(size.width * size.height);
  const waterMask = new Uint8Array(size.width * size.height);
  let insidePixels = 0;
  let sampledPixels = 0;
  let minVal = 1.0;
  let maxVal = 0.0;

  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      const lon = bounds.minLon + ((x + 0.5) / size.width) * spanLon;
      const lat = bounds.maxLat - ((y + 0.5) / size.height) * spanLat;
      const inside = rings.some((ring) => pointInPolygon([lon, lat], ring));
      if (!inside) continue;
      insidePixels += 1;

      const mapPoint = map.latLngToContainerPoint([lat, lon]);
      const sx = Math.round(mapPoint.x);
      const sy = Math.round(mapPoint.y);
      if (sx < 0 || sy < 0 || sx >= tileSurface.width || sy >= tileSurface.height) continue;

      const srcIdx = (sy * tileSurface.width + sx) * 4;
      if (mapPixels[srcIdx + 3] < 10) continue;

      const px = y * size.width + x;
      insideMask[px] = 1;
      sampledPixels += 1;

      const score = rgbSurfaceProxyScores(
        mapPixels[srcIdx],
        mapPixels[srcIdx + 1],
        mapPixels[srcIdx + 2],
        rain30
      );

      let value = score.ndvi;
      if (overlayMode === "SAVI") value = score.savi;
      else if (overlayMode === "SOIL_MOISTURE") value = score.soilMoisture;
      else if (overlayMode === "UNDERGROUND_WATER") value = score.undergroundWater;
      else if (overlayMode === "NDRE") value = score.ndre;
      else if (overlayMode === "PSRI") value = score.psriHealth;

      values[px] = clamp01(value);
      if (score.waterLike) waterMask[px] = 1;

      if (!score.waterLike || overlayMode === "SOIL_MOISTURE" || overlayMode === "UNDERGROUND_WATER") {
        if (value < minVal) minVal = value;
        if (value > maxVal) maxVal = value;
      }
    }
  }

  if (insidePixels > 0) {
    const coverage = sampledPixels / insidePixels;
    const minCoverage = appendLayer ? 0.98 : 0.88;
    if (coverage < minCoverage) return false;
  }

  const spanVal = Math.max(1e-6, maxVal - minVal);
  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      const px = y * size.width + x;
      if (!insideMask[px]) continue;
      const outIdx = px * 4;

      let value = values[px];
      const isWater = waterMask[px] === 1;
      if (overlayMode === "NDVI" || overlayMode === "SAVI" || overlayMode === "NDRE" || overlayMode === "PSRI") {
        if (isWater) {
          value = 0.0;
        } else if (spanVal > 0.08) {
          value = clamp01((value - minVal) / spanVal);
        }
      } else if (overlayMode === "SOIL_MOISTURE") {
        if (isWater) {
          value = 1.0;
        } else if (spanVal > 0.12) {
          value = clamp01(0.25 + 0.75 * ((value - minVal) / spanVal));
        }
      } else if (overlayMode === "UNDERGROUND_WATER") {
        if (isWater) {
          value = Math.max(0.92, value);
        } else if (spanVal > 0.10) {
          value = clamp01((value - minVal) / spanVal);
        }
      }

      const rgb = hexToRgb(indexColor(overlayMode, value));
      out.data[outIdx] = rgb.r;
      out.data[outIdx + 1] = rgb.g;
      out.data[outIdx + 2] = rgb.b;
      out.data[outIdx + 3] = 220;
    }
  }

  ctx.clearRect(0, 0, size.width, size.height);
  ctx.putImageData(out, 0, 0);

  if (renderToken !== state.overlayRenderToken) return true;

  if (!appendLayer && state.overlayImageLayer) {
    map.removeLayer(state.overlayImageLayer);
    state.overlayImageLayer = null;
  }

  const leafletBounds = [[bounds.minLat, bounds.minLon], [bounds.maxLat, bounds.maxLon]];
  const imageUrl = canvas.toDataURL("image/png");
  writeOverlayQuickCache(cacheKey, imageUrl);

  const layer = L.imageOverlay(imageUrl, leafletBounds, {
    opacity: overlayMode === "NDVI" ? 0.84 : 0.8,
    interactive: false,
    crossOrigin: true,
  }).addTo(map);

  if (appendLayer) state.overlaySiblingImageLayers.push(layer);
  else state.overlayImageLayer = layer;

  if (!state.overlayVisible) map.removeLayer(layer);
  return true;
}

async function renderSiblingFarmOverlays(row, overlayMode, renderToken) {
  const siblings = getSiblingFarmFields(state.currentField);
  if (!siblings.length) return false;

  let renderedAny = false;
  const viewportBounds = map.getBounds();
  for (const sibling of siblings) {
    if (renderToken !== state.overlayRenderToken) return renderedAny;
    const geometry = sibling?.boundary_geojson;
    if (!geometry) continue;

    const siblingRings = getOverlayRings(geometry);
    const siblingBounds = computeRingsBounds(siblingRings);
    if (!siblingBounds) continue;
    const siblingLatLngBounds = L.latLngBounds([[siblingBounds.minLat, siblingBounds.minLon], [siblingBounds.maxLat, siblingBounds.maxLon]]);
    if (!viewportBounds.contains(siblingLatLngBounds)) continue;

    let rendered = false;
    try {
      rendered = await renderVisibleTileDerivedOverlay(row, overlayMode, renderToken, "fast", {
        geometry,
        appendLayer: true,
      });
    } catch {
      rendered = false;
    }

    if (!rendered) {
      try {
        rendered = await renderVisibleTileDerivedOverlay(row, overlayMode, renderToken, "normal", {
          geometry,
          appendLayer: true,
        });
      } catch {
        rendered = false;
      }
    }

    renderedAny = renderedAny || rendered;
  }
  return renderedAny;
}

async function tryRenderLiveOverlay(row, overlayMode, renderToken) {
  const source = String(el.satSource?.value || "");
  if (!source.trim()) return { rendered: false, liveUnavailable: false };
  if (!state.currentFieldId) return { rendered: false, liveUnavailable: false };

  const indexName = mapOverlayIndexName(overlayMode);
  const dateIso = seriesIsoDateFromRow(row) || String(row?.date || "").slice(0, 10);
  const rainfall30 = Number(row?.rainfall_30d_mm ?? 0);

  const query = new URLSearchParams({
    index: indexName,
    source,
    date: dateIso,
    rainfall_30d_mm: String(Number.isFinite(rainfall30) ? rainfall30 : 0),
  });

  const res = await api(`/api/fields/${state.currentFieldId}/overlay?${query.toString()}`);
  if (renderToken !== state.overlayRenderToken) return { rendered: true, liveUnavailable: false };

  if (!res?.overlay?.image_b64 || !res?.overlay?.bounds) {
    const reason = String(res?.meta?.reason || "");
    const liveUnavailable = Boolean(reason);
    return { rendered: false, liveUnavailable, reason };
  }

  const b = res.overlay.bounds;
  const leafletBounds = [[Number(b.min_lat), Number(b.min_lon)], [Number(b.max_lat), Number(b.max_lon)]];
  const imageUrl = `data:image/png;base64,${res.overlay.image_b64}`;

  if (state.overlayImageLayer) {
    map.removeLayer(state.overlayImageLayer);
    state.overlayImageLayer = null;
  }

  const overlayOpacity = overlayMode === "NDVI" ? 0.84 : 0.8;
  state.overlayImageLayer = L.imageOverlay(imageUrl, leafletBounds, {
    opacity: overlayOpacity,
    interactive: false,
    crossOrigin: true,
  }).addTo(map);

  if (!state.overlayVisible && state.overlayImageLayer) map.removeLayer(state.overlayImageLayer);
  return { rendered: true, liveUnavailable: false };
}

function liveOverlayFallbackMessage(sourceLabel, reason, mode = "rgb") {
  const renderedWith = mode === "tiles" ? "visible map tiles" : "the displayed image";
  const liveSourceLabel = String(sourceLabel || "satellite").trim() || "satellite";
  if (reason === "local_imagery_api") {
    return `Local imagery API calculated surface-water and underground-moisture indicators in real time from ${renderedWith}.`;
  }
  return `Using ${renderedWith} to derive surface-water and underground-moisture indicators from the current ${liveSourceLabel} image.`;
}

async function renderOverlayForSeriesRow(row) {
  if (!state.fieldLayer) return;
  if (!state.overlayVisible) state.overlayVisible = true;

  const activeRow = row || {
    date: new Date().toISOString().slice(0, 10),
    rainfall_30d_mm: Number(latestSeriesRow()?.rainfall_30d_mm ?? 0),
  };
  const overlayMode = (el.overlayMode?.value || "NDVI").toUpperCase();
  const source = String(el.satSource?.value || "");
  const liveSourceRequested = Boolean(source.trim());
  const renderToken = ++state.overlayRenderToken;
  const renderSiblingOverlays = async () => {
    try {
      await renderSiblingFarmOverlays(activeRow, overlayMode, renderToken);
    } catch {
      // Keep selected field overlay visible even if sibling rendering fails.
    }
  };

  clearOverlay();
  let fastPreviewRendered = false;

  // Fast path first so users get a visible overlay immediately.
  try {
    const fastTile = await renderVisibleTileDerivedOverlay(activeRow, overlayMode, renderToken, "fast");
    if (fastTile) {
      fastPreviewRendered = true;
      if (el.riskInfo) {
        el.riskInfo.textContent = `Rendered quickly from visible map tiles while loading live ${source || "satellite"} multispectral overlay.`;
      }
    }
  } catch {
    // continue to slower paths
  }

  let liveResult = { rendered: false, liveUnavailable: false, reason: "" };
  if (state.providerStatus?.enabled) {
    try {
      liveResult = await promiseWithTimeout(
        tryRenderLiveOverlay(activeRow, overlayMode, renderToken),
        1600,
        { rendered: false, liveUnavailable: liveSourceRequested, reason: "live_provider_unavailable" }
      );
      if (liveResult?.rendered) {
        await renderSiblingOverlays();
        return;
      }
    } catch {
      liveResult = { rendered: false, liveUnavailable: liveSourceRequested, reason: "live_provider_unavailable" };
    }
  }

  if (renderToken !== state.overlayRenderToken) return;

  try {
    const localApiRendered = await promiseWithTimeout(
      renderLocalImageryApiOverlay(activeRow, overlayMode, renderToken),
      2200,
      false
    );
    if (localApiRendered) {
      if (el.riskInfo) {
        el.riskInfo.textContent = liveOverlayFallbackMessage(source, "local_imagery_api", "rgb");
      }
      await renderSiblingOverlays();
      return;
    }
  } catch {
    // continue to browser fallback
  }

  if (renderToken !== state.overlayRenderToken) return;

  try {
    const rgbRendered = await promiseWithTimeout(
      renderRgbDerivedOverlay(activeRow, overlayMode, renderToken),
      1800,
      false
    );
    if (rgbRendered) {
      if (el.riskInfo) {
        el.riskInfo.textContent = liveOverlayFallbackMessage(source, liveResult.reason, "rgb");
      } else if (fastPreviewRendered && el.riskInfo) {
        el.riskInfo.textContent = `Live ${source || "satellite"} overlay still loading; using the displayed image for water indicators for now.`;
      }
      await renderSiblingOverlays();
      return;
    }
  } catch {
    // continue to final fallback
  }

  if (renderToken !== state.overlayRenderToken) return;

  try {
    const tileRendered = await renderVisibleTileDerivedOverlay(activeRow, overlayMode, renderToken, "normal");
    if (tileRendered) {
      if (el.riskInfo) el.riskInfo.textContent = liveOverlayFallbackMessage(source, liveResult.reason, "tiles");
      await renderSiblingOverlays();
      return;
    }
  } catch {
    // no-op; message handled below
  }

  if (el.riskInfo) {
    el.riskInfo.textContent = "Overlay unavailable right now. Reload map and try again.";
  }
}

function getOverlayRings(geometry) {
  if (!geometry) return [];
  if (geometry.type === "Polygon") {
    return Array.isArray(geometry.coordinates) && geometry.coordinates[0] ? [geometry.coordinates[0]] : [];
  }
  if (geometry.type === "MultiPolygon") {
    return (geometry.coordinates || [])
      .filter((poly) => Array.isArray(poly) && poly[0])
      .map((poly) => poly[0]);
  }
  return [];
}

function setFieldGeometry(geometry) {
  if (state.fieldLayer) map.removeLayer(state.fieldLayer);

  state.fieldLayer = L.geoJSON({ type: "Feature", geometry, properties: {} }, {
    style: { color: "#f3f7fa", fillColor: "#f5f7f8", fillOpacity: 0.10, weight: 2 },
    pointToLayer: (feature, latlng) => L.circleMarker(latlng, { radius: 8, color: "#ffd671", fillColor: "#ffd671", fillOpacity: 0.9 })
  }).addTo(map);

  const bounds = state.fieldLayer.getBounds();
  if (bounds.isValid()) map.fitBounds(bounds.pad(0.7));

  const row = latestSeriesRow();
  renderOverlayForSeriesRow(row || null).catch(() => {});
}

function normalizeFarmName(value) {
  return String(value || "").trim().toLowerCase();
}

function formatHectares(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : "-";
}

function farmAreaSummary(field) {
  const farm = normalizeFarmName(field?.farm_name);
  if (!farm) return { fieldCount: 1, totalAreaHa: Number(field?.area_ha || 0), hasMultipleFields: false };

  const farmFields = (state.fields || []).filter((f) => normalizeFarmName(f?.farm_name) === farm);
  const totalAreaHa = farmFields.reduce((acc, f) => {
    const area = Number(f?.area_ha);
    return Number.isFinite(area) ? acc + area : acc;
  }, 0);

  return {
    fieldCount: farmFields.length || 1,
    totalAreaHa,
    hasMultipleFields: (farmFields.length || 1) > 1,
  };
}

function fieldAreaDisplayLabel(field) {
  const fieldAreaTxt = `${formatHectares(field?.area_ha)} ha`;
  const summary = farmAreaSummary(field);
  if (!summary.hasMultipleFields) return fieldAreaTxt;
  return `${fieldAreaTxt} | farm total ${formatHectares(summary.totalAreaHa)} ha`;
}

function getSiblingFarmFields(selectedField) {
  const farm = normalizeFarmName(selectedField?.farm_name);
  if (!farm) return [];
  return (state.fields || []).filter((f) =>
    Number(f.id) !== Number(selectedField.id)
    && normalizeFarmName(f.farm_name) === farm
    && f.boundary_geojson
  );
}

function clearFarmFieldsLayer() {
  if (!state.farmFieldsLayer) return;
  map.removeLayer(state.farmFieldsLayer);
  state.farmFieldsLayer = null;
}

function renderSiblingFarmFields(selectedField) {
  clearFarmFieldsLayer();
  const siblings = getSiblingFarmFields(selectedField);
  if (!siblings.length) return;

  state.farmFieldsLayer = L.geoJSON(
    {
      type: "FeatureCollection",
      features: siblings.map((f) => ({
        type: "Feature",
        geometry: f.boundary_geojson,
        properties: { name: f.name || "Field" },
      })),
    },
    {
      style: { color: "#63c56f", weight: 1.6, dashArray: "5 4", fillOpacity: 0.08, fillColor: "#63c56f" },
      onEachFeature: (feature, layer) => {
        const nm = feature?.properties?.name || "Field";
        layer.bindTooltip(`Same farm: ${nm}`, { direction: "top", sticky: true });
      },
    },
  ).addTo(map);
}

function geometryCenterLatLon(geometry) {
  const rings = getOverlayRings(geometry);
  if (!rings.length || !rings[0].length) return null;
  let sumLon = 0;
  let sumLat = 0;
  let n = 0;
  rings[0].forEach((pt) => {
    const lon = Number(pt?.[0]);
    const lat = Number(pt?.[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
    sumLon += lon;
    sumLat += lat;
    n += 1;
  });
  if (!n) return null;
  return { lat: sumLat / n, lon: sumLon / n };
}

function suggestFarmNameForGeometry(geometry) {
  const currentFarm = String(state.currentField?.farm_name || "").trim();
  if (currentFarm) return currentFarm;

  const center = geometryCenterLatLon(geometry);
  if (!center || !Array.isArray(state.csvPoints) || !state.csvPoints.length) return "";

  let best = null;
  let bestDist = Infinity;
  state.csvPoints.forEach((p) => {
    const d = haversineMeters(center.lat, center.lon, Number(p.lat), Number(p.lon));
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  });

  if (!best) return "";
  return String(best.name || "").trim();
}
function renderChart(series) {
  const ctx = document.getElementById("trendChart").getContext("2d");
  if (state.chart) state.chart.destroy();
  state.chart = new Chart(ctx, {
    type: "line",
    data: {
      labels: series.map((x) => x.label),
      datasets: [
        { label: "NDVI", data: series.map((x) => Number(x.ndvi)), borderColor: "#63c56f", backgroundColor: "rgba(99,197,111,0.15)", tension: 0.35, fill: true },
        { label: "Growth rate", data: series.map((x) => Number(x.growth_rate)), borderColor: "#2f8cff", backgroundColor: "rgba(47,140,255,0.1)", tension: 0.35, fill: false, yAxisID: "y1" },
        { label: "Soil moisture", data: series.map((x) => Number(x.moisture)), borderColor: "#2a9d8f", backgroundColor: "rgba(42,157,143,0.1)", tension: 0.3, fill: false, yAxisID: "y2" },
        
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { ticks: { color: "#d3e0ec" }, grid: { color: "rgba(255,255,255,0.08)" } },
        y1: { position: "right", ticks: { color: "#8fb9ec" }, grid: { drawOnChartArea: false } },
        y2: { position: "right", ticks: { color: "#5ca08c" }, grid: { drawOnChartArea: false } },
        x: { ticks: { color: "#d3e0ec" }, grid: { color: "rgba(255,255,255,0.06)" } },
      },
      plugins: { legend: { labels: { color: "#d3e0ec" } } },
    },
  });
}

function latestSeriesRow() {
  if (!state.currentSeries.length) return null;
  const buttons = [...el.timeline.querySelectorAll("button")];
  const active = buttons.findIndex((b) => b.classList.contains("active"));
  const idx = active >= 0 ? active : state.currentSeries.length - 1;
  return state.currentSeries[idx] || null;
}

function classifyNdvi(ndvi) {
  if (ndvi < 0.20) return "Very low vegetation";
  if (ndvi < 0.35) return "Low vegetation";
  if (ndvi < 0.50) return "Moderate vegetation";
  if (ndvi < 0.65) return "Good vegetation";
  return "Vigorous vegetation";
}

function seriesRowDate(row) {
  const iso = seriesIsoDateFromRow(row) || String(row?.date || "").slice(0, 10);
  if (!iso) return null;
  const dt = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return null;
  return { iso, dt };
}

function monitoringNovemberStart(dateObj) {
  const d = dateObj instanceof Date ? dateObj : new Date();
  const y = d.getUTCMonth() >= 10 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return new Date(Date.UTC(y, 10, 1));
}

function localIsoDate(dateObj = new Date()) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function monitoringWindowIsoBounds(referenceDate = new Date()) {
  const ref = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  const year = ref.getMonth() >= 10 ? ref.getFullYear() : ref.getFullYear() - 1;
  const minIso = `${year}-11-01`;
  const maxIso = localIsoDate(ref);
  return { minIso, maxIso };
}

function clampIsoToMonitoringWindow(isoDate) {
  const iso = String(isoDate || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const { minIso, maxIso } = monitoringWindowIsoBounds();
  if (iso < minIso) return minIso;
  if (iso > maxIso) return maxIso;
  return iso;
}


function computeGrowthSinceNovember(series, uptoIndex = null) {
  const rows = Array.isArray(series) ? series : [];
  if (!rows.length) return null;

  const maxIndex = rows.length - 1;
  const endIndex = uptoIndex == null ? maxIndex : Math.max(0, Math.min(Number(uptoIndex) || 0, maxIndex));
  const subset = rows.slice(0, endIndex + 1);

  const dated = subset
    .map((row) => {
      const dd = seriesRowDate(row);
      const ndvi = Number(row?.ndvi);
      if (!dd || !Number.isFinite(ndvi)) return null;
      return { row, iso: dd.iso, dt: dd.dt, ndvi };
    })
    .filter(Boolean)
    .sort((a, b) => a.dt.getTime() - b.dt.getTime());

  if (dated.length < 2) return null;

  const latest = dated[dated.length - 1];
  const novStart = monitoringNovemberStart(latest.dt);
  const novRows = dated.filter((x) => x.dt.getTime() >= novStart.getTime());
  if (novRows.length < 2) return null;

  const first = novRows[0];
  const last = novRows[novRows.length - 1];
  const days = Math.max(1, Math.round((last.dt.getTime() - first.dt.getTime()) / 86400000));
  const delta = last.ndvi - first.ndvi;
  const perDay = delta / days;
  const perWeek = perDay * 7;

  return {
    startIso: first.iso,
    endIso: last.iso,
    days,
    delta,
    perDay,
    perWeek,
  };
}

function decodeRealGrowthRate(perDay) {
  const v = Number(perDay);
  if (!Number.isFinite(v)) return "Unknown";
  if (v <= -0.0020) return "Declining fast";
  if (v < -0.0005) return "Declining";
  if (v < 0.0005) return "Stable";
  if (v < 0.0020) return "Improving";
  return "Strong growth";
}

function buildFieldStatusReport() {
  const row = latestSeriesRow();
  if (!row) {
    return {
      summary: "No monitoring data available yet. Load a field and timeseries first.",
      warnings: ["No NDVI/moisture observations loaded."],
    };
  }

  const ndvi = Number(row.ndvi ?? 0);
  const moisture = Number(row.moisture ?? 0);
  const underground = Number(row.underground_moisture ?? 0);
  const ndmi = Number(row.soil_index_ndmi);
  const mndwi = Number(row.water_index_mndwi);
  const rock = Number(row.rock_index);
  const geologyRock = Number(row.geology_rock_factor);
  const geologySource = String(row.geology_source || "").trim();
  const hasNdmi = Number.isFinite(ndmi);
  const hasMndwi = Number.isFinite(mndwi);
  const hasRock = Number.isFinite(rock);
  const hasGeologyRock = Number.isFinite(geologyRock);

  const novGrowth = computeGrowthSinceNovember(state.currentSeries);
  const growth = Number(novGrowth?.perDay ?? row.growth_rate ?? 0);
  const growthLabel = novGrowth
    ? `${growth.toFixed(4)}/day since ${novGrowth.startIso} (${decodeRealGrowthRate(growth)}, NDVI delta ${novGrowth.delta.toFixed(3)})`
    : `${growth.toFixed(4)}`;
  const warnings = [];

  if (ndvi < 0.30) warnings.push("Crop stress risk: NDVI is low.");
  if (moisture < 20) warnings.push("Very low soil moisture detected.");
  else if (moisture < 30) warnings.push("Low soil moisture: monitor irrigation closely.");
  if (growth < -0.001) warnings.push("Growth trend is declining between recent observations.");
  if (underground < 25) warnings.push("Underground moisture potential is weak.");
  if (hasNdmi && ndmi < -0.10) warnings.push("NDMI shows canopy moisture stress.");
  if (hasMndwi && mndwi < -0.10) warnings.push("MNDWI indicates limited available surface water.");
  if (hasGeologyRock && geologyRock > 0.70) warnings.push("Geology map indicates strong bedrock barrier to infiltration.");

  const indexParts = [];
  if (hasNdmi) indexParts.push(`NDMI ${ndmi.toFixed(3)}`);
  if (hasMndwi) indexParts.push(`MNDWI ${mndwi.toFixed(3)}`);
  if (hasRock) indexParts.push(`Rock index ${rock.toFixed(3)}`);
  if (hasGeologyRock) indexParts.push(`Geology barrier ${geologyRock.toFixed(3)}${geologySource ? ` (${geologySource})` : ""}`);
  const indexText = indexParts.length ? indexParts.join(", ") : "NDMI/MNDWI/rock index unavailable";

  const summary = `NDVI: ${ndvi.toFixed(3)} (${classifyNdvi(ndvi)}), Soil moisture: ${moisture.toFixed(1)}%, Underground: ${underground.toFixed(1)}%, Growth rate: ${growthLabel}, Indices: ${indexText}.`;
  return { summary, warnings, ndvi, moisture, underground, growth, growthLabel, novGrowth, ndmi, mndwi, rock, geologyRock, geologySource };
}

function showFieldStatus() {
  if (!requireAuth()) return;
  if (!state.currentFieldId || !state.currentField) {
    alert("Select a field first.");
    return;
  }

  const report = buildFieldStatusReport();

  if (el.statusFieldName) el.statusFieldName.textContent = `Field: ${state.currentField.name || "-"}`;
  if (el.statusFieldMeta) {
    const areaLabel = fieldAreaDisplayLabel(state.currentField);
    el.statusFieldMeta.textContent = `Area / Source: ${areaLabel} / ${state.currentField.source || "-"}`;
  }

  if (report.ndvi != null && el.statusNdvi) el.statusNdvi.textContent = `NDVI: ${Number(report.ndvi).toFixed(3)} (${classifyNdvi(Number(report.ndvi))})`;
  if (report.moisture != null && el.statusMoisture) el.statusMoisture.textContent = `Soil moisture: ${Number(report.moisture).toFixed(1)}%`;
  if (report.underground != null && el.statusUnderground) el.statusUnderground.textContent = `Underground moisture: ${Number(report.underground).toFixed(1)}%`;
  if (report.growth != null && el.statusGrowth) el.statusGrowth.textContent = `Growth rate: ${report.growthLabel || Number(report.growth).toFixed(4)}`;
  if (el.statusSummary) el.statusSummary.textContent = `Summary: ${report.summary}`;

  if (el.statusWarnings) {
    el.statusWarnings.innerHTML = "";
    const warnings = report.warnings?.length ? report.warnings : ["No critical stress or moisture warnings detected."];
    warnings.forEach((w) => {
      const li = document.createElement("li");
      li.textContent = w;
      el.statusWarnings.appendChild(li);
    });
  }

  if (el.riskInfo) {
    el.riskInfo.textContent = report.warnings?.length
      ? `Field status alert: ${report.warnings[0]}`
      : "Field status normal: no immediate stress warnings.";
  }

  activateTab("status");
  logActivity(`Viewed field status report for ${state.currentField.name}.`);
}


function ringCentroidLatLon(ring) {
  if (!Array.isArray(ring) || ring.length < 3) return null;
  const first = ring[0];
  const last = ring[ring.length - 1];
  const isClosed = first && last && Number(first[0]) === Number(last[0]) && Number(first[1]) === Number(last[1]);
  const count = isClosed ? ring.length - 1 : ring.length;
  if (count <= 0) return null;
  let sumLon = 0;
  let sumLat = 0;
  for (let i = 0; i < count; i++) {
    sumLon += Number(ring[i][0] || 0);
    sumLat += Number(ring[i][1] || 0);
  }
  return { lat: sumLat / count, lon: sumLon / count };
}

function selectedFieldLatLon() {
  let geometry = state.currentField?.boundary_geojson || null;
  if (!geometry && state.fieldLayer) {
    try {
      const feature = state.fieldLayer.toGeoJSON().features?.[0];
      geometry = feature?.geometry || null;
    } catch {
      geometry = null;
    }
  }

  if (geometry) {
    const rings = getOverlayRings(geometry);
    if (rings.length) {
      const center = ringCentroidLatLon(rings[0]);
      if (center) return center;
    }
  }

  if (map) {
    const c = map.getCenter();
    return { lat: Number(c.lat), lon: Number(c.lng) };
  }
  return null;
}

function dayLabelFromIso(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
  return `${wd} ${dd} ${mm}`;
}

function precipitationTotalMm(items) {
  const rows = Array.isArray(items) ? items : [];
  return rows.reduce((sum, row) => sum + Number(row?.precipitation_mm ?? 0), 0);
}

function averageDailyTemperatureC(items) {
  const rows = Array.isArray(items) ? items : [];
  if (!rows.length) return null;
  const total = rows.reduce((sum, row) => sum + ((Number(row?.temp_max_c ?? 0) + Number(row?.temp_min_c ?? 0)) / 2), 0);
  return total / rows.length;
}
function syntheticWeatherWindow(lat, lon) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const baseRain = 5 + Math.abs(Math.sin((lat + lon) * 0.1)) * 4;
  const baseTemp = 22 + Math.sin(lat * 0.06) * 2.4;

  const build = (offset) => {
    const dt = new Date(now);
    dt.setDate(now.getDate() + offset);
    const iso = dt.toISOString().slice(0, 10);
    const seasonal = Math.sin((dt.getDate() + dt.getMonth() * 11 + lon * 0.03) * 0.35);
    const rain = Math.max(0, baseRain + seasonal * 4 + (offset > 0 ? 1.2 : 0));
    const tAvg = baseTemp + Math.cos((dt.getDate() + lat * 0.05) * 0.28) * 3.4;
    const tMax = tAvg + 4.8 + Math.sin(offset * 0.2) * 0.6;
    const tMin = tAvg - 5.0 + Math.cos(offset * 0.22) * 0.5;
    return {
      date: iso,
      precipitation_mm: Number(rain.toFixed(1)),
      temp_max_c: Number(tMax.toFixed(1)),
      temp_min_c: Number(tMin.toFixed(1)),
    };
  };

  const past30 = [];
  const past = [];
  const next = [];
  for (let i = -30; i <= -1; i++) {
    const rec = build(i);
    past30.push(rec);
    if (i >= -7) past.push(rec);
  }
  for (let i = 1; i <= 7; i++) next.push(build(i));
  return { past, past30, next, source: "fallback" };
}

async function fetchWeatherWindow(lat, lon) {
  const fallback = syntheticWeatherWindow(lat, lon);
  const qLat = Number(lat).toFixed(6);
  const qLon = Number(lon).toFixed(6);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${qLat}&longitude=${qLon}&daily=precipitation_sum,temperature_2m_max,temperature_2m_min&past_days=30&forecast_days=8&timezone=auto`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`weather ${res.status}`);
    const payload = await res.json();
    const daily = payload?.daily || {};
    const times = Array.isArray(daily.time) ? daily.time : [];
    if (!times.length) return fallback;

    const precip = Array.isArray(daily.precipitation_sum) ? daily.precipitation_sum : [];
    const tMax = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max : [];
    const tMin = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min : [];

    const records = times.map((date, i) => ({
      date,
      precipitation_mm: Number(precip[i] ?? 0),
      temp_max_c: Number(tMax[i] ?? 0),
      temp_min_c: Number(tMin[i] ?? 0),
    }));

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().slice(0, 10);

    const pastAll = records.filter((r) => r.date < todayStr);
    const past30 = pastAll.slice(-30);
    const past = pastAll.slice(-7);
    const next = records.filter((r) => r.date > todayStr).slice(0, 7);

    if (past30.length < 30 || past.length < 7 || next.length < 7) return fallback;
    return { past, past30, next, source: "open-meteo" };
  } catch {
    return fallback;
  }
}

function applyWeatherSummaryToSeasonCards(row = null) {
  const local = state.localWeatherWindow;
  if (local?.past30?.length) {
    const rain30 = precipitationTotalMm(local.past30);
    const temp30 = averageDailyTemperatureC(local.past30);
    if (el.rainfall30Value) el.rainfall30Value.textContent = `Rainfall (last 30 days): ${rain30.toFixed(1)} mm`;
    if (el.temp30Value) {
      if (temp30 == null) {
        el.temp30Value.textContent = "Temperature (last 30 days): -";
      } else {
        el.temp30Value.textContent = `Temperature (last 30 days): ${temp30.toFixed(1)} deg C`;
      }
    }
    return;
  }

  if (row) {
    if (el.rainfall30Value) el.rainfall30Value.textContent = `Rainfall (last 30 days): ${Number(row.rainfall_30d_mm ?? 0).toFixed(1)} mm`;
    if (el.temp30Value) el.temp30Value.textContent = `Temperature (last 30 days): ${Number(row.temperature_30d_c ?? 0).toFixed(1)} deg C`;
  }
}

function weatherRowsHtml(items, kind) {
  return items.map((row) => {
    const day = dayLabelFromIso(row.date);
    if (kind === "precipitation") {
      return `<div class="weather-row"><span>${day}</span><strong>${Number(row.precipitation_mm).toFixed(1)} mm</strong></div>`;
    }
    const avg = (Number(row.temp_max_c) + Number(row.temp_min_c)) / 2;
    return `<div class="weather-row"><span>${day}</span><strong>${avg.toFixed(1)} deg C</strong><small>max ${Number(row.temp_max_c).toFixed(1)} / min ${Number(row.temp_min_c).toFixed(1)}</small></div>`;
  }).join("");
}

function renderWeatherReport(kind, data) {
  if (!el.weatherOutput) return;
  const title = kind === "precipitation" ? "Precipitation" : "Temperature";
  const sourceText = data.source === "open-meteo" ? "live weather service" : "local weather model fallback";
  const note = kind === "precipitation"
    ? "Values are daily precipitation totals in mm."
    : "Values are daily temperature averages with max/min in deg C.";

  const summary = kind === "precipitation"
    ? `Totals: last 7 days ${precipitationTotalMm(data.past).toFixed(1)} mm, next 7 days ${precipitationTotalMm(data.next).toFixed(1)} mm, last 30 days ${precipitationTotalMm(data.past30 || data.past).toFixed(1)} mm.`
    : `Average daily temperature: last 7 days ${Number(averageDailyTemperatureC(data.past) ?? 0).toFixed(1)} deg C, next 7 days ${Number(averageDailyTemperatureC(data.next) ?? 0).toFixed(1)} deg C.`;

  el.weatherOutput.innerHTML = [
    `<div class="weather-report">`,
    `<p class="weather-note">${title} report for ${state.currentField?.name || "selected field"} (${sourceText}).</p>`,
    `<p class="weather-note">${note}</p>`,
    `<p class="weather-note">${summary}</p>`,
    `<div class="weather-grid">`,
    `<section class="weather-block"><h4>Last 7 days</h4>${weatherRowsHtml(data.past, kind)}</section>`,
    `<section class="weather-block"><h4>Next 7 days (expected)</h4>${weatherRowsHtml(data.next, kind)}</section>`,
    `</div>`,
    `</div>`,
  ].join("");

  activateTab("activities");
  if (el.riskInfo) el.riskInfo.textContent = `${title} loaded: last 7 days and next 7 days.`;
  logActivity(`Loaded ${title.toLowerCase()} report (last 7 + next 7, ${sourceText}).`);
}

async function showWeatherReport(kind) {
  if (!requireAuth()) return;
  const center = selectedFieldLatLon();
  if (!center) {
    alert("Unable to determine field location for weather report.");
    return;
  }
  activateTab("activities");
  if (el.weatherOutput) el.weatherOutput.textContent = "Loading weather report...";
  const data = await fetchWeatherWindow(center.lat, center.lon);
  state.localWeatherWindow = data;
  applyWeatherSummaryToSeasonCards(state.currentSeries[state.activeSeriesIndex] || null);
  renderWeatherReport(kind, data);
}

function updateSeasonInfo(season) {
  if (!season) {
    if (el.seasonNameInput) el.seasonNameInput.value = "";
    if (el.cropInput) el.cropInput.value = "";
    if (el.cultivarInput) el.cultivarInput.value = "";
    if (el.sowingDateInput) el.sowingDateInput.value = "";
    if (el.seasonSaveStatus) el.seasonSaveStatus.textContent = "No season selected.";
    return;
  }
  if (el.seasonNameInput) el.seasonNameInput.value = season.season_name || "";
  if (el.cropInput) el.cropInput.value = season.crop || "";
  if (el.cultivarInput) el.cultivarInput.value = season.cultivar || "";
  if (el.sowingDateInput) el.sowingDateInput.value = season.sowing_date || "";
  if (el.seasonSaveStatus) el.seasonSaveStatus.textContent = `Editing season: ${season.season_name}`;
}


function seriesIsoDateFromRow(row) {
  const raw = String(row?.obs_date || row?.date || "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toISOString().slice(0, 10);
}

function syncImageryDateControl(index, preferredIso = "") {
  if (!el.imageryDateInput) return;

  const { minIso, maxIso } = monitoringWindowIsoBounds();
  el.imageryDateInput.min = minIso;
  el.imageryDateInput.max = maxIso;

  const preferred = clampIsoToMonitoringWindow(preferredIso);
  if (preferred) {
    el.imageryDateInput.value = preferred;
    return;
  }

  if (!state.currentSeries.length) {
    if (!el.imageryDateInput.value) el.imageryDateInput.value = maxIso;
    else el.imageryDateInput.value = clampIsoToMonitoringWindow(el.imageryDateInput.value) || maxIso;
    return;
  }

  const activeIso = clampIsoToMonitoringWindow(seriesIsoDateFromRow(state.currentSeries[index]));
  if (activeIso) {
    el.imageryDateInput.value = activeIso;
    return;
  }

  const dated = state.currentSeries
    .map((row, idx) => ({ idx, iso: clampIsoToMonitoringWindow(seriesIsoDateFromRow(row)) }))
    .filter((x) => !!x.iso)
    .sort((a, b) => a.iso.localeCompare(b.iso));

  if (dated.length) {
    el.imageryDateInput.value = dated[dated.length - 1].iso;
  } else {
    el.imageryDateInput.value = maxIso;
  }
}

function findClosestSeriesIndex(targetIso) {
  if (!targetIso || !state.currentSeries.length) return -1;
  const target = new Date(`${targetIso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return -1;

  let bestIdx = -1;
  let bestDiff = Number.POSITIVE_INFINITY;

  state.currentSeries.forEach((row, idx) => {
    const iso = seriesIsoDateFromRow(row);
    if (!iso) return;
    const dt = new Date(`${iso}T00:00:00`);
    const diff = Math.abs(dt.getTime() - target.getTime());
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = idx;
    }
  });

  return bestIdx;
}

function applyImageryDateSelection() {
  if (!el.imageryDateInput) return;

  const { minIso, maxIso } = monitoringWindowIsoBounds();
  el.imageryDateInput.min = minIso;
  el.imageryDateInput.max = maxIso;

  let selectedIso = String(el.imageryDateInput.value || "").trim();
  if (!selectedIso) {
    alert("Select imagery date first.");
    return;
  }
  selectedIso = clampIsoToMonitoringWindow(selectedIso) || maxIso;
  el.imageryDateInput.value = selectedIso;

  if (!state.currentFieldId || !state.currentField) {
    alert("Select a field first.");
    return;
  }

  if (!state.currentSeries.length) {
    const requestedRow = {
      date: selectedIso,
      obs_date: selectedIso,
      rainfall_30d_mm: Number(latestSeriesRow()?.rainfall_30d_mm ?? 0),
    };
    renderOverlayForSeriesRow(requestedRow).catch(() => {});
    const msg = `Requested imagery date ${selectedIso} (Nov-to-realtime window). No timeseries loaded, so overlay requested directly.`;
    if (el.riskInfo) el.riskInfo.textContent = msg;
    logActivity(msg);
    return;
  }

  const index = findClosestSeriesIndex(selectedIso);
  if (index < 0) {
    alert("No dated imagery available in the current timeseries.");
    return;
  }

  setActiveDate(index);

  const matchedIso = seriesIsoDateFromRow(state.currentSeries[index]);
  const overlayRow = {
    ...(state.currentSeries[index] || {}),
    date: selectedIso,
    obs_date: selectedIso,
  };
  renderOverlayForSeriesRow(overlayRow).catch(() => {});
  el.imageryDateInput.value = selectedIso;

  if (matchedIso && matchedIso !== selectedIso) {
    const msg = `No exact scene for ${selectedIso}. Timeline selected nearest scene ${matchedIso}; overlay requested for ${selectedIso}.`;
    if (el.riskInfo) el.riskInfo.textContent = msg;
    logActivity(msg);
  }
}

function setTimeseries(series) {
  const rows = Array.isArray(series) ? series : [];
  state.currentSeries = rows;
  state.activeSeriesIndex = -1;
  el.timeline.innerHTML = "";

  rows.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.textContent = item.label || seriesIsoDateFromRow(item) || `Image ${idx + 1}`;
    btn.addEventListener("click", () => setActiveDate(idx));
    el.timeline.appendChild(btn);
  });

  if (rows.length) {
    setActiveDate(rows.length - 1);
  } else {
    if (el.nextImageDate) el.nextImageDate.textContent = "-";
    syncImageryDateControl(-1);
  }

  renderChart(rows);
}

function setActiveDate(index) {
  if (!state.currentSeries.length) return;
  const safeIndex = Math.max(0, Math.min(Number(index) || 0, state.currentSeries.length - 1));
  state.activeSeriesIndex = safeIndex;

  const buttons = [...el.timeline.querySelectorAll("button")];
  buttons.forEach((b) => b.classList.remove("active"));
  if (buttons[safeIndex]) buttons[safeIndex].classList.add("active");

  const row = state.currentSeries[safeIndex];
  const label = row.label || seriesIsoDateFromRow(row) || `Image ${safeIndex + 1}`;
  el.cloudValue.textContent = String(row.cloudiness ?? 0);
  el.nextImageDate.textContent = `After ${label}`;
  if (el.ndviValue) el.ndviValue.textContent = `NDVI value: ${Number(row.ndvi ?? 0).toFixed(3)}`;
  if (el.moistureValue) el.moistureValue.textContent = `Soil moisture: ${Number(row.moisture ?? 0).toFixed(2)}%`;
  if (el.subsoilValue) el.subsoilValue.textContent = `Underground moisture potential: ${Number(row.underground_moisture ?? 0).toFixed(2)}%`;
  applyWeatherSummaryToSeasonCards(row);
  if (el.growthValue) {
    const novGrowth = computeGrowthSinceNovember(state.currentSeries, safeIndex);
    if (novGrowth) {
      const decoded = decodeRealGrowthRate(novGrowth.perDay);
      el.growthValue.textContent = `Real growth since ${novGrowth.startIso}: ${novGrowth.perDay.toFixed(4)}/day (${decoded}), NDVI delta ${novGrowth.delta.toFixed(3)}`;
    } else {
      el.growthValue.textContent = `Growth rate: ${Number(row.growth_rate ?? 0).toFixed(4)}`;
    }
  }

  syncImageryDateControl(safeIndex);
  renderOverlayForSeriesRow(row).catch(() => {});
}
function isSavedDrawField(field) {
  const source = String(field?.source || "").trim().toLowerCase();
  return source === "draw" || source === "drawn" || source === "digitized" || source === "manual";
}

async function loadFields() {
  const res = await api("/api/fields");
  const allFields = res.items || [];
  const savedFields = allFields.filter((f) => isSavedDrawField(f));
  state.fields = savedFields;

  el.fieldSelect.innerHTML = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = savedFields.length ? "Saved fields" : "No saved fields yet - Draw Field";
  el.fieldSelect.appendChild(placeholder);

  savedFields.forEach((f) => {
    const o = document.createElement("option");
    o.value = String(f.id);
    const farmPrefix = String(f.farm_name || "").trim();
    const labelPrefix = farmPrefix ? `${farmPrefix} - ` : "";
    o.textContent = `${labelPrefix}${f.name} (${fieldAreaDisplayLabel(f)})`;
    el.fieldSelect.appendChild(o);
  });

  if (state.currentFieldId && savedFields.some((f) => Number(f.id) === Number(state.currentFieldId))) {
    el.fieldSelect.value = String(state.currentFieldId);
  } else {
    state.currentFieldId = null;
    el.fieldSelect.value = "";
  }
}

async function loadSeasons(fieldId) {
  const res = await api(`/api/fields/${fieldId}/seasons`);
  const items = Array.isArray(res.items) ? res.items : [];

  state.seasons = items
    .map((s) => {
      const normalizedName = normalizeSeasonName(s.season_name, s.sowing_date) || String(s.season_name || "Season");
      return { ...s, season_name: normalizedName };
    })
    .sort((a, b) => seasonSortKey(a) - seasonSortKey(b));

  el.seasonSelect.innerHTML = "";
  state.seasons.forEach((s) => {
    const o = document.createElement("option");
    o.value = String(s.id);
    o.textContent = s.season_name;
    el.seasonSelect.appendChild(o);
  });

  if (state.seasons.length) {
    const latest = state.seasons[state.seasons.length - 1];
    state.currentSeasonId = latest.id;
    el.seasonSelect.value = String(state.currentSeasonId);
  } else {
    state.currentSeasonId = null;
  }

  updateSeasonInfo(state.seasons.find((s) => s.id === state.currentSeasonId));
}

async function loadField(fieldId) {
  if (!fieldId) return;
  state.currentFieldId = Number(fieldId);
  const res = await api(`/api/fields/${state.currentFieldId}`);
  const f = res.field;
  state.currentField = f;
  state.localWeatherWindow = null;
  const areaText = `${formatHectares(f.area_ha)} ha`;
  const areaLabel = fieldAreaDisplayLabel(f);
  const farmText = String(f.farm_name || "").trim();

  el.fieldName.textContent = farmText ? `${farmText} - ${f.name}` : f.name;
  setPlannerEnabled(true);
  el.fieldMeta.textContent = `${areaLabel} | source: ${f.source}${farmText ? ` | farm: ${farmText}` : ""}`;
  addRecentProject(
    `Field: ${f.name}`,
    `${areaText} | source: ${f.source}${farmText ? ` | farm: ${farmText}` : ""}`,
  );

  setFieldGeometry(f.boundary_geojson);
  renderSiblingFarmFields(f);
  await loadSeasons(f.id);
  await loadTimeseries();
  logActivity(`Loaded field ${f.name}${farmText ? ` (farm: ${farmText})` : ""}.`);
}
async function loadTimeseries() {
  if (!requireAuth()) return;
  if (!state.currentFieldId || !state.currentSeasonId) {
    el.riskInfo.textContent = "Select a field and season.";
    return;
  }
  const idx = el.indexLayer.value;
  const src = el.satSource.value;
  const res = await api(`/api/fields/${state.currentFieldId}/timeseries?season_id=${state.currentSeasonId}&index=${encodeURIComponent(idx)}&source=${encodeURIComponent(src)}`);
  const items = res.items || [];
  setTimeseries(items);
  const latestRow = items.length ? items[items.length - 1] : null;
  const latestIso = latestRow ? (seriesIsoDateFromRow(latestRow) || String(latestRow.date || "").slice(0, 10)) : "";
  const novGrowth = computeGrowthSinceNovember(items);
  const mode = res.meta?.fallback ? "fallback data" : "live provider";
  if (items.length === 0 && (res.meta?.reason === "live_provider_unavailable" || res.meta?.reason === "provider_not_configured")) {
    el.riskInfo.textContent = `No live ${src} imagery available. Using local fallback data and image-derived indices.`;
  } else if (latestIso) {
    const novText = novGrowth
      ? ` NDVI change since ${novGrowth.startIso}: ${novGrowth.delta.toFixed(3)} (${decodeRealGrowthRate(novGrowth.perDay)}).`
      : "";
    el.riskInfo.textContent = `Timeseries synced using ${mode}. Latest scene date: ${latestIso}.${novText}`;
  } else {
    el.riskInfo.textContent = `Timeseries synced using ${mode}.`;
  }
}

async function runPrediction() {
  if (!requireAuth()) return;
  if (!state.currentFieldId || !state.currentSeasonId) return;
  const res = await api(`/api/fields/${state.currentFieldId}/predict?season_id=${state.currentSeasonId}`);
  const displayYield = res?.ai_predicted_yield_t_ha ?? res?.hybrid_predicted_yield_t_ha ?? res?.predicted_yield_t_ha;
  const aiMode = String(res?.ai_model?.mode || "").trim();
  const aiModelLabel = aiMode ? aiMode.replace(/_/g, " ") : "unavailable";
  el.yieldPred.textContent = `${aiMode ? "AI yield prediction" : "Predicted yield"}: ${displayYield} t/ha`;
  el.predInputs.textContent = `AI model: ${aiModelLabel}`;
  logActivity(`Yield prediction generated (${displayYield} t/ha, ${aiMode || "standard model"}).`);
}

async function syncYieldReferenceFacts() {
  if (!requireAuth()) return;
  const res = await api("/api/yield/reference/sync", "POST", {});
  const mode = res?.fetched ? "fetched" : "cached";
  alert(`Yield reference sync complete: ${Number(res?.rows || 0)} provincial rows (${mode}).`);
  logActivity(`Yield reference data synced (${Number(res?.rows || 0)} rows, ${mode}).`);
}

function downloadCsvBlob(blob, filenamePrefix) {
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = `${filenamePrefix}_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
}

function csvEscape(value) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function rowsToCsv(rows, fieldnames) {
  const lines = [fieldnames.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(fieldnames.map((key) => csvEscape(row?.[key] ?? "")).join(","));
  }
  return lines.join("\n");
}

async function exportYieldTrainingCsvFallback() {
  const fieldnames = [
    "row_source",
    "field_id",
    "season_id",
    "season_name",
    "crop",
    "province",
    "actual_yield_t_ha",
    "factual_yield_t_ha",
    "ndvi",
    "moisture",
    "underground_moisture",
    "weather_score",
    "growth_rate",
    "rainfall_30d_mm",
    "rainfall_season_mm",
    "temperature_mean_30d_c",
    "terrain_score",
    "biomass_density_score",
    "past_yield_avg_t_ha",
    "province_latest_yield_t_ha",
    "province_previous_yield_t_ha",
    "province_yield_change_ratio",
    "observations_count",
    "field_area_ha",
    "field_latitude",
    "field_longitude",
    "reference_season_label",
    "reference_area_ha",
    "reference_yield_t_ha",
    "reference_production_mt",
    "reference_change_pct",
    "reference_report_label",
    "reference_source_url",
  ];
  const rows = [];
  const fieldRes = await api("/api/fields");
  const fields = fieldRes?.items || [];
  for (const field of fields) {
    const seasonsRes = await api(`/api/fields/${field.id}/seasons`);
    const seasons = seasonsRes?.items || [];
    for (const season of seasons) {
      try {
        const pred = await api(`/api/fields/${field.id}/predict?season_id=${season.id}`);
        rows.push({
          row_source: "frontend_fallback_export",
          field_id: field.id,
          season_id: season.id,
          season_name: season.season_name || season.name || "",
          crop: season.crop || "",
          province: pred?.province_reference?.province || "",
          actual_yield_t_ha: "",
          factual_yield_t_ha: pred?.factual_predicted_yield_t_ha ?? "",
          ndvi: pred?.inputs?.ndvi ?? "",
          moisture: pred?.inputs?.moisture ?? "",
          underground_moisture: pred?.inputs?.underground_moisture ?? "",
          weather_score: pred?.inputs?.weather_score ?? "",
          growth_rate: pred?.inputs?.growth_rate ?? "",
          rainfall_30d_mm: pred?.conditions?.rainfall_30d_mm ?? "",
          rainfall_season_mm: pred?.conditions?.rainfall_season_mm ?? "",
          temperature_mean_30d_c: pred?.conditions?.temperature_mean_30d_c ?? "",
          terrain_score: pred?.conditions?.terrain_score ?? "",
          biomass_density_score: pred?.conditions?.biomass_density_score ?? "",
          past_yield_avg_t_ha: pred?.inputs?.past_yield_avg_t_ha ?? "",
          province_latest_yield_t_ha: pred?.province_reference?.latest_yield_t_ha ?? "",
          province_previous_yield_t_ha: pred?.province_reference?.previous_yield_t_ha ?? "",
          province_yield_change_ratio: pred?.ai_model?.reference_training_rows != null ? pred?.province_reference?.yield_change_ratio ?? "" : "",
          observations_count: pred?.conditions?.observations ?? "",
          field_area_ha: field?.area_ha ?? "",
          field_latitude: "",
          field_longitude: "",
          reference_season_label: pred?.province_reference?.latest_season_label ?? "",
          reference_area_ha: "",
          reference_yield_t_ha: pred?.province_reference?.weighted_yield_t_ha ?? "",
          reference_production_mt: pred?.province_reference?.latest_production_mt ?? "",
          reference_change_pct: "",
          reference_report_label: pred?.ai_model?.source || "zimstat_clafa2_2025",
          reference_source_url: "",
        });
      } catch (err) {
        console.warn("Skipping fallback export row", field?.id, season?.id, err);
      }
    }
  }
  if (!rows.length) throw new Error("No season prediction rows were available for fallback CSV export.");
  const csvText = rowsToCsv(rows, fieldnames);
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8" });
  downloadCsvBlob(blob, "yield_training_fallback");
  logActivity(`Exported AI training dataset CSV using fallback mode (${rows.length} rows).`);
}

async function exportYieldTrainingCsv() {
  if (!requireAuth()) return;
  const origins = state.apiOrigin
    ? [state.apiOrigin, ...apiOrigins().filter((o) => o !== state.apiOrigin)]
    : apiOrigins();
  const headers = {};
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  for (const origin of origins) {
    try {
      const res = await fetch(apiUrl("/api/yield/training/export", origin), { headers });
      if (res.status === 404) continue;
      if (!res.ok) {
        const txt = await res.text();
        const data = parseMaybeJson(txt);
        throw new Error(data.error || `API ${res.status}`);
      }
      rememberApiOrigin(origin);
      const blob = await res.blob();
      downloadCsvBlob(blob, "yield_training");
      logActivity("Exported AI training dataset CSV.");
      return;
    } catch (err) {
      if (err instanceof TypeError) continue;
      throw err;
    }
  }
  await exportYieldTrainingCsvFallback();
}

async function handleShpImport(file) {
  if (!requireAuth()) return;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const file_b64 = bytesToBase64(bytes);
  const res = await api("/api/fields/import-shp", "POST", { file_b64, name_prefix: file.name.replace(/\.shp$/i, "") || "SHP Field" });
  logActivity(`Imported ${res.count} field(s) from SHP.`);
  addRecentProject("SHP import", `${res.count} field(s) from ${file.name}`);
  await loadFields();
}

async function handleCsvImport(file) {
  if (!requireAuth()) return;
  const text = await file.text();
  const points = parseCsvPointRows(text);
  if (points.length) renderCsvPoints(points);
  const res = await api("/api/fields/import-csv", "POST", { csv_text: text });
  logActivity(`Imported ${res.count} field(s) from CSV. Mapped ${points.length} point location(s).`);
  addRecentProject("CSV import", `${res.count} field(s), ${points.length} mapped point(s) from ${file.name}`);
  await loadFields();
}

async function handleExcelImport(file) {
  if (!requireAuth()) return;
  if (!state.currentFieldId) {
    alert("Select a field first.");
    return;
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const file_b64 = bytesToBase64(bytes);
  const res = await api(`/api/fields/${state.currentFieldId}/yields/import-excel`, "POST", { file_b64 });
  logActivity(`Imported ${res.rows} yield rows from Excel.`);
  addRecentProject("Yield data import", `${res.rows} row(s) from ${file.name}`);
  await runPrediction();
}

async function uploadStakeholderYield() {
  if (!requireAuth()) return;
  if (!state.currentFieldId || !state.currentSeasonId) {
    alert("Select a field and season first.");
    return;
  }
  const form = await themedModalForm({
    title: "Upload Actual Yield",
    message: "Stakeholders can submit harvested yield for the selected field and season to improve the AI model.",
    okText: "Save Yield",
    cancelText: "Cancel",
    fields: [
      { name: "yield_t_ha", label: "Actual yield (t/ha)", type: "number", placeholder: "e.g. 4.8", required: true },
      { name: "harvest_date", label: "Harvest date", type: "date", value: new Date().toISOString().slice(0, 10) },
      { name: "source", label: "Stakeholder name or email", type: "text", value: state.user?.email || "", required: true },
    ],
  });
  if (!form) return;
  const yieldValue = Number(form.values.yield_t_ha || 0);
  if (!Number.isFinite(yieldValue) || yieldValue <= 0) {
    alert("Enter a valid harvested yield greater than 0 t/ha.");
    return;
  }
  const res = await api(`/api/fields/${state.currentFieldId}/seasons/${state.currentSeasonId}/yields/add`, "POST", {
    yield_t_ha: yieldValue,
    harvest_date: form.values.harvest_date || "",
    source: form.values.source || state.user?.email || "stakeholder-upload",
  });
  const saved = res?.yield || {};
  logActivity(`Stakeholder yield uploaded (${saved.yield_t_ha || yieldValue} t/ha) for season ${saved.season_name || state.currentSeasonId}.`);
  alert("Actual yield saved. The AI model will use it in future predictions.");
  await runPrediction();
}


function themedModalForm(options) {
  const cfg = options || {};
  const title = String(cfg.title || "Dialog");
  const message = String(cfg.message || "");
  const okText = String(cfg.okText || "OK");
  const cancelText = String(cfg.cancelText || "Cancel");
  const fields = Array.isArray(cfg.fields) ? cfg.fields : [];

  return new Promise((resolve) => {
    const modal = document.getElementById("appModal");
    const titleEl = document.getElementById("appModalTitle");
    const messageEl = document.getElementById("appModalMessage");
    const bodyEl = document.getElementById("appModalBody");
    const cancelBtn = document.getElementById("appModalCancel");
    const okBtn = document.getElementById("appModalOk");
    if (!modal || !titleEl || !messageEl || !bodyEl || !cancelBtn || !okBtn) {
      resolve(null);
      return;
    }

    titleEl.textContent = title;
    messageEl.textContent = message;
    okBtn.textContent = okText;
    cancelBtn.textContent = cancelText;
    bodyEl.innerHTML = "";

    const controls = [];
    fields.forEach((field) => {
      const f = field || {};
      const wrap = document.createElement("div");
      wrap.className = "app-modal-field";

      const label = document.createElement("label");
      label.textContent = String(f.label || f.name || "Field");
      wrap.appendChild(label);

      const input = document.createElement("input");
      input.type = String(f.type || "text");
      input.name = String(f.name || "field");
      if (f.placeholder) input.placeholder = String(f.placeholder);
      if (f.value != null) input.value = String(f.value);
      if (f.required) input.required = true;

      wrap.appendChild(input);
      bodyEl.appendChild(wrap);
      controls.push({ config: f, el: input });
    });

    const close = (result) => {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
      cancelBtn.removeEventListener("click", onCancel);
      okBtn.removeEventListener("click", onOk);
      modal.removeEventListener("click", onBackdrop);
      document.removeEventListener("keydown", onKeyDown);
      resolve(result);
    };

    const onCancel = () => close(null);

    const onOk = () => {
      const values = {};
      for (const item of controls) {
        const value = String(item.el.value || "").trim();
        if (item.config.required && !value) {
          item.el.focus();
          return;
        }
        values[item.config.name] = value;
      }
      close({ values });
    };

    const onBackdrop = (ev) => {
      if (ev.target === modal) onCancel();
    };

    const onKeyDown = (ev) => {
      if (ev.key === "Escape") onCancel();
      if (ev.key === "Enter") {
        ev.preventDefault();
        onOk();
      }
    };

    cancelBtn.addEventListener("click", onCancel);
    okBtn.addEventListener("click", onOk);
    modal.addEventListener("click", onBackdrop);
    document.addEventListener("keydown", onKeyDown);

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    if (controls[0] && controls[0].el) setTimeout(() => controls[0].el.focus(), 0);
  });
}

async function clearAllFields() {
  if (!requireAuth()) return;

  const confirmRes = await themedModalForm({
    title: "Clear All Fields",
    message: "This will permanently remove all saved fields, seasons, and yields for your account.",
    okText: "Clear All",
    cancelText: "Cancel",
    fields: [],
  });
  if (!confirmRes) return;

  const result = await api("/api/fields/clear-all", "POST", {});
  const deleted = Number(result && result.deleted_fields != null ? result.deleted_fields : 0);

  clearFieldWorkspace("All fields cleared. Draw or import a new field.");
  await loadFields();
  if (el.fieldSelect) el.fieldSelect.value = "";

  logActivity("Cleared " + deleted + " field(s).");
  addRecentProject("Clear all fields", deleted + " field(s) removed");
}

async function addSeasonPrompt() {
  if (!requireAuth()) return;
  if (!state.currentFieldId) {
    alert("Select a field first.");
    return;
  }

  const defaultSowing = new Date().toISOString().slice(0, 10);
  const autoSeason = normalizeSeasonName("", defaultSowing) || suggestSeasonName(new Date(defaultSowing + "T00:00:00"));

  const res = await themedModalForm({
    title: "Add Season",
    message: "Enter season details for the selected field.",
    okText: "Save Season",
    cancelText: "Cancel",
    fields: [
      { name: "sowing_date", label: "Sowing date", type: "date", value: defaultSowing, required: true },
      { name: "season_name", label: "Season", type: "text", value: autoSeason, required: true },
      { name: "crop", label: "Crop", type: "text", value: "Corn (Maize)", required: true },
      { name: "cultivar", label: "Cultivar", type: "text", value: "SC 419", required: false }
    ],
  });
  if (!res) return;

  const sowing_date = String(res.values.sowing_date || "").trim();
  if (!sowing_date) return;

  const season_input = String(res.values.season_name || "").trim();
  const crop = String(res.values.crop || "").trim() || "Corn (Maize)";
  const cultivar = String(res.values.cultivar || "").trim() || "SC 419";
  const season_name = normalizeSeasonName(season_input, sowing_date) || autoSeason;

  await api("/api/fields/" + state.currentFieldId + "/seasons/add", "POST", { season_name, crop, cultivar, sowing_date });
  logActivity("Added season " + season_name + ".");
  addRecentProject("Season: " + season_name, crop + " | sowing " + (sowing_date || "-"));
  await loadSeasons(state.currentFieldId);
  await loadTimeseries();
}
const CROP_MATURITY_DAYS = {
  "Corn (Maize)": 135,
  Wheat: 125,
  Soybean: 115,
  Cotton: 165,
  Sorghum: 120,
  Sunflower: 110,
  Rice: 145,
};

function activateTab(tabName) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
  document.querySelectorAll(".panel-content").forEach((p) => p.classList.remove("active"));
  const tabBtn = document.querySelector(`.tab[data-tab="${tabName}"]`);
  const panel = document.getElementById(`panel-${tabName}`);
  if (tabBtn) tabBtn.classList.add("active");
  if (panel) panel.classList.add("active");
}

function setPlannerEnabled(enabled) {
  const inputs = [
    el.plannerCrop,
    el.plannerVariety,
    el.plannerPlantDate,
    el.plannerSeasonName,
    el.plannerEstimateBtn,
    el.plannerSaveSeasonBtn,
  ];
  inputs.forEach((x) => {
    if (x) x.disabled = !enabled;
  });

  if (el.plannerFieldStatus) {
    const fieldLabel = enabled ? (el.fieldName?.textContent || "selected") : "none";
    el.plannerFieldStatus.textContent = enabled
      ? `Selected field: ${fieldLabel}. You can now enter crop details.`
      : "Selected field: none. Please select a field first.";
  }
}

function estimateMaturityDays(crop, varietyRaw) {
  const base = CROP_MATURITY_DAYS[crop] ?? 130;
  const variety = String(varietyRaw || "").toLowerCase();
  let adj = 0;
  if (/early|short/.test(variety)) adj -= 12;
  if (/late|long/.test(variety)) adj += 12;
  if (/medium/.test(variety)) adj += 0;
  if (/sc\s*419/.test(variety)) adj -= 5;
  if (/sc\s*659/.test(variety)) adj += 8;
  return Math.max(75, base + adj);
}

function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

function fmtDate(d) {
  return d.toISOString().slice(0, 10);
}

function seasonTypeFromDate(plantDate) {
  const month = plantDate.getMonth() + 1;
  return month >= 4 && month <= 9 ? "Winter" : "Summer";
}

function seasonYearRangeShort(plantDate) {
  const year = plantDate.getFullYear();
  const yyStart = String(year % 100).padStart(2, "0");
  const yyEnd = String((year + 1) % 100).padStart(2, "0");
  return `${yyStart}/${yyEnd}`;
}

function seasonNameFromDate(plantDate) {
  return `${seasonYearRangeShort(plantDate)} ${seasonTypeFromDate(plantDate)}`;
}

function seasonNameFromSowingDateStr(sowingDate) {
  const dt = new Date(`${String(sowingDate || "").trim()}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return "";
  return seasonNameFromDate(dt);
}

function normalizeSeasonName(seasonNameRaw, sowingDate) {
  const fromDate = seasonNameFromSowingDateStr(sowingDate);
  if (fromDate) return fromDate;

  const raw = String(seasonNameRaw || "").trim();
  if (!raw) return "";

  const match = raw.match(/(\d{2,4})\s*[\/-]\s*(\d{2,4})(?:\s*(summer|winter))?/i);
  if (!match) return raw;

  let startYear = Number(match[1]);
  if (!Number.isFinite(startYear)) return raw;
  if (startYear < 100) startYear += 2000;

  const yyStart = String(startYear % 100).padStart(2, "0");
  const yyEnd = String((startYear + 1) % 100).padStart(2, "0");
  const seasonType = (match[3] || "").trim();
  return seasonType
    ? `${yyStart}/${yyEnd} ${seasonType.charAt(0).toUpperCase()}${seasonType.slice(1).toLowerCase()}`
    : `${yyStart}/${yyEnd}`;
}

function seasonSortKey(season) {
  const fromDate = seasonNameFromSowingDateStr(season?.sowing_date || "");
  if (fromDate) {
    const dt = new Date(`${String(season.sowing_date).trim()}T00:00:00`);
    const typeOrder = seasonTypeFromDate(dt) === "Winter" ? 1 : 0;
    return dt.getFullYear() * 10 + typeOrder;
  }

  const norm = normalizeSeasonName(season?.season_name || "", "");
  const match = norm.match(/(\d{2})\/(\d{2})(?:\s*(Summer|Winter))?/i);
  if (!match) return Number(season?.id || 0);
  const year = 2000 + Number(match[1]);
  const typeOrder = /winter/i.test(match[3] || "") ? 1 : 0;
  return year * 10 + typeOrder;
}

function suggestSeasonName(plantDate) {
  return seasonNameFromDate(plantDate);
}

function estimateHarvestPlan() {
  if (!state.currentFieldId) {
    alert("Select a field first, then enter crop information.");
    return null;
  }
  const crop = el.plannerCrop?.value;
  const variety = el.plannerVariety?.value || "-";
  const plantDateStr = el.plannerPlantDate?.value;
  if (!crop || !plantDateStr) {
    alert("Select crop and planting date.");
    return null;
  }
  const plantDate = new Date(`${plantDateStr}T00:00:00`);
  if (Number.isNaN(plantDate.getTime())) {
    alert("Invalid planting date.");
    return null;
  }

  const maturityDays = estimateMaturityDays(crop, variety);
  const harvestDate = addDays(plantDate, maturityDays);
  const harvestStart = addDays(harvestDate, -7);
  const harvestEnd = addDays(harvestDate, 7);

  if (el.plannerHarvestDate) el.plannerHarvestDate.textContent = `Expected harvest date: ${fmtDate(harvestDate)}`;
  if (el.plannerHarvestWindow) el.plannerHarvestWindow.textContent = `Harvest window: ${fmtDate(harvestStart)} to ${fmtDate(harvestEnd)}`;
  if (el.plannerMaturityDays) el.plannerMaturityDays.textContent = `Estimated maturity: ${maturityDays} days after planting`;
  if (el.plannerModelNote) el.plannerModelNote.textContent = "Model note: estimate uses crop baseline maturity + variety timing adjustment.";

  if (el.plannerSeasonName && !el.plannerSeasonName.value.trim()) {
    el.plannerSeasonName.value = suggestSeasonName(plantDate);
  }

  state.harvestPlan = {
    crop,
    variety,
    sowing_date: plantDateStr,
    harvest_date: fmtDate(harvestDate),
    maturity_days: maturityDays,
  };

  logActivity(`Harvest forecast created for ${crop} (${fmtDate(harvestDate)}).`);
  return state.harvestPlan;
}

async function savePlannerSeason() {
  if (!requireAuth()) return;
  if (!state.currentFieldId) {
    alert("Select a field first.");
    return;
  }
  const plan = state.harvestPlan || estimateHarvestPlan();
  if (!plan) return;

  const seasonInput = (el.plannerSeasonName?.value || "").trim() || suggestSeasonName(new Date(`${plan.sowing_date}T00:00:00`));
  const season_name = normalizeSeasonName(seasonInput, plan.sowing_date) || seasonInput;
  await api(`/api/fields/${state.currentFieldId}/seasons/add`, "POST", {
    season_name,
    crop: plan.crop,
    cultivar: plan.variety || "-",
    sowing_date: plan.sowing_date,
  });

  logActivity(`Saved season ${season_name} (${plan.crop}) from Harvest Planner.`);
  addRecentProject(`Season: ${season_name}`, `${plan.crop} | sowing ${plan.sowing_date}`);
  await loadSeasons(state.currentFieldId);
  await loadTimeseries();
}

async function saveSeasonDetailsFromForm() {
  if (!requireAuth()) return;
  if (!state.currentFieldId) {
    alert("Select a field first.");
    return;
  }

  const seasonInput = (el.seasonNameInput?.value || "").trim();
  const crop = (el.cropInput?.value || "").trim();
  const cultivar = (el.cultivarInput?.value || "").trim();
  const sowing_date = (el.sowingDateInput?.value || "").trim();
  const season_name = normalizeSeasonName(seasonInput, sowing_date) || seasonInput;

  if (!crop || !sowing_date || !season_name) {
    alert("Please enter Crop and Sowing date.");
    return;
  }

  if (el.seasonNameInput) el.seasonNameInput.value = season_name;

  await api(`/api/fields/${state.currentFieldId}/seasons/add`, "POST", {
    season_name,
    crop,
    cultivar: cultivar || "-",
    sowing_date,
  });

  if (el.seasonSaveStatus) el.seasonSaveStatus.textContent = `Saved: ${season_name} (${crop}${cultivar ? `, ${cultivar}` : ""})`;
  logActivity(`Season details saved by user: ${season_name}, ${crop}, ${cultivar || "-"}, ${sowing_date}.`);
  addRecentProject(`Season: ${season_name}`, `${crop} | sowing ${sowing_date}`);

  await loadSeasons(state.currentFieldId);
  const match = state.seasons.find((s) => s.season_name === season_name);
  if (match) {
    state.currentSeasonId = match.id;
    el.seasonSelect.value = String(match.id);
    updateSeasonInfo(match);
  }
  await loadTimeseries();
}

function circleToPolygonGeometry(centerLat, centerLon, radiusMeters, segments = 72) {
  const R = 6371000;
  const lat1 = (centerLat * Math.PI) / 180;
  const lon1 = (centerLon * Math.PI) / 180;
  const d = Math.max(0, Number(radiusMeters) || 0) / R;
  const ring = [];

  const steps = Math.max(24, Number(segments) || 72);
  for (let i = 0; i <= steps; i++) {
    const bearing = (2 * Math.PI * i) / steps;
    const sinLat1 = Math.sin(lat1);
    const cosLat1 = Math.cos(lat1);
    const sinD = Math.sin(d);
    const cosD = Math.cos(d);

    const lat2 = Math.asin(sinLat1 * cosD + cosLat1 * sinD * Math.cos(bearing));
    const lon2 = lon1 + Math.atan2(
      Math.sin(bearing) * sinD * cosLat1,
      cosD - sinLat1 * Math.sin(lat2)
    );

    ring.push([(lon2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }

  return { type: "Polygon", coordinates: [ring] };
}
function initDraw() {
  const drawnItems = new L.FeatureGroup();
  map.addLayer(drawnItems);

  const drawControl = new L.Control.Draw({
    edit: { featureGroup: drawnItems },
    draw: {
      polygon: true,
      polyline: false,
      rectangle: true,
      circle: true,
      marker: false,
      circlemarker: false,
    },
  });

  let drawEnabled = false;
  document.getElementById("drawFieldBtn").addEventListener("click", () => {
    if (!requireAuth()) return;
    drawEnabled = !drawEnabled;
    if (drawEnabled) {
      map.addControl(drawControl);
      logActivity("Draw mode enabled. Draw polygon, rectangle, or circle on map.");
    } else {
      map.removeControl(drawControl);
      logActivity("Draw mode disabled.");
    }
  });

  map.on(L.Draw.Event.CREATED, async (event) => {
    if (!requireAuth()) return;

    // Keep all drawn shapes on map so user can digitize multiple fields in one session.
    drawnItems.addLayer(event.layer);
    if (event.layer?.setStyle) {
      event.layer.setStyle({ color: "#d9e6ff", fillColor: "#dfe9ff", fillOpacity: 0.08, weight: 2 });
    }

    let geo = event.layer.toGeoJSON().geometry;
    if (event.layer instanceof L.Circle) {
      const center = event.layer.getLatLng();
      const radiusM = Number(event.layer.getRadius() || 0);
      geo = circleToPolygonGeometry(center.lat, center.lng, radiusM);

      const areaHa = (Math.PI * radiusM * radiusM) / 10000;
      const perimeterM = 2 * Math.PI * radiusM;
      event.layer
        .bindPopup(`Area: ${areaHa.toFixed(2)} ha<br/>Perimeter: ${perimeterM.toFixed(0)} m<br/>Type: Circle (center pivot)`)
        .openPopup(center);
      logActivity(`Measured circular field: ${areaHa.toFixed(2)} ha, perimeter ${perimeterM.toFixed(0)} m.`);
    } else if (geo.type === "Polygon" && Array.isArray(geo.coordinates) && geo.coordinates[0]) {
      const ring = geo.coordinates[0];
      const areaHa = polygonAreaHaClient(ring);
      const perimeterM = polygonPerimeterMClient(ring);
      const center = event.layer.getBounds().getCenter();
      event.layer
        .bindPopup(`Area: ${areaHa.toFixed(2)} ha<br/>Perimeter: ${perimeterM.toFixed(0)} m`)
        .openPopup(center);
      logActivity(`Measured drawn field: ${areaHa.toFixed(2)} ha, perimeter ${perimeterM.toFixed(0)} m.`);
    }


    const suggestedFarm = suggestFarmNameForGeometry(geo) || "Farm 1";
    const nameRes = await themedModalForm({
      title: "Save Drawn Field",
      message: "Enter farm name and field name for this boundary.",
      okText: "Save Field",
      cancelText: "Cancel",
      fields: [
        { name: "farm_name", label: "Farm name / ID", type: "text", value: suggestedFarm, required: true },
        { name: "field_name", label: "Field name", type: "text", value: "Field 1", required: true },
      ],
    });
    if (!nameRes) {
      drawnItems.removeLayer(event.layer);
      logActivity("Drawn field save canceled.");
      return;
    }

    const farmName = String(nameRes.values.farm_name || suggestedFarm).trim() || suggestedFarm;
    const name = String(nameRes.values.field_name || "Drawn field").trim() || "Drawn field";

    try {
      const res = await api("/api/fields/create", "POST", { name, farm_name: farmName, geometry: geo });
      logActivity(`Created field '${res.field.name}' under farm '${farmName}' from drawing.`);
      addRecentProject(`Field: ${res.field.name}`, `Created from drawing | farm: ${farmName}`);
      await loadFields();
      await loadField(res.field.id);
    } catch (err) {
      drawnItems.removeLayer(event.layer);
      alert(err.message || "Unable to save field.");
      logActivity(`Failed to save drawn field: ${err.message || "unknown error"}.`);
    }
  });
}
function initUiButtons() {
  const backHomeBtn = document.getElementById("backHomeBtn");
  if (backHomeBtn) {
    backHomeBtn.addEventListener("click", () => {
      window.location.href = "./index.html";
    });
  }

  document.querySelectorAll(".ui-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.action || btn.textContent.trim();
      if (action === "Back") {
        window.location.href = "./index.html";
        return;
      }
      if (action === "Field status") {
        showFieldStatus();
        return;
      }
      if (action === "Land use planning" || action === "VRA maps") {
        showLandUsePlanning();
        return;
      }
      if (action === "Precipitation") {
        showWeatherReport("precipitation").catch((err) => alert(err.message));
        return;
      }
      if (action === "Temperature") {
        showWeatherReport("temperature").catch((err) => alert(err.message));
        return;
      }
      if (action === "Open tasks") {
        showRecentProjects();
        return;
      }
      if (action === "Upload layers") {
        document.getElementById("importShpBtn")?.click();
        return;
      }
      logActivity(`Clicked: ${action}`);
    });
  });

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      document.querySelectorAll(".panel-content").forEach((p) => p.classList.remove("active"));
      document.getElementById(`panel-${tab.dataset.tab}`).classList.add("active");
    });
  });
}

function initMapControls() {
  document.getElementById("zoomIn").addEventListener("click", () => map.zoomIn());
  document.getElementById("zoomOut").addEventListener("click", () => map.zoomOut());
  document.getElementById("fitField").addEventListener("click", () => {
    if (state.fieldLayer) map.fitBounds(state.fieldLayer.getBounds().pad(0.7));
  });

  document.getElementById("toggleOverlay").addEventListener("click", () => {
    state.overlayVisible = !state.overlayVisible;
    state.overlayRects.forEach((x) => (state.overlayVisible ? x.addTo(map) : map.removeLayer(x)));
    if (state.overlayImageLayer) {
      if (state.overlayVisible) state.overlayImageLayer.addTo(map);
      else map.removeLayer(state.overlayImageLayer);
    }
    if (state.overlaySiblingImageLayers.length) {
      state.overlaySiblingImageLayers.forEach((layer) => {
        if (state.overlayVisible) layer.addTo(map);
        else map.removeLayer(layer);
      });
    }
  });

  map.on("mousemove", (e) => {
    const lat = Math.abs(e.latlng.lat).toFixed(4);
    const lon = Math.abs(e.latlng.lng).toFixed(4);
    const latDir = e.latlng.lat < 0 ? "S" : "N";
    const lonDir = e.latlng.lng < 0 ? "W" : "E";
    el.coordChip.textContent = `${lat} ${latDir} - ${lon} ${lonDir}`;
  });

  map.on("zoomend", () => {
    const row = latestSeriesRow();
    renderOverlayForSeriesRow(row || null).catch(() => {});
  });
}

function initActions() {
  el.loginBtn.addEventListener("click", () => handleLogin().catch((err) => alert(err.message)));
  el.signupBtn.addEventListener("click", () => handleSignup().catch((err) => alert(err.message)));
  el.logoutBtn.addEventListener("click", handleLogout);

  document.getElementById("importShpBtn").addEventListener("click", () => el.shpInput.click());
  document.getElementById("importCsvBtn").addEventListener("click", () => el.csvInput.click());
  document.getElementById("importExcelBtn").addEventListener("click", () => el.excelInput.click());
  const clearAllFieldsBtn = document.getElementById("clearAllFieldsBtn");
  if (clearAllFieldsBtn) clearAllFieldsBtn.addEventListener("click", () => clearAllFields().catch((err) => alert(err.message)));
  if (el.zoomToFieldBtn) {
    el.zoomToFieldBtn.addEventListener('click', () => {
      if (!state.fieldLayer) {
        alert('Select or draw a field first.');
        return;
      }
      map.fitBounds(state.fieldLayer.getBounds().pad(0.45));
      logActivity('Zoomed to selected field.');
    });
  }
  document.getElementById("addSeasonBtn").addEventListener("click", () => addSeasonPrompt().catch((err) => alert(err.message)));
  document.getElementById("cropPlannerBtn").addEventListener("click", () => {
    if (!state.currentFieldId) {
      alert("Select a field first, then open Crop Planner.");
      return;
    }
    activateTab("planner");
  });
  document.getElementById("predictBtn").addEventListener("click", () => runPrediction().catch((err) => alert(err.message)));
  if (el.yieldSyncBtn) el.yieldSyncBtn.addEventListener("click", () => syncYieldReferenceFacts().catch((err) => alert(err.message)));
  if (el.yieldUploadBtn) el.yieldUploadBtn.addEventListener("click", () => uploadStakeholderYield().catch((err) => alert(err.message)));
  if (el.yieldExportBtn) el.yieldExportBtn.addEventListener("click", () => exportYieldTrainingCsv().catch((err) => alert(err.message)));
  if (el.saveSeasonDetailsBtn) el.saveSeasonDetailsBtn.addEventListener("click", () => saveSeasonDetailsFromForm().catch((err) => alert(err.message)));
  if (el.plannerEstimateBtn) el.plannerEstimateBtn.addEventListener("click", () => estimateHarvestPlan());
  if (el.plannerSaveSeasonBtn) el.plannerSaveSeasonBtn.addEventListener("click", () => savePlannerSeason().catch((err) => alert(err.message)));
  if (el.downloadChartBtn) el.downloadChartBtn.addEventListener('click', downloadTrendChartPng);
  if (el.downloadIndexBtn) el.downloadIndexBtn.addEventListener('click', () => downloadCurrentIndexPngSet().catch((err) => alert(err.message)));

  el.shpInput.addEventListener("change", async () => {
    if (el.shpInput.files[0]) await handleShpImport(el.shpInput.files[0]);
    el.shpInput.value = "";
  });

  el.csvInput.addEventListener("change", async () => {
    if (el.csvInput.files[0]) await handleCsvImport(el.csvInput.files[0]);
    el.csvInput.value = "";
  });

  el.excelInput.addEventListener("change", async () => {
    if (el.excelInput.files[0]) await handleExcelImport(el.excelInput.files[0]);
    el.excelInput.value = "";
  });

  el.fieldSelect.addEventListener("change", async () => {
    if (el.fieldSelect.value) await loadField(el.fieldSelect.value);
  });

  el.seasonSelect.addEventListener("change", async () => {
    state.currentSeasonId = Number(el.seasonSelect.value || 0);
    updateSeasonInfo(state.seasons.find((s) => s.id === state.currentSeasonId));
    await loadTimeseries();
  });

  const stepDate = (delta) => {
    const buttons = [...el.timeline.querySelectorAll("button")];
    if (!buttons.length) return;
    const current = buttons.findIndex((b) => b.classList.contains("active"));
    const idx = (current + delta + buttons.length) % buttons.length;
    buttons[idx].click();
  };

  document.getElementById("prevDate").addEventListener("click", () => stepDate(-1));
  document.getElementById("nextDate").addEventListener("click", () => stepDate(1));
  document.getElementById("nextImage").addEventListener("click", () => stepDate(1));
  document.getElementById("nextImageInline").addEventListener("click", () => stepDate(1));
  if (el.imageryDateApplyBtn) el.imageryDateApplyBtn.addEventListener("click", () => applyImageryDateSelection());
  if (el.imageryDateInput) el.imageryDateInput.addEventListener("change", () => applyImageryDateSelection());
  el.indexLayer.addEventListener("change", () => loadTimeseries().catch((err) => alert(err.message)));
  el.satSource.addEventListener("change", () => loadTimeseries().catch((err) => alert(err.message)));
  if (el.overlayMode) {
    el.overlayMode.addEventListener("change", () => {
      updateMapLegend(el.overlayMode.value);
      const buttons = [...el.timeline.querySelectorAll("button")];
      const active = buttons.findIndex((b) => b.classList.contains("active"));
      const idx = active >= 0 ? active : (state.currentSeries.length ? state.currentSeries.length - 1 : -1);
      if (idx >= 0) setActiveDate(idx);
    });
  }
}

async function loadAfterAuth() {
  await loadFields();
  if (state.fields.length) {
    await loadField(state.fields[0].id);
    el.fieldSelect.value = String(state.fields[0].id);
    await runPrediction();
  } else {
    el.riskInfo.textContent = "No saved fields yet. Use Draw Field to digitize and save a field.";
    setPlannerEnabled(false);
  }
}

async function bootstrap() {
  initUiButtons();
  initMapControls();
  initDraw();
  initActions();
  initLegendToggle();
  setAuthUi();
  loadRecentProjects();
  updateMapLegend(el.overlayMode?.value || "NDVI");
  if (el.plannerPlantDate && !el.plannerPlantDate.value) {
    el.plannerPlantDate.value = new Date().toISOString().slice(0, 10);
  }
  setPlannerEnabled(!!state.currentFieldId);
  syncImageryDateControl(-1);

  const provider = await api("/api/providers/status");
  state.providerStatus = provider;
  logActivity(`Provider: ${provider.enabled ? "external" : "local fallback"}`);

  const restored = await restoreSession();
  if (restored) {
    await loadAfterAuth();
  } else {
    window.location.href = "./login.html";
  }
}

bootstrap().catch((err) => {
  el.riskInfo.textContent = `Startup error: ${err.message}`;
  logActivity(`Startup error: ${err.message}`);
});




















function initLegendToggle() {
  if (!el.mapLegend || !el.legendToggle) return;
  el.legendToggle.addEventListener("click", () => {
    const collapsed = el.mapLegend.classList.toggle("collapsed");
    el.legendToggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
    if (el.legendChevron) el.legendChevron.textContent = collapsed ? ">" : "v";
  });
}

function legendScaleGradient(mode) {
  if (mode === "SOIL_MOISTURE") {
    return "linear-gradient(90deg, #d9f0ff 0%, #a6d9f2 20%, #73c0e3 40%, #3ea7d4 60%, #1f87b2 80%, #0e6388 100%)";
  }
  if (mode === "UNDERGROUND_WATER") {
    return "linear-gradient(90deg, #f1f8d8 0%, #cde7a3 20%, #9dd07c 40%, #69b05a 60%, #3f8f43 80%, #1f6f2d 100%)";
  }
  if (mode === "SAVI") {
    return "linear-gradient(90deg, #6f4216 0%, #b45a29 20%, #dfb64a 40%, #a7cf56 60%, #56b046 80%, #1f7d34 100%)";
  }
  return "linear-gradient(90deg, #800000 0%, #d73027 25%, #fdae61 50%, #fee08b 65%, #a6d96a 80%, #1a9850 92%, #006837 100%)";
}

function updateMapLegend(overlayMode) {
  if (!el.legendTitle || !el.legendLabels || !el.legendSwatches) return;
  const mode = (overlayMode || "NDVI").toUpperCase();
  const presets = {
    NDVI: {
      title: "NDVI Legend",
      min: "-1.00",
      max: "1.00",
      items: [
        { color: "#800000", label: "-1.00 to -0.20: Water / non-vegetated" },
        { color: "#d73027", label: "-0.20 to 0.00: Water edge / bare surface" },
        { color: "#fdae61", label: "0.00 to 0.20: Very sparse vegetation" },
        { color: "#fee08b", label: "0.20 to 0.40: Low to moderate cover" },
        { color: "#a6d96a", label: "0.40 to 0.60: Developing canopy" },
        { color: "#1a9850", label: "0.60 to 0.80: Healthy vegetation" },
        { color: "#006837", label: "0.80 to 1.00: Dense vigorous canopy" },
      ],
    },
    SAVI: {
      title: "SAVI Legend",
      min: "-1.00",
      max: "1.00",
      items: [
        { color: "#6f4216", label: "0.00-0.12: Bare soil influence is high" },
        { color: "#b45a29", label: "0.12-0.24: Very low canopy cover" },
        { color: "#dfb64a", label: "0.24-0.38: Sparse vegetation" },
        { color: "#a7cf56", label: "0.38-0.52: Early crop development" },
        { color: "#79bd4e", label: "0.52-0.66: Moderate canopy cover" },
        { color: "#56b046", label: "0.66-0.82: Healthy canopy" },
        { color: "#1f7d34", label: "0.82-1.00: Dense vigorous canopy" },
      ],
    },
    SOIL_MOISTURE: {
      title: "Soil Moisture (NDWI) Legend",
      min: "0%",
      max: "100%",
      items: [
        { color: "#d9f0ff", label: "0-15%: Very dry" },
        { color: "#a6d9f2", label: "15-30%: Dry" },
        { color: "#73c0e3", label: "30-45%: Moderate" },
        { color: "#3ea7d4", label: "45-60%: Moist" },
        { color: "#1f87b2", label: "60-75%: Wet" },
        { color: "#0e6388", label: "75-100%: Saturated" },
        { color: "#0e6388", label: "Higher values indicate stronger moisture retention" },
      ],
    },
    UNDERGROUND_WATER: {
      title: "Underground Water Potential",
      min: "0%",
      max: "100%",
      items: [
        { color: "#f1f8d8", label: "0-15%: Very low potential" },
        { color: "#cde7a3", label: "15-30%: Low" },
        { color: "#9dd07c", label: "30-45%: Emerging" },
        { color: "#69b05a", label: "45-60%: Moderate" },
        { color: "#3f8f43", label: "60-75%: Good" },
        { color: "#1f6f2d", label: "75-100%: High potential" },
        { color: "#1f6f2d", label: "Combine with field scouting before interventions" },
      ],
    },
  };
  const selected = presets[mode] || presets.NDVI;
  el.legendTitle.textContent = selected.title;
  if (el.legendMin) el.legendMin.textContent = selected.min;
  if (el.legendMax) el.legendMax.textContent = selected.max;
  if (el.legendScaleBar) el.legendScaleBar.style.background = legendScaleGradient(mode);
  selected.items.forEach((item, i) => {
    if (el.legendSwatches[i]) el.legendSwatches[i].style.backgroundColor = item.color;
    if (el.legendLabels[i]) el.legendLabels[i].textContent = item.label;
  });
}






function buildLandUsePlanReport(report, areaHa) {
  const ndvi = Number(report.ndvi ?? 0);
  const moisture = Number(report.moisture ?? 0);
  const underground = Number(report.underground ?? 0);
  const growth = Number(report.growth ?? 0);

  let intensivePct = Math.round((ndvi * 60) + (moisture * 0.45) + (Math.max(growth, 0) * 1200));
  intensivePct = Math.max(20, Math.min(70, intensivePct));

  let moistureMgmtPct = Math.round(12 + Math.max(0, 34 - moisture) * 1.3 + Math.max(0, 40 - underground) * 0.7);
  moistureMgmtPct = Math.max(10, Math.min(45, moistureMgmtPct));

  let rehabPct = Math.round(10 + Math.max(0, 0.58 - ndvi) * 70 + Math.max(0, 28 - moisture) * 0.55);
  rehabPct = Math.max(8, Math.min(38, rehabPct));

  let infraPct = 100 - intensivePct - moistureMgmtPct - rehabPct;
  if (infraPct < 5) {
    intensivePct -= (5 - infraPct);
    infraPct = 5;
  }
  if (infraPct > 20) {
    intensivePct += (infraPct - 20);
    infraPct = 20;
  }

  const toHa = (pct) => {
    if (!Number.isFinite(areaHa) || areaHa <= 0) return "-";
    return (areaHa * (pct / 100)).toFixed(2);
  };

  const actions = [];
  if (moisture < 25) actions.push("Prioritize irrigation scheduling and water-saving methods on moisture-stressed blocks.");
  if (underground < 30) actions.push("Install or expand infiltration trenches/rip lines to improve underground recharge.");
  if (ndvi < 0.35) actions.push("Allocate low-vigor areas to soil restoration (cover crops + organic matter + balanced fertilization).");
  if (growth < -0.004) actions.push("Investigate declining crop growth zones for pests, nutrient deficiency, or drainage issues.");
  if (ndvi >= 0.60 && moisture >= 32) actions.push("Use high-vigor zones for intensive/high-value production this season.");
  actions.push("Keep 5-10% of field area for access lanes, drainage, and operational buffers.");

  const summary = `Recommended split for current field conditions: ${intensivePct}% intensive production, ${moistureMgmtPct}% moisture management, ${rehabPct}% soil restoration, ${infraPct}% infrastructure/buffer.`;

  return {
    summary,
    allocations: [
      { label: "Intensive production zone", pct: intensivePct, ha: toHa(intensivePct) },
      { label: "Moisture management zone", pct: moistureMgmtPct, ha: toHa(moistureMgmtPct) },
      { label: "Soil restoration zone", pct: rehabPct, ha: toHa(rehabPct) },
      { label: "Infrastructure / buffer", pct: infraPct, ha: toHa(infraPct) },
    ],
    actions,
  };
}

function showLandUsePlanning() {
  if (!requireAuth()) return;
  if (!state.currentFieldId || !state.currentField) {
    alert("Select a field first.");
    return;
  }

  const report = buildFieldStatusReport();
  if (report.ndvi == null || report.moisture == null || report.underground == null || report.growth == null) {
    alert("Load field timeseries first to generate land use planning.");
    return;
  }

  const area = state.currentField.area_ha != null ? Number(state.currentField.area_ha) : NaN;
  const plan = buildLandUsePlanReport(report, area);

  if (el.statusFieldName) el.statusFieldName.textContent = `Field: ${state.currentField.name || "-"}`;
  if (el.statusFieldMeta) {
    const areaLabel = fieldAreaDisplayLabel(state.currentField);
    el.statusFieldMeta.textContent = `Area / Source: ${areaLabel} / ${state.currentField.source || "-"}`;
  }
  if (el.statusNdvi) el.statusNdvi.textContent = `NDVI: ${Number(report.ndvi).toFixed(3)} (${classifyNdvi(Number(report.ndvi))})`;
  if (el.statusMoisture) el.statusMoisture.textContent = `Soil moisture: ${Number(report.moisture).toFixed(1)}%`;
  if (el.statusUnderground) el.statusUnderground.textContent = `Underground moisture: ${Number(report.underground).toFixed(1)}%`;
  if (el.statusGrowth) el.statusGrowth.textContent = `Growth rate: ${report.growthLabel || Number(report.growth).toFixed(4)}`;
  if (el.statusSummary) el.statusSummary.textContent = `Land use planning: ${plan.summary}`;

  if (el.statusWarnings) {
    el.statusWarnings.innerHTML = "";
    plan.allocations.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = `${item.label}: ${item.pct}% (approx. ${item.ha} ha)`;
      el.statusWarnings.appendChild(li);
    });
    plan.actions.forEach((action) => {
      const li = document.createElement("li");
      li.textContent = `Action: ${action}`;
      el.statusWarnings.appendChild(li);
    });
  }

  if (el.riskInfo) el.riskInfo.textContent = `Land use plan ready for ${state.currentField.name}.`;
  activateTab("status");
  logActivity(`Viewed land use planning for ${state.currentField.name}.`);
}

function parseIsoDate(value) {
  const d = new Date(`${value || ""}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function monthKeyFromDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function monthLabelFromKey(key) {
  const parts = String(key || "").split("-");
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return String(key || "");
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${names[m - 1]} ${y}`;
}

function ndwiFromRow(row) {
  const raw = Number(row?.ndwi);
  if (Number.isFinite(raw)) {
    if (raw >= 0 && raw <= 1) return raw;
    if (raw >= -1 && raw <= 1) return clamp01((raw + 1) / 2);
  }
  const moistureNorm = clamp01(Number(row?.moisture ?? 0) / 100);
  const ndviNorm = clamp01(Number(row?.ndvi ?? 0));
  return clamp01((moistureNorm * 0.7) + (ndviNorm * 0.3));
}

function monthlyChartSeriesFromSowingDate(series) {
  const rows = Array.isArray(series) ? series : [];
  if (!rows.length) return [];

  const sorted = rows
    .map((row) => ({ ...row, _dateObj: parseIsoDate(row.date) }))
    .filter((row) => row._dateObj)
    .sort((a, b) => a._dateObj.getTime() - b._dateObj.getTime());

  if (!sorted.length) return [];

  const season = state.seasons.find((s) => Number(s.id) === Number(state.currentSeasonId)) || null;
  const sowingDateObj = parseIsoDate(season?.sowing_date || el.sowingDateInput?.value || "");
  const filtered = sowingDateObj ? sorted.filter((row) => row._dateObj.getTime() >= sowingDateObj.getTime()) : sorted;
  const sourceRows = filtered.length ? filtered : sorted;

  const buckets = new Map();
  sourceRows.forEach((row) => {
    const key = monthKeyFromDate(row._dateObj);
    const bucket = buckets.get(key) || { key, count: 0, ndviSum: 0, ndwiSum: 0, undergroundSum: 0 };
    bucket.count += 1;
    bucket.ndviSum += Number(row.ndvi ?? 0);
    bucket.ndwiSum += ndwiFromRow(row);
    bucket.undergroundSum += Number(row.underground_moisture ?? 0);
    buckets.set(key, bucket);
  });

  return [...buckets.keys()].sort().map((key) => {
    const b = buckets.get(key);
    const c = Math.max(1, Number(b.count || 1));
    return {
      label: monthLabelFromKey(key),
      ndvi: Number((b.ndviSum / c).toFixed(3)),
      ndwi: Number((b.ndwiSum / c).toFixed(3)),
      underground: Number((b.undergroundSum / c).toFixed(2)),
    };
  });
}

function renderMonthlyChart(series) {
  const ctx = document.getElementById("trendChart")?.getContext("2d");
  if (!ctx) return;

  const monthly = monthlyChartSeriesFromSowingDate(series);
  if (state.chart) state.chart.destroy();

  state.chart = new Chart(ctx, {
    type: "line",
    data: {
      labels: monthly.map((x) => x.label),
      datasets: [
        {
          label: "NDVI",
          data: monthly.map((x) => x.ndvi),
          borderColor: "#2e7d32",
          backgroundColor: "rgba(46,125,50,0.16)",
          fill: true,
          tension: 0.35,
          borderWidth: 2,
          pointRadius: 3,
          yAxisID: "y",
        },
        {
          label: "NDWI",
          data: monthly.map((x) => x.ndwi),
          borderColor: "#1565c0",
          backgroundColor: "rgba(21,101,192,0.10)",
          fill: false,
          tension: 0.32,
          borderWidth: 2,
          pointRadius: 3,
          yAxisID: "y",
        },
        {
          label: "Underground water (%)",
          data: monthly.map((x) => x.underground),
          borderColor: "#ef6c00",
          backgroundColor: "rgba(239,108,0,0.12)",
          fill: false,
          tension: 0.3,
          borderWidth: 2,
          pointRadius: 3,
          yAxisID: "y1",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          min: 0,
          max: 1,
          ticks: { color: "#355943" },
          grid: { color: "rgba(36,96,53,0.12)" },
        },
        y1: {
          position: "right",
          min: 0,
          max: 100,
          ticks: { color: "#845124" },
          grid: { drawOnChartArea: false },
        },
        x: {
          ticks: { color: "#355943" },
          grid: { color: "rgba(36,96,53,0.08)" },
        },
      },
      plugins: {
        legend: { labels: { color: "#244b31" } },
      },
    },
  });
}

function downloadTrendChartPng() {
  const canvas = document.getElementById("trendChart");
  if (!canvas || !state.chart) {
    alert("Load chart data first.");
    return;
  }

  const slug = (value) => String(value || "item")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "item";

  const season = state.seasons.find((s) => Number(s.id) === Number(state.currentSeasonId));
  const fieldPart = slug(state.currentField?.name || "field");
  const seasonPart = slug(season?.season_name || "season");
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `${fieldPart}_${seasonPart}_ndvi_trend_${stamp}.png`;

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = filename;
  link.click();

  logActivity(`Downloaded chart PNG: ${filename}`);
}

function slugFilePart(value) {
  return String(value || "item")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "item";
}

function computeRingsBounds(rings) {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  rings.forEach((ring) => {
    (ring || []).forEach((pt) => {
      const lon = Number(pt?.[0]);
      const lat = Number(pt?.[1]);
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    });
  });

  if (!Number.isFinite(minLon) || !Number.isFinite(maxLon) || !Number.isFinite(minLat) || !Number.isFinite(maxLat)) {
    return null;
  }
  return { minLon, maxLon, minLat, maxLat };
}

function worldFileTextForPng(bounds, width, height) {
  const spanLon = Math.max(1e-12, bounds.maxLon - bounds.minLon);
  const spanLat = Math.max(1e-12, bounds.maxLat - bounds.minLat);
  const xSize = spanLon / width;
  const ySize = -(spanLat / height);
  const xCenter = bounds.minLon + xSize / 2;
  const yCenter = bounds.maxLat + ySize / 2;
  return [
    xSize.toFixed(12),
    "0.000000000000",
    "0.000000000000",
    ySize.toFixed(12),
    xCenter.toFixed(12),
    yCenter.toFixed(12),
  ].join("\n");
}

function downloadTextFile(filename, text, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function downloadCanvasAsPng(canvas, filename) {
  return new Promise((resolve) => {
    if (!canvas?.toBlob) {
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = filename;
      a.click();
      resolve();
      return;
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = filename;
        a.click();
        resolve();
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      resolve();
    }, "image/png");
  });
}

function renderIndexCanvasForExport(overlayMode, row, rings, bounds) {
  const spanLon = Math.max(1e-9, bounds.maxLon - bounds.minLon);
  const spanLat = Math.max(1e-9, bounds.maxLat - bounds.minLat);
  const aspect = spanLon / spanLat;

  let width;
  let height;
  if (aspect >= 1) {
    width = 1600;
    height = Math.max(700, Math.round(width / aspect));
  } else {
    height = 1600;
    width = Math.max(700, Math.round(height * aspect));
  }

  const cols = Math.max(140, Math.min(420, Math.round(width / 4)));
  const rows = Math.max(140, Math.min(420, Math.round(height / 4)));
  const dLon = spanLon / cols;
  const dLat = spanLat / rows;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);

  const baseValue = overlayBaseValue(row, overlayMode);
  const pxW = Math.max(1, Math.ceil(width / cols) + 1);
  const pxH = Math.max(1, Math.ceil(height / rows) + 1);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lon = bounds.minLon + c * dLon + dLon / 2;
      const lat = bounds.minLat + r * dLat + dLat / 2;
      const inside = rings.some((ring) => pointInPolygon([lon, lat], ring));
      if (!inside) continue;

      const sx = cols > 1 ? c / (cols - 1) : 0;
      const sy = rows > 1 ? r / (rows - 1) : 0;
      const wave1 = Math.sin((sx * 2.4 + sy * 1.8 + baseValue * 3.0) * Math.PI) * 0.032;
      const wave2 = Math.cos((sx * 4.0 - sy * 2.9) * Math.PI) * 0.016;
      const radial = (Math.sqrt((sx - 0.5) ** 2 + (sy - 0.5) ** 2) - 0.35) * -0.024;
      const val = clamp01(baseValue + wave1 + wave2 + radial);

      const x = Math.round(((lon - bounds.minLon) / spanLon) * width);
      const y = Math.round(((bounds.maxLat - lat) / spanLat) * height);
      ctx.fillStyle = indexColor(overlayMode, val);
      ctx.fillRect(x, y, pxW, pxH);
    }
  }

  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  rings.forEach((ring) => {
    if (!Array.isArray(ring) || !ring.length) return;
    ctx.beginPath();
    ring.forEach((pt, idx) => {
      const lon = Number(pt[0]);
      const lat = Number(pt[1]);
      const x = ((lon - bounds.minLon) / spanLon) * width;
      const y = ((bounds.maxLat - lat) / spanLat) * height;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  });

  return canvas;
}

async function downloadCurrentIndexPngSet() {
  if (!requireAuth()) return;
  if (!state.currentFieldId || !state.currentField) {
    alert("Select a field first.");
    return;
  }

  const row = latestSeriesRow();
  if (!row) {
    alert("Load timeseries first so index image can be generated.");
    return;
  }

  let geometry = state.currentField?.boundary_geojson || null;
  if (!geometry && state.fieldLayer) {
    try {
      geometry = state.fieldLayer.toGeoJSON()?.features?.[0]?.geometry || null;
    } catch {
      geometry = null;
    }
  }
  if (!geometry) {
    alert("Field geometry not available.");
    return;
  }

  const rings = getOverlayRings(geometry);
  if (!rings.length) {
    alert("No polygon ring found for field export.");
    return;
  }

  const bounds = computeRingsBounds(rings);
  if (!bounds) {
    alert("Invalid field boundary for export.");
    return;
  }

  const mode = (el.overlayMode?.value || "NDVI").toUpperCase();
  const modeSlug = mode === "SOIL_MOISTURE" ? "soil-moisture" : mode === "UNDERGROUND_WATER" ? "underground-water" : mode === "SAVI" ? "savi" : "ndvi";
  const fieldSlug = slugFilePart(state.currentField?.name || "field");
  const dateSlug = slugFilePart(row.date || row.label || new Date().toISOString().slice(0, 10));
  const baseName = `${fieldSlug}_${modeSlug}_${dateSlug}`;

  const canvas = renderIndexCanvasForExport(mode, row, rings, bounds);
  await downloadCanvasAsPng(canvas, `${baseName}.png`);

  const pgw = worldFileTextForPng(bounds, canvas.width, canvas.height);
  const prj = 'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]]';
  downloadTextFile(`${baseName}.pgw`, pgw);
  downloadTextFile(`${baseName}.prj`, prj);

  if (el.riskInfo) el.riskInfo.textContent = `Index export ready: ${mode} PNG + PGW + PRJ downloaded.`;
  logActivity(`Downloaded index export (${mode}) for ${state.currentField.name}: ${baseName}.png/.pgw/.prj`);
}







































