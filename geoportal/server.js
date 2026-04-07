const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const http = require('http');
const https = require('https');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const loadDotEnv = () => {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator <= 0) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
};

loadDotEnv();

const parseBoolean = (value, fallback = false) => {
  if (value === undefined) return fallback;
  return String(value).toLowerCase() === 'true';
};

const toInteger = (value, fallback) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const readOptionalTextFile = (filePath) => {
  const resolvedPath = String(filePath || '').trim();
  if (!resolvedPath) return null;
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Configured file does not exist: ${resolvedPath}`);
  }
  return fs.readFileSync(resolvedPath, 'utf8');
};

const buildDbSslConfig = (source = process.env) => {
  const sslMode = String(source.DB_SSL_MODE ?? source.sslMode ?? '').trim().toLowerCase();
  const sslRequested =
    parseBoolean(source.DB_SSL ?? source.ssl, false) ||
    Boolean(sslMode && sslMode !== 'disable') ||
    Boolean(
      source.DB_SSL_CA_FILE ?? source.sslCaFile ??
      source.DB_SSL_CERT_FILE ?? source.sslCertFile ??
      source.DB_SSL_KEY_FILE ?? source.sslKeyFile
    );

  if (!sslRequested) return false;

  const rejectUnauthorized = sslMode === 'no-verify'
    ? false
    : parseBoolean(
      source.DB_SSL_REJECT_UNAUTHORIZED ?? source.sslRejectUnauthorized,
      sslMode === 'verify-ca' || sslMode === 'verify-full'
    );

  const ssl = { rejectUnauthorized };
  const ca = readOptionalTextFile(source.DB_SSL_CA_FILE ?? source.sslCaFile);
  const cert = readOptionalTextFile(source.DB_SSL_CERT_FILE ?? source.sslCertFile);
  const key = readOptionalTextFile(source.DB_SSL_KEY_FILE ?? source.sslKeyFile);

  if (ca) ssl.ca = ca;
  if (cert) ssl.cert = cert;
  if (key) ssl.key = key;

  return ssl;
};

const buildDbConfig = (source = process.env) => {
  const ssl = buildDbSslConfig(source);
  const connectionString = String(
    source.DB_URL ?? source.DATABASE_URL ?? source.connectionString ?? source.url ?? ''
  ).trim();
  const connectionTimeoutMillis = toInteger(
    source.DB_CONNECT_TIMEOUT_MS ?? source.connectionTimeoutMillis,
    10000
  );
  const host = String(source.DB_HOST ?? source.host ?? 'localhost').trim() || 'localhost';
  const port = toInteger(source.DB_PORT ?? source.port, 5432);
  const database = String(source.DB_NAME ?? source.database ?? 'Geospatial').trim() || 'Geospatial';
  const user = String(source.DB_USER ?? source.user ?? 'postgres').trim() || 'postgres';
  const password = String(source.DB_PASSWORD ?? source.password ?? '');

  if (connectionString) {
    return {
      connectionString,
      ssl,
      connectionTimeoutMillis,
      displayHost: host || 'from connection string',
      displayPort: port || null,
      displayDatabase: database || 'remote',
      displayUser: user || 'remote',
    };
  }

  return {
    host,
    port,
    database,
    user,
    password,
    ssl,
    connectionTimeoutMillis,
    displayHost: host,
    displayPort: port,
    displayDatabase: database,
    displayUser: user,
  };
};

const buildDbProfileFromEnv = () => ({
  connection: {
    url: String(process.env.DB_URL || process.env.DATABASE_URL || '').trim(),
    host: String(process.env.DB_HOST || 'localhost').trim() || 'localhost',
    port: toInteger(process.env.DB_PORT, 5432),
    database: String(process.env.DB_NAME || 'Geospatial').trim() || 'Geospatial',
    user: String(process.env.DB_USER || 'postgres').trim() || 'postgres',
    password: String(process.env.DB_PASSWORD || ''),
    ssl: parseBoolean(process.env.DB_SSL, false),
    sslMode: String(process.env.DB_SSL_MODE || 'disable').trim().toLowerCase() || 'disable',
    sslRejectUnauthorized: parseBoolean(process.env.DB_SSL_REJECT_UNAUTHORIZED, false),
    sslCaFile: String(process.env.DB_SSL_CA_FILE || '').trim(),
    sslCertFile: String(process.env.DB_SSL_CERT_FILE || '').trim(),
    sslKeyFile: String(process.env.DB_SSL_KEY_FILE || '').trim(),
    connectionTimeoutMillis: toInteger(process.env.DB_CONNECT_TIMEOUT_MS, 10000),
  },
  defaults: {
    schema: String(process.env.DEFAULT_SCHEMA || 'public').trim() || 'public',
    table: String(process.env.DEFAULT_TABLE || '').trim(),
    geomColumn: String(process.env.DEFAULT_GEOM_COLUMN || 'geom').trim() || 'geom',
    idColumn: String(process.env.DEFAULT_ID_COLUMN || 'id').trim() || 'id',
    nameColumn: String(process.env.DEFAULT_NAME_COLUMN || 'name').trim() || 'name',
    propertyColumns: String(process.env.DEFAULT_PROPERTY_COLUMNS || '').trim(),
    locationSchema: String(process.env.LOCATION_REF_SCHEMA || 'ARDA').trim() || 'ARDA',
    locationTable: String(process.env.LOCATION_REF_TABLE || 'business units prdp').trim() || 'business units prdp',
    locationGeomColumn: String(process.env.LOCATION_REF_GEOM_COLUMN || 'geom').trim() || 'geom',
    locationProvinceColumn: String(process.env.LOCATION_REF_PROVINCE_COLUMN || 'province').trim() || 'province',
    locationDistrictColumn: String(process.env.LOCATION_REF_DISTRICT_COLUMN || 'district').trim() || 'district',
  },
});

const config = {
  port: Number(process.env.PORT || 3000),
  db: buildDbConfig(),
  defaults: {
    schema: process.env.DEFAULT_SCHEMA || 'public',
    table: process.env.DEFAULT_TABLE || '',
    geomColumn: process.env.DEFAULT_GEOM_COLUMN || 'geom',
    idColumn: process.env.DEFAULT_ID_COLUMN || 'id',
    nameColumn: process.env.DEFAULT_NAME_COLUMN || 'name',
    propertyColumns: process.env.DEFAULT_PROPERTY_COLUMNS || '',
    locationSchema: process.env.LOCATION_REF_SCHEMA || 'ARDA',
    locationTable: process.env.LOCATION_REF_TABLE || 'business units prdp',
    locationGeomColumn: process.env.LOCATION_REF_GEOM_COLUMN || 'geom',
    locationProvinceColumn: process.env.LOCATION_REF_PROVINCE_COLUMN || 'province',
    locationDistrictColumn: process.env.LOCATION_REF_DISTRICT_COLUMN || 'district',
  },
  auth: {
    secret: process.env.AUTH_SECRET || 'change_this_secret',
    tokenTtlSeconds: Number(process.env.AUTH_TOKEN_TTL_SECONDS || 28800),
    resetTokenTtlSeconds: Number(process.env.AUTH_RESET_TOKEN_TTL_SECONDS || 1800),
    allowedDomain: (process.env.AUTH_ALLOWED_DOMAIN || 'arda.co.zw').toLowerCase(),
    seedAdminEmail: (process.env.AUTH_SEED_ADMIN_EMAIL || 'student@arda.co.zw').toLowerCase(),
    seedAdminPassword: process.env.AUTH_SEED_ADMIN_PASSWORD || 'ChangeMe123!',
  },
  paths: {
    styles: path.join(__dirname, 'data', 'layer-styles.json'),
    users: path.join(__dirname, 'data', 'users.json'),
    resetTokens: path.join(__dirname, 'data', 'password-reset-tokens.json'),
    dbProfile: path.join(__dirname, 'data', 'db-profile.json'),
    uploadsMapsDir: process.env.UPLOADS_MAPS_DIR || '/home/administrator/Desktop/uploads/MAPS',
    tempUploadsDir: path.join(__dirname, 'data', 'temp-uploads'),
  },
  monitoring: {
    host: process.env.MONITORING_HOST || '127.0.0.1',
    port: Number(process.env.MONITORING_PORT || 8000),
    protocol: String(process.env.MONITORING_PROTOCOL || 'http').toLowerCase() === 'https' ? 'https' : 'http',
  },
};

const ensureFile = (filePath, defaultValue) => {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, JSON.stringify(defaultValue, null, 2));
};

const readJson = (filePath, fallback) => {
  try {
    ensureFile(filePath, fallback);
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
};

const writeJson = (filePath, value) => {
  ensureFile(filePath, value);
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2));
};

const readJsonOptional = (filePath, fallback = null) => {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
};

const base64url = (input) => Buffer.from(input).toString('base64url');
const hmac = (input, secret) => crypto.createHmac('sha256', secret).update(input).digest('base64url');

const issueToken = (payload) => {
  const header = { alg: 'HS256', typ: 'JWT' };
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + config.auth.tokenTtlSeconds;
  const body = { ...payload, iat, exp };
  const encodedHeader = base64url(JSON.stringify(header));
  const encodedBody = base64url(JSON.stringify(body));
  const signature = hmac(`${encodedHeader}.${encodedBody}`, config.auth.secret);
  return `${encodedHeader}.${encodedBody}.${signature}`;
};

const verifyToken = (token) => {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('Malformed token');

  const [encodedHeader, encodedBody, signature] = parts;
  const expected = hmac(`${encodedHeader}.${encodedBody}`, config.auth.secret);

  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    throw new Error('Invalid signature');
  }

  const body = JSON.parse(Buffer.from(encodedBody, 'base64url').toString('utf8'));
  const now = Math.floor(Date.now() / 1000);
  if (!body.exp || now >= body.exp) throw new Error('Token expired');
  return body;
};

const hashPassword = (password, salt) => crypto.scryptSync(password, salt, 64).toString('hex');

const createPasswordRecord = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  return { salt, passwordHash };
};

const verifyPassword = (password, salt, expectedHash) => {
  const candidate = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(candidate, 'hex'), Buffer.from(expectedHash, 'hex'));
};

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const isValidArdaEmail = (email) => {
  const normalized = normalizeEmail(email);
  const escapedDomain = config.auth.allowedDomain.replace(/\./g, '\\.');
  const re = new RegExp(`^[A-Za-z0-9._%+-]+@${escapedDomain}$`, 'i');
  return re.test(normalized);
};

const validatePasswordStrength = (password) => {
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }
};

let users = readJson(config.paths.users, []);
let layerStyles = readJson(config.paths.styles, {});
let resetTokens = readJson(config.paths.resetTokens, []);

const sanitizeUser = (user) => ({
  email: user.email,
  role: user.role,
  active: user.active,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const seedAdminIfNeeded = () => {
  if (users.length > 0) return;

  const email = config.auth.seedAdminEmail;
  if (!isValidArdaEmail(email)) return;

  const passwordRecord = createPasswordRecord(config.auth.seedAdminPassword);
  const now = new Date().toISOString();
  users.push({
    email,
    role: 'admin',
    active: true,
    salt: passwordRecord.salt,
    passwordHash: passwordRecord.passwordHash,
    createdAt: now,
    updatedAt: now,
  });
  writeJson(config.paths.users, users);
};

seedAdminIfNeeded();

const persistUsers = () => writeJson(config.paths.users, users);
const persistStyles = () => writeJson(config.paths.styles, layerStyles);
const persistResetTokens = () => writeJson(config.paths.resetTokens, resetTokens);

const pruneResetTokens = () => {
  const now = Date.now();
  resetTokens = resetTokens.filter((item) => !item.used && item.expiresAt > now);
  persistResetTokens();
};

const defaultDbProfile = buildDbProfileFromEnv();

const normalizeDbProfile = (input, fallback = defaultDbProfile) => {
  const rawConnection = input?.connection || {};
  const rawDefaults = input?.defaults || {};
  const fallbackConnection = fallback?.connection || {};
  const fallbackDefaults = fallback?.defaults || {};

  const passwordProvided = Object.prototype.hasOwnProperty.call(rawConnection, 'password');
  const urlProvided = Object.prototype.hasOwnProperty.call(rawConnection, 'url');

  return {
    connection: {
      url: urlProvided ? String(rawConnection.url || '').trim() : String(fallbackConnection.url || '').trim(),
      host: String(rawConnection.host ?? fallbackConnection.host ?? 'localhost').trim() || 'localhost',
      port: toInteger(rawConnection.port ?? fallbackConnection.port, 5432),
      database: String(rawConnection.database ?? fallbackConnection.database ?? 'Geospatial').trim() || 'Geospatial',
      user: String(rawConnection.user ?? fallbackConnection.user ?? 'postgres').trim() || 'postgres',
      password: passwordProvided
        ? (String(rawConnection.password || '').trim() === '' ? String(fallbackConnection.password || '') : String(rawConnection.password))
        : String(fallbackConnection.password || ''),
      ssl: rawConnection.ssl !== undefined
        ? Boolean(rawConnection.ssl)
        : Boolean(fallbackConnection.ssl),
      sslMode: String(rawConnection.sslMode ?? fallbackConnection.sslMode ?? 'disable').trim().toLowerCase() || 'disable',
      sslRejectUnauthorized: rawConnection.sslRejectUnauthorized !== undefined
        ? Boolean(rawConnection.sslRejectUnauthorized)
        : Boolean(fallbackConnection.sslRejectUnauthorized),
      sslCaFile: String(rawConnection.sslCaFile ?? fallbackConnection.sslCaFile ?? '').trim(),
      sslCertFile: String(rawConnection.sslCertFile ?? fallbackConnection.sslCertFile ?? '').trim(),
      sslKeyFile: String(rawConnection.sslKeyFile ?? fallbackConnection.sslKeyFile ?? '').trim(),
      connectionTimeoutMillis: toInteger(
        rawConnection.connectionTimeoutMillis ?? fallbackConnection.connectionTimeoutMillis,
        10000
      ),
    },
    defaults: {
      schema: String(rawDefaults.schema ?? fallbackDefaults.schema ?? 'public').trim() || 'public',
      table: String(rawDefaults.table ?? fallbackDefaults.table ?? '').trim(),
      geomColumn: String(rawDefaults.geomColumn ?? fallbackDefaults.geomColumn ?? 'geom').trim() || 'geom',
      idColumn: String(rawDefaults.idColumn ?? fallbackDefaults.idColumn ?? 'id').trim() || 'id',
      nameColumn: String(rawDefaults.nameColumn ?? fallbackDefaults.nameColumn ?? 'name').trim() || 'name',
      propertyColumns: String(rawDefaults.propertyColumns ?? fallbackDefaults.propertyColumns ?? '').trim(),
      locationSchema: String(rawDefaults.locationSchema ?? fallbackDefaults.locationSchema ?? 'public').trim() || 'public',
      locationTable: String(rawDefaults.locationTable ?? fallbackDefaults.locationTable ?? '').trim(),
      locationGeomColumn: String(rawDefaults.locationGeomColumn ?? fallbackDefaults.locationGeomColumn ?? 'geom').trim() || 'geom',
      locationProvinceColumn: String(rawDefaults.locationProvinceColumn ?? fallbackDefaults.locationProvinceColumn ?? 'province').trim() || 'province',
      locationDistrictColumn: String(rawDefaults.locationDistrictColumn ?? fallbackDefaults.locationDistrictColumn ?? 'district').trim() || 'district',
    },
  };
};

let currentDbProfile = normalizeDbProfile(readJsonOptional(config.paths.dbProfile), defaultDbProfile);
config.db = buildDbConfig(currentDbProfile.connection);
config.defaults = { ...config.defaults, ...currentDbProfile.defaults };

const app = express();
let pool = new Pool(config.db);

const persistDbProfile = () => writeJson(config.paths.dbProfile, currentDbProfile);

const getDbHealth = async () => {
  const result = await pool.query(
    `
    SELECT
      current_database() AS database_name,
      current_user AS database_user,
      version() AS server_version;
    `
  );

  return result.rows[0];
};

const testDbConnection = async (dbConfig, schema = '') => {
  const tempPool = new Pool(dbConfig);
  try {
    const healthResult = await tempPool.query(
      `
      SELECT
        current_database() AS database_name,
        current_user AS database_user,
        version() AS server_version;
      `
    );
    const datasetResult = await tempPool.query(
      `
      SELECT count(*)::int AS dataset_count
      FROM geometry_columns
      WHERE ($1::text = '' OR f_table_schema = $1);
      `,
      [String(schema || '').trim()]
    );

    return {
      ...healthResult.rows[0],
      datasetCount: Number(datasetResult.rows[0]?.dataset_count || 0),
    };
  } finally {
    await tempPool.end().catch(() => {});
  }
};

const activateDbProfile = async (profile, { persist = true } = {}) => {
  const normalized = normalizeDbProfile(profile, currentDbProfile);
  const nextDbConfig = buildDbConfig(normalized.connection);
  await testDbConnection(nextDbConfig, normalized.defaults.schema);

  const previousPool = pool;
  pool = new Pool(nextDbConfig);
  config.db = nextDbConfig;
  config.defaults = { ...config.defaults, ...normalized.defaults };
  currentDbProfile = normalized;
  if (persist) persistDbProfile();
  if (previousPool) {
    previousPool.end().catch(() => {});
  }

  return getDbHealth();
};

app.use(cors());
app.use('/trials/monitoring/api', (req, res) => {
  const client = config.monitoring.protocol === 'https' ? https : http;
  const targetPath = `/api${req.url || ''}`;
  const proxyReq = client.request(
    {
      hostname: config.monitoring.host,
      port: config.monitoring.port,
      path: targetPath,
      method: req.method,
      headers: {
        ...req.headers,
        host: `${config.monitoring.host}:${config.monitoring.port}`,
      },
    },
    (proxyRes) => {
      res.status(proxyRes.statusCode || 502);
      for (const [header, value] of Object.entries(proxyRes.headers)) {
        if (value !== undefined) {
          res.setHeader(header, value);
        }
      }
      proxyRes.pipe(res);
    },
  );

  proxyReq.on('error', (error) => {
    res.status(502).json({
      message: 'Monitoring backend is unavailable.',
      error: error.message,
    });
  });

  if (req.method === 'GET' || req.method === 'HEAD') {
    proxyReq.end();
    return;
  }

  req.pipe(proxyReq);
});
app.use(express.json({ limit: '100mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/api/health', async (_req, res) => {
  try {
    const db = await getDbHealth();
    res.json({
      status: 'ok',
      app: 'ARDA Geoportal',
      database: {
        host: config.db.displayHost,
        port: config.db.displayPort,
        name: db.database_name,
        user: db.database_user,
      },
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      app: 'ARDA Geoportal',
      database: {
        host: config.db.displayHost,
        port: config.db.displayPort,
        name: config.db.displayDatabase,
        user: config.db.displayUser,
      },
      error: error.message,
    });
  }
});
app.get('/trials', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'trials', 'index.html'));
});
app.get('/trials/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'trials', 'index.html'));
});
app.get('/trials/monitoring', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'trials', 'monitoring', 'app-index.html'));
});
app.get('/trials/monitoring/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'trials', 'monitoring', 'app-index.html'));
});
app.get('/trials/geoportal', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'trials', 'geoportal', 'index.html'));
});
app.get('/trials/geoportal/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'trials', 'geoportal', 'index.html'));
});

const isSafeIdentifier = (value) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(value);

const quoteIdent = (value, fieldName) => {
  const raw = String(value || '').trim();
  if (!raw) {
    throw new Error(`Missing ${fieldName}.`);
  }
  if (raw.includes('\u0000')) {
    throw new Error(`Invalid ${fieldName}.`);
  }
  return `"${raw.replace(/"/g, '""')}"`;
};

