# ParkPilot free test hosting

Use a fresh database for this deployment. Parking, payments and gate events are simulated. Use test data only.

1. Create a dedicated Neon Free project with PostgreSQL 17 near Oregon. In Connect, disable connection pooling. Copy the direct connection string for the database owner. In the Neon SQL editor for that database run `CREATE EXTENSION IF NOT EXISTS btree_gist;`.
2. In Render, create a Blueprint from the parkpilot-free branch. Supply DATABASE_URL in the secret field only. Confirm that the only resource is a Free web service. Stop if payment is required. No Render database is needed. Free services may sleep or suspend at quota. Monitor storage and compute in Neon and keep private backups with pg_dump.
3. Wait for /park to return 200. Verify that /pp/availability?filters=%7B%22kind%22%3A%22Car%22%2C%22hours%22%3A1%7D returns JSON. The service uses database attachment storage. Local sessions can expire after a restart.
4. The initial Odoo login is admin with the generated ADMIN_PASSWORD in the Render service environment. Change the password in Odoo after login. The startup script applies this password only during initial setup. Users can register at /web/signup with email or Odoo.com. Keep the Odoo.com Accounts provider enabled in Odoo. Deploy the Vercel routing change for /auth_oauth/signin with this release. Demo login is disabled. Configure outbound mail for invitations and password resets.
5. Set ODOO_ORIGIN in Vercel to the Render HTTPS origin without a path and redeploy. Verify login, booking and logout through the Vercel domain.

Keep one instance. Back up before upgrades. For a module upgrade run Odoo with -u parkpilot during a maintenance window. The first startup with public signup upgrades ParkPilot if the signup view is missing and enables free signup once. Later restarts preserve the Odoo signup setting.

## Assign staff after installation

An Odoo administrator account does not receive ParkPilot gate access automatically.
Create or invite the intended users in Odoo and verify their identities first.
Use the Odoo shell for the dedicated database in a maintenance session.
List current assignments before making changes.

```python
sites = env["park.site"].search([])
print([(s.id, s.name, s.operator.login, s.manager.login) for s in sites])
```

Replace the example ID and logins with verified values. Assign only the roles authorized for this garage. Use a separate account for each role. Each field replaces the previous assignment.

```python
site = env["park.site"].browse(1).exists()
operator = env["res.users"].search([("login", "=", "operator@example.org")])
manager = env["res.users"].search([("login", "=", "manager@example.org")])
for record in (site, operator, manager):
    record.ensure_one()
assert operator != manager and all(u.active and not u._is_public() for u in (operator, manager))
print(site.name, operator.login, manager.login)
```

Verify the printed names before you run the following commands.

```python
site.write({"operator": operator.id, "manager": manager.id})
env.cr.commit()
```

Sign in separately at /my/park. Verify Gate monitor for the operator and Administration for the manager. Check the garage names. To remove an assignment, write False to that field and commit.

## Garage layout

The plan, route, and 3D view use the same garage configuration. In Odoo system parameters, set `parkpilot.layout.<site ID>` to JSON. For example, the following values match Atrium Garage.

```json
{"columns":5,"pitch":3.2,"aisle":8.5,"walks":{"Central Gate":120,"Library Square":420}}
```

Use the number of columns, lateral bay spacing and lane spacing in metres, and estimated walking distances in metres. Bay codes must sort in lane order and begin with the floor letter. The nearest-bay estimate uses the left entrance at lane one. It prefers the current floor and preserves charger priority. Unknown walking distances display as unavailable.
