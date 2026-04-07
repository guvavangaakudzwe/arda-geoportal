const statusEl = document.getElementById('status');
const userInfoEl = document.getElementById('userInfo');
const logoutBtn = document.getElementById('logoutBtn');

const datasetEl = document.getElementById('dataset');
const nameColumnEl = document.getElementById('nameColumn');
const propertyColumnsEl = document.getElementById('propertyColumns');

const searchTextEl = document.getElementById('searchText');
const nameFilterEl = document.getElementById('nameFilter');
const nameFilterLabelEl = document.getElementById('nameFilterLabel');
const provinceFilterEl = document.getElementById('provinceFilter');
const districtFilterEl = document.getElementById('districtFilter');
const limitEl = document.getElementById('limit');
const basemapEl = document.getElementById('basemap');
const rasterSchemaEl = document.getElementById('rasterSchema');
const rasterTableEl = document.getElementById('rasterTable');
const rasterColumnEl = document.getElementById('rasterColumn');
const loadRasterMapsBtn = document.getElementById('loadRasterMapsBtn');
const mapCategoryEl = document.getElementById('mapCategory');
const mapSearchEl = document.getElementById('mapSearch');
const hideRasterMapBtn = document.getElementById('hideRasterMapBtn');
const rasterMapsListEl = document.getElementById('rasterMapsList');
const syncLibraryBtn = document.getElementById('syncLibraryBtn');
const uploadedMapsListEl = document.getElementById('uploadedMapsList');
const uploadedDocumentsListEl = document.getElementById('uploadedDocumentsList');
const showDocumentsBtn = document.getElementById('showDocumentsBtn');
const SEARCHABLE_MAP_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg']);
const ALLOWED_MAP_CATEGORIES = new Set([
  'RURAL DEVELOPMENT INDUSTRIALIZATION MAPS',
  'SOIL AND GIS MAPS',
]);

const strokeColorEl = document.getElementById('strokeColor');
const fillColorEl = document.getElementById('fillColor');
const strokeWidthEl = document.getElementById('strokeWidth');
const fillOpacityEl = document.getElementById('fillOpacity');
const pointRadiusEl = document.getElementById('pointRadius');
const pointFillOpacityEl = document.getElementById('pointFillOpacity');
const saveStyleBtn = document.getElementById('saveStyleBtn');
const stylePanelEl = document.getElementById('stylePanel');

const adminPanelEl = document.getElementById('adminPanel');
const newUserEmailEl = document.getElementById('newUserEmail');
const newUserPasswordEl = document.getElementById('newUserPassword');
const newUserRoleEl = document.getElementById('newUserRole');
const createUserBtn = document.getElementById('createUserBtn');
const refreshUsersBtn = document.getElementById('refreshUsersBtn');
const usersListEl = document.getElementById('usersList');
const dbProfileStatusEl = document.getElementById('dbProfileStatus');
const dbHostEl = document.getElementById('dbHost');
const dbPortEl = document.getElementById('dbPort');
const dbNameEl = document.getElementById('dbName');
const dbUserEl = document.getElementById('dbUser');
const dbPasswordEl = document.getElementById('dbPassword');
const dbSslEl = document.getElementById('dbSsl');
const dbSchemaEl = document.getElementById('dbSchema');
const dbDefaultTableEl = document.getElementById('dbDefaultTable');
const dbGeomColumnEl = document.getElementById('dbGeomColumn');
const dbIdColumnEl = document.getElementById('dbIdColumn');
const dbNameColumnEl = document.getElementById('dbNameColumn');
const dbPropertyColumnsEl = document.getElementById('dbPropertyColumns');
const testDbProfileBtn = document.getElementById('testDbProfileBtn');
const saveDbProfileBtn = document.getElementById('saveDbProfileBtn');
const geojsonSchemaEl = document.getElementById('geojsonSchema');
const geojsonTableNameEl = document.getElementById('geojsonTableName');
const geojsonFileEl = document.getElementById('geojsonFile');
const geojsonOverwriteEl = document.getElementById('geojsonOverwrite');
const geojsonMakeDefaultEl = document.getElementById('geojsonMakeDefault');
const uploadGeojsonBtn = document.getElementById('uploadGeojsonBtn');
const geojsonUploadStatusEl = document.getElementById('geojsonUploadStatus');
const csvSchemaEl = document.getElementById('csvSchema');
const csvTableNameEl = document.getElementById('csvTableName');
const csvFileEl = document.getElementById('csvFile');
const csvLatitudeColumnEl = document.getElementById('csvLatitudeColumn');
const csvLongitudeColumnEl = document.getElementById('csvLongitudeColumn');
const csvOverwriteEl = document.getElementById('csvOverwrite');
const csvMakeDefaultEl = document.getElementById('csvMakeDefault');
const uploadCsvBtn = document.getElementById('uploadCsvBtn');
const csvUploadStatusEl = document.getElementById('csvUploadStatus');
const shapeSchemaEl = document.getElementById('shapeSchema');
const shapeTableNameEl = document.getElementById('shapeTableName');
const shapeSridEl = document.getElementById('shapeSrid');
const shapeFilesEl = document.getElementById('shapeFiles');
const shapeOverwriteEl = document.getElementById('shapeOverwrite');
const shapeMakeDefaultEl = document.getElementById('shapeMakeDefault');
const uploadShapefileBtn = document.getElementById('uploadShapefileBtn');
const shapeUploadStatusEl = document.getElementById('shapeUploadStatus');
const rasterImportSchemaEl = document.getElementById('rasterImportSchema');
const rasterImportTableNameEl = document.getElementById('rasterImportTableName');
const rasterImportSridEl = document.getElementById('rasterImportSrid');
const rasterImportFilesEl = document.getElementById('rasterImportFiles');
const rasterImportOverwriteEl = document.getElementById('rasterImportOverwrite');
const uploadRasterBtn = document.getElementById('uploadRasterBtn');
const rasterUploadStatusEl = document.getElementById('rasterUploadStatus');
const dbAssetTitleEl = document.getElementById('dbAssetTitle');
const dbAssetLibraryKindEl = document.getElementById('dbAssetLibraryKind');
const dbAssetClassificationEl = document.getElementById('dbAssetClassification');
const dbAssetSubClassificationEl = document.getElementById('dbAssetSubClassification');
const dbAssetFilesEl = document.getElementById('dbAssetFiles');
const uploadDbAssetsBtn = document.getElementById('uploadDbAssetsBtn');
const dbAssetUploadStatusEl = document.getElementById('dbAssetUploadStatus');
const refreshDbAssetsBtn = document.getElementById('refreshDbAssetsBtn');
const dbAssetsListEl = document.getElementById('dbAssetsList');

