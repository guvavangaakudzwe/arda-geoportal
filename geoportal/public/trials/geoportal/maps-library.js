const authToken = localStorage.getItem('geodb_token') || '';
if (!authToken) {
  window.location.href = './index.html';
}

const librarySearchEl = document.getElementById('librarySearch');
const libraryCategoryFilterEl = document.getElementById('libraryCategoryFilter');
const refreshLibraryBtn = document.getElementById('refreshLibraryBtn');
const libraryStatusEl = document.getElementById('libraryStatus');
const rdiMapsListEl = document.getElementById('rdiMapsList');
const harvestMapsListEl = document.getElementById('harvestMapsList');
const districtMapsListEl = document.getElementById('districtMapsList');
const landUseMapsListEl = document.getElementById('landUseMapsList');
const rdiCategoryPanelEl = document.getElementById('rdiCategoryPanel');
const soilCategoryPanelEl = document.getElementById('soilCategoryPanel');
const harvestCategoryPanelEl = document.getElementById('harvestCategoryPanel');
const districtCategoryPanelEl = document.getElementById('districtCategoryPanel');
const landUseCategoryPanelEl = document.getElementById('landUseCategoryPanel');

const CATEGORY_RDI = 'RURAL DEVELOPMENT INDUSTRIALIZATION MAPS';
const CATEGORY_SOIL = 'SOIL AND GIS MAPS';
const ALLOWED_MAP_CATEGORIES = new Set([CATEGORY_RDI, CATEGORY_SOIL]);

let allUploadedMaps = [];

const setStatus = (message, isError = false) => {
  libraryStatusEl.textContent = message;
  libraryStatusEl.style.color = isError ? '#b42318' : '#18303d';
};

const formatFileSize = (bytes) => {
  const size = Number(bytes || 0);
  if (!Number.isFinite(size) || size <= 0) return '0 B';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
};

const apiFetch = async (url, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${authToken}`,
    ...(options.headers || {}),
  };

  const resp = await fetch(url, { ...options, headers });
  const text = await resp.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text || 'Unexpected server response.' };
  }

  if (!resp.ok) {
    if (resp.status === 401) {
      localStorage.removeItem('geodb_token');
      window.location.href = './index.html';
    }
    const detail = data.error ? ` (${data.error})` : '';
    throw new Error((data.message || `Request failed with ${resp.status}`) + detail);
  }

  return data;
};

const classifyMapCategory = (item) => String(item.classification || '').trim().toUpperCase();

const classifySoilSubcategory = (item) => {
  const bag = [
    item.subClassification,
    item.relPath,
    item.title,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (bag.includes('harvest')) return 'harvest';
  if (bag.includes('district')) return 'district';
  if (bag.includes('land use') || bag.includes('landuse')) return 'landuse';
  return 'district';
};

const renderMapItems = (items, containerEl, emptyLabel) => {
  if (!items.length) {
    containerEl.innerHTML = `<div class="hint">${emptyLabel}</div>`;
    return;
  }

  containerEl.innerHTML = items
    .map((item) => {
      const classification = item.subClassification
        ? `${item.classification} / ${item.subClassification}`
        : item.classification;
      return `
        <div class="user-row">
          <div><strong>${item.title}</strong></div>
          <div class="user-meta">${classification} | ${item.fileExt || ''} | ${formatFileSize(item.fileSize)}</div>
          <div class="user-actions">
            <button class="secondary open-map-file" data-file-id="${item.id}" type="button">Open</button>
            <button class="secondary download-map-file" data-file-id="${item.id}" type="button">Download</button>
          </div>
        </div>
      `;
    })
    .join('');

  containerEl.querySelectorAll('.open-map-file').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.fileId);
      await openLibraryFile(id, false);
    });
  });

  containerEl.querySelectorAll('.download-map-file').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.fileId);
      await openLibraryFile(id, true);
    });
  });
};

const openLibraryFile = async (id, download = false) => {
  if (!Number.isInteger(id) || id <= 0) return;
  try {
    const resp = await fetch(`/api/library/file/${id}${download ? '?download=1' : ''}`, {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(text || `File request failed with ${resp.status}`);
    }

    const blob = await resp.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    if (download) {
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = `map_${id}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setStatus('Download started.');
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 2000);
      return;
    }

    window.open(blobUrl, '_blank', 'noopener,noreferrer');
    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
  } catch (error) {
    setStatus(`Open file failed: ${error.message}`, true);
  }
};

const applyLibraryFilters = () => {
  const search = librarySearchEl.value.trim().toLowerCase();
  const category = libraryCategoryFilterEl.value;

  const filtered = allUploadedMaps.filter((item) => {
    const bag = [item.title, item.classification, item.subClassification, item.relPath].filter(Boolean).join(' ').toLowerCase();
    return !search || bag.includes(search);
  });

  const rdiMaps = filtered.filter((item) => classifyMapCategory(item) === CATEGORY_RDI);
  const soilMaps = filtered.filter((item) => classifyMapCategory(item) === CATEGORY_SOIL);
  const harvestMaps = soilMaps.filter((item) => classifySoilSubcategory(item) === 'harvest');
  const districtMaps = soilMaps.filter((item) => classifySoilSubcategory(item) === 'district');
  const landUseMaps = soilMaps.filter((item) => classifySoilSubcategory(item) === 'landuse');

  renderMapItems(rdiMaps, rdiMapsListEl, 'No Rural Development Industrialization maps found.');
  renderMapItems(harvestMaps, harvestMapsListEl, 'No Harvest maps found.');
  renderMapItems(districtMaps, districtMapsListEl, 'No District maps found.');
  renderMapItems(landUseMaps, landUseMapsListEl, 'No Land Use maps found.');

  rdiCategoryPanelEl.open = category === 'all' || category === 'rdi';
  soilCategoryPanelEl.open = category === 'all' || category === 'soil';
  harvestCategoryPanelEl.open = category === 'all' || category === 'soil';
  districtCategoryPanelEl.open = category === 'all' || category === 'soil';
  landUseCategoryPanelEl.open = category === 'all' || category === 'soil';

  const totalShown = (category === 'rdi' ? rdiMaps.length : 0)
    + (category === 'soil' ? soilMaps.length : 0)
    + (category === 'all' ? rdiMaps.length + soilMaps.length : 0);

  setStatus(`Showing ${totalShown} uploaded map file(s).`);
};

const loadLibraryMaps = async () => {
  try {
    const data = await apiFetch('/api/library/items');
    allUploadedMaps = (Array.isArray(data.maps) ? data.maps : []).filter((item) =>
      ALLOWED_MAP_CATEGORIES.has(classifyMapCategory(item))
    );
    applyLibraryFilters();
  } catch (error) {
    allUploadedMaps = [];
    renderMapItems([], rdiMapsListEl, 'Failed to load maps.');
    renderMapItems([], harvestMapsListEl, 'Failed to load maps.');
    renderMapItems([], districtMapsListEl, 'Failed to load maps.');
    renderMapItems([], landUseMapsListEl, 'Failed to load maps.');
    setStatus(`Failed to load uploaded maps: ${error.message}`, true);
  }
};

librarySearchEl.addEventListener('input', applyLibraryFilters);
libraryCategoryFilterEl.addEventListener('change', applyLibraryFilters);
refreshLibraryBtn.addEventListener('click', loadLibraryMaps);

loadLibraryMaps();
