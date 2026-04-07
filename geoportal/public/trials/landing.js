const el = {
  openMonitoringBtn: document.getElementById("openMonitoringBtn"),
  openDatabaseBtn: document.getElementById("openDatabaseBtn"),
  monitoringUrlValue: document.getElementById("monitoringUrlValue"),
  databaseUrlValue: document.getElementById("databaseUrlValue"),
};

const DEFAULT_LINKS = {
  monitoringUrl: "/trials/monitoring/",
  databaseUrl: "/trials/geoportal/",
};

const urlParams = new URLSearchParams(window.location.search);
const runtimeConfig = window.ARDA_PORTAL_CONFIG || {};

const links = {
  monitoringUrl: urlParams.get("app") || runtimeConfig.monitoringUrl || DEFAULT_LINKS.monitoringUrl,
  databaseUrl: urlParams.get("db") || runtimeConfig.databaseUrl || DEFAULT_LINKS.databaseUrl,
};

function isPlaceholder(url) {
  return !url || /example\.com/i.test(url);
}

function openLink(url, label) {
  if (isPlaceholder(url)) {
    alert(`Set ${label} URL in landing.js or ARDA_PORTAL_CONFIG before deployment.`);
    return;
  }

  const isAbsoluteHttp = /^https?:\/\//i.test(url);
  if (isAbsoluteHttp) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }

  window.location.href = url;
}

function bind() {
  el.openMonitoringBtn.addEventListener("click", () => openLink(links.monitoringUrl, "Crop Monitoring"));
  el.openDatabaseBtn.addEventListener("click", () => openLink(links.databaseUrl, "Web Database"));
}

function render() {
  el.monitoringUrlValue.textContent = links.monitoringUrl;
  el.databaseUrlValue.textContent = links.databaseUrl;
}

bind();
render();
