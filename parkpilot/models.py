import math
import os
import re
import secrets
from datetime import timedelta
from odoo import models, fields
from odoo.exceptions import UserError

HOUR = timedelta(hours=1)
RATES = dict(Car=30, SUV=40, Electric=35, Motorcycle=10, Commercial=60)
ACTIVE = ("held", "confirmed", "parked")


def check(condition, message="This action is not available."):
    if not condition:
        raise UserError(message)


def seed(env):
    sites = env["park.site"]
    for name in ("Atrium Garage", "Junction Garage"):
        site = sites.create(dict(name=name, rates=RATES))
        sites |= site
        env["park.bay"].create(
            [
                dict(
                    site=site.id,
                    code=f"{floor}{n:02}",
                    charger=n % 5 == 0,
                    accessible=n == 1,
                    large=n >= 17,
                    covered=floor == "B" or n <= 19,
                )
                for floor in "AB"
                for n in range(1, 26)
            ]
        )
    if os.getenv("PARK_DEMO"):
        seed_accounts(env, sites)


def seed_accounts(env, sites):
    for login in ("driver", "guest2", "operator", "junction", "manager"):
        if env["res.users"].search_count([("login", "=", login + "@park.test")]):
            continue
        user = (
            env["res.users"]
            .with_context(no_reset_password=True)
            .create(
                dict(
                    name=login.title(),
                    login=login + "@park.test",
                    password=os.environ["PARK_DEMO"],
                    groups_id=[(6, 0, [env.ref("base.group_portal").id])],
                )
            )
        )
        if login in ("operator", "junction"):
            sites[int(login == "junction")].operator = user
        elif login == "manager":
            sites.write({"manager": user.id})
        else:
            env["park.vehicle"].create(
                dict(owner=user.id, plate="KA01PP" + str(1000 + user.id), kind="Car")
            )


class Site(models.Model):
    _name = "park.site"
    _description = "Parking facility"
    name = fields.Char(required=True)
    operator = fields.Many2one("res.users")
    manager = fields.Many2one("res.users")
    rates = fields.Json(required=True)
    grace = fields.Integer(default=15)
    revision = fields.Integer(default=0)

    def _lock(self, vehicle=None):
        # A new row version makes concurrent repeatable-read requests retry.
        self.env.cr.execute(
            "UPDATE park_site SET revision=revision+1 WHERE id=%s", (self.id,)
        )
        if vehicle:
            self.env.cr.execute(
                "SELECT id FROM park_vehicle WHERE id=%s FOR UPDATE", (vehicle,)
            )

    def _cleanup(self):
        for site in self.search([]):
            site._lock()
            site._active(fields.Datetime.now(), True)

    def _active(self, now, write=False, pending=None):
        rows = self.env["park.booking"].search(
            [("site", "=", self.id), ("state", "in", ACTIVE)]
        )
        occupied = rows.filtered(lambda b: b.state == "parked").mapped("bay")
        for b in rows:
            state = None
            if b.state == "held" and now >= b.deadline:
                state = "expired"
            if b.state == "confirmed" and now >= b.start:
                if b.incident or b.bay in occupied:
                    if write and not b.incident:
                        b.incident = True
                        b._event("Blocked arrival")
                    if now >= b.end:
                        state = "cancelled"
                elif now >= b.entry_by:
                    state = "no_show"
            if state:
                # Reads reflect the same expiry rules as the cleanup job.
                if pending is not None:
                    pending[b.id] = state
                if write:
                    b.state = state
                    b._event(state, -b.paid if state == "cancelled" else 0)
                rows -= b
        if write:
            self.env["park.booking"].flush_model(["state"])
        return rows


