export function analytics(bs, data, money, time) {
  const rows = bs
    .flatMap((b) => b.events.map((e) => ({ ...e, site: b.site })))
    .sort((a, b) => a.time.localeCompare(b.time));
  const today = new Date(Date.parse(data.now) + 19800000)
    .toISOString()
    .slice(0, 10);
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.parse(today) - (6 - i) * 86400000).toISOString().slice(0, 10),
  );
  const net = days.map((day) =>
    rows
      .filter(
        (e) =>
          new Date(Date.parse(e.time) + 19800000).toISOString().slice(0, 10) ==
          day,
      )
      .reduce((n, e) => n + e.amount, 0),
  );
  const max = Math.max(1, ...net.map(Math.abs));
  const stays = bs.filter((b) => b.departed && b.entered);
  const mins = stays.reduce(
    (sum, b) => sum + (Date.parse(b.departed) - Date.parse(b.entered)) / 60000,
    0,
  );
  const cap = data.sites
    .flatMap((s) => s.bays)
    .filter((b) => b.status != "maintenance").length;
  const ratio = cap
    ? Math.round((bs.filter((b) => b.state == "parked").length * 100) / cap)
    : 0;
  const hourly = Array.from(
    { length: 24 },
    (_, i) =>
      bs.filter(
        (b) =>
          b.entered &&
          new Date(Date.parse(b.entered) + 19800000).getUTCHours() == i,
      ).length,
  );
  return `<div class="grid">
<article><b>Net revenue · 7 days</b><svg viewBox="0 0 260 90" width="100%" role="img" aria-label="Daily net revenue"><path d="M5 45H255" stroke="#ddd"/><polyline points="${net.map((n, i) => [10 + i * 40, 45 - (n / max) * 37].join(",")).join(" ")}" fill="none" stroke="#137556" stroke-width="3"/>${net.map((n, i) => `<circle cx="${10 + i * 40}" cy="${45 - (n / max) * 37}" r="4" fill="#137556"><title>${days[i]} · ${money(n)}</title></circle>`).join("")}</svg>${days[0]} — ${today}</article>
<article><b>Occupancy</b><div class="ring" style="--fill:${ratio}%"><b>${cap ? ratio + "%" : "—"}</b></div>${cap} bays in service</article>
<article><b>Entry by hour · IST</b><div class="heat">${hourly.map((n, i) => `<span style="--intensity:rgba(255,208,0,${0.08 + (n / Math.max(1, ...hourly)) * 0.92});background:var(--intensity)" title="${n} entries">${i}</span>`).join("")}</div>Mean stay · ${stays.length ? Math.round(mins / stays.length) + " min" : "—"}</article>
</div><p>${bs.filter((b) => b.state == "cancelled").length} cancellations · Last update ${time(data.now)} IST</p>`;
}

export function csvRow(values) {
  return values
    .map((value) => {
      const text = String(value);
      return /[",\r\n]/.test(text)
        ? '"' + text.replaceAll('"', '""') + '"'
        : text;
    })
    .join(",");
}
