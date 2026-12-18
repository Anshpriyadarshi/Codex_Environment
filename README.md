# ParkPilot

ParkPilot is an Odoo 18 Community parking demo. Drivers can find a bay, reserve it and use a simulated parking pass. Staff can manage entry, exit and blocked arrivals. All payment and gate actions are simulated. Use test data only.

## Local setup

Use an unprivileged Linux x86-64 account. Install Python 3.12, uv, Node.js 24, npm, curl, unzip, OpenSSL and Chromium at `/usr/bin/chromium`. Use a private machine with a new database and enough space for the Odoo source and dependencies.

```bash
./setup.sh
npm start
```

Open `http://localhost:8069/park`. Choose **Log in** to use a demo account. Use separate browser profiles to test multiple roles. Keep local demo accounts off public servers. See [the local guide](PARKPILOT.md) for database directories, configuration and module upgrades.

## Checks

- Run `npm ci` and `npm run test:offline` to build the browser code and run isolated Chromium tests without an Odoo server.
- Run `npm test` after setup for the integration suite. It starts a private Odoo instance and PostgreSQL database, checks the booking rules, runs the browser transactions, and removes its test data on exit. Set `ODOO` if the prepared Odoo source is outside `/tmp/odoo-18.0`.
- Use `npm run test:running` only against a running local demo on port 8069. This command creates test bookings.
- Run `npm run build` after changing JavaScript. Edit files under `src/` instead of generated bundles.

## Hosting

See [hosting instructions](hosting/README.md) for Render, Neon, Vercel, Odoo.com sign-in, staff assignment and garage configuration. Keep database credentials and administrator passwords outside the repository. Use a separate database for hosted installations.
