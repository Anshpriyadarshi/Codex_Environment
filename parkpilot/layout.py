"""Demo defaults and per-garage overrides, without a database migration."""
import json

WALKS = {
    "Atrium Garage": {"Central Gate": 120, "Library Square": 420},
    "Junction Garage": {"Central Gate": 350, "Library Square": 90},
}


def layout(site):
    raw = site.env["ir.config_parameter"].sudo().get_param(
        f"parkpilot.layout.{site.id}", "{}"
    )
    try:
        config = json.loads(raw)
    except (TypeError, ValueError):
        config = {}
    if not isinstance(config, dict):
        config = {}

    def number(key, default, lower, upper):
        value = config.get(key)
        return value if type(value) in (int, float) and lower <= value <= upper else default

    walks = config.get("walks", WALKS.get(site.name, {}))
    return {
        "columns": int(number("columns", 5, 1, 20)),
        "pitch": number("pitch", 3.2, 3, 10),
        "aisle": number("aisle", 8.5, 8, 20),
        "walks": {
            key: value for key, value in walks.items()
            if type(value) in (int, float) and 0 <= value <= 100000
        } if isinstance(walks, dict) else {},
    }
