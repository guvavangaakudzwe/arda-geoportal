# Render Deployment Guide

## Prerequisites
- GitHub repository with your project
- Render.com account (free or paid)

## Deployment Steps

### 1. Push to GitHub
```bash
git init
git add .
git commit -m "Add Docker and Render deployment config"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/your-repo.git
git push -u origin main
```

### 2. Connect to Render
1. Go to [render.com](https://render.com)
2. Sign in or create account
3. Click "New +" → "Blueprint"
4. Connect your GitHub repository
5. Select the branch (main)
6. Click "Create New Resources"

### 3. Set Environment Variables
Render will automatically detect `render.yaml` and create services. You'll need to set these manually in the Render dashboard:

**For Backend Service:**
- `AUTH_SECRET`: Generate a random 32+ character string
- `AUTH_SEED_ADMIN_PASSWORD`: Your initial admin password
- `AUTH_ALLOWED_DOMAIN`: Your custom domain (e.g., `geoportal.example.com`)
- `AUTH_SEED_ADMIN_EMAIL`: Admin email address

**Database Password:**
- `POSTGRES_PASSWORD`: Strong random password (set once, auto-filled for backend)

### 4. Deploy
- Render automatically deploys on push to main branch
- View logs: Dashboard → Service → Logs
- Monitor: Dashboard → Service → Metrics

## Features

✓ Auto-scaling (Standard plan)
✓ PostgreSQL with persistent storage
✓ SSL/TLS encrypted connections
✓ Health checks included
✓ Zero-downtime deployments

## Costs
- Backend Web Service: $12/month (Standard)
- PostgreSQL Database: $15/month (1GB storage)
- Custom domain: Optional add-on

## Accessing Your App
- Backend API: `https://arda-geoportal.onrender.com` (auto-generated or custom domain)
- Database: Only accessible from backend service (secure by default)

## Troubleshooting

### Deploy fails
- Check Render logs: Dashboard → Service → Logs
- Verify GitHub connection is active
- Ensure `render.yaml` is in root directory

### Database connection errors
- Verify `DB_SSL=true` is set for external connections
- Check PostgreSQL service is running (Dashboard → arda-postgres)
- Wait 2-3 minutes after initial creation for database to be ready

### Port issues
- Render assigns port automatically; backend uses `PORT` env var
- Don't hardcode ports in code

## Updating Your App
Just push changes to GitHub main branch:
```bash
git add .
git commit -m "Your changes"
git push origin main
```
Render auto-deploys within seconds.

## API Endpoints
- `GET /api/health` - Health check
- `POST /auth/login` - Login
- `GET /data` - Fetch spatial data
- All endpoints require authentication (except /health)

## Database Backups
- Render PostgreSQL includes automatic daily backups
- Accessible via Render dashboard under arda-postgres service