class Bay(models.Model):
    _name = "park.bay"
    _description = "Parking bay"
    site = fields.Many2one("park.site", required=True)
    code = fields.Char(required=True)
    charger = fields.Boolean()
    accessible = fields.Boolean()
    covered = fields.Boolean()
    large = fields.Boolean()
    closed = fields.Boolean()
    _sql_constraints = [("code_unique", "unique(site,code)", "Duplicate bay.")]

    def _fits(self, p):
        return (
            self.accessible == bool(p.get("access"))
            and (self.charger or not p.get("ev"))
            and (self.covered or not p.get("covered"))
            and (self.large or p["kind"] not in ("Commercial", "SUV"))
        )

    def _status(self, rows, start, end, now):
        if self.closed:
            return "maintenance"
        for b in rows:
            if b.bay == self and (
                (b.start < end and start < b.end)
                or (b.state == "parked" and (start <= now or b.end <= now))
            ):
                return b.state
        return "free"


class Vehicle(models.Model):
    _name = "park.vehicle"
    _description = "Driver vehicle"
    owner = fields.Many2one("res.users", required=True)
    plate = fields.Char(required=True)
    kind = fields.Char(required=True)
    _sql_constraints = [
        ("plate_unique", "unique(owner,plate)", "Vehicle already saved.")
    ]

    def _add(self, user, p):
        self.env.cr.execute(
            "UPDATE res_users SET write_date=now() WHERE id=%s", (user.id,)
        )
        cars = self.search([("owner", "=", user.id)])
        plate = re.sub("[- ]", "", p["plate"].upper())
        check(
            len(cars) < 5
            and re.fullmatch("[A-Z0-9]{4,12}", plate)
            and plate not in cars.mapped("plate"),
            "Use a new plate with 4 to 12 letters or digits. You can save five vehicles.",
        )
        return self.create(dict(plate=plate, kind=p["kind"], owner=user.id))