const toSafeIdentifier = (value, fallback = 'dataset') => {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const candidate = normalized && !/^[0-9]/.test(normalized) ? normalized : fallback;
  return candidate.slice(0, 63);
};

const serializeDbProfileForClient = (profile = currentDbProfile) => ({
  connection: {
    url: '',
    hasUrl: Boolean(profile?.connection?.url),
    host: profile?.connection?.host || '',
    port: profile?.connection?.port || 5432,
    database: profile?.connection?.database || '',
    user: profile?.connection?.user || '',
    password: '',
    hasPassword: Boolean(profile?.connection?.password),
    ssl: Boolean(profile?.connection?.ssl),
    sslMode: profile?.connection?.sslMode || 'disable',
    sslRejectUnauthorized: Boolean(profile?.connection?.sslRejectUnauthorized),
    sslCaFile: profile?.connection?.sslCaFile || '',
    sslCertFile: profile?.connection?.sslCertFile || '',
    sslKeyFile: profile?.connection?.sslKeyFile || '',
    connectionTimeoutMillis: profile?.connection?.connectionTimeoutMillis || 10000,
  },
  defaults: {
    ...profile?.defaults,
  },
});

const parseGeoJsonPayload = (rawInput) => {
  const parsed = typeof rawInput === 'string' ? JSON.parse(rawInput) : rawInput;
  if (!parsed || parsed.type !== 'FeatureCollection' || !Array.isArray(parsed.features)) {
    throw new Error('Upload must be a valid GeoJSON FeatureCollection.');
  }
  return parsed;
};

const collectGeoJsonColumns = (features) => {
  const reserved = new Set(['id', 'source_id', 'name', 'geom', 'properties_json']);
  const mapping = [];
  const seenSourceKeys = new Set();

  for (const feature of features) {
    const properties = feature?.properties || {};
    for (const sourceKey of Object.keys(properties)) {
      if (seenSourceKeys.has(sourceKey)) continue;
      seenSourceKeys.add(sourceKey);
      let candidate = toSafeIdentifier(sourceKey, 'field');
      if (reserved.has(candidate)) candidate = `${candidate}_value`;
      let finalName = candidate;
      let suffix = 2;
      while (reserved.has(finalName) || mapping.some((item) => item.column === finalName)) {
        finalName = `${candidate}_${suffix}`;
        suffix += 1;
      }
      mapping.push({ sourceKey, column: finalName.slice(0, 63) });
    }
  }

  return mapping;
};

const getGeoJsonFeatureName = (feature, index) => {
  const properties = feature?.properties || {};
  const candidates = [
    properties.name,
    properties.Name,
    properties.NAME,
    properties.scheme_name,
    properties.title,
    properties.id,
    feature?.id,
  ];
  const match = candidates.find((value) => String(value || '').trim());
  return String(match || `Feature ${index + 1}`).trim();
};

const normalizeGeoJsonValue = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

const importGeoJsonToPostgis = async ({
  schema,
  tableName,
  geojson,
  overwrite = false,
}) => {
  const parsed = parseGeoJsonPayload(geojson);
  const features = parsed.features.filter((feature) => feature?.geometry);
  if (!features.length) {
    throw new Error('The GeoJSON file does not contain any features with geometry.');
  }

  const safeSchema = toSafeIdentifier(schema || config.defaults.schema || 'arda', 'arda');
  const safeTable = toSafeIdentifier(tableName, 'uploaded_dataset');
  const schemaSql = quoteIdent(safeSchema, 'schema');
  const tableSql = quoteIdent(safeTable, 'table');
  const columns = collectGeoJsonColumns(features);
  const existingCheck = await pool.query(
    `
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = $1 AND table_name = $2;
    `,
    [safeSchema, safeTable]
  );

  if (existingCheck.rowCount > 0 && !overwrite) {
    throw new Error(`Table ${safeSchema}.${safeTable} already exists. Enable overwrite to replace it.`);
  }

  const columnDefinitions = columns.map((item) => `${quoteIdent(item.column, `${item.sourceKey} column`)} TEXT`);

  await pool.query('BEGIN');
  try {
    await pool.query(`CREATE SCHEMA IF NOT EXISTS ${schemaSql};`);
    if (existingCheck.rowCount > 0 && overwrite) {
      await pool.query(`DROP TABLE ${schemaSql}.${tableSql};`);
    }

    await pool.query(`
      CREATE TABLE ${schemaSql}.${tableSql} (
        id BIGSERIAL PRIMARY KEY,
        source_id TEXT,
        name TEXT NOT NULL,
        ${columnDefinitions.length ? `${columnDefinitions.join(',')},` : ''}
        properties_json JSONB,
        geom geometry(Geometry, 4326) NOT NULL
      );
    `);

    for (let index = 0; index < features.length; index += 1) {
      const feature = features[index];
      const props = feature.properties || {};
      const values = [
        String(feature.id ?? `feature_${index + 1}`),
        getGeoJsonFeatureName(feature, index),
        ...columns.map((item) => normalizeGeoJsonValue(props[item.sourceKey])),
        JSON.stringify(props),
        JSON.stringify(feature.geometry),
      ];

      const fixedColumns = [
        quoteIdent('source_id', 'source_id'),
        quoteIdent('name', 'name'),
        ...columns.map((item) => quoteIdent(item.column, item.column)),
        quoteIdent('properties_json', 'properties_json'),
        quoteIdent('geom', 'geom'),
      ];

      const placeholders = fixedColumns.map((_, valueIndex) => {
        const paramIndex = valueIndex + 1;
        if (valueIndex === fixedColumns.length - 1) {
          return `ST_SetSRID(ST_GeomFromGeoJSON($${paramIndex}), 4326)`;
        }
        if (valueIndex === fixedColumns.length - 2) {
          return `$${paramIndex}::jsonb`;
        }
        return `$${paramIndex}`;
      });

      await pool.query(
        `
        INSERT INTO ${schemaSql}.${tableSql}
        (${fixedColumns.join(', ')})
        VALUES (${placeholders.join(', ')});
        `,
        values
      );
    }

    await pool.query(`
      CREATE INDEX ${quoteIdent(`${safeTable}_geom_gix`, 'geometry index')}
      ON ${schemaSql}.${tableSql}
      USING GIST (geom);
    `);
    await pool.query('COMMIT');

    return {
      schema: safeSchema,
      table: safeTable,
      featureCount: features.length,
      propertyColumns: columns.map((item) => item.column),
    };
  } catch (error) {
    await pool.query('ROLLBACK').catch(() => {});
    throw error;
  }
};

const IMAGE_FILE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.bmp',
  '.svg',
]);

const BINARY_DOCUMENT_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.txt',
  '.rtf',
  '.ppt',
  '.pptx',
]);

const detectBinaryAssetKind = (filename, mimeType = '') => {
  const ext = String(path.extname(filename || '')).toLowerCase();
  const mime = String(mimeType || '').toLowerCase();
  if (IMAGE_FILE_EXTENSIONS.has(ext) || mime.startsWith('image/')) return 'image';
  return 'document';
};

const inferLibraryKindFromAssetKind = (assetKind) => (assetKind === 'image' ? 'map' : 'document');

const inferDefaultClassification = (libraryKind) => (
  libraryKind === 'map' ? 'SOIL AND GIS MAPS' : 'Landuse Reports'
);

const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

const ensureSchemaExists = async (schemaName) => {
  const safeSchema = toSafeIdentifier(schemaName || config.defaults.schema || 'arda', 'arda');
  const result = await pool.query(
    `
    SELECT 1
    FROM information_schema.schemata
    WHERE schema_name = $1;
    `,
    [safeSchema]
  );

  if (!result.rowCount) {
    throw new Error(`Schema ${safeSchema} does not exist. Create it first before importing data.`);
  }

  return safeSchema;
};

const decodeBase64Payload = (value) => {
  const raw = String(value || '').trim();
  if (!raw) throw new Error('Uploaded file payload is empty.');
  const normalized = raw.replace(/^data:[^;]+;base64,/, '');
  return Buffer.from(normalized, 'base64');
};

