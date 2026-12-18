const fallback = { kind: "Car", hours: 1, place: "Central Gate" };
const memory = new Map();
export function read(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return memory.get(key);
  }
}
export function store(key, value) {
  try {
    if (value == null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    if (value == null) memory.delete(key);
    else memory.set(key, String(value));
  }
}
export function arrivalBounds(now) {
  const ist = (ms) => new Date(ms + 330 * 60000).toISOString().slice(0, 16);
  return [ist(Math.ceil(now / 60000) * 60000), ist(now + 30 * 86400000)];
}
export function validArrival(value, now) {
  const [min, max] = arrivalBounds(now);
  return (
    typeof value === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value) &&
    value >= min &&
    value <= max &&
    Number.isFinite(Date.parse(value + ":00+05:30"))
  );
}
export function loadSearch() {
  let saved;
  try {
    saved = JSON.parse(read("searchPP"));
  } catch {
    /* Use defaults. */
  }
  if (!saved || typeof saved !== "object" || Array.isArray(saved))
    return { ...fallback };
  const result = { ...fallback };
  if (
    ["Car", "Electric", "Motorcycle", "Commercial", "SUV"].includes(saved.kind)
  )
    result.kind = saved.kind;
  if (Number.isInteger(saved.hours) && saved.hours >= 1 && saved.hours <= 12)
    result.hours = saved.hours;
  if (typeof saved.place === "string" && saved.place)
    result.place = saved.place;
  for (const key of ["access", "ev", "covered", "free"])
    if (typeof saved[key] === "boolean") result[key] = saved[key];
  for (const key of ["max", "car"])
    if (Number.isFinite(saved[key]) && saved[key] > 0) result[key] = saved[key];
  if (validArrival(saved.arrival, Date.now())) result.arrival = saved.arrival;
  return result;
}
