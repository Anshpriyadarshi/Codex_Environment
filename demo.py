# Run through the Odoo shell only on the private demo database.
from odoo.addons.parkpilot.models import seed_accounts
import os
import secrets

if os.getenv("PARK_DEMO") and env.cr.dbname == "parkpilot":
    seed_accounts(env, env["park.site"].search([], order="id"))
    if not env["ir.config_parameter"].sudo().get_param("parkpilot.private_demo"):
        env.ref("base.user_admin").password = secrets.token_urlsafe(32)
        env["ir.config_parameter"].sudo().set_param("parkpilot.private_demo", "1")
    env.cr.commit()
