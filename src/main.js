import { entryPage, entryPath, passCode } from "./entry.js";
import { nearest } from "./layout.js";
import { ticket, dashboard, detail, events } from "./bookings.js";
import { csvRow } from "./reports.js";
import {
  read,
  store,
  loadSearch,
  arrivalBounds,
  validArrival,
} from "./search-state.js";
import { scanGate } from "./scanner.js";
import { palette } from "./paint.js";
import { mountTour, showcase } from "./virtual.js";
import { loginPage, loginView, bindLogin, destination } from "./login.js";
import { animate, cinema, route } from "./motion.js";
import { Component, mount, xml, useState, onWillUnmount } from "@odoo/owl";
import {
  MapPin,
  CalendarDays,
  Clock3,
  CarFront,
  ArrowRight,
  ChevronDown,
  ArrowUpRight,
  Menu,
  Building2,
  Navigation,
  ShieldCheck,
  Ticket,
  Play,
  X,
  Accessibility,
  Zap,
  ParkingSquare,
  ChevronRight,
  ScanLine,
  RotateCw,
  Sun,
  Moon,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
} from "lucide";

import QR from "qrcode";
const icons = {
  MapPin,
  CalendarDays,
  Clock3,
  CarFront,
  ArrowRight,
  ChevronDown,
  ArrowUpRight,
  Menu,
  Building2,
  Navigation,
  ShieldCheck,
  Ticket,
  Play,
  X,
  Accessibility,
  Zap,
  ParkingSquare,
  ChevronRight,
  ScanLine,
  RotateCw,
  Sun,
  Moon,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
};
const icon = (k) =>
  `<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[
    k
  ]
    .map(
      ([tag, a]) =>
        "<" +
        tag +
        " " +
        Object.entries(a)
          .map(([key, v]) => key + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("")}</svg>`;
const $ = (s) => document.querySelector(s),
  main = $("main"),
  path = location.pathname,
  home = ["/", "/park"].includes(path),
  esc = (v) =>
    String(v)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
const q = loadSearch();
const save = () => store("searchPP", JSON.stringify(q));
const garagePage = path.startsWith("/park/site/");
const reservationPage =
  /^\/my\/park\/(checkout|trip|pass|receipt)\/[^/]+$/.test(path);
let data,
  site,
  selected,
  floor = "B",
  mode = false,
  busy = false,
  dispose,
  offset = 0;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const money = (n) =>
  "₹" +
  (n / 100).toLocaleString("en-IN", { minimumFractionDigits: n % 100 ? 2 : 0 });
const time = (t) =>
  new Date(t).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
const go = (url) => location.assign(url);
const btn = (title, op, style = "primary") =>
  `<button class="${style}" data-do="${op}" ${op == "close" || op == "menu" ? 'aria-label="' + op + '"' : ""}>${title}</button>`;
const link = (title, url, style = "") =>
  `<a class="${style}" href="${url}">${title}</a>`;
