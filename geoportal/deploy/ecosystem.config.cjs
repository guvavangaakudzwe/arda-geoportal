module.exports = {
  apps: [
    {
      name: "arda-geoportal",
      script: "server.js",
      cwd: "/home/administrator/geoportal",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: 3000
      },
      autorestart: true,
      max_memory_restart: "512M",
      time: true
    },
    {
      name: "arda-monitoring-api",
      script: "python3",
      args: "/home/administrator/trials-geoportal-app/backend/server.py --host 127.0.0.1 --port 8010",
      cwd: "/home/administrator/trials-geoportal-app",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "512M",
      time: true
    }
  ]
};
