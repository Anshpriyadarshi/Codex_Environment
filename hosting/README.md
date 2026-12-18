# ParkPilot free test hosting

Use a fresh database for this deployment. Parking, payments and gate events are simulated. Use test data only.

1. Create a dedicated Neon Free project with PostgreSQL 17 near Oregon. In Connect, disable connection pooling. Copy the direct connection string for the database owner. In the Neon SQL editor for that database run `CREATE EXTENSION IF NOT EXISTS btree_gist;`.
2. In Render, create a Blueprint from the parkpilot-free branch. Supply DATABASE_URL in the secret field only. Confirm that the only resource is a Free web service. Stop if payment is required. No Render database is needed. Free services may sleep or suspend at quota. Monitor storage and compute in Neon and keep private backups with pg_dump.
3. Wait for /park to return 200. Verify that /pp/availability?filters=%7B%22kind%22%3A%22Car%22%2C%22hours%22%3A1%7D returns JSON. The service uses database attachment storage. Local sessions can expire after a restart.
4. The initial Odoo login is admin with the generated ADMIN_PASSWORD in the Render service environment. Change the password in Odoo after login. The startup script applies this password only during initial setup. Users can register at /web/signup with email or Odoo.com. Keep the Odoo.com Accounts provider enabled in Odoo. Deploy the Vercel routing change for /auth_oauth/signin with this release. Demo login is disabled. Configure outbound mail for invitations and password resets.
5. Set ODOO_ORIGIN in Vercel to the Render HTTPS origin without a path and redeploy. Verify login, booking and logout through the Vercel domain.

Keep one instance. Back up before upgrades. For a module upgrade run Odoo with -u parkpilot during a maintenance window. The first startup with public signup upgrades ParkPilot if the signup view is missing and enables free signup once. Later restarts preserve the Odoo signup setting.
