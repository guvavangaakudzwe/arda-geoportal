const path = require('path');
const sqlite = require('node:sqlite');
const { Client } = require('pg');

const SQLITE_PATH = path.join(__dirname, '..', 'public', 'trials', 'monitoring', 'data', 'app.db');

const pgConfig = {
  host: '127.0.0.1',
  port: 5432,
  database: 'Geospatial',
  user: 'arda_uploader',
  password: 'ardageospatial2025!',
  ssl: false,
};

const targetSchema = 'arda';
const spatialSourceTable = 'fields';
const tablePrefix = 'monitoring_';

const quoteIdent = (value) => `"${String(value).replace(/"/g, '""')}"`;

const mapSqliteTypeToPostgres = (type) => {
  const normalized = String(type || '').trim().toUpperCase();
  if (normalized.includes('INT')) return 'BIGINT';
  if (normalized.includes('REAL') || normalized.includes('FLOA') || normalized.includes('DOUB')) return 'DOUBLE PRECISION';
  if (normalized.includes('BOOL')) return 'BOOLEAN';
  return 'TEXT';
};

const isPointCoordinate = (value) =>
  Array.isArray(value) &&
  value.length >= 2 &&
  value.every((entry) => typeof entry === 'number');

const normalizeGeometryJson = (value) => {
  if (!value || !String(value).trim()) {
    return null;
  }

  const geometry = JSON.parse(String(value));
  if (!geometry || typeof geometry !== 'object' || !geometry.type) {
    throw new Error('Geometry value is not valid GeoJSON.');
  }

  if (geometry.type === 'Polygon' && Array.isArray(geometry.coordinates) && isPointCoordinate(geometry.coordinates[0])) {
    geometry.coordinates = [geometry.coordinates];
  }

  if (
    geometry.type === 'MultiPolygon' &&
    Array.isArray(geometry.coordinates) &&
    Array.isArray(geometry.coordinates[0]) &&
    isPointCoordinate(geometry.coordinates[0][0])
  ) {
    geometry.coordinates = [geometry.coordinates];
  }

  return JSON.stringify(geometry);
};

const buildCreateTableSql = (tableName, columns) => {
  const targetTable = `${tablePrefix}${tableName}`;
  const mappedColumns = columns.map((column) => {
    const type = mapSqliteTypeToPostgres(column.type);
    const nameSql = quoteIdent(column.name);
    if (column.pk) return `${nameSql} ${type} PRIMARY KEY`;
    return `${nameSql} ${type}${column.notnull ? ' NOT NULL' : ''}`;
  });

  if (tableName === spatialSourceTable) {
    mappedColumns.push(`${quoteIdent('geom')} geometry(Geometry, 4326)`);
  }

  return `CREATE TABLE ${quoteIdent(targetSchema)}.${quoteIdent(targetTable)} (${mappedColumns.join(', ')});`;
};

const buildInsertSql = (tableName, columns) => {
  const targetTable = `${tablePrefix}${tableName}`;
  const columnNames = columns.map((column) => quoteIdent(column.name));
  const placeholders = columns.map((_, index) => `$${index + 1}`);

  if (tableName === spatialSourceTable) {
    columnNames.push(quoteIdent('geom'));
    placeholders.push(`CASE WHEN $${columns.length + 1}::text IS NULL OR trim($${columns.length + 1}::text) = '' THEN NULL ELSE ST_SetSRID(ST_GeomFromGeoJSON($${columns.length + 1}::text), 4326) END`);
  }

  return {
    sql: `INSERT INTO ${quoteIdent(targetSchema)}.${quoteIdent(targetTable)} (${columnNames.join(', ')}) VALUES (${placeholders.join(', ')});`,
    expectsGeometry: tableName === spatialSourceTable,
  };
};

const ensureTargetSchema = async (client) => {
  const result = await client.query(
    'SELECT 1 FROM information_schema.schemata WHERE schema_name = $1',
    [targetSchema]
  );

  if (!result.rowCount) {
    throw new Error(`Target schema "${targetSchema}" does not exist. Create it first before running this import.`);
  }
};

const main = async () => {
  const db = new sqlite.DatabaseSync(SQLITE_PATH, { readonly: true });
  const client = new Client(pgConfig);

  await client.connect();
  try {
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all();

    await client.query('BEGIN');
    await ensureTargetSchema(client);

    for (const table of tables) {
      const sourceTable = table.name;
      const targetTable = `${tablePrefix}${sourceTable}`;
      const columns = db.prepare(`PRAGMA table_info(${quoteIdent(sourceTable)})`).all();

      await client.query(`DROP TABLE IF EXISTS ${quoteIdent(targetSchema)}.${quoteIdent(targetTable)} CASCADE;`);
      await client.query(buildCreateTableSql(sourceTable, columns));

      const rows = db.prepare(`SELECT * FROM ${quoteIdent(sourceTable)}`).all();
      const insertSpec = buildInsertSql(sourceTable, columns);

      for (const row of rows) {
        const values = columns.map((column) => row[column.name]);
        if (insertSpec.expectsGeometry) {
          values.push(normalizeGeometryJson(row.boundary_geojson));
        }
        await client.query(insertSpec.sql, values);
      }

      if (sourceTable === spatialSourceTable) {
        await client.query(`
          CREATE INDEX ${quoteIdent(`${targetTable}_geom_gix`)}
          ON ${quoteIdent(targetSchema)}.${quoteIdent(targetTable)}
          USING GIST (${quoteIdent('geom')});
        `);
      }
    }

    await client.query('COMMIT');

    const result = await client.query(`
      SELECT
        (SELECT count(*)::int FROM ${quoteIdent(targetSchema)}.${quoteIdent(`${tablePrefix}fields`)}) AS fields_count,
        (SELECT count(*)::int FROM ${quoteIdent(targetSchema)}.${quoteIdent(`${tablePrefix}observations`)}) AS observations_count,
        (SELECT count(*)::int FROM ${quoteIdent(targetSchema)}.${quoteIdent(`${tablePrefix}users`)}) AS users_count;
    `);

    console.log(JSON.stringify({
      imported: tables.map((table) => `${targetSchema}.${tablePrefix}${table.name}`),
      summary: result.rows[0],
    }, null, 2));
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await client.end().catch(() => {});
    db.close();
  }
};

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