const normalizeUploadedFile = (file, fallbackName) => {
  const originalName = String(file?.name || fallbackName || '').trim();
  if (!originalName) {
    throw new Error('Uploaded file is missing a filename.');
  }

  const safeName = path.basename(originalName).replace(/[<>:"/\\|?*\u0000-\u001F]+/g, '_');
  return {
    name: safeName || fallbackName || 'upload.bin',
    mimeType: String(file?.type || 'application/octet-stream').trim() || 'application/octet-stream',
    size: Number(file?.size || 0),
    buffer: decodeBase64Payload(file?.base64),
  };
};

const sanitizeTempFileName = (value) =>
  String(value || '')
    .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, '_')
    .replace(/\s+/g, '_');

const createTempWorkspace = (prefix) => {
  ensureDir(config.paths.tempUploadsDir);
  const workspace = path.join(
    config.paths.tempUploadsDir,
    `${toSafeIdentifier(prefix || 'upload', 'upload')}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`
  );
  fs.mkdirSync(workspace, { recursive: true });
  return workspace;
};

const cleanupTempWorkspace = (workspace) => {
  if (!workspace) return;
  try {
    fs.rmSync(workspace, { recursive: true, force: true });
  } catch {
    // Ignore temp cleanup failures.
  }
};

const findPostgresBinary = (binaryName) => {
  const directPath = String(binaryName || '').trim();
  if (!directPath) {
    throw new Error('Missing PostgreSQL binary name.');
  }

  if (directPath.includes(path.sep) && fs.existsSync(directPath)) {
    return directPath;
  }

  const pgRoot = process.platform === 'win32'
    ? path.join('C:\\', 'Program Files', 'PostgreSQL')
    : '/usr/bin';

  if (process.platform === 'win32' && fs.existsSync(pgRoot)) {
    const versions = fs.readdirSync(pgRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort((left, right) => Number(right) - Number(left));

    for (const version of versions) {
      const candidate = path.join(pgRoot, version, 'bin', binaryName);
      if (fs.existsSync(candidate)) return candidate;
    }
  }

  return binaryName;
};

const buildPsqlEnvironment = () => {
  const env = { ...process.env };
  if (config.db.password) env.PGPASSWORD = config.db.password;

  if (config.db.ssl) {
    if (config.db.ssl.rejectUnauthorized === false) {
      env.PGSSLMODE = 'require';
    } else {
      env.PGSSLMODE = 'verify-full';
    }
  } else {
    env.PGSSLMODE = 'disable';
  }

  return env;
};

const buildPsqlArgs = () => {
  if (config.db.connectionString) {
    return [config.db.connectionString, '-v', 'ON_ERROR_STOP=1'];
  }

  return [
    '-h',
    String(config.db.host || '127.0.0.1'),
    '-p',
    String(config.db.port || 5432),
    '-U',
    String(config.db.user || 'postgres'),
    '-d',
    String(config.db.database || 'Geospatial'),
    '-v',
    'ON_ERROR_STOP=1',
  ];
};

const runLoaderThroughPsql = ({ loaderPath, loaderArgs }) => new Promise((resolve, reject) => {
  const psqlPath = findPostgresBinary(process.platform === 'win32' ? 'psql.exe' : 'psql');
  const loader = spawn(loaderPath, loaderArgs, { stdio: ['ignore', 'pipe', 'pipe'] });
  const psql = spawn(psqlPath, buildPsqlArgs(), {
    env: buildPsqlEnvironment(),
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let loaderStdErr = '';
  let psqlStdErr = '';
  let psqlStdOut = '';
  let loaderClosed = false;
  let psqlClosed = false;
  let loaderCode = null;
  let psqlCode = null;

  const finishIfReady = () => {
    if (!loaderClosed || !psqlClosed) return;

    if (loaderCode === 0 && psqlCode === 0) {
      resolve({ stdout: psqlStdOut.trim() });
      return;
    }

    const message = [
      loaderStdErr.trim(),
      psqlStdErr.trim(),
      psqlStdOut.trim(),
    ].filter(Boolean).join(' ');
    reject(new Error(message || 'PostGIS import command failed.'));
  };

  loader.on('error', (error) => reject(error));
  psql.on('error', (error) => reject(error));

  loader.stdout.pipe(psql.stdin);
  loader.stderr.on('data', (chunk) => {
    loaderStdErr += chunk.toString();
  });
  psql.stdout.on('data', (chunk) => {
    psqlStdOut += chunk.toString();
  });
  psql.stderr.on('data', (chunk) => {
    psqlStdErr += chunk.toString();
  });

  loader.on('close', (code) => {
    loaderCode = code;
    loaderClosed = true;
    if (!psql.stdin.destroyed) {
      psql.stdin.end();
    }
    finishIfReady();
  });

  psql.on('close', (code) => {
    psqlCode = code;
    psqlClosed = true;
    finishIfReady();
  });
});

const splitCsvRows = (rawCsv) => {
  const text = String(rawCsv || '').replace(/^\uFEFF/, '');
  const rows = [];
  let currentField = '';
  let currentRow = [];
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const nextChar = text[index + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentField += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      currentRow.push(currentField);
      currentField = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') {
        index += 1;
      }
      currentRow.push(currentField);
      currentField = '';
      if (currentRow.some((value) => String(value).trim() !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      continue;
    }

    currentField += char;
  }

  currentRow.push(currentField);
  if (currentRow.some((value) => String(value).trim() !== '')) {
    rows.push(currentRow);
  }

  return rows;
};

const inferCsvColumnType = (values) => {
  const nonBlank = values.filter((value) => String(value || '').trim() !== '');
  if (!nonBlank.length) return 'TEXT';

  const isInteger = nonBlank.every((value) => /^-?\d+$/.test(String(value).trim()));
  if (isInteger) return 'BIGINT';

  const isNumeric = nonBlank.every((value) => /^-?(?:\d+\.?\d*|\.\d+)$/.test(String(value).trim()));
  if (isNumeric) return 'DOUBLE PRECISION';

  const isBoolean = nonBlank.every((value) => /^(true|false|yes|no|0|1)$/i.test(String(value).trim()));
  if (isBoolean) return 'BOOLEAN';

  return 'TEXT';
};

const convertCsvValue = (value, sqlType) => {
  const raw = String(value ?? '').trim();
  if (raw === '') return null;

  if (sqlType === 'BIGINT') return Number.parseInt(raw, 10);
  if (sqlType === 'DOUBLE PRECISION') return Number.parseFloat(raw);
  if (sqlType === 'BOOLEAN') return /^(true|yes|1)$/i.test(raw);
  return raw;
};

const parseCoordinateNumber = (value) => {
  const raw = String(value ?? '').trim();
  if (!raw) return null;

  const cleaned = raw
    .replace(/\uFFFD/g, '')
    .replace(/\s+/g, '')
    .replace(/,+$/, '');

  if (!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) {
    return null;
  }

  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
};

const extractCoordinatePair = (latValue, lonValue) => {
  let parsedLat = parseCoordinateNumber(latValue);
  let parsedLon = parseCoordinateNumber(lonValue);

  if (parsedLat !== null && parsedLon !== null) {
    return { latitude: parsedLat, longitude: parsedLon };
  }

  const compactLat = String(latValue ?? '')
    .replace(/\uFFFD/g, ' ')
    .trim();
  const pairMatch = compactLat.match(/([-+]?(?:\d+\.?\d*|\.\d+))\s+([-+]?(?:\d+\.?\d*|\.\d+))/);
  if (pairMatch && parsedLon === null) {
    parsedLat = Number.parseFloat(pairMatch[1]);
    parsedLon = Number.parseFloat(pairMatch[2]);
  }

  if (Number.isFinite(parsedLat) && Number.isFinite(parsedLon)) {
    return { latitude: parsedLat, longitude: parsedLon };
  }

  return { latitude: null, longitude: null };
};

const chooseCsvGeometryColumns = (sourceHeaders, latColumn, lonColumn) => {
  const normalized = sourceHeaders.map((header) => ({
    original: header,
    normalized: normalizeColumnKey(header),
  }));

  const explicitLat = String(latColumn || '').trim();
  const explicitLon = String(lonColumn || '').trim();
  if (explicitLat && explicitLon) {
    return { latitude: explicitLat, longitude: explicitLon };
  }

  const latitude = normalized.find((item) => ['latitude', 'lat', 'y', 'ycoord'].includes(item.normalized))?.original || '';
  const longitude = normalized.find((item) => ['longitude', 'lon', 'lng', 'long', 'x', 'xcoord'].includes(item.normalized))?.original || '';

  if (latitude && longitude) {
    return { latitude, longitude };
  }

  return { latitude: '', longitude: '' };
};

const normalizeCsvShape = (rows) => {
  const normalizedRows = rows.map((row) => Array.isArray(row) ? [...row] : []);
  const maxColumns = normalizedRows.reduce((max, row) => Math.max(max, row.length), 0);

  normalizedRows.forEach((row) => {
    while (row.length < maxColumns) {
      row.push('');
    }
  });

  return normalizedRows;
};

const prepareCsvColumns = (rows) => {
  const normalizedRows = normalizeCsvShape(rows);
  const headerRow = normalizedRows[0].map((value) => String(value || '').trim());
  const dataRows = normalizedRows.slice(1);
  const keptIndexes = [];
  const headers = [];

  for (let index = 0; index < headerRow.length; index += 1) {
    const header = headerRow[index];
    const columnValues = dataRows.map((row) => row[index] ?? '');
    const hasData = columnValues.some((value) => String(value ?? '').trim() !== '');

    if (!header && !hasData) {
      continue;
    }

    keptIndexes.push(index);
    headers.push(header || `column_${headers.length + 1}`);
  }

  if (!headers.length) {
    throw new Error('CSV file does not contain any usable columns.');
  }

  const trimmedRows = dataRows.map((row) => keptIndexes.map((index) => row[index] ?? ''));
  return { headers, dataRows: trimmedRows };
};

const importCsvToPostgres = async ({
  schema,
  tableName,
  csvText,
  overwrite = false,
  latitudeColumn = '',
  longitudeColumn = '',
}) => {
  const rows = splitCsvRows(csvText);
  if (rows.length < 2) {
    throw new Error('CSV upload must contain a header row and at least one data row.');
  }

  const { headers: headerRow, dataRows } = prepareCsvColumns(rows);

  const safeSchema = await ensureSchemaExists(schema || config.defaults.schema || 'arda');
  const safeTable = toSafeIdentifier(tableName, 'uploaded_csv');
  const schemaSql = quoteIdent(safeSchema, 'schema');
  const tableSql = quoteIdent(safeTable, 'table');
  const sourceHeaders = [];
  const mappings = [];
  const usedColumns = new Set(['id', 'geom', 'name']);

  headerRow.forEach((header, index) => {
    const sourceKey = header || `column_${index + 1}`;
    let candidate = toSafeIdentifier(sourceKey, `column_${index + 1}`);
    if (usedColumns.has(candidate)) candidate = `${candidate}_value`;
    while (usedColumns.has(candidate)) {
      candidate = `${candidate}_${index + 1}`;
    }
    usedColumns.add(candidate);
    sourceHeaders.push(sourceKey);
    mappings.push({ sourceKey, column: candidate.slice(0, 63) });
  });

  const geometrySource = chooseCsvGeometryColumns(sourceHeaders, latitudeColumn, longitudeColumn);
  const latMapping = mappings.find((item) => item.sourceKey === geometrySource.latitude) || null;
  const lonMapping = mappings.find((item) => item.sourceKey === geometrySource.longitude) || null;
  const createPointGeom = Boolean(latMapping && lonMapping);
  const sourceIndexByHeader = new Map(sourceHeaders.map((header, index) => [header, index]));

  const typedColumns = mappings.map((mapping) => {
    const sourceIndex = sourceIndexByHeader.get(mapping.sourceKey);
    const values = dataRows.map((row) => row[sourceIndex] ?? '');
    return {
      ...mapping,
      sqlType: inferCsvColumnType(values),
      sourceIndex,
    };
  });

  const existingCheck = await pool.query(
    `
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = $1 AND table_name = $2;
    `,
    [safeSchema, safeTable]
  );
  if (existingCheck.rowCount > 0 && !overwrite) {
    throw new Error(`Table ${safeSchema}.${safeTable} already exists. Enable overwrite to replace it.`);
  }

  await pool.query('BEGIN');
  try {
    if (existingCheck.rowCount > 0 && overwrite) {
      await pool.query(`DROP TABLE ${schemaSql}.${tableSql};`);
    }

    const columnSql = typedColumns
      .map((column) => `${quoteIdent(column.column, `${column.sourceKey} column`)} ${column.sqlType}`)
      .join(', ');
    const geomSql = createPointGeom ? ', geom geometry(Point, 4326)' : '';

    await pool.query(`
      CREATE TABLE ${schemaSql}.${tableSql} (
        id BIGSERIAL PRIMARY KEY,
        ${columnSql}
        ${geomSql}
      );
    `);

    for (const row of dataRows) {
      const values = typedColumns.map((column) => convertCsvValue(row[column.sourceIndex], column.sqlType));
      const insertColumns = typedColumns.map((column) => quoteIdent(column.column, column.column));
      const insertValues = typedColumns.map((_, index) => `$${index + 1}`);

      if (createPointGeom) {
        const lonIndex = typedColumns.findIndex((column) => column.column === lonMapping.column);
        const latIndex = typedColumns.findIndex((column) => column.column === latMapping.column);
        const originalLon = row[typedColumns[lonIndex].sourceIndex];
        const originalLat = row[typedColumns[latIndex].sourceIndex];
        const coordinatePair = extractCoordinatePair(originalLat, originalLon);
        insertColumns.push(quoteIdent('geom', 'geom'));
        values.push(coordinatePair.longitude, coordinatePair.latitude);
        const lonParam = values.length - 1;
        const latParam = values.length;
        insertValues.push(
          `CASE
            WHEN $${lonParam}::double precision IS NULL OR $${latParam}::double precision IS NULL
            THEN NULL
            ELSE ST_SetSRID(ST_MakePoint($${lonParam}::double precision, $${latParam}::double precision), 4326)
          END`
        );
      }

      await pool.query(
        `
        INSERT INTO ${schemaSql}.${tableSql} (${insertColumns.join(', ')})
        VALUES (${insertValues.join(', ')});
        `,
        values
      );
    }

    if (createPointGeom) {
      await pool.query(`
        CREATE INDEX ${quoteIdent(`${safeTable}_geom_gix`, 'geometry index')}
        ON ${schemaSql}.${tableSql}
        USING GIST (geom);
      `);
    }

    await pool.query('COMMIT');
    return {
      schema: safeSchema,
      table: safeTable,
      rowCount: dataRows.length,
      columnCount: typedColumns.length,
      hasGeometry: createPointGeom,
      geomColumn: createPointGeom ? 'geom' : null,
      propertyColumns: typedColumns.map((column) => column.column),
    };
  } catch (error) {
    await pool.query('ROLLBACK').catch(() => {});
    throw error;
  }
};

const storeBinaryAssetsInDatabase = async ({
  files,
  title = '',
  uploadedBy = '',
  libraryKind = '',
  classification = '',
  subClassification = '',
}) => {
  const safeSchema = await ensureSchemaExists(config.defaults.schema || 'arda');
  const schemaSql = quoteIdent(safeSchema, 'schema');

  await ensureDatabaseAssetsTable(safeSchema);

  const inserted = [];
  for (const file of files) {
    const normalized = normalizeUploadedFile(file, 'upload.bin');
    const assetKind = detectBinaryAssetKind(normalized.name, normalized.mimeType);
    const resolvedLibraryKind = libraryKind || inferLibraryKindFromAssetKind(assetKind);
    const resolvedClassification = classification || inferDefaultClassification(resolvedLibraryKind);
    const fileExt = String(path.extname(normalized.name || '')).toLowerCase();
    const row = await pool.query(
      `
      INSERT INTO ${schemaSql}.uploaded_db_assets
      (asset_kind, title, original_filename, file_ext, mime_type, byte_size, file_data, uploaded_by, library_kind, classification, sub_classification, metadata_json, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb, now())
      RETURNING id, asset_kind AS "assetKind", title, original_filename AS "originalFilename", file_ext AS "fileExt", byte_size AS "byteSize", library_kind AS "libraryKind", classification, coalesce(sub_classification, '') AS "subClassification", created_at AS "createdAt";
      `,
      [
        assetKind,
        title || path.basename(normalized.name, fileExt),
        normalized.name,
        fileExt,
        normalized.mimeType,
        normalized.buffer.length,
        normalized.buffer,
        uploadedBy || null,
        resolvedLibraryKind,
        resolvedClassification,
        subClassification || null,
        JSON.stringify({ source: 'web_upload' }),
      ]
    );
    inserted.push(row.rows[0]);
  }

  return inserted;
};

const ensureDatabaseAssetsTable = async (schemaName = config.defaults.schema || 'arda') => {
  const safeSchema = await ensureSchemaExists(schemaName);
  const schemaSql = quoteIdent(safeSchema, 'schema');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${schemaSql}.uploaded_db_assets (
      id BIGSERIAL PRIMARY KEY,
      asset_kind TEXT NOT NULL CHECK (asset_kind IN ('image', 'document')),
      title TEXT NOT NULL,
      original_filename TEXT NOT NULL,
      file_ext TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      byte_size BIGINT NOT NULL DEFAULT 0,
      file_data BYTEA NOT NULL,
      uploaded_by TEXT,
      metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`ALTER TABLE ${schemaSql}.uploaded_db_assets ADD COLUMN IF NOT EXISTS library_kind TEXT;`);
  await pool.query(`ALTER TABLE ${schemaSql}.uploaded_db_assets ADD COLUMN IF NOT EXISTS classification TEXT;`);
  await pool.query(`ALTER TABLE ${schemaSql}.uploaded_db_assets ADD COLUMN IF NOT EXISTS sub_classification TEXT;`);
  await pool.query(`
    UPDATE ${schemaSql}.uploaded_db_assets
    SET
      library_kind = COALESCE(NULLIF(library_kind, ''), CASE WHEN asset_kind = 'image' THEN 'map' ELSE 'document' END),
      classification = COALESCE(
        NULLIF(classification, ''),
        CASE
          WHEN COALESCE(NULLIF(library_kind, ''), CASE WHEN asset_kind = 'image' THEN 'map' ELSE 'document' END) = 'map'
          THEN 'SOIL AND GIS MAPS'
          ELSE 'Landuse Reports'
        END
      ),
      updated_at = now()
    WHERE COALESCE(NULLIF(library_kind, ''), '') = ''
       OR COALESCE(NULLIF(classification, ''), '') = '';
  `);
  return safeSchema;
};

const listDatabaseAssets = async () => {
  const safeSchema = await ensureSchemaExists(config.defaults.schema || 'arda');
  const schemaSql = quoteIdent(safeSchema, 'schema');
  await ensureDatabaseAssetsTable(safeSchema);

  const result = await pool.query(`
    SELECT
      id,
      asset_kind AS "assetKind",
      title,
      original_filename AS "originalFilename",
      file_ext AS "fileExt",
      mime_type AS "mimeType",
      byte_size AS "byteSize",
      uploaded_by AS "uploadedBy",
      coalesce(library_kind, '') AS "libraryKind",
      coalesce(classification, '') AS classification,
      coalesce(sub_classification, '') AS "subClassification",
      created_at AS "createdAt"
    FROM ${schemaSql}.uploaded_db_assets
    ORDER BY created_at DESC, id DESC;
  `);
  return result.rows;
};

const loadDatabaseAsset = async (id) => {
  const safeSchema = await ensureSchemaExists(config.defaults.schema || 'arda');
  const schemaSql = quoteIdent(safeSchema, 'schema');
  await ensureDatabaseAssetsTable(safeSchema);
  const result = await pool.query(
    `
    SELECT
      id,
      asset_kind AS "assetKind",
      title,
      original_filename AS "originalFilename",
      file_ext AS "fileExt",
      mime_type AS "mimeType",
      byte_size AS "byteSize",
      coalesce(library_kind, '') AS "libraryKind",
      coalesce(classification, '') AS classification,
      coalesce(sub_classification, '') AS "subClassification",
      file_data AS "fileData"
    FROM ${schemaSql}.uploaded_db_assets
    WHERE id = $1;
    `,
    [id]
  );
  return result.rows[0] || null;
};

const writeUploadedFilesToWorkspace = (files, workspace) => {
  const written = [];
  for (const file of files) {
    const normalized = normalizeUploadedFile(file, 'upload.bin');
    const outputPath = path.join(workspace, sanitizeTempFileName(normalized.name));
    fs.writeFileSync(outputPath, normalized.buffer);
    written.push({
      ...normalized,
      outputPath,
      extension: String(path.extname(normalized.name || '')).toLowerCase(),
    });
  }
  return written;
};

const importShapefileToPostgis = async ({
  schema,
  tableName,
  files,
  overwrite = false,
  srid,
}) => {
  const safeSchema = await ensureSchemaExists(schema || config.defaults.schema || 'arda');
  const safeTable = toSafeIdentifier(tableName, 'uploaded_shape');
  const workspace = createTempWorkspace('shapefile');

  try {
    const writtenFiles = writeUploadedFilesToWorkspace(files, workspace);
    const shpFile = writtenFiles.find((file) => file.extension === '.shp');
    const dbfFile = writtenFiles.find((file) => file.extension === '.dbf');
    const shxFile = writtenFiles.find((file) => file.extension === '.shx');

    if (!shpFile || !dbfFile || !shxFile) {
      throw new Error('Upload the .shp, .dbf, and .shx shapefile parts together.');
    }

    const loaderPath = findPostgresBinary(process.platform === 'win32' ? 'shp2pgsql.exe' : 'shp2pgsql');
    const loaderArgs = [
      overwrite ? '-d' : '-c',
      '-I',
      '-W',
      'UTF-8',
    ];

    if (Number.isInteger(Number(srid)) && Number(srid) > 0) {
      loaderArgs.push('-s', String(Number(srid)));
    }

    loaderArgs.push(shpFile.outputPath, `${safeSchema}.${safeTable}`);
    await runLoaderThroughPsql({ loaderPath, loaderArgs });

    const columnResult = await pool.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = $1 AND table_name = $2
      ORDER BY ordinal_position;
      `,
      [safeSchema, safeTable]
    );
    const countResult = await pool.query(`SELECT count(*)::int AS n FROM ${quoteIdent(safeSchema, 'schema')}.${quoteIdent(safeTable, 'table')};`);
    return {
      schema: safeSchema,
      table: safeTable,
      rowCount: Number(countResult.rows[0]?.n || 0),
      geomColumn: 'geom',
      columns: columnResult.rows.map((row) => row.column_name),
    };
  } finally {
    cleanupTempWorkspace(workspace);
  }
};

const importRasterToPostgis = async ({
  schema,
  tableName,
  files,
  overwrite = false,
  srid,
}) => {
  const safeSchema = await ensureSchemaExists(schema || config.defaults.schema || 'arda');
  const safeTable = toSafeIdentifier(tableName, 'uploaded_raster');
  const workspace = createTempWorkspace('raster');

  try {
    const writtenFiles = writeUploadedFilesToWorkspace(files, workspace);
    const rasterFiles = writtenFiles.filter((file) => ['.tif', '.tiff'].includes(file.extension));
    if (!rasterFiles.length) {
      throw new Error('Choose at least one .tif or .tiff file to import.');
    }

    const loaderPath = findPostgresBinary(process.platform === 'win32' ? 'raster2pgsql.exe' : 'raster2pgsql');
    const loaderArgs = [
      overwrite ? '-d' : '-c',
      '-I',
      '-C',
      '-F',
      '-M',
      '-t',
      'auto',
    ];

    if (Number.isInteger(Number(srid)) && Number(srid) > 0) {
      loaderArgs.push('-s', String(Number(srid)));
    }

    rasterFiles.forEach((file) => loaderArgs.push(file.outputPath));
    loaderArgs.push(`${safeSchema}.${safeTable}`);

    await runLoaderThroughPsql({ loaderPath, loaderArgs });

    const countResult = await pool.query(`SELECT count(*)::int AS n FROM ${quoteIdent(safeSchema, 'schema')}.${quoteIdent(safeTable, 'table')};`);
    return {
      schema: safeSchema,
      table: safeTable,
      rowCount: Number(countResult.rows[0]?.n || 0),
      rasterColumn: 'rast',
    };
  } finally {
    cleanupTempWorkspace(workspace);
  }
};

const normalizeColumnKey = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const findBestColumnMatch = (availableColumns, aliases) => {
  if (!Array.isArray(availableColumns) || availableColumns.length === 0) return '';
  const normalizedAliases = aliases.map(normalizeColumnKey).filter(Boolean);
  if (!normalizedAliases.length) return '';

  for (const column of availableColumns) {
    const key = normalizeColumnKey(column);
    if (normalizedAliases.includes(key)) return column;
  }

  for (const column of availableColumns) {
    const key = normalizeColumnKey(column);
    if (normalizedAliases.some((alias) => alias.length >= 4 && (key.startsWith(alias) || key.includes(alias)))) {
      return column;
    }
  }

  return '';
};

const PROVINCE_COLUMN_ALIASES = [
  'province',
  'province_name',
  'name_1',
  'name1',
  'prov_name',
  'prov',
  'admin1',
  'adm1',
  'adm1_en',
  'state',
  'region',
];

const DISTRICT_COLUMN_ALIASES = [
  'district',
  'district_name',
  'name_2',
  'name2',
  'dist_name',
  'dist',
  'admin2',
  'adm2',
  'adm2_en',
];

const NAME_COLUMN_ALIASES = [
  'scheme_name',
  'name',
  'scheme',
  'scheme_name_',
  'business_unit',
  'business_u',
  'business unit',
  'project_name',
  'project',
  'irrigation_scheme',
];

const resolveLocationReference = async () => {
  const schema = config.defaults.locationSchema;
  const table = config.defaults.locationTable;
  const desiredGeom = config.defaults.locationGeomColumn;
  const desiredProvince = config.defaults.locationProvinceColumn;
  const desiredDistrict = config.defaults.locationDistrictColumn;

  const columnCheck = await pool.query(
    `
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = $1 AND table_name = $2;
    `,
    [schema, table]
  );

  const columns = columnCheck.rows.map((row) => row.column_name);
  if (!columns.length) return null;

  const geomColumn = columns.includes(desiredGeom)
    ? desiredGeom
    : findBestColumnMatch(columns, ['geom', 'wkb_geometry', 'geometry', 'shape']);
  const provinceColumn = columns.includes(desiredProvince)
    ? desiredProvince
    : findBestColumnMatch(columns, PROVINCE_COLUMN_ALIASES);
  const districtColumn = columns.includes(desiredDistrict)
    ? desiredDistrict
    : findBestColumnMatch(columns, DISTRICT_COLUMN_ALIASES);

  if (!geomColumn || (!provinceColumn && !districtColumn)) return null;

  return {
    schema,
    table,
    geomColumn,
    provinceColumn,
    districtColumn,
    schemaSql: quoteIdent(schema, 'reference schema'),
    tableSql: quoteIdent(table, 'reference table'),
    geomSql: quoteIdent(geomColumn, 'reference geometry column'),
    provinceSql: provinceColumn ? quoteIdent(provinceColumn, 'reference province column') : null,
    districtSql: districtColumn ? quoteIdent(districtColumn, 'reference district column') : null,
  };
};

const MAP_FILE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.tif',
  '.tiff',
  '.pdf',
  '.geojson',
  '.kml',
  '.kmz',
  '.shp',
  '.gpkg',
  '.svg',
]);

const ALLOWED_MAP_CLASSIFICATIONS = new Set([
  'rural development industrialization maps',
  'soil and gis maps',
]);

const DOCUMENT_FILE_EXTENSIONS = new Set([
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.txt',
  '.rtf',
  '.ppt',
  '.pptx',
]);

const RASTER_FILE_EXTENSIONS = new Set([
  '.tif',
  '.tiff',
]);

const detectLibraryKind = (filename) => {
  const ext = String(path.extname(filename || '')).toLowerCase();
  if (DOCUMENT_FILE_EXTENSIONS.has(ext)) return 'document';
  if (MAP_FILE_EXTENSIONS.has(ext)) return 'map';
  return 'map';
};

const ensureLibraryTable = async () => {
  const schemaSql = quoteIdent(config.defaults.schema, 'schema');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${schemaSql}.uploaded_library_items (
      id BIGSERIAL PRIMARY KEY,
      kind TEXT NOT NULL CHECK (kind IN ('map', 'document')),
      title TEXT NOT NULL,
      file_ext TEXT NOT NULL,
      classification TEXT NOT NULL,
      sub_classification TEXT,
      rel_path TEXT NOT NULL UNIQUE,
      abs_path TEXT NOT NULL,
      file_size BIGINT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
};

const walkFiles = (rootDir) => {
  const files = [];
  const stack = [rootDir];

  while (stack.length) {
    const current = stack.pop();
    let entries = [];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      const abs = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(abs);
      } else if (entry.isFile()) {
        files.push(abs);
      }
    }
  }

  return files;
};

const syncUploadedLibrary = async () => {
  const baseDir = path.resolve(config.paths.uploadsMapsDir);
  if (!fs.existsSync(baseDir)) {
    return { scanned: 0, insertedOrUpdated: 0, removed: 0, maps: 0, documents: 0 };
  }

  await ensureLibraryTable();

  const allFiles = walkFiles(baseDir);
  const schemaSql = quoteIdent(config.defaults.schema, 'schema');
  const seenRelPaths = [];
  let maps = 0;
  let documents = 0;
  let insertedOrUpdated = 0;

  for (const absPath of allFiles) {
    const stat = fs.statSync(absPath);
    const relPath = path.relative(baseDir, absPath).split(path.sep).join('/');
    const parts = relPath.split('/').filter(Boolean);
    const classification = parts[0] || 'Uncategorized';
    const subClassification = parts.length > 2 ? parts.slice(1, -1).join(' / ') : (parts[1] ? parts[1] : '');
    const title = path.basename(absPath, path.extname(absPath));
    const fileExt = String(path.extname(absPath || '')).toLowerCase() || '';
    const kind = detectLibraryKind(absPath);
    const classificationKey = classification.trim().toLowerCase().replace(/\s+/g, ' ');

    if (kind === 'map' && !ALLOWED_MAP_CLASSIFICATIONS.has(classificationKey)) {
      // Keep map categories aligned to approved Desktop/MAPS folders only.
      continue;
    }

    if (kind === 'map') maps += 1;
    if (kind === 'document') documents += 1;

    const result = await pool.query(
      `
      INSERT INTO ${schemaSql}.uploaded_library_items
      (kind, title, file_ext, classification, sub_classification, rel_path, abs_path, file_size, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8, now())
      ON CONFLICT (rel_path)
      DO UPDATE SET
        kind = EXCLUDED.kind,
        title = EXCLUDED.title,
        file_ext = EXCLUDED.file_ext,
        classification = EXCLUDED.classification,
        sub_classification = EXCLUDED.sub_classification,
        abs_path = EXCLUDED.abs_path,
        file_size = EXCLUDED.file_size,
        updated_at = now()
      RETURNING id;
      `,
      [kind, title, fileExt, classification, subClassification || null, relPath, absPath, Number(stat.size || 0)]
    );

    if (result.rows.length > 0) insertedOrUpdated += 1;
    seenRelPaths.push(relPath);
  }

  let removed = 0;
  if (seenRelPaths.length > 0) {
    const cleanup = await pool.query(
      `
      DELETE FROM ${schemaSql}.uploaded_library_items
      WHERE rel_path <> ALL($1::text[]);
      `,
      [seenRelPaths]
    );
    removed = cleanup.rowCount || 0;
  } else {
    const cleanup = await pool.query(`DELETE FROM ${schemaSql}.uploaded_library_items;`);
    removed = cleanup.rowCount || 0;
  }

  return {
    scanned: allFiles.length,
    insertedOrUpdated,
    removed,
    maps,
    documents,
  };
};

const syncUploadedRastersToTable = async ({ schema, table, rasterColumn }) => {
  const schemaSql = quoteIdent(schema, 'raster schema');
  const tableSql = quoteIdent(table, 'raster table');
  const rasterSql = quoteIdent(rasterColumn, 'raster column');
  const librarySchemaSql = quoteIdent(config.defaults.schema, 'library schema');

  await ensureLibraryTable();
  await syncUploadedLibrary();

  const rasterFiles = await pool.query(
    `
    SELECT rel_path, abs_path
    FROM ${librarySchemaSql}.uploaded_library_items
    WHERE kind = 'map'
      AND lower(file_ext) = ANY($1::text[])
    ORDER BY rel_path;
    `,
    [Array.from(RASTER_FILE_EXTENSIONS)]
  );

  if (!rasterFiles.rows.length) {
    return { scanned: 0, inserted: 0, skipped: 0, failed: 0 };
  }

  const existingResult = await pool.query(
    `
    SELECT COALESCE(filename::text, '') AS filename
    FROM ${schemaSql}.${tableSql}
    WHERE ${rasterSql} IS NOT NULL;
    `
  );

  const existingNames = new Set(existingResult.rows.map((row) => String(row.filename || '').trim()).filter(Boolean));
  let inserted = 0;
  let skipped = 0;
  let failed = 0;

  for (const item of rasterFiles.rows) {
    const mapName = String(item.rel_path || '').trim();
    const absPath = String(item.abs_path || '').trim();

    if (!mapName || !absPath) {
      skipped += 1;
      continue;
    }
    if (existingNames.has(mapName)) {
      skipped += 1;
      continue;
    }
    if (!fs.existsSync(absPath)) {
      failed += 1;
      continue;
    }

    try {
      const rasterBytes = fs.readFileSync(absPath);
      await pool.query(
        `
        INSERT INTO ${schemaSql}.${tableSql} (${rasterSql}, filename)
        VALUES (ST_FromGDALRaster($1::bytea), $2);
        `,
        [rasterBytes, mapName]
      );
      existingNames.add(mapName);
      inserted += 1;
    } catch {
      failed += 1;
    }
  }

  return {
    scanned: rasterFiles.rows.length,
    inserted,
    skipped,
    failed,
  };
};

const parseIdentifierList = (raw) => {
  if (!raw) return [];
  const values = String(raw)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const unique = [];
  for (const value of values) {
    if (!isSafeIdentifier(value)) throw new Error(`Invalid column name: ${value}`);
    if (!unique.includes(value)) unique.push(value);
  }

  return unique.slice(0, 30);
};

const styleKey = (schema, table) => `${schema}.${table}`;

const validateLayerStyle = (input) => {
  const style = input || {};
  const hexRe = /^#[0-9A-Fa-f]{6}$/;

  const result = {
    strokeColor: '#0b6a6a',
    fillColor: '#29b7b7',
    strokeWidth: 2,
    fillOpacity: 0.3,
    pointRadius: 6,
    pointFillOpacity: 0.9,
  };

  if (style.strokeColor !== undefined) {
    if (!hexRe.test(String(style.strokeColor))) throw new Error('strokeColor must be a hex color like #0b6a6a');
    result.strokeColor = style.strokeColor;
  }
  if (style.fillColor !== undefined) {
    if (!hexRe.test(String(style.fillColor))) throw new Error('fillColor must be a hex color like #29b7b7');
    result.fillColor = style.fillColor;
  }
  if (style.strokeWidth !== undefined) {
    const value = Number(style.strokeWidth);
    if (!Number.isFinite(value) || value < 1 || value > 12) throw new Error('strokeWidth must be between 1 and 12');
    result.strokeWidth = value;
  }
  if (style.fillOpacity !== undefined) {
    const value = Number(style.fillOpacity);
    if (!Number.isFinite(value) || value < 0 || value > 1) throw new Error('fillOpacity must be between 0 and 1');
    result.fillOpacity = value;
  }
  if (style.pointRadius !== undefined) {
    const value = Number(style.pointRadius);
    if (!Number.isFinite(value) || value < 2 || value > 20) throw new Error('pointRadius must be between 2 and 20');
    result.pointRadius = value;
  }
  if (style.pointFillOpacity !== undefined) {
    const value = Number(style.pointFillOpacity);
    if (!Number.isFinite(value) || value < 0 || value > 1) throw new Error('pointFillOpacity must be between 0 and 1');
    result.pointFillOpacity = value;
  }

  return result;
};

const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const [scheme, token] = authHeader.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Authentication required.' });
  }

  try {
    const payload = verifyToken(token);
    const user = users.find((item) => item.email === payload.sub);
    if (!user || !user.active) {
      return res.status(401).json({ message: 'User is inactive or does not exist.' });
    }
    req.user = { email: user.email, role: user.role };
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token.', error: error.message });
  }
};

const requireRole = (roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Insufficient permissions.' });
  }
  return next();
};

app.post('/api/auth/login', (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password || '');

  if (!isValidArdaEmail(email)) {
    return res.status(400).json({ message: `Use a valid @${config.auth.allowedDomain} email address.` });
  }

  const user = users.find((item) => item.email === email);
  if (!user || !user.active) {
    return res.status(401).json({ message: 'Invalid credentials or inactive account.' });
  }

  if (!verifyPassword(password, user.salt, user.passwordHash)) {
    return res.status(401).json({ message: 'Invalid credentials or inactive account.' });
  }

  const token = issueToken({ sub: user.email, role: user.role });
  return res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/register', (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password || '');

  if (!isValidArdaEmail(email)) {
    return res.status(400).json({ message: `Use a valid @${config.auth.allowedDomain} email address.` });
  }

  try {
    validatePasswordStrength(password);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  if (users.some((item) => item.email === email)) {
    return res.status(409).json({ message: 'An account with this email already exists.' });
  }

  const passwordRecord = createPasswordRecord(password);
  const now = new Date().toISOString();
  const user = {
    email,
    role: 'viewer',
    active: true,
    salt: passwordRecord.salt,
    passwordHash: passwordRecord.passwordHash,
    createdAt: now,
    updatedAt: now,
  };

  users.push(user);
  persistUsers();

  return res.status(201).json({ message: 'Account created successfully.', user: sanitizeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = users.find((item) => item.email === req.user.email);
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/auth/request-reset', (req, res) => {
  pruneResetTokens();

  const email = normalizeEmail(req.body?.email);
  const genericMessage = 'If the account exists, a reset token has been issued.';

  if (!isValidArdaEmail(email)) {
    return res.json({ message: genericMessage });
  }

  const user = users.find((item) => item.email === email && item.active);
  if (!user) {
    return res.json({ message: genericMessage });
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  const now = Date.now();
  const expiresAt = now + config.auth.resetTokenTtlSeconds * 1000;
  resetTokens.push({ tokenHash, email, expiresAt, used: false, createdAt: now });
  persistResetTokens();

  const payload = { message: genericMessage };
  if (process.env.NODE_ENV !== 'production') {
    payload.resetToken = rawToken;
  }

  console.log(`Password reset token for ${email}: ${rawToken}`);
  return res.json(payload);
});

app.post('/api/auth/reset-password', (req, res) => {
  pruneResetTokens();

  const rawToken = String(req.body?.token || '').trim();
  const newPassword = String(req.body?.newPassword || '');

  if (!rawToken) return res.status(400).json({ message: 'Reset token is required.' });

  try {
    validatePasswordStrength(newPassword);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const tokenRecord = resetTokens.find((item) => item.tokenHash === tokenHash && !item.used && item.expiresAt > Date.now());

  if (!tokenRecord) {
    return res.status(400).json({ message: 'Invalid or expired reset token.' });
  }

  const user = users.find((item) => item.email === tokenRecord.email && item.active);
  if (!user) {
    return res.status(400).json({ message: 'Account not found or inactive.' });
  }

  const passwordRecord = createPasswordRecord(newPassword);
  user.salt = passwordRecord.salt;
  user.passwordHash = passwordRecord.passwordHash;
  user.updatedAt = new Date().toISOString();

  tokenRecord.used = true;

  persistUsers();
  persistResetTokens();

  return res.json({ message: 'Password reset successful.' });
});

app.get('/api/config', requireAuth, (req, res) => {
  res.json({
    defaults: config.defaults,
    role: req.user.role,
    emailDomain: config.auth.allowedDomain,
    database: {
      host: config.db.displayHost,
      port: config.db.displayPort,
      name: config.db.displayDatabase,
      user: config.db.displayUser,
    },
  });
});

app.get('/api/library/items', requireAuth, async (req, res) => {
  const schemaSql = quoteIdent(config.defaults.schema, 'schema');
  const kind = req.query.kind ? String(req.query.kind).trim().toLowerCase() : '';

  try {
    await ensureLibraryTable();
    await ensureDatabaseAssetsTable(config.defaults.schema);
    const rowCountResult = await pool.query(`SELECT count(*)::int AS n FROM ${schemaSql}.uploaded_library_items;`);
    if ((rowCountResult.rows[0]?.n || 0) === 0) {
      await syncUploadedLibrary();
    }

    const values = [];
    let where = '';
    if (kind === 'map' || kind === 'document') {
      values.push(kind);
      where = `WHERE kind = $${values.length}`;
    }

    const result = await pool.query(
      `
      SELECT
        concat('fs-', id::text) AS id,
        kind,
        title,
        file_ext AS "fileExt",
        classification,
        coalesce(sub_classification, '') AS "subClassification",
        rel_path AS "relPath",
        file_size AS "fileSize",
        updated_at AS "updatedAt"
      FROM ${schemaSql}.uploaded_library_items
      ${where}
      ORDER BY kind, classification, sub_classification NULLS FIRST, title;
      `,
      values
    );

    const dbWhereParts = [];
    const dbValues = [];
    if (kind === 'map' || kind === 'document') {
      dbValues.push(kind);
      dbWhereParts.push(`library_kind = $${dbValues.length}`);
    } else {
      dbWhereParts.push(`library_kind IN ('map', 'document')`);
    }

    const dbResult = await pool.query(
      `
      SELECT
        concat('db-', id::text) AS id,
        library_kind AS kind,
        title,
        file_ext AS "fileExt",
        coalesce(classification, CASE WHEN library_kind = 'document' THEN 'Landuse Reports' ELSE 'Uploaded Maps' END) AS classification,
        coalesce(sub_classification, '') AS "subClassification",
        original_filename AS "relPath",
        byte_size AS "fileSize",
        updated_at AS "updatedAt"
      FROM ${schemaSql}.uploaded_db_assets
      WHERE ${dbWhereParts.join(' AND ')}
      ORDER BY library_kind, classification, sub_classification NULLS FIRST, title;
      `,
      dbValues
    );

    const combinedRows = [...result.rows, ...dbResult.rows];

    const maps = combinedRows.filter(
      (row) =>
        row.kind === 'map' &&
        ALLOWED_MAP_CLASSIFICATIONS.has(String(row.classification || '').trim().toLowerCase())
    );
    const documents = combinedRows.filter((row) => row.kind === 'document');
    return res.json({ maps, documents, total: combinedRows.length });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load uploaded library.', error: error.message });
  }
});

app.post('/api/library/sync', requireAuth, requireRole(['editor', 'admin']), async (_req, res) => {
  try {
    const summary = await syncUploadedLibrary();
    return res.json({ message: 'Library sync complete.', ...summary });
  } catch (error) {
    return res.status(500).json({ message: 'Library sync failed.', error: error.message });
  }
});

app.get('/api/library/file/:id', requireAuth, async (req, res) => {
  const schemaSql = quoteIdent(config.defaults.schema, 'schema');
  const rawId = String(req.params.id || '').trim();

  try {
    if (/^db-\d+$/i.test(rawId)) {
      const id = Number(rawId.slice(3));
      const asset = await loadDatabaseAsset(id);
      if (!asset) return res.status(404).json({ message: 'File not found.' });

      const inlineMimeTypes = new Set(['application/pdf']);
      const isInline = String(asset.mimeType || '').startsWith('image/') || inlineMimeTypes.has(String(asset.mimeType || '').toLowerCase());
      const safeName = String(asset.originalFilename || asset.title || `asset_${id}`)
        .replace(/[^A-Za-z0-9._ -]+/g, '_');
      const disposition = req.query.download === '1' || !isInline ? 'attachment' : 'inline';
      res.setHeader('Content-Type', asset.mimeType || 'application/octet-stream');
      res.setHeader('Content-Length', String(asset.byteSize || 0));
      res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
      return res.send(asset.fileData);
    }

    const id = rawId.startsWith('fs-') ? Number(rawId.slice(3)) : Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid file id.' });
    }

    await ensureLibraryTable();
    const result = await pool.query(
      `
      SELECT id, title, file_ext, abs_path, rel_path
      FROM ${schemaSql}.uploaded_library_items
      WHERE id = $1;
      `,
      [id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'File not found.' });

    const item = result.rows[0];
    const baseDir = path.resolve(config.paths.uploadsMapsDir);
    const filePath = path.resolve(item.abs_path);
    if (!filePath.startsWith(baseDir) || !fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File path is unavailable.' });
    }

    const ext = String(item.file_ext || '').toLowerCase();
    const inlineExt = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.tif', '.tiff']);
    const disposition = req.query.download === '1' || !inlineExt.has(ext) ? 'attachment' : 'inline';
    const safeName = `${item.title || 'file'}${ext}`.replace(/[^A-Za-z0-9._ -]+/g, '_');
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
    return res.sendFile(filePath);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to open file.', error: error.message });
  }
});

app.get('/api/admin/users', requireAuth, requireRole(['admin']), (_req, res) => {
  res.json(users.map(sanitizeUser));
});

app.get('/api/admin/db-profile', requireAuth, requireRole(['admin']), (_req, res) => {
  res.json({
    profile: serializeDbProfileForClient(currentDbProfile),
    activeDatabase: {
      host: config.db.displayHost,
      port: config.db.displayPort,
      name: config.db.displayDatabase,
      user: config.db.displayUser,
    },
  });
});

app.post('/api/admin/db-profile/test', requireAuth, requireRole(['admin']), async (req, res) => {
  try {
    const candidateProfile = normalizeDbProfile(req.body || {}, currentDbProfile);
    const candidateDbConfig = buildDbConfig(candidateProfile.connection);
    const result = await testDbConnection(candidateDbConfig, candidateProfile.defaults.schema);
    return res.json({
      message: 'Database connection test successful.',
      result: {
        host: candidateDbConfig.displayHost,
        port: candidateDbConfig.displayPort,
        name: result.database_name,
        user: result.database_user,
        datasetCount: result.datasetCount,
        serverVersion: result.server_version,
      },
    });
  } catch (error) {
    return res.status(400).json({ message: 'Database connection test failed.', error: error.message });
  }
});

app.put('/api/admin/db-profile', requireAuth, requireRole(['admin']), async (req, res) => {
  try {
    const candidateProfile = normalizeDbProfile(req.body || {}, currentDbProfile);
    await activateDbProfile(candidateProfile, { persist: true });
    const verification = await testDbConnection(config.db, config.defaults.schema);
    return res.json({
      message: 'Database connection profile saved.',
      profile: serializeDbProfileForClient(currentDbProfile),
      activeDatabase: {
        host: config.db.displayHost,
        port: config.db.displayPort,
        name: verification.database_name,
        user: verification.database_user,
        datasetCount: verification.datasetCount,
      },
      defaults: config.defaults,
    });
  } catch (error) {
    return res.status(400).json({ message: 'Failed to save database connection profile.', error: error.message });
  }
});

app.post('/api/admin/import-geojson', requireAuth, requireRole(['admin']), async (req, res) => {
  const schema = String(req.body?.schema || config.defaults.schema || 'arda').trim();
  const tableName = String(req.body?.tableName || '').trim();
  const overwrite = Boolean(req.body?.overwrite);
  const makeDefault = Boolean(req.body?.makeDefault);
  const geojson = req.body?.geojson;

  if (!tableName) {
    return res.status(400).json({ message: 'Provide a table name for the uploaded dataset.' });
  }
  if (!geojson) {
    return res.status(400).json({ message: 'Provide a GeoJSON FeatureCollection to import.' });
  }

  try {
    const result = await importGeoJsonToPostgis({ schema, tableName, geojson, overwrite });

    if (makeDefault) {
      currentDbProfile = normalizeDbProfile(
        {
          connection: {},
          defaults: {
            ...currentDbProfile.defaults,
            schema: result.schema,
            table: result.table,
            geomColumn: 'geom',
            idColumn: 'id',
            nameColumn: 'name',
          },
        },
        currentDbProfile
      );
      config.defaults = { ...config.defaults, ...currentDbProfile.defaults };
      persistDbProfile();
    }

    return res.status(201).json({
      message: `Imported ${result.featureCount} feature(s) into ${result.schema}.${result.table}.`,
      importResult: result,
      defaults: config.defaults,
    });
  } catch (error) {
    return res.status(400).json({ message: 'GeoJSON import failed.', error: error.message });
  }
});

app.post('/api/admin/import-csv', requireAuth, requireRole(['admin']), async (req, res) => {
  const schema = String(req.body?.schema || config.defaults.schema || 'arda').trim();
  const tableName = String(req.body?.tableName || '').trim();
  const overwrite = Boolean(req.body?.overwrite);
  const makeDefault = Boolean(req.body?.makeDefault);
  const csvText = req.body?.csvText;
  const latitudeColumn = String(req.body?.latitudeColumn || '').trim();
  const longitudeColumn = String(req.body?.longitudeColumn || '').trim();

  if (!tableName) {
    return res.status(400).json({ message: 'Provide a table name for the uploaded CSV dataset.' });
  }
  if (!csvText) {
    return res.status(400).json({ message: 'Provide a CSV file to import.' });
  }

  try {
    const result = await importCsvToPostgres({
      schema,
      tableName,
      csvText,
      overwrite,
      latitudeColumn,
      longitudeColumn,
    });

    if (makeDefault && result.hasGeometry) {
      const nextNameColumn = result.propertyColumns.includes('name')
        ? 'name'
        : (result.propertyColumns[0] || 'id');
      currentDbProfile = normalizeDbProfile(
        {
          connection: {},
          defaults: {
            ...currentDbProfile.defaults,
            schema: result.schema,
            table: result.table,
            geomColumn: result.geomColumn,
            idColumn: 'id',
            nameColumn: nextNameColumn,
            propertyColumns: result.propertyColumns.join(','),
          },
        },
        currentDbProfile
      );
      config.defaults = { ...config.defaults, ...currentDbProfile.defaults };
      persistDbProfile();
    }

    return res.status(201).json({
      message: `Imported ${result.rowCount} row(s) into ${result.schema}.${result.table}.`,
      importResult: result,
      defaults: config.defaults,
    });
  } catch (error) {
    return res.status(400).json({ message: 'CSV import failed.', error: error.message });
  }
});

app.post('/api/admin/import-shapefile', requireAuth, requireRole(['admin']), async (req, res) => {
  const schema = String(req.body?.schema || config.defaults.schema || 'arda').trim();
  const tableName = String(req.body?.tableName || '').trim();
  const overwrite = Boolean(req.body?.overwrite);
  const makeDefault = Boolean(req.body?.makeDefault);
  const srid = Number(req.body?.srid || 0);
  const files = Array.isArray(req.body?.files) ? req.body.files : [];

  if (!tableName) {
    return res.status(400).json({ message: 'Provide a table name for the shapefile import.' });
  }
  if (!files.length) {
    return res.status(400).json({ message: 'Upload the shapefile parts before importing.' });
  }

  try {
    const result = await importShapefileToPostgis({ schema, tableName, files, overwrite, srid });

    if (makeDefault) {
      const shapefileColumns = Array.isArray(result.columns) ? result.columns : [];
      const nextIdColumn = shapefileColumns.includes('gid')
        ? 'gid'
        : (shapefileColumns.includes('id') ? 'id' : (shapefileColumns[0] || 'gid'));
      const nextNameColumn = shapefileColumns.includes('name')
        ? 'name'
        : (
            shapefileColumns.find((column) => String(column).toLowerCase().includes('name')) ||
            nextIdColumn
          );
      currentDbProfile = normalizeDbProfile(
        {
          connection: {},
          defaults: {
            ...currentDbProfile.defaults,
            schema: result.schema,
            table: result.table,
            geomColumn: result.geomColumn,
            idColumn: nextIdColumn,
            nameColumn: nextNameColumn,
            propertyColumns: shapefileColumns
              .filter((column) => column !== result.geomColumn && column !== nextIdColumn)
              .join(','),
          },
        },
        currentDbProfile
      );
      config.defaults = { ...config.defaults, ...currentDbProfile.defaults };
      persistDbProfile();
    }

    return res.status(201).json({
      message: `Imported ${result.rowCount} shapefile feature(s) into ${result.schema}.${result.table}.`,
      importResult: result,
      defaults: config.defaults,
    });
  } catch (error) {
    return res.status(400).json({ message: 'Shapefile import failed.', error: error.message });
  }
});

app.post('/api/admin/import-raster', requireAuth, requireRole(['admin']), async (req, res) => {
  const schema = String(req.body?.schema || config.defaults.schema || 'arda').trim();
  const tableName = String(req.body?.tableName || '').trim();
  const overwrite = Boolean(req.body?.overwrite);
  const srid = Number(req.body?.srid || 0);
  const files = Array.isArray(req.body?.files) ? req.body.files : [];

  if (!tableName) {
    return res.status(400).json({ message: 'Provide a table name for the GeoTIFF import.' });
  }
  if (!files.length) {
    return res.status(400).json({ message: 'Choose at least one GeoTIFF file to import.' });
  }

  try {
    const result = await importRasterToPostgis({ schema, tableName, files, overwrite, srid });
    return res.status(201).json({
      message: `Imported ${result.rowCount} raster row(s) into ${result.schema}.${result.table}.`,
      importResult: result,
    });
  } catch (error) {
    return res.status(400).json({ message: 'GeoTIFF import failed.', error: error.message });
  }
});

app.get('/api/admin/db-assets', requireAuth, requireRole(['admin']), async (_req, res) => {
  try {
    const items = await listDatabaseAssets();
    return res.json({ items, total: items.length });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load database-backed files.', error: error.message });
  }
});

app.post('/api/admin/db-assets', requireAuth, requireRole(['admin']), async (req, res) => {
  const title = String(req.body?.title || '').trim();
  const libraryKind = String(req.body?.libraryKind || '').trim().toLowerCase();
  const classification = String(req.body?.classification || '').trim();
  const subClassification = String(req.body?.subClassification || '').trim();
  const files = Array.isArray(req.body?.files) ? req.body.files : [];

  if (!files.length) {
    return res.status(400).json({ message: 'Choose at least one image or document file to store.' });
  }
  if (libraryKind && !['map', 'document'].includes(libraryKind)) {
    return res.status(400).json({ message: 'Library kind must be map or document.' });
  }
  if (libraryKind === 'map' && !ALLOWED_MAP_CLASSIFICATIONS.has(classification.trim().toLowerCase())) {
    return res.status(400).json({
      message: 'Map uploads must use an approved map category.',
      allowedCategories: Array.from(ALLOWED_MAP_CLASSIFICATIONS),
    });
  }

  try {
    const inserted = await storeBinaryAssetsInDatabase({
      files,
      title,
      uploadedBy: req.user?.email || '',
      libraryKind,
      classification,
      subClassification,
    });
    return res.status(201).json({
      message: `Stored ${inserted.length} file(s) in PostgreSQL.`,
      items: inserted,
    });
  } catch (error) {
    return res.status(400).json({ message: 'Database file upload failed.', error: error.message });
  }
});

app.get('/api/admin/db-assets/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: 'Invalid database asset id.' });
  }

  try {
    const asset = await loadDatabaseAsset(id);
    if (!asset) {
      return res.status(404).json({ message: 'Database asset not found.' });
    }

    const inlineTypes = new Set(['image', 'application/pdf']);
    const safeName = String(asset.originalFilename || asset.title || `asset_${asset.id}`)
      .replace(/[^A-Za-z0-9._ -]+/g, '_');
    const disposition = req.query.download === '1' || !inlineTypes.has(asset.assetKind) && !String(asset.mimeType || '').startsWith('image/')
      ? 'attachment'
      : 'inline';

    res.setHeader('Content-Type', asset.mimeType || 'application/octet-stream');
    res.setHeader('Content-Length', String(asset.byteSize || 0));
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
    return res.send(asset.fileData);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to open database asset.', error: error.message });
  }
});

app.post('/api/admin/users', requireAuth, requireRole(['admin']), (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password || '');
  const role = String(req.body?.role || 'viewer').toLowerCase();

  if (!isValidArdaEmail(email)) {
    return res.status(400).json({ message: `Email must end with @${config.auth.allowedDomain}.` });
  }

  if (!['viewer', 'editor', 'admin'].includes(role)) {
    return res.status(400).json({ message: 'Role must be viewer, editor, or admin.' });
  }

  try {
    validatePasswordStrength(password);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  if (users.some((item) => item.email === email)) {
    return res.status(409).json({ message: 'User already exists.' });
  }

  const passwordRecord = createPasswordRecord(password);
  const now = new Date().toISOString();
  const user = {
    email,
    role,
    active: true,
    salt: passwordRecord.salt,
    passwordHash: passwordRecord.passwordHash,
    createdAt: now,
    updatedAt: now,
  };

  users.push(user);
  persistUsers();

  return res.status(201).json({ message: 'User created.', user: sanitizeUser(user) });
});

app.patch('/api/admin/users/:email', requireAuth, requireRole(['admin']), (req, res) => {
  const targetEmail = normalizeEmail(req.params.email);
  const role = req.body?.role;
  const active = req.body?.active;

  const user = users.find((item) => item.email === targetEmail);
  if (!user) return res.status(404).json({ message: 'User not found.' });

  if (role !== undefined) {
    const normalizedRole = String(role).toLowerCase();
    if (!['viewer', 'editor', 'admin'].includes(normalizedRole)) {
      return res.status(400).json({ message: 'Role must be viewer, editor, or admin.' });
    }
    user.role = normalizedRole;
  }

  if (active !== undefined) {
    user.active = Boolean(active);
  }

  user.updatedAt = new Date().toISOString();
  persistUsers();

  return res.json({ message: 'User updated.', user: sanitizeUser(user) });
});

app.get('/api/datasets', requireAuth, async (_req, res) => {
  const sql = `
    SELECT
      f_table_schema AS schema_name,
      f_table_name AS table_name,
      f_geometry_column AS geom_column,
      type,
      srid
    FROM geometry_columns
    ORDER BY f_table_schema, f_table_name;
  `;

  try {
    const result = await pool.query(sql);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch datasets.', error: error.message });
  }
});

app.get('/api/styles', requireAuth, (_req, res) => {
  res.json(layerStyles);
});

app.get('/api/styles/:schema/:table', requireAuth, (req, res) => {
  const schema = req.params.schema;
  const table = req.params.table;
  const key = styleKey(schema, table);
  res.json({ key, style: layerStyles[key] || null });
});

app.put('/api/styles/:schema/:table', requireAuth, requireRole(['editor', 'admin']), (req, res) => {
  const schema = req.params.schema;
  const table = req.params.table;

  try {
    quoteIdent(schema, 'schema');
    quoteIdent(table, 'table');
    const style = validateLayerStyle(req.body || {});
    const key = styleKey(schema, table);
    layerStyles[key] = style;
    persistStyles();
    return res.json({ message: 'Layer style saved.', key, style });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
});

app.get('/api/filter-options', requireAuth, async (req, res) => {
  const schema = req.query.schema || config.defaults.schema;
  const table = req.query.table || config.defaults.table;
  const geomColumn = req.query.geomColumn || config.defaults.geomColumn;
  const nameColumn = req.query.nameColumn || config.defaults.nameColumn;
  const province = req.query.province ? String(req.query.province).trim() : '';
  const district = req.query.district ? String(req.query.district).trim() : '';

  if (!table) {
    return res.status(400).json({ message: 'Missing table. Set DEFAULT_TABLE or pass ?table=...' });
  }

  let schemaSql;
  let tableSql;
  let geomSql;

  try {
    schemaSql = quoteIdent(schema, 'schema');
    tableSql = quoteIdent(table, 'table');
    geomSql = quoteIdent(geomColumn, 'geom column');
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  try {
    const columnCheck = await pool.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = $1 AND table_name = $2;
      `,
      [schema, table]
    );

    const availableColumns = columnCheck.rows.map((row) => row.column_name);
    if (!availableColumns.length) {
      return res.status(400).json({ message: `Table not found: ${schema}.${table}` });
    }

    if (!availableColumns.includes(geomColumn)) {
      return res.status(400).json({
        message: `Geometry column "${geomColumn}" does not exist in ${schema}.${table}.`,
        availableColumns,
      });
    }

    const provinceColumn = findBestColumnMatch(availableColumns, PROVINCE_COLUMN_ALIASES);
    const districtColumn = findBestColumnMatch(availableColumns, DISTRICT_COLUMN_ALIASES);
    const resolvedNameColumn = availableColumns.includes(nameColumn)
      ? nameColumn
      : (
          findBestColumnMatch(availableColumns, NAME_COLUMN_ALIASES) ||
          (availableColumns.includes(config.defaults.idColumn) ? config.defaults.idColumn : '')
        );
    const refLocation = await resolveLocationReference();
    const shouldDeriveProvince = !provinceColumn && Boolean(refLocation?.provinceColumn);
    const shouldDeriveDistrict = !districtColumn && Boolean(refLocation?.districtColumn);
    const provinces = [];
    const districts = [];
    const names = [];
    const sourceGeomSql = `src.${geomSql}`;

    if (provinceColumn) {
      const provinceSql = quoteIdent(provinceColumn, 'province column');
      const provinceResult = await pool.query(
        `
        SELECT DISTINCT TRIM(${provinceSql}::text) AS value
        FROM ${schemaSql}.${tableSql}
        WHERE ${geomSql} IS NOT NULL
          AND ${provinceSql} IS NOT NULL
          AND TRIM(${provinceSql}::text) <> ''
        ORDER BY value
        LIMIT 1000;
        `
      );
      provinces.push(...provinceResult.rows.map((row) => row.value).filter(Boolean));
    } else if (shouldDeriveProvince) {
      const provinceResult = await pool.query(
        `
        SELECT DISTINCT TRIM(loc.province::text) AS value
        FROM ${schemaSql}.${tableSql} AS src
        LEFT JOIN LATERAL (
          SELECT ${refLocation.provinceSql}::text AS province
          FROM ${refLocation.schemaSql}.${refLocation.tableSql} AS ref
          WHERE ref.${refLocation.geomSql} IS NOT NULL
          ORDER BY ${sourceGeomSql} <-> ref.${refLocation.geomSql}
          LIMIT 1
        ) AS loc ON true
        WHERE ${sourceGeomSql} IS NOT NULL
          AND loc.province IS NOT NULL
          AND TRIM(loc.province::text) <> ''
        ORDER BY value
        LIMIT 1000;
        `
      );
      provinces.push(...provinceResult.rows.map((row) => row.value).filter(Boolean));
    }

    if (districtColumn) {
      const districtSql = quoteIdent(districtColumn, 'district column');
      const params = [];
      const filters = [
        `${geomSql} IS NOT NULL`,
        `${districtSql} IS NOT NULL`,
        `TRIM(${districtSql}::text) <> ''`,
      ];

      if (province && provinceColumn) {
        const provinceSql = quoteIdent(provinceColumn, 'province column');
        params.push(`%${province}%`);
        filters.push(`${provinceSql}::text ILIKE $${params.length}`);
      }

      const districtResult = await pool.query(
        `
        SELECT DISTINCT TRIM(${districtSql}::text) AS value
        FROM ${schemaSql}.${tableSql}
        WHERE ${filters.join(' AND ')}
        ORDER BY value
        LIMIT 1000;
        `,
        params
      );
      districts.push(...districtResult.rows.map((row) => row.value).filter(Boolean));
    } else if (shouldDeriveDistrict) {
      const params = [];
      const filters = [
        `${sourceGeomSql} IS NOT NULL`,
        `loc.district IS NOT NULL`,
        `TRIM(loc.district::text) <> ''`,
      ];

      if (province) {
        params.push(`%${province}%`);
        if (provinceColumn) {
          const provinceSql = quoteIdent(provinceColumn, 'province column');
          filters.push(`src.${provinceSql}::text ILIKE $${params.length}`);
        } else if (shouldDeriveProvince) {
          filters.push(`loc.province::text ILIKE $${params.length}`);
        }
      }

      const districtResult = await pool.query(
        `
        SELECT DISTINCT TRIM(loc.district::text) AS value
        FROM ${schemaSql}.${tableSql} AS src
        LEFT JOIN LATERAL (
          SELECT
            ${refLocation.provinceSql ? `${refLocation.provinceSql}::text` : 'NULL::text'} AS province,
            ${refLocation.districtSql ? `${refLocation.districtSql}::text` : 'NULL::text'} AS district
          FROM ${refLocation.schemaSql}.${refLocation.tableSql} AS ref
          WHERE ref.${refLocation.geomSql} IS NOT NULL
          ORDER BY ${sourceGeomSql} <-> ref.${refLocation.geomSql}
          LIMIT 1
        ) AS loc ON true
        WHERE ${filters.join(' AND ')}
        ORDER BY value
        LIMIT 1000;
        `,
        params
      );
      districts.push(...districtResult.rows.map((row) => row.value).filter(Boolean));
    }

    if (resolvedNameColumn) {
      const nameSql = quoteIdent(resolvedNameColumn, 'name column');
      const params = [];
      const filters = [
        `${geomSql} IS NOT NULL`,
        `${nameSql} IS NOT NULL`,
        `TRIM(${nameSql}::text) <> ''`,
      ];

      if (province && provinceColumn) {
        params.push(`%${province}%`);
        const provinceSql = quoteIdent(provinceColumn, 'province column');
        filters.push(`src.${provinceSql}::text ILIKE $${params.length}`);
      } else if (province && shouldDeriveProvince) {
        params.push(`%${province}%`);
        filters.push(`loc.province::text ILIKE $${params.length}`);
      }
      if (district && districtColumn) {
        params.push(`%${district}%`);
        const districtSql = quoteIdent(districtColumn, 'district column');
        filters.push(`src.${districtSql}::text ILIKE $${params.length}`);
      } else if (district && shouldDeriveDistrict) {
        params.push(`%${district}%`);
        filters.push(`loc.district::text ILIKE $${params.length}`);
      }

      const nameResult = await pool.query(
        `
        SELECT DISTINCT TRIM(${nameSql}::text) AS value
        FROM ${schemaSql}.${tableSql} AS src
        LEFT JOIN LATERAL (
          SELECT
            ${shouldDeriveProvince ? `${refLocation.provinceSql}::text` : 'NULL::text'} AS province,
            ${shouldDeriveDistrict ? `${refLocation.districtSql}::text` : 'NULL::text'} AS district
          FROM ${refLocation ? `${refLocation.schemaSql}.${refLocation.tableSql} AS ref` : '(SELECT NULL::text AS province, NULL::text AS district) AS ref'}
          ${refLocation ? `WHERE ref.${refLocation.geomSql} IS NOT NULL
          ORDER BY ${sourceGeomSql} <-> ref.${refLocation.geomSql}
          LIMIT 1` : ''}
        ) AS loc ON true
        WHERE ${filters.join(' AND ')}
        ORDER BY value
        LIMIT 5000;
        `,
        params
      );
      names.push(...nameResult.rows.map((row) => row.value).filter(Boolean));
    }

    return res.json({
      schema,
      table,
      nameColumn: resolvedNameColumn || null,
      provinceColumn: provinceColumn || (shouldDeriveProvince ? '__derived_province' : null),
      districtColumn: districtColumn || (shouldDeriveDistrict ? '__derived_district' : null),
      provinces,
      districts,
      names,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load filter options.', error: error.message });
  }
});

app.get('/api/features', requireAuth, async (req, res) => {
  const schema = req.query.schema || config.defaults.schema;
  const table = req.query.table || config.defaults.table;
  const geomColumn = req.query.geomColumn || config.defaults.geomColumn;
  const idColumn = req.query.idColumn || config.defaults.idColumn;
  const nameColumn = req.query.nameColumn || config.defaults.nameColumn;
  const hasPropertyColumnsParam = Object.prototype.hasOwnProperty.call(req.query, 'propertyColumns');
  const propertyColumnsRaw = hasPropertyColumnsParam
    ? String(req.query.propertyColumns || '')
    : config.defaults.propertyColumns;
  const nameFilter = req.query.name ? String(req.query.name).trim() : '';
  const provinceFilter = req.query.province ? String(req.query.province).trim() : '';
  const districtFilter = req.query.district ? String(req.query.district).trim() : '';
  const filterColumn = req.query.filterColumn ? String(req.query.filterColumn).trim() : '';
  const filterValue = req.query.filterValue ? String(req.query.filterValue).trim() : '';
  const search = req.query.q ? String(req.query.q).trim() : '';
  const limit = Number(req.query.limit || 2000);

  if (!table) {
    return res.status(400).json({ message: 'Missing table. Set DEFAULT_TABLE or pass ?table=...' });
  }

  if (!Number.isInteger(limit) || limit <= 0 || limit > 10000) {
    return res.status(400).json({ message: 'Invalid limit. Use an integer between 1 and 10000.' });
  }

  let schemaSql;
  let tableSql;
  let geomSql;
  let idSql;
  let nameSql;
  let propertyColumns;

  try {
    schemaSql = quoteIdent(schema, 'schema');
    tableSql = quoteIdent(table, 'table');
    geomSql = quoteIdent(geomColumn, 'geom column');
    idSql = quoteIdent(idColumn, 'id column');
    nameSql = quoteIdent(nameColumn, 'name column');
    propertyColumns = parseIdentifierList(propertyColumnsRaw);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  try {
    const columnCheck = await pool.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = $1 AND table_name = $2;
      `,
      [schema, table]
    );

    const availableColumns = columnCheck.rows.map((row) => row.column_name);
    if (availableColumns.length === 0) {
      return res.status(400).json({ message: `Table not found: ${schema}.${table}` });
    }

    if (!availableColumns.includes(geomColumn)) {
      return res.status(400).json({
        message: `Geometry column "${geomColumn}" does not exist in ${schema}.${table}.`,
        availableColumns,
      });
    }

    if (!availableColumns.includes(idColumn)) {
      return res.status(400).json({
        message: `ID column "${idColumn}" does not exist in ${schema}.${table}.`,
        availableColumns,
      });
    }

    const resolvedNameColumn = availableColumns.includes(nameColumn)
      ? nameColumn
      : (findBestColumnMatch(availableColumns, NAME_COLUMN_ALIASES) || idColumn);
    nameSql = quoteIdent(resolvedNameColumn, 'name column');

    const excludedDetailColumns = new Set([
      geomColumn.toLowerCase(),
      'geom',
      'geo',
      'fid',
      'type',
      'model',
    ]);

    const shouldAutoIncludeAll = !hasPropertyColumnsParam || String(propertyColumnsRaw || '').trim() === '';

    const autoPropertyColumns = availableColumns.filter((column) => {
      const lower = column.toLowerCase();
      return !excludedDetailColumns.has(lower) && column !== idColumn && column !== resolvedNameColumn;
    });

    const validPropertyColumns = shouldAutoIncludeAll
      ? autoPropertyColumns
      : propertyColumns.filter((column) => availableColumns.includes(column));
    const refLocation = await resolveLocationReference();

    const valueParams = [];
    const whereParts = [`${geomSql} IS NOT NULL`];
    if (search) {
      const searchTargets = Array.from(new Set([resolvedNameColumn, ...validPropertyColumns]));
      const predicates = searchTargets.map((column) => {
        const paramIndex = valueParams.length + 1;
        valueParams.push(`%${search}%`);
        return `${quoteIdent(column, `${column} column`)}::text ILIKE $${paramIndex}`;
      });
      if (predicates.length > 0) whereParts.push(`(${predicates.join(' OR ')})`);
    }

    if (nameFilter) {
      const paramIndex = valueParams.length + 1;
      valueParams.push(`%${nameFilter}%`);
      whereParts.push(`${nameSql}::text ILIKE $${paramIndex}`);
    }

    const addFallbackKeywordFilter = (keyword) => {
      const searchTargets = Array.from(
        new Set(
          availableColumns.filter((column) => column !== geomColumn && column !== idColumn)
        )
      );
      const predicates = searchTargets.map((column) => {
        const paramIndex = valueParams.length + 1;
        valueParams.push(`%${keyword}%`);
        return `${quoteIdent(column, `${column} column`)}::text ILIKE $${paramIndex}`;
      });
      if (predicates.length > 0) {
        whereParts.push(`(${predicates.join(' OR ')})`);
        return true;
      }
      return false;
    };

    if (provinceFilter) {
      const provinceColumn = findBestColumnMatch(availableColumns, PROVINCE_COLUMN_ALIASES);
      if (provinceColumn) {
        const provinceSql = quoteIdent(provinceColumn, 'province column');
        const paramIndex = valueParams.length + 1;
        valueParams.push(`%${provinceFilter}%`);
        whereParts.push(`${provinceSql}::text ILIKE $${paramIndex}`);
      } else if (refLocation?.provinceSql) {
        const derivedProvinceExpr = `
          (
            SELECT ${refLocation.provinceSql}::text
            FROM ${refLocation.schemaSql}.${refLocation.tableSql} AS ref
            WHERE ref.${refLocation.geomSql} IS NOT NULL
            ORDER BY ${geomSql} <-> ref.${refLocation.geomSql}
            LIMIT 1
          )
        `;
        const paramIndex = valueParams.length + 1;
        valueParams.push(`%${provinceFilter}%`);
        whereParts.push(`${derivedProvinceExpr} ILIKE $${paramIndex}`);
      } else {
        addFallbackKeywordFilter(provinceFilter);
      }
    }

    if (districtFilter) {
      const districtColumn = findBestColumnMatch(availableColumns, DISTRICT_COLUMN_ALIASES);
      if (districtColumn) {
        const districtSql = quoteIdent(districtColumn, 'district column');
        const paramIndex = valueParams.length + 1;
        valueParams.push(`%${districtFilter}%`);
        whereParts.push(`${districtSql}::text ILIKE $${paramIndex}`);
      } else if (refLocation?.districtSql) {
        const derivedDistrictExpr = `
          (
            SELECT ${refLocation.districtSql}::text
            FROM ${refLocation.schemaSql}.${refLocation.tableSql} AS ref
            WHERE ref.${refLocation.geomSql} IS NOT NULL
            ORDER BY ${geomSql} <-> ref.${refLocation.geomSql}
            LIMIT 1
          )
        `;
        const paramIndex = valueParams.length + 1;
        valueParams.push(`%${districtFilter}%`);
        whereParts.push(`${derivedDistrictExpr} ILIKE $${paramIndex}`);
      } else {
        addFallbackKeywordFilter(districtFilter);
      }
    }

    if (filterColumn && filterValue) {
      if (!availableColumns.includes(filterColumn)) {
        return res.status(400).json({
          message: `Filter column "${filterColumn}" does not exist in ${schema}.${table}.`,
          availableColumns,
        });
      }
      const filterSql = quoteIdent(filterColumn, 'filter column');
      const paramIndex = valueParams.length + 1;
      valueParams.push(`%${filterValue}%`);
      whereParts.push(`${filterSql}::text ILIKE $${paramIndex}`);
    }

    const extraSelects = [];
    const extraMappers = [];

    validPropertyColumns.forEach((column, idx) => {
      if ([idColumn, resolvedNameColumn].includes(column)) return;
      const alias = `prop_${idx}`;
      extraSelects.push(`${quoteIdent(column, `${column} column`)}::text AS ${alias}`);
      extraMappers.push({ alias, column });
    });

    const limitIndex = valueParams.length + 1;
    valueParams.push(limit);

    const selectClause = [
      `${idSql}::text AS id`,
      `${nameSql}::text AS name`,
      ...extraSelects,
      `ST_AsGeoJSON(${geomSql}) AS geometry`,
    ].join(',\n      ');

    const sql = `
      SELECT
        ${selectClause}
      FROM ${schemaSql}.${tableSql}
      WHERE ${whereParts.join(' AND ')}
      LIMIT $${limitIndex};
    `;

    const { rows } = await pool.query(sql, valueParams);
    const key = styleKey(schema, table);
    const style = layerStyles[key] || null;

    const features = rows
      .filter((row) => row.geometry)
      .map((row) => {
        const props = { id: row.id, name: row.name };
        extraMappers.forEach((mapping) => {
          props[mapping.column] = row[mapping.alias];
        });

        return {
          type: 'Feature',
          id: row.id,
          properties: props,
          geometry: JSON.parse(row.geometry),
        };
      });

    res.json({
      type: 'FeatureCollection',
      metadata: {
        schema,
        table,
        geomColumn,
        idColumn,
        nameColumn: resolvedNameColumn,
        propertyColumns: extraMappers.map((m) => m.column),
        nameFilter,
        provinceFilter,
        districtFilter,
        filterColumn,
        filterValue,
        search,
        count: features.length,
        style,
        availableColumns,
      },
      features,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch features from PostGIS.', error: error.message });
  }
});

app.get('/api/raster-maps', requireAuth, async (req, res) => {
  const schema = req.query.schema || 'arda';
  const table = req.query.table || 'raster_images';
  const rasterColumn = req.query.rasterColumn || 'rast';
  const mapSearch = req.query.mapSearch ? String(req.query.mapSearch).trim() : '';

  let schemaSql;
  let tableSql;
  let rasterSql;

  try {
    schemaSql = quoteIdent(schema, 'schema');
    tableSql = quoteIdent(table, 'table');
    rasterSql = quoteIdent(rasterColumn, 'raster column');
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  try {
    const columnCheck = await pool.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = $1 AND table_name = $2;
      `,
      [schema, table]
    );

    const availableColumns = columnCheck.rows.map((row) => row.column_name);
    if (!availableColumns.length) {
      return res.status(400).json({ message: `Table not found: ${schema}.${table}` });
    }
    if (!availableColumns.includes(rasterColumn)) {
      return res.status(400).json({
        message: `Raster column "${rasterColumn}" does not exist in ${schema}.${table}.`,
        availableColumns,
      });
    }

    const hasFilename = availableColumns.includes('filename');
    let uploadedRasterSync = null;
    if (hasFilename) {
      uploadedRasterSync = await syncUploadedRastersToTable({ schema, table, rasterColumn });
    }
    const mapExpr = hasFilename ? `COALESCE(NULLIF(filename::text, ''), 'Unnamed Map')` : `'Map 1'`;
    const mapParams = [];
    const sourceWhere = [`${rasterSql} IS NOT NULL`];
    if (mapSearch && hasFilename) {
      mapParams.push(`%${mapSearch}%`);
      sourceWhere.push(`${mapExpr} ILIKE $${mapParams.length}`);
    }

    const sql = `
      WITH source AS (
        SELECT
          ${rasterSql} AS rast,
          ${mapExpr} AS map_name
        FROM ${schemaSql}.${tableSql}
        WHERE ${sourceWhere.join(' AND ')}
      ),
      grouped AS (
        SELECT
          map_name,
          COUNT(*)::int AS tile_count,
          MIN(ST_SRID(rast)) AS srid,
          ST_Extent(ST_Envelope(rast))::box2d AS bbox
        FROM source
        GROUP BY map_name
      )
      SELECT
        map_name,
        tile_count,
        srid,
        ST_XMin(bbox) AS minx,
        ST_YMin(bbox) AS miny,
        ST_XMax(bbox) AS maxx,
        ST_YMax(bbox) AS maxy
      FROM grouped
      ORDER BY map_name;
    `;

    const { rows } = await pool.query(sql, mapParams);
    return res.json({
      schema,
      table,
      rasterColumn,
      uploadedRasterSync,
      maps: rows.map((row) => ({
        mapName: row.map_name,
        tileCount: Number(row.tile_count),
        srid: row.srid !== null ? Number(row.srid) : null,
        bounds: [
          [Number(row.miny), Number(row.minx)],
          [Number(row.maxy), Number(row.maxx)],
        ],
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load raster maps.', error: error.message });
  }
});

app.get('/api/raster-overlay', requireAuth, async (req, res) => {
  const schema = req.query.schema || 'arda';
  const table = req.query.table || 'raster_images';
  const rasterColumn = req.query.rasterColumn || 'rast';
  const mapName = req.query.mapName ? String(req.query.mapName).trim() : '';

  let schemaSql;
  let tableSql;
  let rasterSql;

  try {
    schemaSql = quoteIdent(schema, 'schema');
    tableSql = quoteIdent(table, 'table');
    rasterSql = quoteIdent(rasterColumn, 'raster column');
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  try {
    const columnCheck = await pool.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = $1 AND table_name = $2;
      `,
      [schema, table]
    );

    const availableColumns = columnCheck.rows.map((row) => row.column_name);
    if (!availableColumns.length) {
      return res.status(400).json({ message: `Table not found: ${schema}.${table}` });
    }
    if (!availableColumns.includes(rasterColumn)) {
      return res.status(400).json({
        message: `Raster column "${rasterColumn}" does not exist in ${schema}.${table}.`,
        availableColumns,
      });
    }

    const hasFilename = availableColumns.includes('filename');
    const mapExpr = hasFilename ? `COALESCE(NULLIF(filename::text, ''), 'Unnamed Map')` : `'Map 1'`;
    const params = [];
    const filterParts = [`${rasterSql} IS NOT NULL`];

    if (mapName) {
      if (!hasFilename && mapName !== 'Map 1') {
        return res.status(404).json({ message: `Map not found: ${mapName}` });
      }
      params.push(mapName);
      filterParts.push(`${mapExpr} = $${params.length}`);
    }

    const sql = `
      WITH source AS (
        SELECT
          ${rasterSql} AS rast,
          ${mapExpr} AS map_name
        FROM ${schemaSql}.${tableSql}
        WHERE ${filterParts.join(' AND ')}
      ),
      merged AS (
        SELECT ST_Union(rast) AS rast
        FROM source
      ),
      rendered AS (
        SELECT
          ST_SRID(rast) AS srid,
          CASE
            WHEN ST_NumBands(rast) = 1 THEN ST_AsPNG(ST_ColorMap(rast, 1, 'pseudocolor'))
            ELSE ST_AsPNG(rast)
          END AS png_bytes
        FROM merged
        WHERE rast IS NOT NULL
      ),
      ext AS (
        SELECT ST_Extent(ST_Envelope(rast))::box2d AS bbox
        FROM source
      )
      SELECT
        rendered.srid,
        encode(rendered.png_bytes, 'base64') AS png_base64,
        ST_XMin(ext.bbox) AS minx,
        ST_YMin(ext.bbox) AS miny,
        ST_XMax(ext.bbox) AS maxx,
        ST_YMax(ext.bbox) AS maxy
        FROM rendered, ext;
    `;

    const { rows } = await pool.query(sql, params);
    if (!rows.length || !rows[0].png_base64) {
      return res.status(404).json({ message: `No raster content found in ${schema}.${table}${mapName ? ` (${mapName})` : ''}.` });
    }

    const row = rows[0];
    if (!Number.isFinite(Number(row.minx)) || !Number.isFinite(Number(row.miny)) ||
        !Number.isFinite(Number(row.maxx)) || !Number.isFinite(Number(row.maxy))) {
      return res.status(500).json({ message: 'Invalid raster bounds returned from PostGIS.' });
    }

    return res.json({
      schema,
      table,
      rasterColumn,
      mapName,
      srid: Number(row.srid),
      bounds: [
        [Number(row.miny), Number(row.minx)],
        [Number(row.maxy), Number(row.maxx)],
      ],
      imageDataUrl: `data:image/png;base64,${row.png_base64}`,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to render raster overlay from PostGIS.', error: error.message });
  }
});

app.get('/api/raster-download', requireAuth, requireRole(['editor', 'admin']), async (req, res) => {
  const schema = req.query.schema || 'arda';
  const table = req.query.table || 'raster_images';
  const rasterColumn = req.query.rasterColumn || 'rast';
  const mapName = req.query.mapName ? String(req.query.mapName).trim() : '';

  let schemaSql;
  let tableSql;
  let rasterSql;

  try {
    schemaSql = quoteIdent(schema, 'schema');
    tableSql = quoteIdent(table, 'table');
    rasterSql = quoteIdent(rasterColumn, 'raster column');
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  try {
    const columnCheck = await pool.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = $1 AND table_name = $2;
      `,
      [schema, table]
    );

    const availableColumns = columnCheck.rows.map((row) => row.column_name);
    if (!availableColumns.length) {
      return res.status(400).json({ message: `Table not found: ${schema}.${table}` });
    }
    if (!availableColumns.includes(rasterColumn)) {
      return res.status(400).json({
        message: `Raster column "${rasterColumn}" does not exist in ${schema}.${table}.`,
        availableColumns,
      });
    }

    const hasFilename = availableColumns.includes('filename');
    const mapExpr = hasFilename ? `COALESCE(NULLIF(filename::text, ''), 'Unnamed Map')` : `'Map 1'`;
    const params = [];
    const filterParts = [`${rasterSql} IS NOT NULL`];

    if (mapName) {
      if (!hasFilename && mapName !== 'Map 1') {
        return res.status(404).json({ message: `Map not found: ${mapName}` });
      }
      params.push(mapName);
      filterParts.push(`${mapExpr} = $${params.length}`);
    }

    const sql = `
      WITH source AS (
        SELECT ${rasterSql} AS rast
        FROM ${schemaSql}.${tableSql}
        WHERE ${filterParts.join(' AND ')}
      ),
      merged AS (
        SELECT ST_Union(rast) AS rast
        FROM source
      )
      SELECT ST_AsTIFF(rast) AS tif_bytes
      FROM merged
      WHERE rast IS NOT NULL;
    `;

    const { rows } = await pool.query(sql, params);
    if (!rows.length || !rows[0].tif_bytes) {
      return res.status(404).json({ message: `No downloadable raster found for ${mapName || `${schema}.${table}`}.` });
    }

    const safeName = (mapName || `${schema}_${table}`).replace(/[^A-Za-z0-9._-]+/g, '_');
    res.setHeader('Content-Type', 'image/tiff');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.tif"`);
    return res.send(rows[0].tif_bytes);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to download raster from PostGIS.', error: error.message });
  }
});

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API route not found.' });
});

app.use((_req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(config.port, () => {
  console.log(`ARDA Geoportal running on http://localhost:${config.port}`);
  getDbHealth()
    .then((db) => {
      console.log(`Connected to PostgreSQL database "${db.database_name}" as ${db.database_user}.`);
    })
    .catch((error) => {
      console.error(`PostgreSQL connection check failed: ${error.message}`);
    });
});