class Booking(models.Model):
    _name = "park.booking"
    _description = "Parking reservation"
    _order = "id desc"
    owner = fields.Many2one("res.users", required=True)
    site = fields.Many2one("park.site", required=True)
    bay = fields.Many2one("park.bay", required=True)
    car = fields.Many2one("park.vehicle", required=True)
    ref = fields.Char(
        default=lambda s: "PP" + secrets.token_hex(5).upper(), required=True
    )
    token = fields.Char()
    state = fields.Char(default="held", required=True)
    start = fields.Datetime(required=True)
    end = fields.Datetime(required=True)
    deadline = fields.Datetime()
    entry_by = fields.Datetime()
    confirmed = fields.Datetime()
    entered = fields.Datetime()
    departed = fields.Datetime()
    instant = fields.Boolean()
    incident = fields.Boolean()
    features = fields.Json()
    rate = fields.Integer()
    paid = fields.Integer()
    _sql_constraints = [
        ("ref_unique", "unique(ref)", "Duplicate reference."),
        (
            "duration",
            'check("end">start and rate>0 and paid>=0)',
            "Invalid reservation.",
        ),
    ]

    def init(self):
        cr = self.env.cr
        cr.execute("CREATE EXTENSION IF NOT EXISTS btree_gist")
        for key in ("bay", "car"):
            name = "park_booking_exclude_" + key
            cr.execute(
                "SELECT 1 FROM pg_constraint WHERE conrelid='park_booking'::regclass AND conname=%s",
                (name,),
            )
            if not cr.fetchone():
                cr.execute(f"""ALTER TABLE park_booking ADD CONSTRAINT {name}
                  EXCLUDE USING gist ({key} WITH =, tsrange(start,"end",'[)') WITH &&)
                  WHERE (state IN ('held','confirmed','parked'))""")
            cr.execute(f"""CREATE UNIQUE INDEX IF NOT EXISTS park_open_{key}
                ON park_booking ({key}) WHERE state='parked'""")

    def _credential(self, now):
        if self.state == "confirmed":
            return self.token if now < self.entry_by and not self.incident else False
        if self.state == "parked":
            import hmac

            block = int((now - self.entered).total_seconds() // 600)
            return hmac.digest(self.token.encode(), str(block).encode(), "sha256").hex()
        return False

    def _event(self, label, amount=0):
        self.paid += amount
        self.env["park.event"].create(
            dict(booking=self.id, label=label, amount=amount, actor=self.env.uid)
        )

    def _overtime(self, now):
        blocks = max(0, math.ceil((now - self.end).total_seconds() / 900))
        return (blocks * self.rate + 2) // 4

    def _refund(self, now):
        return (
            self.paid
            if (
                self.incident
                or now < self.start
                or self.instant
                and self.confirmed
                and now < self.confirmed + timedelta(minutes=5)
            )
            else 0
        )

    def _transition(self, op, p, rows, now, staff):
        check(self in rows, "This reservation is no longer active.")
        if staff:
            check(op in ("enter", "exit", "resolve", "refund"))
            if op in ("resolve", "refund"):
                check(self.incident)
                if op == "refund":
                    self.write(dict(state="cancelled", token=False, incident=False))
                    self._event("Site refund", -self.paid)
                    return
                other = (
                    self.env["park.bay"]
                    .search([("site", "=", self.site.id), ("id", "!=", self.bay.id)])
                    .filtered(
                        lambda b: (
                            b._fits(self.features)
                            and b._status(rows, now, self.end, now) == "free"
                        )
                    )
                )
                check(other, "No other bay is available. Refund the payment.")
                self._event("Moved from " + self.bay.code + " to " + other[0].code)
                self.write(
                    dict(
                        bay=other[0].id,
                        token=secrets.token_urlsafe(24),
                        incident=False,
                        entry_by=min(
                            self.end, now + timedelta(minutes=self.site.grace)
                        ),
                    )
                )
                return
            check(p.get("plate", "").upper() == self.car.plate, "Check the plate.")
            if p.get("scan"):
                check(
                    secrets.compare_digest(self._credential(now) or "", p["scan"]),
                    "Invalid gate code.",
                )
            if op == "enter":
                check(
                    self.state == "confirmed"
                    and self.start <= now < self.entry_by
                    and not self.incident,
                    "Check the arrival time and bay.",
                )
                self.write(
                    dict(state="parked", entered=now, token=secrets.token_urlsafe(24))
                )
                self._event("Entry")
            else:
                check(self.state == "parked")
                fee = self._overtime(now)
                check(fee == p["fee"], "The fee changed. Check the new fee.")
                self.write(dict(state="completed", departed=now, token=False))
                self._event("Exit", fee)
            return
        check(self.owner.id == self.env.uid)
        if op == "cancel":
            check(self.state in ("held", "confirmed"))
            amount = self._refund(now)
            check(p["refund"] == amount, "Check the new refund amount.")
            self.write(dict(state="cancelled", token=False, incident=False))
            self._event("Cancellation", -amount)
        elif op == "pay":
            check(self.state == "held" and p["method"] in ("Demo UPI", "Demo card"))
            self.write(
                dict(state="confirmed", confirmed=now, token=secrets.token_urlsafe(24))
            )
            self._event(p["method"], self.rate * ((self.end - self.start) // HOUR))
        elif op == "extend":
            check(
                p["previousEnd"] == self.end.isoformat() + "Z",
                "Reload the pass to check the end time.",
            )
            check(
                self.state == "parked"
                and now < self.end
                and self.end + HOUR <= self.start + 12 * HOUR
            )
            check(
                self.bay._status(rows - self, self.end, self.end + HOUR, now) == "free",
                "Another driver reserved this bay.",
            )
            self.end += HOUR
            self._event("Extension", self.rate)
        else:
            raise UserError("Unknown action.")


class Event(models.Model):
    _name = "park.event"
    _description = "Parking history and simulated ledger"
    booking = fields.Many2one("park.booking", required=True)
    actor = fields.Many2one("res.users")
    label = fields.Char()
    amount = fields.Integer()
