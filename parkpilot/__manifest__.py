{
    "name": "ParkPilot",
    "version": "18.0.1.0.0",
    "license": "LGPL-3",
    "depends": ["auth_signup", "auth_oauth", "portal"],
    "data": ["site.xml"],
    "post_init_hook": "seed",
    "application": True,
}