const loadBtn = document.getElementById('loadBtn');
const loadAllSchemesBtn = document.getElementById('loadAllSchemesBtn');

const viewerParams = new URLSearchParams(window.location.search);
const incomingToken = viewerParams.get('token');
if (incomingToken) {
  localStorage.setItem('geodb_token', incomingToken);
  viewerParams.delete('token');
  const nextQuery = viewerParams.toString();
  const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash || ''}`;
  window.history.replaceState({}, '', nextUrl);
}

const map = L.map('map').setView([-17.83, 31.05], 6);

const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors',
});

const imageryLayer = L.tileLayer(
  'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  {
    maxZoom: 19,
    attribution: 'Tiles &copy; Esri',
  }
);

const hybridLabelLayer = L.tileLayer(
  'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
  {
    maxZoom: 19,
    attribution: 'Labels &copy; Esri',
  }
);

const sentinelLayer = L.tileLayer(
  'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/{z}/{y}/{x}.jpg',
  {
    maxZoom: 19,
    attribution: 'Sentinel-2 cloudless by EOX IT Services GmbH (contains modified Copernicus Sentinel data)',
  }
);

let activeBaseLayers = [];
let rasterLayer = null;

const normalizeIdentifier = (value) => String(value || '').trim().replace(/^"+|"+$/g, '');

const setBasemap = (mode) => {
  activeBaseLayers.forEach((layer) => map.removeLayer(layer));
  activeBaseLayers = [];

  if (mode === 'none') {
    return;
  }

  if (mode === 'osm') {
    osmLayer.addTo(map);
    activeBaseLayers = [osmLayer];
    return;
  }

  if (mode === 'imagery') {
    imageryLayer.addTo(map);
    activeBaseLayers = [imageryLayer];
    return;
  }

  if (mode === 'sentinel') {
    sentinelLayer.addTo(map);
    activeBaseLayers = [sentinelLayer];
    return;
  }

  imageryLayer.addTo(map);
  hybridLabelLayer.addTo(map);
  activeBaseLayers = [imageryLayer, hybridLabelLayer];
};

setBasemap('hybrid');

const getRasterSource = () => {
  let schema = normalizeIdentifier(rasterSchemaEl.value);
  let table = normalizeIdentifier(rasterTableEl.value);
  const rasterColumn = normalizeIdentifier(rasterColumnEl.value);

  // Accept table input like "arda.raster_images" for convenience.
  if (table.includes('.')) {
    const parts = table.split('.').map(normalizeIdentifier).filter(Boolean);
    if (parts.length === 2) {
      schema = parts[0];
      table = parts[1];
      rasterSchemaEl.value = schema;
      rasterTableEl.value = table;
    }
  }

  if (!schema || !table || !rasterColumn) {
    throw new Error('Provide raster schema, table, and column.');
  }

  return { schema, table, rasterColumn };
};

const clearRasterLayer = () => {
  if (rasterLayer) {
    map.removeLayer(rasterLayer);
    rasterLayer = null;
  }
};

const hideRasterMap = () => {
  if (!rasterLayer) {
    rasterMapsListEl.innerHTML = '';
    setStatus('Map search results cleared.');
    return;
  }
  clearRasterLayer();
  rasterMapsListEl.innerHTML = '';
  setStatus('Map display stopped.');
};

const renderRasterMapList = (maps) => {
  if (!maps.length) {
    rasterMapsListEl.innerHTML = '<div class="hint">No PDF/JPEG maps found.</div>';
    return;
  }

  rasterMapsListEl.innerHTML = maps
    .map((item) => {
      const label = item.title || 'Untitled Map';
      const safeLabel = String(label).replace(/"/g, '&quot;');
      const ext = String(item.fileExt || '').toLowerCase();
      const classification = item.subClassification
        ? `${item.classification} / ${item.subClassification}`
        : item.classification;
      return `
        <div class="user-row">
          <div><strong>${safeLabel}</strong></div>
          <div class="user-meta">${classification} | ${ext}</div>
          <div class="user-actions">
            <button class="secondary open-search-map" data-file-id="${item.id}" type="button">Open</button>
            <button class="secondary download-search-map" data-file-id="${item.id}" type="button">Download</button>
          </div>
        </div>
      `;
    })
    .join('');

  rasterMapsListEl.querySelectorAll('.open-search-map').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = String(btn.dataset.fileId || '');
      await openLibraryFile(id, false);
    });
  });

  rasterMapsListEl.querySelectorAll('.download-search-map').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = String(btn.dataset.fileId || '');
      await openLibraryFile(id, true);
    });
  });
};

const formatFileSize = (bytes) => {
  const size = Number(bytes || 0);
  if (!Number.isFinite(size) || size <= 0) return '0 B';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
};

const renderUploadedLibraryList = (items, containerEl, emptyLabel) => {
  if (!containerEl) return;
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
            <button class="secondary open-library-file" data-file-id="${item.id}" type="button">Open</button>
            <button class="secondary download-library-file" data-file-id="${item.id}" type="button">Download</button>
          </div>
        </div>
      `;
    })
    .join('');

  containerEl.querySelectorAll('.open-library-file').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = String(btn.dataset.fileId || '');
      await openLibraryFile(id, false);
    });
  });

  containerEl.querySelectorAll('.download-library-file').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = String(btn.dataset.fileId || '');
      await openLibraryFile(id, true);
    });
  });
};

