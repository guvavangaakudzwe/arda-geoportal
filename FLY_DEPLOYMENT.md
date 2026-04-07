# Fly.io Deployment Guide

## Prerequisites
- GitHub repository with your project
- Fly.io account (free)
- Fly CLI installed

## Installation

### 1. Install Fly CLI
**macOS/Linux:**
```bash
curl -L https://fly.io/install.sh | sh
```

**Windows (PowerShell):**
```powershell
pwsh -Command "iwr https://fly.io/install.ps1 -useb | iex"
```

Or download from [fly.io/docs](https://fly.io/docs/getting-started/installing-flyctl/)

### 2. Authenticate
```bash
flyctl auth login
```
Opens browser to sign in or create account.

### 3. Deploy

```bash
# From your project root
flyctl launch

# Follow prompts:
# - App name: arda-geoportal (or your choice)
# - Region: jnb (Johannesburg - closest to Zimbabwe) or nearest to you
# - PostgreSQL: Yes
# - Deploy now: Yes
```

This creates:
- Backend container in Fly.io
- PostgreSQL database
- `.env` file with DATABASE_URL (auto-generated)
- Updates `fly.toml`

### 4. Set Environment Variables

```bash
flyctl secrets set AUTH_SECRET="your-random-32-char-secret-here"
flyctl secrets set AUTH_SEED_ADMIN_PASSWORD="YourAdminPassword123!"
flyctl secrets set AUTH_ALLOWED_DOMAIN="your-domain.com"
flyctl secrets set AUTH_SEED_ADMIN_EMAIL="admin@your-domain.com"
flyctl secrets set DEFAULT_SCHEMA="public"
```

### 5. Verify Deployment
```bash
flyctl status
flyctl logs
```

## Accessing Your App

**Backend API:**
```
https://arda-geoportal.fly.dev
```
(or custom domain if configured)

**Database:**
Only accessible from backend service (secure by default).

## Important: Connection String

After `flyctl launch`, Fly automatically:
1. Creates PostgreSQL database
2. Sets `DATABASE_URL` in your app
3. Injects `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`

**Your `server.js` must support `DATABASE_URL` format:**
```javascript
const connectionString = process.env.DATABASE_URL || 
  `postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}`
```

## Free Tier Limits

✓ 3 shared-cpu-1x 256MB VMs (backend + database)
✓ 160GB/month outbound data
✓ Unlimited inbound
✓ PostgreSQL: 3 databases, 1GB storage each
✓ Auto-scaling within free limits

## Costs (if you exceed free tier)
- Shared CPU: $0.003/hour ($2.16/month)
- PostgreSQL: $0.10/GB/month (after 1GB free)

## Deployment Updates

Push changes to GitHub, then:
```bash
flyctl deploy
```

Or enable auto-deploy:
```bash
flyctl config set env FLY_API_TOKEN=<your-token>
# Then push to GitHub—Fly auto-deploys
```

## Scaling

View current allocation:
```bash
flyctl resources
```

Increase if needed (free tier allows):
```bash
flyctl scale vm shared-cpu-1x --memory 512
```

## Database Backups

Fly.io PostgreSQL includes automatic daily backups (7-day retention on free tier).

Restore from backup:
```bash
flyctl postgres backup list
flyctl postgres backup restore <backup_id>
```

## Troubleshooting

### Deploy fails
```bash
flyctl logs  # View error logs
flyctl status
```

### Database connection error
- Verify `DATABASE_URL` is set: `flyctl secrets list`
- Wait 2-3 minutes after creation for database to be ready
- Check `DB_SSL=true` in environment

### App crashes
```bash
flyctl logs --follow
```
Check for startup errors in output.

### Health check failing
- Ensure `/api/health` endpoint exists in your Node.js app
- Returns 200 status code
- Takes < 5 seconds to respond

## Custom Domain

```bash
flyctl certs add your-domain.com
```

Then update DNS provider's CNAME to point to your Fly app.

## Monitor Metrics

```bash
flyctl metrics
```

View dashboard: https://fly.io/apps/arda-geoportal

## Useful Commands

```bash
flyctl ssh console          # SSH into running container
flyctl postgres connect     # Connect to database
flyctl restart              # Restart app
flyctl destroy              # Delete app (careful!)
flyctl open                 # Open app in browser
```

## API Endpoints

- `GET /api/health` - Health check (required)
- `POST /auth/login` - Login
- `GET /data` - Fetch spatial data
- All endpoints require authentication (except /health)

## Next Steps

1. Test locally: `docker compose up`
2. Push to GitHub
3. Run `flyctl launch`
4. Set secrets with `flyctl secrets set`
5. Deploy: `flyctl deploy`
