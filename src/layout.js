export function dimensions(config = {}, count) {
  const { columns = 5, pitch = 3.2, aisle = 8.5 } = config;
  const rows = Math.max(1, Math.ceil(count / columns));
  const width = (columns - 1) * pitch + 21.2;
  const length = (rows - 1) * aisle + 13;
  return { columns, pitch, aisle, rows, width, length };
}

// Entry is at the left end of the first lane. Follow the aisle, then the lane.
export function nearest(site, floor, ev) {
  const { columns, pitch, aisle } = dimensions(site.layout, site.bays.length);
  const candidates = [];
  const positions = new Map();
  for (const bay of site.bays) {
    const level = bay.code[0];
    const index = positions.get(level) || 0;
    positions.set(level, index + 1);
    if (!bay.fits || bay.status !== "free") continue;
    candidates.push({
      bay,
      other: level !== floor,
      charger: !ev && bay.charger,
      distance: Math.floor(index / columns) * aisle + (index % columns) * pitch,
    });
  }
  candidates.sort(
    (a, b) =>
      a.other - b.other ||
      Number(!!a.charger) - Number(!!b.charger) ||
      a.distance - b.distance,
  );
  return candidates[0]?.bay;
}
