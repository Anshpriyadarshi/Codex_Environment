from collections import defaultdict
import hashlib
import os
import secrets
import json
import re
from datetime import datetime, timedelta
from psycopg2 import errors
from odoo import http, fields
from odoo.http import request
from odoo.exceptions import UserError, AccessDenied
from odoo.addons.web.controllers.home import Home
from odoo.addons.auth_oauth.controllers.main import OAuthLogin
from .layout import layout
from .models import RATES, check, HOUR


def iso(t):
    return t.isoformat() + "Z" if t else None


def park_destination(path):
    return path != "/park/login" and bool(
        re.fullmatch(r"/(?:my/)?park(?:/[a-zA-Z0-9_-]+)*", path)
    )


class Park(Home):
    @http.route("/", type="http", auth="public")
    def index(self, **kw):
        return self.page()

    @http.route(
        ["/park", "/park/<path:sub>", "/my/park", "/my/park/<path:sub>"],
        type="http",
        auth="public",
    )
    def page(self, **kw):
        return request.render(
            "parkpilot.page", {}, headers={"Cache-Control": "no-store"}
        )

    @http.route("/pp/entry", type="http", auth="public", methods=["POST"])
    def entry_check(self, ref="", token="", attempt="", **kwargs):
        # This consumes the phone QR only. Staff still confirm physical entry.
        result = {"allowed": False}
        if (re.fullmatch(r"PP[A-F0-9]{10}", ref)
                and re.fullmatch(r"[A-Za-z0-9_-]{32}", token)
                and re.fullmatch(r"[a-f0-9]{32}", attempt)):
            booking = request.env["park.booking"].sudo().search(
                [("ref", "=", ref)], limit=1
            )
            if booking:
                result = self._scan_result(booking, token, attempt)
        return request.make_json_response(
            result, headers=[("Cache-Control", "private, no-store")]
        )

    def _scan_result(self, booking, token, attempt):
        # Bind retries to the original page and session. A new scan creates
        # a new attempt even if it opens in the same browser tab.
        key = hashlib.sha256(token.encode()).hexdigest()
        viewer = hashlib.sha256(f"{request.session.sid}:{attempt}".encode()).hexdigest()
        features = booking.features or {}
        scans = features.get("phone_scans", {})
        prior = scans.get(key)
        if prior and not secrets.compare_digest(prior, viewer):
            return {"allowed": False, "used": True}

        now = fields.Datetime.now()
        if (booking.state != "confirmed" or not booking.start <= now < booking.entry_by
                or not secrets.compare_digest(booking._credential(now) or "", token)
                or booking.bay.closed
                or booking.search_count([
                    ("bay", "=", booking.bay.id), ("state", "=", "parked")
                ])):
            return {"allowed": False}

        if not prior:
            # Use the same revision lock as check-in. Odoo retries concurrent
            # writes with a new snapshot, so only one page can claim the QR.
            booking.site._lock()
            booking.features = {**features, "phone_scans": {**scans, key: viewer}}
        return dict(allowed=True, garage=booking.site.name, bay=booking.bay.code,
                    seconds=int((booking.entry_by - now).total_seconds()))

    @http.route("/pp/odoo", type="http", auth="public", methods=["GET"])
    def odoo_login(self, redirect="", **kw):
        # Odoo builds OAuth state from the current request parameters.
        if kw or not park_destination(redirect):
            return request.redirect("/pp/odoo?redirect=/my/park")
        provider = request.env.ref("auth_oauth.provider_openerp")
        for option in OAuthLogin().list_providers():
            if option["id"] == provider.id:
                return request.redirect(option["auth_link"], local=False)
        return request.redirect("/web/login?redirect=/my/park")

    @http.route("/pp/login", type="http", auth="public", methods=["POST"])
    def login(self, login="", password="", next="/my/park", **kw):
        target = next if park_destination(next) else "/my/park"
        if not request.env.user._is_public():
            return request.make_json_response({"redirect": target})
        try:
            auth = request.session.authenticate(
                request.db,
                dict(type="password", login=login.strip(), password=password),
            )
        except AccessDenied:
            return request.make_json_response({"error": "invalid"})
        return request.make_json_response(
            {"redirect": self._login_redirect(auth["uid"], redirect=target)}
        )

    @http.route("/pp/availability", type="http", auth="public", methods=["GET"])
    def availability(self, filters="{}"):
        # This read-only route never dispatches an operation from the client.
        try:
            params = json.loads(filters)
            check(isinstance(params, dict))
            result = self._run({**params, "op": "read"})
            result.update(csrf=request.csrf_token(), account=request.session.uid or 0)
        except (KeyError, ValueError, TypeError, OverflowError, UserError):
            result = {"error": "Check the search filters."}
        return request.make_json_response(
            result, headers=[("Cache-Control", "private, no-store"), ("Vary", "Cookie")]
        )

    @http.route("/pp/action", type="http", auth="public", methods=["POST"])
    def action(self, payload):
        try:
            parsed = json.loads(payload)
            check(isinstance(parsed, dict))
            if parsed["op"] == "demo":
                return request.make_json_response(self._run(parsed))
            with request.env.cr.savepoint():
                return request.make_json_response(self._run(parsed))
        except (errors.ExclusionViolation, errors.UniqueViolation):
            return request.make_json_response(
                dict(error="The bay or vehicle is already in use.")
            )
        except UserError as e:
            return request.make_json_response(dict(error=str(e)))
        except (KeyError, ValueError, TypeError, OverflowError):
            return request.make_json_response(dict(error="Check your selection."))

    def _run(self, p):
        env = request.env
        user = env.user
        guest = user._is_public()
        op = p["op"]
        if op == "demo":
            check(
                guest
                and os.getenv("PARK_DEMO")
                and p["login"]
                in ("driver", "guest2", "operator", "junction", "manager")
            )
            request.session.authenticate(
                env.cr.dbname,
                dict(
                    type="password",
                    login=p["login"] + "@park.test",
                    password=os.environ["PARK_DEMO"],
                ),
            )
            return {}
        sites = env["park.site"].sudo().search([], order="id")
        managed = sites.filtered(lambda s: s.manager.id == user.id)
        assigned = sites.filtered(lambda s: s.operator.id == user.id)
        role = (
            "guest"
            if guest
            else "admin"
            if managed
            else "operator"
            if assigned
            else "driver"
        )
        staff = role in ("operator", "admin")
        if staff:
            sites = managed | assigned
        cars = env["park.vehicle"].sudo()
        books = env["park.booking"].sudo()
        bays = env["park.bay"].sudo()
        kind = p["kind"]
        check(
            type(kind) is str
            and type(op) is str
            and kind in RATES
            and type(p.get("plate", "")) is str
            and type(p.get("scan", "")) is str
            and type(p["hours"]) is int
            and 1 <= p["hours"] <= 12
        )
        if op != "read":
            check(not guest)
            if op == "vehicle":
                check(not staff)
                return dict(id=cars._add(user, p).id)
            site = sites.filtered(lambda s: s.id == p["site"])
            check(len(site) == 1)
            if op == "hold":
                check(type(p["car"]) is int and type(p["bay"]) is int)
            site._lock(p.get("car") if op == "hold" else None)
        now = fields.Datetime.now()
        start = (
            datetime.strptime(p["arrival"], "%Y-%m-%dT%H:%M") - timedelta(minutes=330)
            if p.get("arrival")
            else now
        )
        end = start + p["hours"] * HOUR
        if op != "read":
            rows = site._active(now, True)
            if op in ("hold", "maintenance"):
                bay = bays.search([("site", "=", site.id), ("id", "=", p["bay"])])
                check(bay)
                if op == "maintenance":
                    check(
                        site in managed and bay not in rows.mapped("bay"),
                        "Check the active reservations.",
                    )
                    bay.closed = not bay.closed
                    return {}
                check(
                    not staff and now <= start <= now + 30 * 24 * HOUR,
                    "Select Now or a time in the next 30 days.",
                )
                car = cars.search(
                    [
                        ("owner", "=", user.id),
                        ("kind", "=", kind),
                        ("id", "=", p["car"]),
                    ]
                )
                check(car, "Select a vehicle.")
                # Release elapsed holds in other garages before the exclusion
                # constraint checks this vehicle. The vehicle lock is held.
                stale = books.search([
                    ("car", "=", car.id), ("state", "=", "held"),
                    ("deadline", "<=", now), ("site", "!=", site.id),
                ])
                for hold in stale:
                    hold.state = "expired"
                    hold._event("expired")
                if stale:
                    stale.flush_recordset(["state"])
                check(
                    bay._fits(p) and bay._status(rows, start, end, now) == "free",
                    "This bay is unavailable. Select another bay.",
                )
                check(
                    not books.search_count(
                        [
                            ("car", "=", car.id),
                            ("state", "in", ["held", "confirmed", "parked"]),
                            ("start", "<", end),
                            ("end", ">", start),
                        ]
                    ),
                    "This vehicle already has a reservation.",
                )
                b = books.create(
                    dict(
                        owner=user.id,
                        bay=bay.id,
                        site=site.id,
                        car=car.id,
                        start=start,
                        end=end,
                        features={
                            k: p.get(k) for k in ("kind", "access", "covered", "ev")
                        },
                        instant=not p.get("arrival"),
                        rate=site.rates[kind] * 100,
                        deadline=now + timedelta(minutes=5),
                        entry_by=min(end, start + timedelta(minutes=site.grace)),
                    )
                )
                b._event("Hold")
                return dict(ref=b.ref)
            if op == "rate":
                check(site in managed and 1 <= int(p["rate"]) <= 10000)
                site.rates = {**site.rates, kind: int(p["rate"])}
                return {}
            b = rows.filtered(lambda r: r.ref == p["ref"])
            check(b, "Check the reference and the reservation time.")
            if staff:
                if op == "review":
                    check(b.state in ("confirmed", "parked"))
                    request.session["park_review"] = [
                        b.ref,
                        b.state,
                        iso(b.end),
                        b.bay.id,
                        iso(now),
                    ]
                    return {}
                review = request.session.get("park_review")
                check(
                    review
                    and review[:4] == [b.ref, b.state, iso(b.end), b.bay.id]
                    and now - datetime.fromisoformat(review[4][:-1])
                    < timedelta(seconds=60),
                    "Review this reservation again.",
                )
            b._transition(op, p, rows, now, staff)
            if staff:
                request.session.pop("park_review", None)
            return {}
        data = []
        pending = {}
        for s in sites:
            rows = s._active(now, pending=pending)
            data.append(
                dict(
                    id=s.id,
                    name=s.name,
                    rates=s.rates,
                    grace=s.grace,
                    layout=layout(s),
                    bays=[
                        dict(
                            id=x.id,
                            code=x.code,
                            charger=x.charger,
                            access=x.accessible,
                            covered=x.covered,
                            fits=x._fits(p),
                            status=x._status(rows, start, end, now),
                        )
                        for x in bays.search([("site", "=", s.id)], order="code")
                    ],
                )
            )
        history = books
        if not guest and p.get("summary") is not True:
            domain = [("site", "in", sites.ids)] if staff else [("owner", "=", user.id)]
            if isinstance(p.get("bookingRef"), str):
                domain.append(("ref", "=", p["bookingRef"]))
            history = books.search(domain)
        events = defaultdict(list)
        if history:
            for event in env["park.event"].sudo().search([("booking", "in", history.ids)]):
                events[event.booking.id].append(dict(
                    time=iso(event.create_date), label=event.label, amount=event.amount
                ))
        return dict(
            now=iso(now),
            role=role,
            name=user.name if not guest else "",
            demo=bool(os.getenv("PARK_DEMO")),
            sites=data,
            cars=[
                dict(id=c.id, plate=c.plate, kind=c.kind)
                for c in cars.search([("owner", "=", user.id)])
            ]
            if not guest
            else [],
            bookings=[
                dict(
                    ref=b.ref,
                    site=b.site.id,
                    bay=b.bay.code,
                    plate=b.car.plate,
                    kind=b.car.kind,
                    state=pending.get(b.id, b.state),
                    incident=b.incident,
                    token=False if staff or b.id in pending else b._credential(now),
                    start=iso(b.start),
                    end=iso(b.end),
                    entry=iso(b.entry_by),
                    deadline=iso(b.deadline),
                    entered=iso(b.entered),
                    departed=iso(b.departed),
                    paid=0 if pending.get(b.id) == "cancelled" else b.paid,
                    rate=b.rate,
                    fee=b._overtime(now),
                    refund=b._refund(now),
                    events=events[b.id],
                )
                for b in history
            ],
        )
