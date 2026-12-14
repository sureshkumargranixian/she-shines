// pm2 process file: keeps the store running and restarts it after a reboot.
//   npm ci && npm run db:migrate
//   NEXT_PUBLIC_BASE_PATH=/sheshines npm run build      (the path is compiled in)
//   pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
// Secrets (DATABASE_URL, AUTH_SECRET, Razorpay keys...) go in .env, not here.
module.exports = {
  apps: [
    {
      name: "sheshines",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000 -H 127.0.0.1",
      cwd: __dirname + "/..",
      instances: 1, // the login rate limiter is in memory: one instance unless you switch it to Redis
      env: {
        NODE_ENV: "production",
        APP_ENV: "production",
        NEXT_PUBLIC_BASE_PATH: "/sheshines",
        APP_URL: "https://srivelmurugantraders.com/sheshines",
      },
    },
  ],
};
