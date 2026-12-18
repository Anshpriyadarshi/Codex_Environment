import { analytics } from "./reports.js";
export const detail = (b) =>
  "/my/park/" +
  ({ held: "checkout", confirmed: "pass", parked: "trip" }[b.state] ||
    "receipt") +
  "/" +
  b.ref;
export const events = (b, { time, esc, money }) =>
  b.events
    .map(
      (e) =>
        `<p>${time(e.time)} · ${esc(e.label)} ${e.amount ? money(e.amount) : ""}</p>`,
    )
    .join("");
export function ticket(
  b,
  { data, link, esc, garage, time, money, btn, policy },
) {
  const held = b.state == "held",
    parked = b.state == "parked",
    confirmed = b.state == "confirmed";
  return `<article class="pass">${link("← My parking", "/my/park")}<h2>${held ? "Checkout" : confirmed ? "Entry pass" : parked ? "Exit pass" : "Receipt"}</h2><b>${b.ref} · ${b.state}</b><h3>${esc(garage(b).name)} · Bay ${b.bay}</h3>
<p>Floor ${b.bay[0]} · ${b.kind} · ${b.plate}</p><p>${time(b.start)} – ${time(b.end)} IST</p>
${b.incident ? "<b>Bay blocked. Contact the operator for a new bay or a refund.</b>" : ""}
${b.token ? `<canvas id="qr" aria-label="Gate QR code"></canvas><p>Show this code at the ${parked ? "exit" : "entry"} gate.</p>` : ""}
${held || confirmed || parked ? '<div id="timer"></div>' : ""}
<h3>${held ? "Due " + money(b.rate * ((Date.parse(b.end) - Date.parse(b.start)) / 3600000)) : "Paid " + money(b.paid)}</h3>
${held ? `<p>The reservation starts at the time shown above.</p><select id="method" aria-label="Payment method"><option>Demo UPI</option><option>Demo card</option></select> ${btn("Confirm payment", "pay")}` : ""}
${parked ? `<p>Overtime due ${money(b.fee)}</p>${Date.parse(b.end) > Date.parse(data.now) && Date.parse(b.end) - Date.parse(b.start) <= 11 * 3600000 ? btn("Add 1 hour · " + money(b.rate), "extend") : ""}` : ""}
${held || confirmed ? `${btn("Cancel reservation", "cancel", "secondary")}<p>${policy}</p>` : ""}
${b.token ? btn("Locate bay", "locate", "secondary") : ""} ${!held ? btn("Print / Save PDF", "print", "secondary") : ""}<hr><b>Simulated payments and gates</b>${events(b, { time, esc, money })}</article>`;
}
export function dashboard({ data, esc, btn, icon, link, money, time, garage }) {
  const admin = data.role == "admin",
    staff = data.role != "driver",
    bs = data.bookings;
  const revenue = bs.reduce((n, b) => n + b.paid, 0);
  return `<h2>${admin ? "Administration" : staff ? "Gate monitor" : "My parking"}</h2><p>${esc(data.name)} · Simulated payments and gates</p><div class="row">${staff ? '<input id="ref" placeholder="Booking reference" aria-label="Booking reference">' + btn("Check reference", "lookup") + btn(icon("ScanLine") + " Scan QR", "scan", "secondary") : link("Find parking", "/park/search", "primary") + btn("Add vehicle", "add", "secondary") + btn("Notifications", "inbox", "secondary") + link("Profile", "/my/account", "secondary")}${admin ? btn("Export CSV", "export", "secondary") : ""}</div>
<div class="grid"><article>Net ${staff ? "revenue" : "spend"}<h3>${money(revenue)}</h3></article>${["held", "parked", "confirmed"].map((state) => `<article>${state}<h3>${bs.filter((b) => b.state == state).length}</h3></article>`).join("")}</div>
${admin ? analytics(bs, data, money, time) : ""}${staff ? data.sites.map((s) => `<article><h3>${esc(s.name)}</h3><p>${s.bays.filter((b) => b.status == "free").length} of ${s.bays.length} bays available</p>${admin ? btn("Manage garage", "manage:" + s.id, "secondary") : ""}</article>`).join("") : `<h3>Vehicles</h3>${data.cars.map((c) => c.plate + " · " + c.kind).join(" / ") || "No vehicles"}`}
<h3>Reservations</h3>${bs.map((b) => `<article class="row split"><div><b>${b.ref} · ${b.state}</b><p>${esc(garage(b).name)} · ${b.bay} · ${b.plate} · ${time(b.start)}</p>${b.incident ? "Blocked arrival" : ""}</div>${staff ? btn("Review", "review:" + b.ref, "secondary") : link("View " + icon("ArrowRight"), detail(b), "secondary")}</article>`).join("") || "No reservations."}`;
}
