# ARDA Geoportal

A full-stack GIS web app for ARDA with:
- ARDA email-only authentication (`@arda.co.zw`)
- Role-based access control (`viewer`, `editor`, `admin`)
- Password reset workflow
- Separate login portal and protected GIS viewer
- PostgreSQL/PostGIS map rendering with search/filter tools
- Automatic dataset discovery from PostGIS `geometry_columns`
- Raster map support through PostGIS raster or the uploaded maps library

## Pages
- `/` -> Login portal (`ARDA Geoportal`)
- `/reset-password.html` -> Password reset page
- `/app.html` -> Protected GIS viewer (requires login token)

## Roles
- `viewer`: can view datasets and map features
- `editor`: viewer permissions + can save layer styles
- `admin`: editor permissions + can create/manage user accounts

## Project structure
- `/` -> Login portal (`ARDA Geoportal`)
- `/app.html` -> Protected GIS viewer (requires login token)
- `/maps-library.html` -> Uploaded maps and reports library
- `/api/health` -> App + PostgreSQL connectivity check
- `/db/setup-postgis.sql` -> Minimal PostGIS bootstrap script

## 1. Configure PostgreSQL/PostGIS

1. Create or use an existing PostgreSQL database that contains your spatial tables.
2. Enable PostGIS in that database:

```sql
\i db/setup-postgis.sql
```

3. Copy `.env.example` to `.env` and set the database credentials:

```powershell
Copy-Item .env.example .env
```

Important `.env` values:
- `DB_URL` if your Linux server gives you a full PostgreSQL connection string
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
- `DB_SSL`, `DB_SSL_MODE`, `DB_SSL_REJECT_UNAUTHORIZED`
- `DB_SSL_CA_FILE`, `DB_SSL_CERT_FILE`, `DB_SSL_KEY_FILE` for certificate-based connections
- `DEFAULT_SCHEMA`, `DEFAULT_TABLE`, `DEFAULT_GEOM_COLUMN`
- `DEFAULT_ID_COLUMN`, `DEFAULT_NAME_COLUMN`
- `LOCATION_REF_*` if province/district labels come from a separate reference table
- `UPLOADS_MAPS_DIR` if you want the uploaded maps library enabled

The viewer reads available layers from PostGIS automatically through `geometry_columns`, so once your geometry tables are in PostgreSQL/PostGIS they should appear in the dataset dropdown.

## 2. Install and start

```powershell
cd "C:\Users\ADMIN\OneDrive - ARDA\Desktop\ARDA PORTAL\geoportal"
npm install
npm run seed:sample
npm start
```

Open `http://localhost:3000`

Use `http://localhost:3000/api/health` to confirm the server can reach PostgreSQL.

`npm run seed:sample` creates the target database if it does not exist, enables PostGIS/PostGIS raster, and imports the sample Zimbabwe provinces layer from the files already in this workspace.

## Connecting To A Linux PostgreSQL/PostGIS Server

Set either:

```env
DB_URL=postgresql://username:password@linux-server-ip:5432/database_name
DB_SSL=true
DB_SSL_MODE=require
DB_SSL_REJECT_UNAUTHORIZED=false
```

or the separate values:

```env
DB_HOST=linux-server-ip
DB_PORT=5432
DB_NAME=database_name
DB_USER=username
DB_PASSWORD=your_password
DB_SSL=true
DB_SSL_MODE=require
DB_SSL_REJECT_UNAUTHORIZED=false
```

If your Linux server uses a custom CA or client certificates, also set:

```env
DB_SSL_CA_FILE=C:\path\to\server-ca.pem
DB_SSL_CERT_FILE=C:\path\to\client-cert.pem
DB_SSL_KEY_FILE=C:\path\to\client-key.pem
```

Before testing the app, make sure the Linux server allows remote PostgreSQL connections:
- PostgreSQL is listening on the server IP, not only `localhost`
- `pg_hba.conf` allows your Windows machine to connect
- Port `5432` or your custom PostgreSQL port is open in the firewall
- PostGIS is enabled in the target database

## 3. First login
- Seed admin is created automatically from:
  - `AUTH_SEED_ADMIN_EMAIL`
  - `AUTH_SEED_ADMIN_PASSWORD`
- Default sample values in `.env.example`:
  - `student@arda.co.zw`
  - `ChangeMe123!`
- Change these immediately for production.

## Password reset flow
1. Open `/reset-password.html`
2. Request reset token with ARDA email
3. Use token to set a new password

In non-production mode, reset token is returned by API and shown on page for setup/testing.

## Admin user control
Inside `/app.html`, admin users can:
- Create users with ARDA email + role
- Activate/deactivate users
- Change user roles

## API summary
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/request-reset`
- `POST /api/auth/reset-password`
- `GET /api/admin/users` (admin)
- `POST /api/admin/users` (admin)
- `PATCH /api/admin/users/:email` (admin)
- `GET /api/datasets` (auth)
- `GET /api/features` (auth)
- `PUT /api/styles/:schema/:table` (editor/admin)

## Notes
- User accounts and reset tokens are stored in local JSON files under `geoportal/data`.
- For enterprise production, migrate users to a central identity provider (AD/SSO) or secure auth DB tables.
- If a dataset does not appear in the viewer, verify that:
  - PostGIS is enabled in the target database.
  - The table has a real geometry column.
  - The database user in `.env` has permission to read the schema/table.