function toast(msg) {
  $(".toast")?.remove();
  const el = document.createElement("aside");
  el.className = "toast";
  el.role = "alert";
  el.textContent = msg;
  document.body.append(el);
  setTimeout(() => el.remove(), 5500);
}
async function api(op = "read", args = {}) {
  const payload = JSON.stringify({ ...q, site: site?.id, op, ...args });
  if (op === "read") {
    const { kind, hours, arrival, covered, ev, access } = q;
    const query = new URLSearchParams({
      filters: JSON.stringify({
        kind,
        hours,
        arrival,
        covered,
        ev,
        access,
        summary: !path.startsWith("/my/park"),
        bookingRef: reservationPage ? path.split("/").at(-1) : undefined,
      }),
    });
    const response = await fetch("/pp/availability?" + query, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error("Parking data is unavailable.");
    const snapshot = await response.json();
    if (snapshot.error) throw Error(snapshot.error);
    if (
      !data ||
      (snapshot.role === data.role && snapshot.account === data.account)
    )
      $("[name=csrf]").content = snapshot.csrf;
    return snapshot;
  }
  const response = await fetch("/pp/action", {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    body: new URLSearchParams({
      payload,
      csrf_token: $("[name=csrf]").content,
    }),
  });
  if (!response.ok) throw Error("Cannot update parking. Reload the page.");
  const d = await response.json();
  if (d.error) throw Error(d.error);
  return d;
}
function dialog(html) {
  $("dialog")?.close();
  const d = document.createElement("dialog");
  d.innerHTML = btn(icon("X"), "close", "close") + html;
  document.body.append(d);
  d.onclose = () => {
    d.querySelector("video")
      ?.srcObject?.getTracks()
      .forEach((t) => t.stop());
    d.remove();
  };
  d.showModal();
  return d;
}
function login() {
  go("/park/login?next=" + encodeURIComponent(home ? "/park" : path));
}
const logo = `<a class="logo" href="/park"><svg width="37" height="35" viewBox="0 0 40 36" fill="currentColor"><path d="M9 2h21C44 2 38 24 24 24H14l2-7h8c5 0 7-8 2-8H7ZM6 13h8L8 34H0Z"/></svg>ParkPilot</a>`;
function nav() {
  return `<header><div class="wrap row">${logo}<nav>${link("Find parking", "/park#find")}${link("How it works", "/park#how")}${link("Locations", "/park#locations")}${link("Pricing", "/park#pricing")}${link("FAQ", "/park#faq")}${data.role === "guest" && !loginPage ? link("Get started", "/park/search", "primary mobile-start") : ""}</nav><div class="row"><button class="theme-switch" type="button" aria-label="Dark theme" aria-pressed="${document.documentElement.dataset.theme === "dark"}">${icon("Sun")}${icon("Moon")}</button>${data.role == "guest" ? (loginPage ? link("Find parking", "/park/search", "primary") : btn("Log in", "login", "plain") + btn("Get started " + icon("ArrowUpRight"), "start")) : link(data.role == "driver" ? "My parking" : "Dashboard", "/my/park", "primary") + link("Log out", "/web/session/logout?redirect=/park")}${btn(icon("Menu"), "menu", "plain mobile")}</div></div></header>`;
}
function select(key, title, ic, options, value) {
  return `<label>${icon(ic)}<span>${title}<select id="${key}" aria-label="${title}">${options.map(([k, t]) => `<option value="${esc(k)}" ${k == value ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></span>${icon("ChevronDown")}</label>`;
}
const types = () => Object.keys(data.sites[0].rates);
function search() {
  return `<form id="find">${select(
    "place",
    "Location",
    "MapPin",
    [
      "Central Gate",
      "Library Square",
      "All locations",
      ...data.sites.map((s) => s.name),
    ].map((n) => [n, n]),
    q.place,
  )}${select("arrival", "Arrival", "CalendarDays", [["", "Now"], ...(q.arrival ? [[q.arrival, time(q.arrival + ":00+05:30")]] : []), ["later", "Select time…"]], q.arrival || "")}${select(
    "hours",
    "Duration",
    "Clock3",
    Array.from({ length: 12 }, (_, i) => [
      i + 1,
      i + 1 + (i ? " hours" : " hour"),
    ]),
    q.hours,
  )}${select(
    "kind",
    "Vehicle",
    "CarFront",
    types().map((k) => [k, k]),
    q.kind,
  )}<button class="primary">Find Parking ${icon("ArrowRight")}</button></form>`;
}
function supply() {
  return data.sites
    .map(
      (s) =>
        `<a href="/park/site/${s.id}/bays">${esc(s.name)} <strong>${s.bays.filter((b) => b.status == "free").length}</strong> available ${icon("ChevronRight")}</a>`,
    )
    .join("");
}
function locationSummary(site) {
  const walks = Object.entries(site.layout?.walks ?? {}).sort(
    (a, b) => a[1] - b[1],
  );
  const floors = new Set(site.bays.map((b) => b.code[0])).size;
  const distance = walks.length
    ? walks[0][1] + " m from " + esc(walks[0][0])
    : "Distance unknown";
  return distance + " · " + floors + (floors === 1 ? " floor" : " floors");
}
function landing() {
  return `<div class="hero"><div class="showroom">${cinema}<div class="street-grid" aria-hidden="true"></div><div class="wrap"><div class="copy"><div class="eyebrow">Smart parking</div><h1><span class="line"><b>Stop Searching.</b></span><em class="line"><b>Start Parking.</b></em></h1><p>Find a space, reserve your bay, and drive in<br class="wide"> with a digital pass.</p>${palette()}</div></div></div><div class="wrap">${search()}<div class="supply"><b><i></i> Live availability</b><div id="counts">${supply()}</div>${btn(icon("Play") + " Explore 3D garage", "tour", "explore-garage")}</div></div></div>
<div class="wrap sections"><section id="how"><div class="eyebrow">How it works</div><div class="row split"><h2>Park in three steps.</h2>${btn(icon("Play") + " Try the demo", "preview", "outline")}</div>${route}<div class="grid">${[
    ["MapPin", "Find a garage", "Select a location and arrival time."],
    ["ParkingSquare", "Reserve a bay", "Select a free bay on the plan."],
    ["Ticket", "Show your pass", "Show the QR code at the gate."],
  ]
    .map(
      ([ic, t, p], i) =>
        `<article>${icon(ic)}<small>0${i + 1}</small><h3>${t}</h3><p>${p}</p></article>`,
    )
    .join("")}</div>${showcase()}</section>
<section id="locations"><h2>Locations</h2><div class="grid">${data.sites.map((s) => `<article>${icon("Building2")}<h3>${esc(s.name)}</h3><p>${locationSummary(s)} · Open 24 hours</p>${link("View bays " + icon("ArrowRight"), "/park/site/" + s.id + "/bays", "outline")}</article>`).join("")}</div></section>
<section id="pricing"><h2>Hourly rates</h2>${data.sites
    .map(
      (s) =>
        `<h3>${esc(s.name)}</h3><div class="row prices">${types()
          .map((t) => `<span>${t} <b>₹${s.rates[t]}</b></span>`)
          .join("")}</div>`,
    )
    .join("")}</section>
<section id="faq"><h2>Frequently asked questions</h2>${[
    [
      "How long can I hold a bay?",
      "Pay within five minutes to confirm your reservation. All payments are simulated.",
    ],
    ["Can I cancel a reservation?", policy],
    [
      "What if I arrive late?",
      "Enter before the deadline on your pass. The garage can release the bay after this time.",
    ],
    [
      "What if I stay longer?",
      "Each additional 15 minutes or part of 15 minutes costs one quarter of the hourly rate.",
    ],
  ]
    .map(([a, b]) => `<details><summary>${a}</summary><p>${b}</p></details>`)
    .join(
      "",
    )}</section><footer class="row split">${logo}<span>Demo garages · Simulated payments and gates</span><a href="/parkpilot/static/app/credits.txt">Motion credits</a></footer></div>`;
}
const policy =
  "Cancel before arrival for a full refund. For an instant reservation, cancel within five minutes of payment. Later cancellations have no refund. You cannot cancel after entry.";
function results() {
  const list = data.sites
    .map((s) => ({
      ...s,
      d: s.layout?.walks?.[
        q.place === "Library Square" ? q.place : "Central Gate"
      ],
      price: s.rates[q.kind] * q.hours,
      n: s.bays.filter((b) => b.fits && b.status == "free").length,
      capacity: s.bays.filter((b) => b.fits && b.status != "maintenance")
        .length,
    }))
    .filter(
      (s) =>
        (!data.sites.some((site) => site.name === q.place) ||
          q.place === s.name) &&
        (!q.free || s.n) &&
        (!q.max || s.price <= q.max) &&
        s.capacity,
    );
  const farthest = Math.max(1, ...list.map((s) => s.d ?? 0));
  for (const s of list)
    s.score =
      (0.45 * (s.d ?? farthest)) / farthest +
      (0.35 * s.price) / Math.max(...list.map((a) => a.price)) +
      0.2 * (1 - s.n / s.capacity);
  list.sort(
    (a, b) => a.score - b.score || (a.d ?? Infinity) - (b.d ?? Infinity),
  );
  return `<h2>Find parking</h2>${search()}<div class="row filters">${Object.entries(
    {
      covered: "Covered",
      ev: "EV charger",
      access: "Accessible",
      free: "Available only",
    },
  )
    .map(
      ([k, v]) =>
        `<label><input type="checkbox" data-filter="${k}" ${q[k] ? "checked" : ""}> ${v}</label>`,
    )
    .join(
      "",
    )}<label>Max ₹ <input type="number" min="1" data-filter="max" value="${esc(q.max || "")}"></label></div>${showcase()}<div class="columns"><div>${list.map((s, i) => `<article><small>₹${s.price} total</small><b>${!i && s.n ? "Recommended" : "Garage"}</b><h3>${esc(s.name)}</h3><p>${s.d == null ? "Distance unknown" : s.d + " m walk"} · ${s.n} bays available · Open 24 hours</p>${link("Select bay " + icon("ArrowRight"), "/park/site/" + s.id + "/bays", "primary")}</article>`).join("") || "No garages match these filters."}<p>Walking distances are estimates for the demo.</p></div><div class="district"><span>Central Gate</span><span>Library Square</span>${list.map((s) => link(esc(s.name) + " · ₹" + s.price, "/park/site/" + s.id + "/bays", "pin " + (s.name.startsWith("A") ? "first" : "last"))).join("")}</div></div>`;
}
const free = (b) => b.fits && b.status == "free";
function plan() {
  const columns = site.layout?.columns ?? 5;
  let bays = site.bays.filter((b) => b.code[0] == floor);
  let chosen = bays.find((b) => b.id == selected);
  return `${link("← Search results", "/park/search")}<div class="row split"><h2>${esc(site.name)}</h2>${btn(icon("Play") + " Virtual tour", "tour", "secondary")}</div><p>${q.kind} · ${q.arrival ? time(q.arrival + ":00+05:30") : "Now"} · ${q.hours} h · ₹${site.rates[q.kind]}/h</p>
<div class="columns"><article class="garage"><div class="row split"><div class="row">${[...new Set(site.bays.map((b) => b.code[0]))].map((f) => btn("Floor " + f, "floor:" + f, f == floor ? "primary" : "outline")).join("")}</div>${btn(mode ? "2D plan" : "3D view", "view", "outline")}</div>
<div id="scene" ${mode ? "" : "hidden"}></div>
<div class="slots" style="--columns:${columns}" ${mode ? "hidden" : ""}>${bays.map((b, i) => `${i % columns == 0 ? '<div class="' + (chosen && Math.floor(bays.indexOf(chosen) / columns) == i / columns ? "activeLane" : "") + '"> Lane ' + (i / columns + 1) + " &nbsp; → &nbsp; &nbsp; → &nbsp; &nbsp; →</div>" : ""}<button data-do="bay:${b.id}" class="${chosen == b ? "chosen" : free(b) ? "open" : "blocked"}" ${free(b) ? "" : "disabled"} title="${b.status}">${b.code}${b.charger ? icon("Zap") : b.access ? icon("Accessibility") : ""}</button>`).join("")}</div><p>Entry → &nbsp; Green = free · Yellow = selected · Grey = unavailable</p></article>
<article><h3>${chosen ? "Bay " + chosen.code : "Select a bay"}</h3><p>${chosen ? [chosen.covered ? "Covered" : "Open", chosen.charger ? "EV charger" : "", chosen.access ? "Accessible" : "", chosen.status].filter(Boolean).join(" · ") : "Select a green bay on the plan."}</p>${btn("Select nearest bay", "best", "secondary")}<hr>
${data.role == "driver" ? vehiclePicker() : ""}<h3>Total ₹${site.rates[q.kind] * q.hours}</h3>${btn(data.role == "guest" ? "Log in to reserve" : "Hold bay", "hold")}<p>Pay within five minutes. All payments are simulated.</p></article></div>`;
}
function vehiclePicker() {
  let cars = data.cars.filter((c) => c.kind == q.kind);
  return `<h3>${q.kind}</h3>${cars.length ? `<select id="car" aria-label="Saved vehicle">${cars.map((c) => `<option value="${c.id}" ${q.car == c.id ? "selected" : ""}>${c.plate}</option>`).join("")}</select>` : ""} ${btn("Add vehicle", "add", "secondary")}`;
}
const garage = (b) => data.sites.find((s) => s.id == b.site);
function locate(b) {
  const facility = garage(b);
  const columns = facility.layout?.columns ?? 5;
  const bays = facility.bays.filter((x) => x.code[0] === b.bay[0]);
  const n = bays.findIndex((x) => x.code === b.bay);
  dialog(
    `<h2>Bay ${b.bay}</h2><p>${esc(garage(b).name)} · Floor ${b.bay[0]}</p><div class="garage route"><div class="slots" style="--columns:${columns}">${bays.map((bay, i) => `${i % columns == 0 ? "<div>" + (Math.floor(n / columns) == Math.floor(i / columns) ? "→ → →" : "·") + "</div>" : ""}<button disabled class="${n == i ? "chosen" : "blocked"}">${bay.code}</button>`).join("")}</div></div><p>Use lane ${Math.floor(n / columns) + 1}. The bay is number ${(n % columns) + 1} from the left.</p><p>Follow the arrows to the exit on the right.</p>`,
  );
}
function inbox() {
  const all = data.bookings
    .flatMap((b) => b.events.map((e) => ({ ...e, b })))
    .sort((a, b) => b.time.localeCompare(a.time));
  dialog(
    "<h2>Notifications</h2>" +
      (all
        .map(
          (e) =>
            `<article>${link(esc(e.label) + " · " + e.b.ref, detail(e.b))}<p>${time(e.time)} · ${esc(garage(e.b).name)} · ${money(e.amount)}</p></article>`,
        )
        .join("") || "No notifications."),
  );
}
let current,
  scan = "";
async function review(ref, code = "", scanner = null) {
  current = data.bookings.find((b) => b.ref == ref);
  if (!current) throw Error("Check the reference.");
  scan = code;
  const b = current;
  if (["confirmed", "parked"].includes(b.state))
    await api("review", { ref, site: b.site });
  if (scanner && !scanner.open) return;
  dialog(`<h2>Gate review</h2><b>${b.ref} · ${b.state}</b><h3>${esc(garage(b).name)} · ${b.bay}</h3><p>${time(b.start)} – ${time(b.end)} IST</p>
 ${b.incident ? btn("Reassign bay", "resolve") + btn("Full refund", "refund", "secondary") : ["confirmed", "parked"].includes(b.state) ? `<p>Check the vehicle plate.</p><input id="plate" placeholder="Plate" aria-label="Plate"> ${b.state == "confirmed" ? btn("Confirm entry", "enter") : btn("Settle " + money(b.fee) + " and exit", "exit")}` : ""}${events(b, { time, esc, money })}`);
}
class Timer extends Component {
  static template = xml`<strong><t t-esc="props.label"/> · <t t-esc="state.clock"/></strong>`;
  setup() {
    this.state = useState({ clock: "" });
    const tick = () => {
      const n = Math.ceil(
        (Date.parse(this.props.until) - Date.now() - offset) / 1000,
      );
      if (n <= 0 && this.props.label === "Time left")
        $('[data-do="extend"]')?.remove();
      this.state.clock =
        n > 0
          ? Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0")
          : "Time elapsed";
    };
    tick();
    let id = setInterval(tick, 1000);
    onWillUnmount(() => clearInterval(id));
  }
}
async function scene(demo = false) {
  const el = $("#scene");
  try {
    const { draw, loadCoupe } = await import("./scene.js");
    await loadCoupe();
    if (el?.isConnected)
      dispose = draw(
        el,
        demo ? null : site.bays.filter((b) => b.code[0] == floor),
        selected,
        (id) => act("bay", id),
        reduced,
        demo ? undefined : site.layout,
      );
  } catch {
    if (!demo) {
      mode = false;
      render();
    } else if (el) el.innerHTML = "<h3>Entry → Lane 2 → B07</h3>";
    toast("3D is unavailable. Use the plan.");
  }
}
function render() {
  const focusedAction = document.activeElement?.dataset.do;
  const previousPlan = $(".garage .slots:not([hidden])");
  const previousBay = previousPlan?.querySelector(".chosen")?.dataset.do;
  dispose?.();
  dispose = null;
  const booking = data.bookings.find((b) => path.endsWith("/" + b.ref));
  current = booking;
  main.innerHTML =
    '<a class="skip" href="#content">Skip navigation</a>' +
    nav() +
    '<div id="content" tabindex="-1"></div>' +
    (loginPage
      ? loginView(data.demo, icon, btn)
      : home
        ? landing()
        : `<div class="wrap work">${path == "/park/search" ? results() : path.startsWith("/park/site/") ? plan() : data.role == "guest" ? btn("Log in", "login") : booking ? ticket(booking, { data, link, esc, garage, time, money, btn, policy }) : dashboard({ data, esc, btn, icon, link, money, time, garage })}</div>`);
  const planGrid = $(".garage .slots:not([hidden])");
  if (planGrid) {
    planGrid.dataset.floor = floor;
    if (previousPlan?.dataset.floor !== floor) {
      const columns = site.layout?.columns ?? 5;
      const last = Math.floor(
        (planGrid.querySelectorAll("button").length - 1) / columns,
      );
      planGrid.classList.add("floor-enter");
      planGrid.querySelectorAll("button").forEach((tile, index) => {
        const row = Math.floor(index / columns);
        const depth = floor === "A" ? last - row : row;
        tile.style.setProperty(
          "--delay",
          depth * 42 + (index % columns) * 14 + "ms",
        );
      });
    } else {
      const tile = planGrid.querySelector(".chosen");
      if (tile && tile.dataset.do !== previousBay)
        tile.classList.add("bay-enter");
    }
  }
  if (focusedAction)
    main
      .querySelector('[data-do="' + CSS.escape(focusedAction) + '"]')
      ?.focus({ preventScroll: true });
  if (loginPage) bindLogin(icon);
  if ($("#qr"))
    QR.toCanvas($("#qr"), passCode(booking), {
      width: booking.state === "confirmed" ? 245 : 185,
    });
  if ($("#timer"))
    mount(Timer, $("#timer"), {
      props: {
        label: {
          held: "Pay within",
          confirmed: "Enter within",
          parked: "Time left",
        }[booking.state],
        until:
          booking.state == "held"
            ? booking.deadline
            : booking.state == "confirmed"
              ? booking.entry
              : booking.end,
      },
    });
  if (mode) scene();
  document.querySelectorAll("#find label").forEach(
    (l) =>
      (l.onclick = (e) => {
        if (e.target.tagName != "SELECT") {
          e.preventDefault();
          const select = l.querySelector("select");
          select.focus();
          select.showPicker?.();
        }
      }),
  );
  if ($("#find"))
    $("#find").onsubmit = (e) => {
      e.preventDefault();
      if (q.arrival && !validArrival(q.arrival, Date.now() + offset)) {
        toast("Choose Now or a time within the next 30 days.");
        return;
      }
      go("/park/search");
    };
  if (home && location.hash)
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
async function act(op, arg) {
  switch (op) {
    case "locate":
      locate(current);
      break;
    case "inbox":
      inbox();
      break;
    case "menu":
      $("nav").classList.toggle("show");
      break;
    case "close":
      $("dialog").close();
      break;
    case "login":
      login();
      break;
    case "start":
      go("/park/search");
      break;
    case "demo":
      await api(op, { login: arg });
      go(arg === "driver" || arg === "guest2" ? destination : "/my/park");
      break;
    case "tour": {
      const panel = dialog(showcase());
      panel.classList.add("tour-modal");
      const remove = mountTour(panel.querySelector(".virtual"), reduced);
      panel.addEventListener("close", remove, { once: true });
      break;
    }
    case "preview": {
      let d = dialog(
        '<h2>Parking demo</h2><p>Entry → Lane 2 → B07 · Sample bay</p><div id="scene"></div>' +
          link("Find parking", "/park/search", "primary"),
      );
      d.addEventListener("close", () => dispose?.());
      scene(true);
      break;
    }
    case "best": {
      const bay = nearest(site, floor, q.ev);
      if (!bay) throw Error("No bay is available.");
      floor = bay.code[0];
      selected = bay.id;
      store("bay" + site.id, selected);
      render();
      break;
    }
    case "view":
      mode = !mode;
      render();
      break;
    case "floor":
      floor = arg;
      selected = null;
      store("bay" + site.id, null);
      store("floor" + site.id, floor);
      render();
      break;
    case "bay":
      selected = +arg;
      store("bay" + site.id, selected);
      render();
      break;
    case "hold":
      if (q.arrival && !validArrival(q.arrival, Date.now() + offset))
        throw Error("Return to search and select a new arrival time.");
      if (data.role == "guest") return login();
      if (!selected) throw Error("Select a bay.");
      if (!$("#car")) return act("add");
      {
        const r = await api(op, { car: +$("#car").value, bay: selected });
        go("/my/park/checkout/" + r.ref);
      }
      break;
    case "add":
      dialog(
        '<h2>Add vehicle</h2><p>Enter the plate number.</p><input id="plate" aria-label="Plate" maxlength="14">' +
          select(
            "vehicleType",
            "Vehicle",
            "CarFront",
            types().map((k) => [k, k]),
            q.kind,
          ) +
          btn("Save vehicle", "save"),
      );
      break;
    case "save":
      q.kind = $("#vehicleType").value;
      q.car = (await api("vehicle", { plate: $("#plate").value })).id;
      save();
      location.reload();
      break;
    case "cancel":
      dialog(
        "<h2>Cancel reservation?</h2><p>" +
          policy +
          "</p><h3>Refund " +
          money(current.refund) +
          "</h3>" +
          btn("Confirm cancellation", "release"),
      );
      break;
    case "print":
      window.print();
      break;
    case "lookup":
      await review($("#ref").value.trim().toUpperCase());
      break;
    case "review":
      await review(arg);
      break;
    case "scan": {
      if (!window.BarcodeDetector)
        throw Error(
          "Use the booking reference. This browser cannot scan QR codes.",
        );
      await scanGate(dialog("<video autoplay playsinline></video>"), review);
      break;
    }
    case "manage":
      site = data.sites.find((s) => s.id == arg);
      dialog(
        `<h2>${esc(site.name)}</h2>${select(
          "tariff",
          "Vehicle",
          "CarFront",
          types().map((t) => [t, t + " · ₹" + site.rates[t]]),
          q.kind,
        )}<input id="rate" type="number" placeholder="Hourly rate" aria-label="Hourly rate">${btn("Save rate", "rate")}<hr>${select(
          "maint",
          "Bay",
          "ParkingSquare",
          site.bays.map((b) => [b.id, b.code + " · " + b.status]),
          0,
        )}${btn("Toggle maintenance", "maintenance", "secondary")}`,
      );
      break;
    case "maintenance":
    case "rate":
      await api(op, {
        bay: +$("#maint").value,
        kind: $("#tariff").value,
        rate: $("#rate").value,
      });
      location.reload();
      break;
    case "export": {
      let a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob(
          [
            [
              "Reference,Garage,Bay,State,Net INR",
              ...data.bookings.map((b) =>
                csvRow([b.ref, garage(b).name, b.bay, b.state, b.paid / 100]),
              ),
            ].join("\n"),
          ],
          { type: "text/csv" },
        ),
      );
      a.download = "parking.csv";
      a.click();
      URL.revokeObjectURL(a.href);
      break;
    }
    default:
      await api(op == "release" ? "cancel" : op, {
        site: current.site,
        ref: current.ref,
        method: $("#method")?.value,
        plate: $("#plate")?.value.trim(),
        scan,
        previousEnd: current.end,
        fee: current.fee,
        refund: current.refund,
      });
      go(
        ["enter", "exit", "resolve", "refund"].includes(op)
          ? "/my/park"
          : detail({
              ...current,
              state:
                op == "pay"
                  ? "confirmed"
                  : op == "extend"
                    ? "parked"
                    : "cancelled",
            }),
      );
  }
}
document.addEventListener("click", async (e) => {
  const button = e.target.closest("[data-do]");
  if (!button) return;
  if (
    button.dataset.do === "close" &&
    button.closest("dialog")?.querySelector("video")
  ) {
    button.closest("dialog").close();
    return;
  }
  if (busy) return;
  busy = true;
  try {
    await act(...button.dataset.do.split(":"));
  } catch (err) {
    toast(
      err.name === "TimeoutError"
        ? "Request timed out. Check your reservations before retrying."
        : err.message,
    );
    if ($("dialog")) $("dialog").append($(".toast"));
  } finally {
    busy = false;
  }
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.filter) {
    q[el.dataset.filter] = el.type == "checkbox" ? el.checked : +el.value;
    save();
    location.reload();
  }
  if (el.id == "car") {
    q.car = +el.value;
    save();
  }
  if (el.closest("#find")) {
    if (el.value == "later") {
      el.value = q.arrival || "";
      let d = dialog(
        '<h2>Arrival time</h2><p>Use India Standard Time.</p><input type="datetime-local" aria-label="Arrival time"><button class="primary">Set time</button>',
      );
      const input = d.querySelector("input");
      input.required = true;
      [input.min, input.max] = arrivalBounds(Date.now() + offset);
      d.querySelector(".primary").onclick = () => {
        [input.min, input.max] = arrivalBounds(Date.now() + offset);
        if (!input.reportValidity()) return;
        q.arrival = input.value;
        save();
        location.reload();
      };
      return;
    }
    q[el.id] = el.id == "hours" ? +el.value : el.value;
    save();
    if (!home) location.reload();
  }
});
async function start() {
  // A sleeping backend can return a temporary HTML page instead of JSON.
  // Only retry the initial read. Never replay a booking or payment.
  const deadline = Date.now() + 90000;
  let delay = 1500;
  while (true) {
    try {
      data = await api();
      break;
    } catch (error) {
      if (!home || Date.now() >= deadline) throw error;
      const boot = main.querySelector(".boot");
      if (boot && !boot.querySelector("[role=status]")) {
        const status = document.createElement("p");
        status.setAttribute("role", "status");
        status.style.color = "white";
        status.textContent = "ParkPilot is starting. Loading live parking availability…";
        boot.append(status);
      }
      await new Promise(resolve => setTimeout(resolve, delay));
      delay = Math.min(delay * 2, 8000);
    }
  }
  offset = Date.parse(data.now) - Date.now();
  site = garagePage
    ? data.sites.find((s) => path === "/park/site/" + s.id + "/bays")
    : data.sites[0];
  if (!site) {
    main.innerHTML =
      nav() +
      '<section class="wrap work"><h2>Garage not found</h2>' +
      link("Find parking", "/park/search", "primary") +
      "</section>";
    return;
  }
  selected = +read("bay" + site.id);
  if (!site.bays.some((b) => b.id === selected && free(b))) {
    selected = null;
    if (garagePage) store("bay" + site.id, null);
  }
  floor =
    site.bays.find((b) => b.id == selected)?.code[0] ||
    (site.bays.some((b) => b.code[0] === read("floor" + site.id))
      ? read("floor" + site.id)
      : site.bays.some((b) => b.code[0] === "B")
        ? "B"
        : site.bays[0]?.code[0]);
  if (loginPage && data.role !== "guest") return location.replace(destination);
  if (loginPage) document.title = "Log in | ParkPilot";
  render();
  animate(home, reduced, main);
  if ($(".virtual")) mountTour($(".virtual"), reduced);
  if (loginPage) return;
  let loading = false,
    misses = 0,
    nextCheck = 0;
  const refresh = async () => {
    if (
      Date.now() < nextCheck ||
      loading ||
      document.hidden ||
      busy ||
      $("dialog")
    )
      return;
    loading = true;
    try {
      const d = await api();
      if (busy || $("dialog")) return;
      if (d.role !== data.role || d.account !== data.account)
        return location.reload();
      misses = 0;
      $("#connection")?.remove();
      document.body.classList.remove("stale");
      if (home) {
        if (JSON.stringify(d.sites) != JSON.stringify(data.sites)) {
          data = d;
          $("#counts").innerHTML = supply();
        }
      } else if (path.startsWith("/park/site/")) {
        const fresh = d.sites.find((s) => s.id === site.id);
        if (!fresh || JSON.stringify(fresh) === JSON.stringify(site)) return;
        const focused = document.activeElement.id;
        site = fresh;
        data = d;
        if (selected && !site.bays.some((b) => b.id === selected && free(b))) {
          selected = null;
          store("bay" + site.id, null);
          toast("This bay is no longer available. Select another bay.");
        }
        render();
        if (focused)
          document.getElementById(focused)?.focus({ preventScroll: true });
      } else {
        const changed = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
        if (reservationPage) {
          const ticket = d.bookings.find((b) => path.endsWith("/" + b.ref));
          if (changed(ticket, current)) location.reload();
        } else if (
          changed(d.sites, data.sites) ||
          changed(d.bookings, data.bookings)
        ) {
          data = d;
          if (path === "/park/search") {
            const updated = document.createElement("div");
            updated.innerHTML = results();
            const list = updated.querySelector(".columns > div");
            if (list) $(".work .columns > div")?.replaceWith(list);
            const map = updated.querySelector(".district");
            if (map) $(".work .district")?.replaceWith(map);
          } else if (
            data.role !== "guest" &&
            (path === "/my/park" || path === "/my/park/")
          ) {
            // Keep the operator's live input node and selection during polling.
            const previous = $("#ref");
            const focused = previous && previous === document.activeElement;
            const wrapper = document.createElement("div");
            wrapper.innerHTML = dashboard({
              data,
              esc,
              btn,
              icon,
              link,
              money,
              time,
              garage,
            });
            if (previous) wrapper.querySelector("#ref")?.replaceWith(previous);
            $(".work").replaceChildren(...wrapper.childNodes);
            if (focused) previous.focus({ preventScroll: true });
          }
        }
      }
    } catch {
      nextCheck = Date.now() + Math.min(30000, 2000 * 2 ** misses++);
      if (misses >= 2 && !$("#connection")) {
        document.body.classList.add("stale");
        const warning = document.createElement("div");
        warning.id = "connection";
        warning.role = "status";
        warning.textContent = "Availability may have changed. Reconnecting…";
        $("header").after(warning);
      }
    } finally {
      loading = false;
    }
  };
  setInterval(refresh, home || path === "/park/search" ? 5000 : 2000);
  window.addEventListener("online", () => {
    nextCheck = 0;
    refresh();
  });
  document.addEventListener("visibilitychange", refresh);
}
if (path === entryPath) entryPage(main, logo);
else
  start().catch((e) => {
    toast(e.message);
    const reload = document.createElement("button");
    reload.className = "primary";
    reload.textContent = "Retry";
    reload.onclick = () => location.reload();
    main.querySelector(".boot")?.append(reload);
  });
