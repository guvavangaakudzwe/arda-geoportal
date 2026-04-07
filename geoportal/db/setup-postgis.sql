CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS postgis_raster;

-- Optional working schema for the geoportal.
CREATE SCHEMA IF NOT EXISTS arda;

-- The application discovers vector layers from the PostGIS metadata view
-- geometry_columns, so any table you expose should contain a registered
-- geometry column and a stable primary key.
--
-- Minimal example:
--
-- CREATE TABLE arda.sample_schemes (
--   id BIGSERIAL PRIMARY KEY,
--   name TEXT NOT NULL,
--   province TEXT,
--   district TEXT,
--   geom geometry(MultiPolygon, 4326) NOT NULL
-- );
--
-- CREATE INDEX IF NOT EXISTS sample_schemes_geom_gix
--   ON arda.sample_schemes
--   USING GIST (geom);