const openLibraryFile = async (id, download = false) => {
  const fileId = String(id || '').trim();
  if (!fileId) return;
  try {
    const resp = await fetch(`/api/library/file/${encodeURIComponent(fileId)}${download ? '?download=1' : ''}`, {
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
      anchor.download = `file_${fileId.replace(/[^A-Za-z0-9._-]+/g, '_')}`;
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

const loadUploadedLibrary = async () => {
  try {
    const data = await apiFetch('/api/library/items');
    const maps = (data.maps || []).filter((item) => ALLOWED_MAP_CATEGORIES.has(String(item.classification || '')));
    const documents = data.documents || [];
    uploadedLibraryAllItems = [...maps, ...documents];
    renderUploadedLibraryList(maps, uploadedMapsListEl, 'No uploaded maps found.');
    renderUploadedLibraryList(documents, uploadedDocumentsListEl, 'No uploaded documents found.');
  } catch (error) {
    uploadedLibraryAllItems = [];
    if (uploadedMapsListEl) {
      uploadedMapsListEl.innerHTML = `<div class="hint">Failed to load uploaded maps: ${error.message}</div>`;
    }
    if (uploadedDocumentsListEl) {
      uploadedDocumentsListEl.innerHTML = `<div class="hint">Failed to load uploaded documents: ${error.message}</div>`;
    }
  }
};

const showDocumentsOnly = () => {
  const documents = uploadedLibraryAllItems.filter((item) => item.kind === 'document');
  renderUploadedLibraryList(documents, uploadedDocumentsListEl, 'No uploaded documents found.');
};

const loadRasterMaps = async () => {
  try {
    const data = await apiFetch('/api/library/items');
    const selectedCategory = String(mapCategoryEl?.value || '').trim();
    const maps = (Array.isArray(data.maps) ? data.maps : []).filter((item) =>
      ALLOWED_MAP_CATEGORIES.has(String(item.classification || ''))
    );
    const query = mapSearchEl.value.trim().toLowerCase();
    const filtered = maps.filter((item) => {
      const ext = String(item.fileExt || '').toLowerCase();
      if (!SEARCHABLE_MAP_EXTENSIONS.has(ext)) return false;
      if (selectedCategory && String(item.classification || '') !== selectedCategory) return false;
      if (!query) return true;
      const bag = [item.title, item.classification, item.subClassification, item.relPath]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return bag.includes(query);
    });
    renderRasterMapList(filtered);
    setStatus(`Loaded ${filtered.length} PDF/JPEG map(s) from uploaded maps.`);
  } catch (error) {
    setStatus(`Failed to load uploaded maps: ${error.message}`, true);
  }
};

const visualizeRasterMap = async (mapName) => {
  try {
    const source = getRasterSource();
    const params = new URLSearchParams({ ...source, mapName });
    const raster = await apiFetch(`/api/raster-overlay?${params.toString()}`);

    clearRasterLayer();
    if (activeLayer) {
      map.removeLayer(activeLayer);
      activeLayer = null;
    }

    basemapEl.value = 'none';
    setBasemap('none');

    rasterLayer = L.imageOverlay(raster.imageDataUrl, raster.bounds).addTo(map);
    map.fitBounds(rasterLayer.getBounds(), { padding: [20, 20] });
    setStatus(`Visualizing map: ${mapName || 'Unnamed'}`);
  } catch (error) {
    setStatus(`Raster setup failed: ${error.message}`, true);
  }
};

const downloadRasterMap = async (mapName) => {
  try {
    const source = getRasterSource();
    const params = new URLSearchParams({ ...source, mapName });
    const resp = await fetch(`/api/raster-download?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(text || `Download failed with ${resp.status}`);
    }

    const blob = await resp.blob();
    const safeName = (mapName || 'raster_map').replace(/[^A-Za-z0-9._-]+/g, '_');
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${safeName}.tif`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
    setStatus(`Download started: ${safeName}.tif`);
  } catch (error) {
    setStatus(`Raster download failed: ${error.message}`, true);
  }
};

let activeLayer;
const authToken = localStorage.getItem('geodb_token') || '';
let currentUser = null;
let uploadedLibraryAllItems = [];
let currentStyle = {
  strokeColor: '#15803d',
  fillColor: '#22c55e',
  strokeWidth: 2,
  fillOpacity: 0.3,
  pointRadius: 6,
  pointFillOpacity: 0.9,
};
let configDefaults = {
  schema: '',
  table: '',
  geomColumn: 'geom',
  idColumn: 'id',
  nameColumn: 'name',
  propertyColumns: '',
};
let detectedDatasets = [];
let selectedDataset = null;
let autoLoadTimer = null;
let filterSupport = {
  province: false,
  district: false,
};

const setInlineStatus = (element, message, isError = false) => {
  if (!element) return;
  element.textContent = message;
  element.style.color = isError ? '#b42318' : '#1f5137';
};

const setStatus = (message, isError = false) => {
  statusEl.textContent = message;
  statusEl.style.color = isError ? '#b42318' : '#18303d';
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
    data = { message: text || "Unexpected server response." };
  }

  if (!resp.ok) {
    if (resp.status === 401) {
      localStorage.removeItem('geodb_token');
      window.location.href = '/';
    }
    const detail = data.error ? ` (${data.error})` : '';
    throw new Error((data.message || `Request failed with ${resp.status}`) + detail);
  }

  return data;
};

const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => {
    const result = String(reader.result || '');
    const base64 = result.includes(',') ? result.split(',')[1] : result;
    resolve(base64);
  };
  reader.onerror = () => reject(new Error(`Failed to read ${file.name}.`));
  reader.readAsDataURL(file);
});

const filesToPayload = async (fileList) => Promise.all(
  Array.from(fileList || []).map(async (file) => ({
    name: file.name,
    type: file.type,
    size: file.size,
    base64: await fileToBase64(file),
  }))
);

const applyImportDefaults = async (result, fallbackTableName = '') => {
  if (result?.defaults) {
    configDefaults = {
      ...configDefaults,
      ...result.defaults,
    };
  }

  if (result?.importResult?.table || fallbackTableName) {
    dbDefaultTableEl.value = result.importResult?.table || fallbackTableName;
  }

  await loadConfig();
  await loadDatasets();
  await loadLocationFilters();
  triggerAutoLoad();
};

const syncDbAssetClassificationOptions = () => {
  if (!dbAssetLibraryKindEl || !dbAssetClassificationEl) return;
  const isMap = dbAssetLibraryKindEl.value === 'map';
  dbAssetClassificationEl.innerHTML = isMap
    ? `
      <option value="RURAL DEVELOPMENT INDUSTRIALIZATION MAPS">Rural Development Industrialization Maps</option>
      <option value="SOIL AND GIS MAPS">Soil and GIS Maps</option>
    `
    : `
      <option value="Landuse Reports">Landuse Reports</option>
      <option value="Uploaded Documents">Uploaded Documents</option>
    `;
};

const updateUserUi = () => {
  if (!currentUser) return;

  const canEditStyles = ['editor', 'admin'].includes(currentUser.role);
  const canSyncLibrary = ['editor', 'admin'].includes(currentUser.role);
  userInfoEl.textContent = `${currentUser.email} (${currentUser.role})`;
  saveStyleBtn.disabled = !canEditStyles;
  stylePanelEl.classList.toggle('hidden', !canEditStyles);
  syncLibraryBtn.classList.toggle('hidden', !canSyncLibrary);
  [
    strokeColorEl,
    fillColorEl,
    strokeWidthEl,
    fillOpacityEl,
    pointRadiusEl,
    pointFillOpacityEl,
  ].forEach((el) => {
    el.disabled = !canEditStyles;
  });

  if (currentUser.role === 'admin') {
    adminPanelEl.classList.remove('hidden');
  } else {
    adminPanelEl.classList.add('hidden');
  }
};

const applyDbProfile = (profile) => {
  if (!profile) return;
  const connection = profile.connection || {};
  const defaults = profile.defaults || {};

  dbHostEl.value = connection.host || '';
  dbPortEl.value = connection.port || 5432;
  dbNameEl.value = connection.database || '';
  dbUserEl.value = connection.user || '';
  dbPasswordEl.value = '';
  dbSslEl.value = String(Boolean(connection.ssl));
  dbSchemaEl.value = defaults.schema || '';
  dbDefaultTableEl.value = defaults.table || '';
  dbGeomColumnEl.value = defaults.geomColumn || 'geom';
  dbIdColumnEl.value = defaults.idColumn || 'id';
  dbNameColumnEl.value = defaults.nameColumn || 'name';
  dbPropertyColumnsEl.value = defaults.propertyColumns || '';
  geojsonSchemaEl.value = defaults.schema || '';
  csvSchemaEl.value = defaults.schema || '';
  shapeSchemaEl.value = defaults.schema || '';
  rasterImportSchemaEl.value = defaults.schema || '';
};

const readDbProfilePayload = () => ({
  connection: {
    host: dbHostEl.value.trim(),
    port: Number(dbPortEl.value || 5432),
    database: dbNameEl.value.trim(),
    user: dbUserEl.value.trim(),
    password: dbPasswordEl.value,
    ssl: dbSslEl.value === 'true',
  },
  defaults: {
    schema: dbSchemaEl.value.trim(),
    table: dbDefaultTableEl.value.trim(),
    geomColumn: dbGeomColumnEl.value.trim(),
    idColumn: dbIdColumnEl.value.trim(),
    nameColumn: dbNameColumnEl.value.trim(),
    propertyColumns: dbPropertyColumnsEl.value.trim(),
    locationSchema: dbSchemaEl.value.trim(),
  },
});

const loadDbProfile = async () => {
  try {
    const data = await apiFetch('/api/admin/db-profile');
    applyDbProfile(data.profile);
    const active = data.activeDatabase || {};
    setInlineStatus(
      dbProfileStatusEl,
      `Active database: ${active.name || 'unknown'} on ${active.host || 'unknown host'}.`
    );
  } catch (error) {
    setInlineStatus(dbProfileStatusEl, `Failed to load DB profile: ${error.message}`, true);
  }
};

const testDbProfile = async () => {
  try {
    setInlineStatus(dbProfileStatusEl, 'Testing database connection...');
    const result = await apiFetch('/api/admin/db-profile/test', {
      method: 'POST',
      body: JSON.stringify(readDbProfilePayload()),
    });
    const info = result.result || {};
    setInlineStatus(
      dbProfileStatusEl,
      `Connected to ${info.name || 'database'} as ${info.user || 'user'} with ${info.datasetCount || 0} dataset(s).`
    );
  } catch (error) {
    setInlineStatus(dbProfileStatusEl, error.message, true);
  }
};

const saveDbProfile = async () => {
  try {
    setInlineStatus(dbProfileStatusEl, 'Saving database profile...');
    const result = await apiFetch('/api/admin/db-profile', {
      method: 'PUT',
      body: JSON.stringify(readDbProfilePayload()),
    });
    applyDbProfile(result.profile);
    configDefaults = {
      ...configDefaults,
      ...(result.defaults || {}),
    };
    nameColumnEl.value = configDefaults.nameColumn || 'name';
    propertyColumnsEl.value = configDefaults.propertyColumns || '';
    await loadConfig();
    await loadDatasets();
    await loadLocationFilters();
    triggerAutoLoad();
    setInlineStatus(dbProfileStatusEl, result.message || 'Database profile saved.');
    setStatus(result.message || 'Database profile saved.');
  } catch (error) {
    setInlineStatus(dbProfileStatusEl, error.message, true);
    setStatus(`Save DB profile failed: ${error.message}`, true);
  }
};

const uploadGeoJson = async () => {
  const file = geojsonFileEl.files?.[0];
  const schema = geojsonSchemaEl.value.trim() || dbSchemaEl.value.trim() || 'arda';
  const tableName = geojsonTableNameEl.value.trim();

  if (!tableName) {
    setInlineStatus(geojsonUploadStatusEl, 'Provide a table name for the uploaded dataset.', true);
    return;
  }
  if (!file) {
    setInlineStatus(geojsonUploadStatusEl, 'Choose a GeoJSON file to upload.', true);
    return;
  }

  try {
    setInlineStatus(geojsonUploadStatusEl, `Reading ${file.name}...`);
    const geojson = await file.text();
    setInlineStatus(geojsonUploadStatusEl, 'Uploading GeoJSON to PostGIS...');
    const result = await apiFetch('/api/admin/import-geojson', {
      method: 'POST',
      body: JSON.stringify({
        schema,
        tableName,
        geojson,
        overwrite: geojsonOverwriteEl.checked,
        makeDefault: geojsonMakeDefaultEl.checked,
      }),
    });

    geojsonFileEl.value = '';
    if (geojsonMakeDefaultEl.checked) {
      dbDefaultTableEl.value = result.importResult?.table || tableName;
      configDefaults = {
        ...configDefaults,
        ...(result.defaults || {}),
      };
    }

    await loadConfig();
    await loadDatasets();
    await loadLocationFilters();
    triggerAutoLoad();
    setInlineStatus(geojsonUploadStatusEl, result.message || 'GeoJSON import complete.');
    setStatus(result.message || 'GeoJSON import complete.');
  } catch (error) {
    setInlineStatus(geojsonUploadStatusEl, error.message, true);
    setStatus(`GeoJSON upload failed: ${error.message}`, true);
  }
};

const uploadCsv = async () => {
  const file = csvFileEl.files?.[0];
  const schema = csvSchemaEl.value.trim() || dbSchemaEl.value.trim() || 'arda';
  const tableName = csvTableNameEl.value.trim();

  if (!tableName) {
    setInlineStatus(csvUploadStatusEl, 'Provide a table name for the uploaded CSV.', true);
    return;
  }
  if (!file) {
    setInlineStatus(csvUploadStatusEl, 'Choose a CSV file to upload.', true);
    return;
  }

  try {
    setInlineStatus(csvUploadStatusEl, `Reading ${file.name}...`);
    const csvText = await file.text();
    setInlineStatus(csvUploadStatusEl, 'Uploading CSV to PostgreSQL...');
    const result = await apiFetch('/api/admin/import-csv', {
      method: 'POST',
      body: JSON.stringify({
        schema,
        tableName,
        csvText,
        overwrite: csvOverwriteEl.checked,
        makeDefault: csvMakeDefaultEl.checked,
        latitudeColumn: csvLatitudeColumnEl.value.trim(),
        longitudeColumn: csvLongitudeColumnEl.value.trim(),
      }),
    });

    csvFileEl.value = '';
    if (csvMakeDefaultEl.checked && result.importResult?.hasGeometry) {
      await applyImportDefaults(result, tableName);
    } else {
      await loadDatasets();
    }
    setInlineStatus(csvUploadStatusEl, result.message || 'CSV import complete.');
    setStatus(result.message || 'CSV import complete.');
  } catch (error) {
    setInlineStatus(csvUploadStatusEl, error.message, true);
    setStatus(`CSV upload failed: ${error.message}`, true);
  }
};

const uploadShapefile = async () => {
  const files = shapeFilesEl.files;
  const schema = shapeSchemaEl.value.trim() || dbSchemaEl.value.trim() || 'arda';
  const tableName = shapeTableNameEl.value.trim();

  if (!tableName) {
    setInlineStatus(shapeUploadStatusEl, 'Provide a table name for the shapefile import.', true);
    return;
  }
  if (!files?.length) {
    setInlineStatus(shapeUploadStatusEl, 'Choose the shapefile parts to upload.', true);
    return;
  }

  try {
    setInlineStatus(shapeUploadStatusEl, 'Preparing shapefile upload...');
    const payloadFiles = await filesToPayload(files);
    setInlineStatus(shapeUploadStatusEl, 'Importing shapefile into PostGIS...');
    const result = await apiFetch('/api/admin/import-shapefile', {
      method: 'POST',
      body: JSON.stringify({
        schema,
        tableName,
        files: payloadFiles,
        overwrite: shapeOverwriteEl.checked,
        makeDefault: shapeMakeDefaultEl.checked,
        srid: Number(shapeSridEl.value || 0),
      }),
    });

    shapeFilesEl.value = '';
    if (shapeMakeDefaultEl.checked) {
      await applyImportDefaults(result, tableName);
    } else {
      await loadDatasets();
    }
    setInlineStatus(shapeUploadStatusEl, result.message || 'Shapefile import complete.');
    setStatus(result.message || 'Shapefile import complete.');
  } catch (error) {
    setInlineStatus(shapeUploadStatusEl, error.message, true);
    setStatus(`Shapefile upload failed: ${error.message}`, true);
  }
};

const uploadRaster = async () => {
  const files = rasterImportFilesEl.files;
  const schema = rasterImportSchemaEl.value.trim() || dbSchemaEl.value.trim() || 'arda';
  const tableName = rasterImportTableNameEl.value.trim();

  if (!tableName) {
    setInlineStatus(rasterUploadStatusEl, 'Provide a raster table name.', true);
    return;
  }
  if (!files?.length) {
    setInlineStatus(rasterUploadStatusEl, 'Choose one or more GeoTIFF files to import.', true);
    return;
  }

  try {
    setInlineStatus(rasterUploadStatusEl, 'Preparing GeoTIFF upload...');
    const payloadFiles = await filesToPayload(files);
    setInlineStatus(rasterUploadStatusEl, 'Importing GeoTIFF into PostGIS raster...');
    const result = await apiFetch('/api/admin/import-raster', {
      method: 'POST',
      body: JSON.stringify({
        schema,
        tableName,
        files: payloadFiles,
        overwrite: rasterImportOverwriteEl.checked,
        srid: Number(rasterImportSridEl.value || 0),
      }),
    });

    rasterImportFilesEl.value = '';
    rasterSchemaEl.value = result.importResult?.schema || schema;
    rasterTableEl.value = result.importResult?.table || tableName;
    rasterColumnEl.value = result.importResult?.rasterColumn || 'rast';
    setInlineStatus(rasterUploadStatusEl, result.message || 'GeoTIFF import complete.');
    setStatus(result.message || 'GeoTIFF import complete.');
  } catch (error) {
    setInlineStatus(rasterUploadStatusEl, error.message, true);
    setStatus(`GeoTIFF upload failed: ${error.message}`, true);
  }
};

const renderDbAssets = (items) => {
  if (!dbAssetsListEl) return;
  if (!items.length) {
    dbAssetsListEl.innerHTML = '<div class="hint">No database-backed files uploaded yet.</div>';
    return;
  }

  dbAssetsListEl.innerHTML = items.map((item) => `
    <div class="user-row">
      <div><strong>${item.title}</strong></div>
      <div class="user-meta">${item.libraryKind || item.assetKind} | ${item.classification || 'Unclassified'} | ${item.originalFilename} | ${formatFileSize(item.byteSize)}</div>
      <div class="user-actions">
        <button class="secondary open-db-asset" data-asset-id="${item.id}" type="button">Open</button>
        <button class="secondary download-db-asset" data-asset-id="${item.id}" type="button">Download</button>
      </div>
    </div>
  `).join('');

  dbAssetsListEl.querySelectorAll('.open-db-asset').forEach((btn) => {
    btn.addEventListener('click', () => openDbAsset(Number(btn.dataset.assetId), false));
  });
  dbAssetsListEl.querySelectorAll('.download-db-asset').forEach((btn) => {
    btn.addEventListener('click', () => openDbAsset(Number(btn.dataset.assetId), true));
  });
};

const loadDbAssets = async () => {
  if (!currentUser || currentUser.role !== 'admin') return;
  try {
    const result = await apiFetch('/api/admin/db-assets');
    renderDbAssets(result.items || []);
  } catch (error) {
    if (dbAssetsListEl) {
      dbAssetsListEl.innerHTML = `<div class="hint">Failed to load database files: ${error.message}</div>`;
    }
  }
};

const openDbAsset = async (id, download = false) => {
  if (!Number.isInteger(id) || id <= 0) return;
  try {
    const resp = await fetch(`/api/admin/db-assets/${id}${download ? '?download=1' : ''}`, {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(text || `Database file request failed with ${resp.status}`);
    }

    const blob = await resp.blob();
    const url = window.URL.createObjectURL(blob);
    if (download) {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `db_asset_${id}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 2000);
      return;
    }

    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => window.URL.revokeObjectURL(url), 60000);
  } catch (error) {
    setStatus(`Open database file failed: ${error.message}`, true);
  }
};

const uploadDbAssets = async () => {
  const files = dbAssetFilesEl.files;
  if (!files?.length) {
    setInlineStatus(dbAssetUploadStatusEl, 'Choose one or more image/document files to store.', true);
    return;
  }

  try {
    setInlineStatus(dbAssetUploadStatusEl, 'Preparing files for PostgreSQL storage...');
    const payloadFiles = await filesToPayload(files);
    const result = await apiFetch('/api/admin/db-assets', {
      method: 'POST',
      body: JSON.stringify({
        title: dbAssetTitleEl.value.trim(),
        libraryKind: dbAssetLibraryKindEl.value,
        classification: dbAssetClassificationEl.value,
        subClassification: dbAssetSubClassificationEl.value.trim(),
        files: payloadFiles,
      }),
    });

    dbAssetFilesEl.value = '';
    dbAssetTitleEl.value = '';
    dbAssetSubClassificationEl.value = '';
    await loadDbAssets();
    await loadUploadedLibrary();
    setInlineStatus(dbAssetUploadStatusEl, result.message || 'Files stored in PostgreSQL.');
    setStatus(result.message || 'Files stored in PostgreSQL.');
  } catch (error) {
    setInlineStatus(dbAssetUploadStatusEl, error.message, true);
    setStatus(`Database file upload failed: ${error.message}`, true);
  }
};

const readStyleInputs = () => ({
  strokeColor: strokeColorEl.value,
  fillColor: fillColorEl.value,
  strokeWidth: Number(strokeWidthEl.value),
  fillOpacity: Number(fillOpacityEl.value),
  pointRadius: Number(pointRadiusEl.value),
  pointFillOpacity: Number(pointFillOpacityEl.value),
});

const applyStyleInputs = (style) => {
  if (!style) return;
  strokeColorEl.value = style.strokeColor || strokeColorEl.value;
  fillColorEl.value = style.fillColor || fillColorEl.value;
  strokeWidthEl.value = style.strokeWidth ?? strokeWidthEl.value;
  fillOpacityEl.value = style.fillOpacity ?? fillOpacityEl.value;
  pointRadiusEl.value = style.pointRadius ?? pointRadiusEl.value;
  pointFillOpacityEl.value = style.pointFillOpacity ?? pointFillOpacityEl.value;
  currentStyle = { ...currentStyle, ...style };
};

const getLayerStyle = () => ({
  color: currentStyle.strokeColor,
  weight: currentStyle.strokeWidth,
  fillColor: currentStyle.fillColor,
  fillOpacity: currentStyle.fillOpacity,
});

const createPointMarker = (_feature, latlng) =>
  L.circleMarker(latlng, {
    radius: currentStyle.pointRadius,
    color: '#15803d',
    weight: 1,
    fillColor: '#22c55e',
    fillOpacity: 0.95,
  });

const bindFeaturePopup = (feature, layer) => {
  const props = feature.properties || {};
  const schemeName = props.name || 'Unnamed scheme';
  const excluded = new Set(['name', 'geo', 'geom', 'fid', 'type', 'model']);
  const extraRows = Object.entries(props)
    .filter(([key]) => !excluded.has(String(key).toLowerCase()))
    .map(([key, value]) => `<div><strong>${key}:</strong> ${value ?? ''}</div>`)
    .join('');

  layer.bindPopup(`<div><strong>${schemeName}</strong></div>${extraRows}`);
};

const focusMapOnFilteredResult = () => {
  if (!activeLayer) return;
  const layers = activeLayer.getLayers();
  if (!layers.length) return;

  const selectedName = nameFilterEl.value.trim().toLowerCase();
  let targetLayer = null;
  if (selectedName) {
    targetLayer = layers.find((layer) => {
      const featureName = String(layer.feature?.properties?.name || '').trim().toLowerCase();
      return featureName === selectedName;
    }) || null;
  }
  if (!targetLayer) targetLayer = layers[0];

  if (typeof targetLayer.getLatLng === 'function') {
    map.flyTo(targetLayer.getLatLng(), Math.max(map.getZoom(), 12), { duration: 0.8 });
  } else if (typeof targetLayer.getBounds === 'function') {
    map.fitBounds(targetLayer.getBounds(), { padding: [30, 30] });
  } else if (typeof activeLayer.getBounds === 'function' && activeLayer.getLayers().length > 0) {
    map.fitBounds(activeLayer.getBounds(), { padding: [20, 20] });
  }

  if (typeof targetLayer.openPopup === 'function') {
    targetLayer.openPopup();
  }

  map.getContainer().scrollIntoView({ behavior: 'smooth', block: 'center' });
};

const ZIM_PROVINCES = [
  'Bulawayo',
  'Harare',
  'Manicaland',
  'Mashonaland Central',
  'Mashonaland East',
  'Mashonaland West',
  'Masvingo',
  'Matabeleland North',
  'Matabeleland South',
  'Midlands',
];

const ZIM_DISTRICTS_BY_PROVINCE = {
  Bulawayo: [],
  Harare: [],
  Manicaland: ['Buhera', 'Chimanimani', 'Chipinge', 'Makoni', 'Mutasa', 'Nyanga'],
  'Mashonaland Central': ['Bindura', 'Guruve', 'Mazowe', 'Mbire', 'Mount Darwin', 'Muzarabani', 'Rushinga', 'Shamva'],
  'Mashonaland East': ['Chikomba', 'Goromonzi', 'Hwedza', 'Mudzi', 'Murehwa', 'Mutoko', 'Seke', 'Uzumba-Maramba-Pfungwe'],
  'Mashonaland West': ['Hurungwe', 'Kariba', 'Makonde', 'Mhondoro-Ngezi', 'Sanyati', 'Zvimba'],
  Masvingo: ['Bikita', 'Chiredzi', 'Chivi', 'Gutu', 'Mwenezi', 'Zaka'],
  'Matabeleland North': ['Binga', 'Bubi', 'Hwange', 'Lupane', 'Nkayi', 'Tsholotsho', 'Umguza'],
  'Matabeleland South': ['Beitbridge', 'Bulilima', 'Gwanda', 'Insiza', 'Mangwe', 'Matobo', 'Umzingwane'],
  Midlands: ['Chirumhanzu', 'Gokwe North', 'Gokwe South', 'Mberengwa', 'Shurugwi', 'Zvishavane'],
};

const ZIM_DISTRICTS = Object.values(ZIM_DISTRICTS_BY_PROVINCE).flat();

const uniqueSorted = (values) =>
  Array.from(new Set((values || []).filter(Boolean).map((value) => String(value).trim()))).sort((a, b) =>
    a.localeCompare(b)
  );

const populateSelectOptions = (selectEl, values, placeholder, selectedValue = '') => {
  selectEl.innerHTML = '';
  const firstOption = document.createElement('option');
  firstOption.value = '';
  firstOption.textContent = placeholder;
  selectEl.appendChild(firstOption);

  values.forEach((value) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    selectEl.appendChild(option);
  });

  if (selectedValue && values.includes(selectedValue)) {
    selectEl.value = selectedValue;
  } else {
    selectEl.value = '';
  }
};

const datasetKey = (item) => `${item.schema_name}.${item.table_name}.${item.geom_column}`;

const setSelectedDataset = (value) => {
  selectedDataset = detectedDatasets.find((item) => datasetKey(item) === value) || null;
};

const getNameFilterLabels = () => {
  const tableName = String(selectedDataset?.table_name || '').toLowerCase();
  if (tableName.includes('estate')) {
    return { label: 'Estate Name', placeholder: 'All estates' };
  }
  if (tableName.includes('irrigation') && tableName.includes('scheme')) {
    return { label: 'Irrigation Scheme', placeholder: 'All schemes' };
  }
  return { label: 'Name', placeholder: 'All names' };
};

const refreshNameFilterUi = () => {
  const labels = getNameFilterLabels();
  if (nameFilterLabelEl) {
    nameFilterLabelEl.textContent = labels.label;
  }
  const firstOption = nameFilterEl.querySelector('option[value=""]');
  if (firstOption) {
    firstOption.textContent = labels.placeholder;
  }
};

const resolveVectorSource = () => {
  const schema = normalizeIdentifier(selectedDataset?.schema_name || configDefaults.schema);
  const table = normalizeIdentifier(selectedDataset?.table_name || configDefaults.table);
  const geomColumn = normalizeIdentifier(selectedDataset?.geom_column || configDefaults.geomColumn || 'geom');
  const idColumn = normalizeIdentifier(configDefaults.idColumn || 'id');
  const nameColumn = normalizeIdentifier(nameColumnEl.value || configDefaults.nameColumn || idColumn || 'name');

  if (!schema || !table || !geomColumn || !idColumn || !nameColumn) {
    throw new Error('Select a database before loading the layer.');
  }

  return { schema, table, geomColumn, idColumn, nameColumn };
};

const loadLocationFilters = async () => {
  const currentProvince = provinceFilterEl.value.trim();
  const currentDistrict = districtFilterEl.value.trim();
  const currentName = nameFilterEl.value.trim();
  const labels = getNameFilterLabels();
  const staticProvinces = uniqueSorted(ZIM_PROVINCES);
  const staticDistricts = currentProvince
    ? uniqueSorted(ZIM_DISTRICTS_BY_PROVINCE[currentProvince] || [])
    : uniqueSorted(ZIM_DISTRICTS);

  refreshNameFilterUi();
  populateSelectOptions(provinceFilterEl, staticProvinces, 'All provinces', currentProvince);
  populateSelectOptions(districtFilterEl, staticDistricts, 'All districts', currentDistrict);
  populateSelectOptions(nameFilterEl, [], labels.placeholder, currentName);
  filterSupport = { province: false, district: false };
  provinceFilterEl.disabled = false;
  districtFilterEl.disabled = false;

  let source;
  try {
    source = resolveVectorSource();
  } catch {
    return;
  }

  const params = new URLSearchParams({
    schema: source.schema,
    table: source.table,
    geomColumn: source.geomColumn,
    nameColumn: source.nameColumn,
  });
  if (currentProvince) params.set('province', currentProvince);
  if (currentDistrict) params.set('district', currentDistrict);

  try {
    const data = await apiFetch(`/api/filter-options?${params.toString()}`);
    const dbProvinces = Array.isArray(data.provinces) ? data.provinces : [];
    const dbDistricts = Array.isArray(data.districts) ? data.districts : [];
    const dbNames = Array.isArray(data.names) ? data.names : [];
    const mergedProvinces = uniqueSorted([...staticProvinces, ...dbProvinces]);
    const mergedDistricts = uniqueSorted([...staticDistricts, ...dbDistricts]);
    const mergedNames = uniqueSorted(dbNames);
    filterSupport = {
      province: Boolean(data.provinceColumn),
      district: Boolean(data.districtColumn),
    };

    populateSelectOptions(provinceFilterEl, mergedProvinces, 'All provinces', currentProvince);
    populateSelectOptions(districtFilterEl, mergedDistricts, 'All districts', currentDistrict);
    populateSelectOptions(nameFilterEl, mergedNames, labels.placeholder, currentName);
    provinceFilterEl.disabled = !filterSupport.province;
    districtFilterEl.disabled = !filterSupport.district;

    if (!filterSupport.province) provinceFilterEl.value = '';
    if (!filterSupport.district) districtFilterEl.value = '';
  } catch {
    // Keep static Zimbabwe options even if DB-specific options fail.
  }
};

const triggerAutoLoad = () => {
  if (autoLoadTimer) clearTimeout(autoLoadTimer);
  autoLoadTimer = setTimeout(() => {
    autoLoadTimer = null;
    loadFeatures();
  }, 250);
};

const loadConfig = async () => {
  const config = await apiFetch('/api/config');
  configDefaults = {
    ...configDefaults,
    ...(config.defaults || {}),
  };
  nameColumnEl.value = configDefaults.nameColumn || 'name';
  propertyColumnsEl.value = configDefaults.propertyColumns || '';
};

const loadDatasets = async () => {
  const datasets = await apiFetch('/api/datasets');
  detectedDatasets = Array.isArray(datasets) ? datasets : [];
  datasetEl.innerHTML = '<option value="">Select a database...</option>';

  detectedDatasets.forEach((item) => {
    const option = document.createElement('option');
    option.value = datasetKey(item);
    option.textContent = `${item.table_name} (${item.schema_name})`;
    datasetEl.appendChild(option);
  });

  const defaultMatch = detectedDatasets.find(
    (item) => item.schema_name === configDefaults.schema && item.table_name === configDefaults.table
  );
  if (defaultMatch) {
    const value = datasetKey(defaultMatch);
    datasetEl.value = value;
    setSelectedDataset(value);
  }

  setStatus(`Loaded ${detectedDatasets.length} datasets.`);
};

const loadFeatures = async () => {
  let source;
  try {
    source = resolveVectorSource();
  } catch (error) {
    setStatus(error.message, true);
    return;
  }

  setStatus('Loading features...');

  const params = new URLSearchParams({
    schema: source.schema,
    table: source.table,
    geomColumn: source.geomColumn,
    idColumn: source.idColumn,
    nameColumn: source.nameColumn,
    name: nameFilterEl.value.trim(),
    limit: limitEl.value,
  });
  if (filterSupport.province) params.set('province', provinceFilterEl.value.trim());
  if (filterSupport.district) params.set('district', districtFilterEl.value.trim());

  const propertyColumns = propertyColumnsEl.value.trim();
  if (propertyColumns) params.set('propertyColumns', propertyColumns);

  try {
    const data = await apiFetch(`/api/features?${params.toString()}`);

    if (data.metadata?.style) applyStyleInputs(data.metadata.style);

    if (activeLayer) map.removeLayer(activeLayer);

    activeLayer = L.geoJSON(data, {
      style: getLayerStyle,
      pointToLayer: createPointMarker,
      onEachFeature: bindFeaturePopup,
    }).addTo(map);

    if (activeLayer.getLayers().length > 0) {
      focusMapOnFilteredResult();
    }

    setStatus(`Loaded ${data.metadata.count} features from ${source.schema}.${source.table}.`);
  } catch (error) {
    setStatus(`Feature load failed: ${error.message}`, true);
  }
};

const saveStyle = async () => {
  let source;
  try {
    source = resolveVectorSource();
  } catch (error) {
    setStatus(error.message, true);
    return;
  }

  const style = readStyleInputs();

  try {
    const result = await apiFetch(`/api/styles/${source.schema}/${source.table}`, {
      method: 'PUT',
      body: JSON.stringify(style),
    });
    applyStyleInputs(result.style);
    setStatus(`Saved style for ${source.schema}.${source.table}.`);
  } catch (error) {
    setStatus(`Save style failed: ${error.message}`, true);
  }
};

const renderUsers = (users) => {
  if (!users.length) {
    usersListEl.innerHTML = '<div class="hint">No users found.</div>';
    return;
  }

  usersListEl.innerHTML = users
    .map(
      (user) => `
      <div class="user-row">
        <div><strong>${user.email}</strong></div>
        <div class="user-meta">${user.role} | ${user.active ? 'active' : 'inactive'}</div>
        <div class="user-actions">
          <select data-email="${user.email}" class="role-select">
            <option value="viewer" ${user.role === 'viewer' ? 'selected' : ''}>viewer</option>
            <option value="editor" ${user.role === 'editor' ? 'selected' : ''}>editor</option>
            <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>admin</option>
          </select>
          <button class="secondary toggle-user" data-email="${user.email}" data-active="${user.active}">
            ${user.active ? 'Deactivate' : 'Activate'}
          </button>
        </div>
      </div>
    `
    )
    .join('');

  document.querySelectorAll('.toggle-user').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const email = btn.dataset.email;
      const active = btn.dataset.active === 'true';
      const roleSelect = document.querySelector(`.role-select[data-email="${email}"]`);
      const role = roleSelect ? roleSelect.value : 'viewer';
      await updateUser(email, role, !active);
    });
  });
};

const refreshUsers = async () => {
  if (!currentUser || currentUser.role !== 'admin') return;

  try {
    const users = await apiFetch('/api/admin/users');
    renderUsers(users);
  } catch (error) {
    setStatus(`User list failed: ${error.message}`, true);
  }
};

const createUser = async () => {
  const email = newUserEmailEl.value.trim().toLowerCase();
  const password = newUserPasswordEl.value;
  const role = newUserRoleEl.value;

  if (!email.endsWith('@arda.co.zw')) {
    setStatus('User email must end with @arda.co.zw.', true);
    return;
  }

  if (password.length < 8) {
    setStatus('Temporary password must be at least 8 characters.', true);
    return;
  }

  try {
    await apiFetch('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ email, password, role }),
    });

    newUserEmailEl.value = '';
    newUserPasswordEl.value = '';
    setStatus(`Created user ${email}.`);
    await refreshUsers();
  } catch (error) {
    setStatus(`Create user failed: ${error.message}`, true);
  }
};

const updateUser = async (email, role, active) => {
  try {
    await apiFetch(`/api/admin/users/${encodeURIComponent(email)}`, {
      method: 'PATCH',
      body: JSON.stringify({ role, active }),
    });
    setStatus(`Updated ${email}.`);
    await refreshUsers();
  } catch (error) {
    setStatus(`Update user failed: ${error.message}`, true);
  }
};

const logout = () => {
  localStorage.removeItem('geodb_token');
  window.location.href = '/';
};

const initialize = async () => {
  if (!authToken) {
    window.location.href = '/';
    return;
  }

  try {
    const me = await apiFetch('/api/auth/me');
    currentUser = me.user;
    updateUserUi();

    if (currentUser.role === 'admin') {
      await loadDbProfile();
    }

    await loadConfig();
    await loadDatasets();
    await loadLocationFilters();
    await loadUploadedLibrary();
    await loadDbAssets();
    syncDbAssetClassificationOptions();
    triggerAutoLoad();

    if (currentUser.role === 'admin') {
      await refreshUsers();
    }

  } catch (error) {
    setStatus(`Initialization failed: ${error.message}`, true);
  }
};

datasetEl.addEventListener('change', async () => {
  setSelectedDataset(datasetEl.value);
  refreshNameFilterUi();
  searchTextEl.value = '';
  nameFilterEl.value = '';
  await loadLocationFilters();
  triggerAutoLoad();
});
provinceFilterEl.addEventListener('change', async () => {
  await loadLocationFilters();
  triggerAutoLoad();
});
districtFilterEl.addEventListener('change', async () => {
  await loadLocationFilters();
  triggerAutoLoad();
});
nameFilterEl.addEventListener('change', triggerAutoLoad);

logoutBtn.addEventListener('click', logout);
loadBtn.addEventListener('click', loadFeatures);
saveStyleBtn.addEventListener('click', saveStyle);
createUserBtn.addEventListener('click', createUser);
refreshUsersBtn.addEventListener('click', refreshUsers);
testDbProfileBtn?.addEventListener('click', testDbProfile);
saveDbProfileBtn?.addEventListener('click', saveDbProfile);
uploadGeojsonBtn?.addEventListener('click', uploadGeoJson);
uploadCsvBtn?.addEventListener('click', uploadCsv);
uploadShapefileBtn?.addEventListener('click', uploadShapefile);
uploadRasterBtn?.addEventListener('click', uploadRaster);
uploadDbAssetsBtn?.addEventListener('click', uploadDbAssets);
refreshDbAssetsBtn?.addEventListener('click', async () => {
  await loadDbAssets();
  await loadUploadedLibrary();
});
dbAssetLibraryKindEl?.addEventListener('change', syncDbAssetClassificationOptions);
basemapEl.addEventListener('change', () => setBasemap(basemapEl.value));
loadRasterMapsBtn.addEventListener('click', loadRasterMaps);
mapSearchEl.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    loadRasterMaps();
  }
});
mapCategoryEl.addEventListener('change', loadRasterMaps);
hideRasterMapBtn.addEventListener('click', hideRasterMap);
syncLibraryBtn.addEventListener('click', async () => {
  try {
    const result = await apiFetch('/api/library/sync', { method: 'POST' });
    await loadUploadedLibrary();
    await loadDbAssets();
    setStatus(`Library synced: ${result.maps || 0} maps, ${result.documents || 0} documents.`);
  } catch (error) {
    setStatus(`Library sync failed: ${error.message}`, true);
  }
});
showDocumentsBtn.addEventListener('click', async () => {
  await loadUploadedLibrary();
  showDocumentsOnly();
});
loadAllSchemesBtn.addEventListener('click', async () => {
  searchTextEl.value = '';
  provinceFilterEl.value = '';
  districtFilterEl.value = '';
  nameFilterEl.value = '';
  await loadLocationFilters();
  loadFeatures();
});

initialize();
