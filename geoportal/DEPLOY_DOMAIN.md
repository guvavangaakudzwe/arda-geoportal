# Deploy ARDA Geoportal on a Domain

This app serves both frontend (`/public`) and API from one Node process (`server.js`), so deployment is:
1. Run Node app on localhost (`127.0.0.1:3000`) with PM2.
2. Put Nginx in front for domain + TLS.

## 1) DNS

At your domain provider, create an `A` record:
- Host: your subdomain (example: `geo`)
- Points to: your server public IP
- TTL: default

Example result: `geo.example.com -> <your-server-ip>`

## 2) Prepare app env

```bash
cd /home/administrator/geoportal
nano .env
```

Recommended production values:
- `PORT=3000`
- `DB_HOST=localhost`
- `DB_PORT=5432`
- `DB_NAME=Geospatial`
- `DB_USER=postgres`
- `DB_PASSWORD=<strong-password>`
- `DB_SSL=false` (set true only if your PostgreSQL endpoint requires SSL)
- `AUTH_SECRET=<long-random-secret>`
- `AUTH_SEED_ADMIN_EMAIL=<your-admin@arda.co.zw>`
- `AUTH_SEED_ADMIN_PASSWORD=<strong-password>`

## 3) Run backend with PM2

```bash
cd /home/administrator/geoportal
npm install
pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup
```

Verify:

```bash
pm2 status
curl -I http://127.0.0.1:3000
```

## 4) Configure Nginx reverse proxy

Edit the server name in template:

```bash
cd /home/administrator/geoportal
sed -i 's/geo.example.com/your-domain.example.com/g' deploy/nginx-geoportal.conf
```

Install and enable Nginx site:

```bash
sudo apt update
sudo apt install -y nginx
sudo cp /home/administrator/geoportal/deploy/nginx-geoportal.conf /etc/nginx/sites-available/arda-geoportal
sudo ln -s /etc/nginx/sites-available/arda-geoportal /etc/nginx/sites-enabled/arda-geoportal
sudo nginx -t
sudo systemctl reload nginx
```

## 5) Enable HTTPS (Let's Encrypt)

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.example.com
```

Optional auto-renew check:

```bash
sudo certbot renew --dry-run
```

## 6) Open firewall

If UFW is enabled:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

## 7) Verify live domain

```bash
curl -I https://your-domain.example.com
```

You should get a `200` (or `302` then `200` depending on redirects).

## Troubleshooting

- Check app logs: `pm2 logs arda-geoportal`
- Check nginx logs:
  - `/var/log/nginx/access.log`
  - `/var/log/nginx/error.log`
- Restart services:
  - `pm2 restart arda-geoportal`
  - `sudo systemctl reload nginx`
