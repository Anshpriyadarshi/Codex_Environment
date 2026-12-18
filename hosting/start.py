import os
import re
import secrets
import subprocess
import tempfile
from urllib.parse import urlsplit, unquote

db = urlsplit(os.environ.pop("DATABASE_URL"))
if (db.scheme not in ("postgres", "postgresql") or not db.hostname
        or not db.hostname.endswith(".neon.tech") or "-pooler." in db.hostname
        or not db.username or not db.password):
    raise ValueError("Set DATABASE_URL to the direct Neon PostgreSQL connection string")
os.environ["PGSSLROOTCERT"] = "/etc/ssl/certs/ca-certificates.crt"
name = db.path.lstrip("/")
admin = os.environ.pop("ADMIN_PASSWORD")
if not re.fullmatch(r"[a-zA-Z0-9_]+", name) or len(admin) < 24:
    raise ValueError("Use a dedicated database and a strong administrator password")
os.environ.pop("PARK_DEMO", None)
with tempfile.NamedTemporaryFile(mode="w", delete=False) as config:
    config.write(f"""[options]
addons_path = /mnt/extra-addons
data_dir = /var/lib/odoo
db_sslmode = verify-full
db_host = {db.hostname}
db_port = {db.port or 5432}
db_user = {unquote(db.username)}
db_password = {unquote(db.password)}
db_name = {name}
dbfilter = ^{name}$
list_db = False
admin_passwd = {secrets.token_hex(32)}
proxy_mode = True
http_port = {int(os.getenv('PORT', '8069'))}
max_cron_threads = 1
db_maxconn = 8
""")
args = ["-c", config.name, "-d", name]
subprocess.run(["odoo", *args, "--no-http", "--stop-after-init",
                "--without-demo=all", "-i", "auth_oauth,parkpilot"], check=True)
subprocess.run(["odoo", "shell", *args, "--no-http"], check=True,
               env=dict(os.environ, PP_ADMIN=admin), text=True, input="""
import os
params = env['ir.config_parameter'].sudo()
if not env['park.site'].search_count([]) or params.get_param('parkpilot.private_demo'):
    raise RuntimeError('Expected a fresh ParkPilot installation')
if not params.get_param('parkpilot.hosted'):
    env.ref('base.user_admin').password = os.environ['PP_ADMIN']
    params.set_param('ir_attachment.location', 'db')
    env['ir.attachment'].force_storage()
    params.set_param('parkpilot.hosted', '1')
# Existing hosted databases need the new signup view once.
if not params.get_param('parkpilot.portal_signup_v1'):
    if not env.ref('parkpilot.portal_signup', raise_if_not_found=False):
        env['ir.module.module'].search([('name', '=', 'parkpilot')]).button_immediate_upgrade()
        params = env['ir.config_parameter'].sudo()
    params.set_param('auth_signup.invitation_scope', 'b2c')
    params.set_param('parkpilot.portal_signup_v1', '1')
env.cr.commit()
""")
os.execvp("odoo", ["odoo", *args])
