const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { Client } = require('pg');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const quoteIdent = (value) => {
  const raw = String(value || '').trim();
  if (!raw) throw new Error('Missing identifier.');
  return `"${raw.replace(/"/g, '""')}"`;
};

const config = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'Geospatial',
  adminDatabase: process.env.DB_ADMIN_DATABASE || 'postgres',
  schema: process.env.DEFAULT_SCHEMA || 'arda',
  table: process.env.DEFAULT_TABLE || 'zimbabwe_provinces',
  geojsonPath: process.env.SAMPLE_GEOJSON_PATH || path.join(__dirname, '..', 'public', 'trials', 'monitoring', 'data', 'zimbabwe_provinces.geojson'),
};

const readGeoJsonFeatures = () => {
  const content = fs.readFileSync(config.geojsonPath, 'utf8');
  const parsed = JSON.parse(content);
  if (!parsed || parsed.type !== 'FeatureCollection' || !Array.isArray(parsed.features)) {
    throw new Error(`Invalid GeoJSON file: ${config.geojsonPath}`);
  }
  return parsed.features;
};

const ensureDatabase = async () => {
  const adminClient = new Client({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.adminDatabase,
  });

  await adminClient.connect();
  try {
    const check = await adminClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [config.database]);
    if (check.rowCount === 0) {
      await adminClient.query(`CREATE DATABASE ${quoteIdent(config.database)}`);
      console.log(`Created database ${config.database}.`);
    } else {
      console.log(`Database ${config.database} already exists.`);
    }
  } finally {
    await adminClient.end();
  }
};

const seedSampleLayer = async () => {
  const features = readGeoJsonFeatures();
  const client = new Client({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
  });

  const schemaSql = quoteIdent(config.schema);
  const tableSql = quoteIdent(config.table);

  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE EXTENSION IF NOT EXISTS postgis');
    await client.query('CREATE EXTENSION IF NOT EXISTS postgis_raster');
    await client.query(`CREATE SCHEMA IF NOT EXISTS ${schemaSql}`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS ${schemaSql}.${tableSql} (
        id BIGSERIAL PRIMARY KEY,
        source_id TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        province TEXT NOT NULL,
        iso_code TEXT,
        shape_group TEXT,
        shape_type TEXT,
        geom geometry(MultiPolygon, 4326) NOT NULL
      );
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS ${config.table}_geom_gix
      ON ${schemaSql}.${tableSql}
      USING GIST (geom);
    `);

    for (const feature of features) {
      const properties = feature.properties || {};
      const sourceId = String(properties.shapeID || properties.id || properties.shapeName || '').trim();
      const name = String(properties.shapeName || properties.name || sourceId).trim();
      if (!sourceId || !name || !feature.geometry) continue;

      await client.query(
        `
        INSERT INTO ${schemaSql}.${tableSql}
        (source_id, name, province, iso_code, shape_group, shape_type, geom)
        VALUES ($1, $2, $3, $4, $5, $6, ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON($7), 4326)))
        ON CONFLICT (source_id)
        DO UPDATE SET
          name = EXCLUDED.name,
          province = EXCLUDED.province,
          iso_code = EXCLUDED.iso_code,
          shape_group = EXCLUDED.shape_group,
          shape_type = EXCLUDED.shape_type,
          geom = EXCLUDED.geom;
        `,
        [
          sourceId,
          name,
          name,
          properties.shapeISO || null,
          properties.shapeGroup || null,
          properties.shapeType || null,
          JSON.stringify(feature.geometry),
        ]
      );
    }

    const countResult = await client.query(`SELECT count(*)::int AS count FROM ${schemaSql}.${tableSql}`);
    await client.query('COMMIT');
    console.log(`Seeded ${countResult.rows[0].count} feature(s) into ${config.schema}.${config.table}.`);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
};

(async () => {
  try {
    await ensureDatabase();
    await seedSampleLayer();
    console.log(`Geoportal sample data is ready in ${config.database}.${config.schema}.${config.table}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
})();
