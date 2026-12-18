"""Run through ./run.sh shell --no-http. Roll back all fixtures."""

from datetime import timedelta
from odoo import fields
from psycopg2.errors import ExclusionViolation
from odoo.tools import mute_logger

try:
    now = fields.Datetime.now()
    site = env["park.site"].search([], limit=1)
    site._lock()
    cars = env["park.vehicle"].search([], limit=2)
    bays = env["park.bay"].search([("site", "=", site.id)], limit=4)

    def book(i, j, offset=0):
        start = now + timedelta(days=28, hours=offset)
        return env["park.booking"].create(
            dict(
                site=site.id,
                car=cars[i].id,
                bay=bays[j].id,
                owner=cars[i].owner.id,
                rate=3000,
                start=start,
                end=start + timedelta(hours=1),
                deadline=now + timedelta(minutes=5),
            )
        )

    b = book(0, 0)
    for i, j, key in [(1, 0, "bay"), (0, 1, "car")]:
        try:
            with mute_logger("odoo.sql_db"), env.cr.savepoint():
                book(i, j)
        except ExclusionViolation as ex:
            assert ex.diag.constraint_name == "park_booking_exclude_" + key
        else:
            raise AssertionError("Expected an overlap conflict")
    book(0, 0, 1)
    for seconds, fee in [(0, 0), (1, 750), (900, 750), (901, 1500)]:
        assert b._overtime(b.end + timedelta(seconds=seconds)) == fee
    pending = {}
    active = site._active(now + timedelta(minutes=5), pending=pending)
    assert b not in active and pending[b.id] == "expired" and b.state == "held"
    site._active(now + timedelta(minutes=5), True)
    assert b.state == "expired"
    visit = book(0, 2)
    visit.write(dict(state="parked", entered=visit.start, token="check"))
    next_trip = book(1, 2, 1)
    next_trip.write(
        dict(
            state="confirmed",
            entry_by=next_trip.start + timedelta(minutes=15),
            features={"kind": "Car"},
        )
    )
    rows = site._active(next_trip.start, True)
    assert next_trip.incident
    next_trip._transition("resolve", {}, rows, next_trip.start, True)
    assert not next_trip.incident and next_trip.bay != visit.bay
    site._active(next_trip.entry_by, True)
    assert next_trip.state == "no_show"
    assert visit.state == "parked"
    print(
        "PASS: both exclusions, adjacent intervals, overtime boundaries, expiry, overstay, reassignment and no-show"
    )
finally:
    env.cr.rollback()
