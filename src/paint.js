// Each finish has a matching final frame and drive-in clip. Keep the headlights,
// reflections, yellow bay lines and garage lighting independent of the paint.
const path = "/parkpilot/static/app/";
const key = "parkpilot.paint";
const paints = [
  ["jade", "Emerald green", "#038963"],
  ["cobalt", "Cobalt blue", "#3073f3"],
  ["ruby", "Ruby red", "#da2341"],
  ["gold", "Solar gold", "#ffbf09"],
];
let selected = 0;
try {
  const stored = localStorage.getItem(key);
  selected = Math.max(
    0,
    paints.findIndex(([id]) => id === stored),
  );
} catch {
  /* Private storage may be unavailable. */
}
const still = (i) =>
  path + (i === 0 ? "parked" : paints[i][0]) + ".webp?v=paint1";
const clip = (i) =>
  path + (i === 0 ? "arrival" : paints[i][0]) + ".mp4?v=paint1";
export function footage() {
  return `<div class="finish-frame"><img class="paint-image" src="${still(selected)}" alt="" fetchpriority="high">
   <button class="paint-target" tabindex="-1" aria-label="Change car color"></button></div>
   <video aria-hidden="true" muted playsinline preload="none" poster="${still(selected)}">
     <source src="${clip(selected)}" type="video/mp4">${selected === 0 ? '<source src="' + path + 'arrival.webm?v=paint1" type="video/webm">' : ""}</video>`;
}
export function palette() {
  return `<div class="palette" role="group" aria-label="Car color">
 <div class="swatches">${paints.map(([id, label, color], i) => `<button type="button" data-paint="${id}" style="--finish:${color}" aria-label="${label}" title="${label}" aria-pressed="${i === selected}"></button>`).join("")}</div>
 <div class="paint-note"><strong aria-live="polite">${paints[selected][1]}</strong><span>Hover over the car to change</span></div></div>`;
}
export function setupPaint(stage, reduced) {
  const target = stage.querySelector(".paint-target");
  const swatches = [...stage.querySelectorAll("[data-paint]")];
  const label = stage.querySelector(".paint-note strong");
  const screen = stage.querySelector(".finish-frame");
  const video = stage.querySelector("video");
  let movie = selected;
  let current = screen.querySelector("img");
  const cache = paints.map((_, i) => {
    if (i === selected) return current;
    const image = new Image();
    image.className = "paint-image";
    image.alt = "";
    image.fetchPriority = "low";
    image.src = still(i);
    return image;
  });
  function choose(i) {
    if (i === selected) return;
    selected = i;
    try {
      localStorage.setItem(key, paints[i][0]);
    } catch {}
    label.textContent = paints[i][1];
    swatches.forEach((btn, k) =>
      btn.setAttribute("aria-pressed", String(i === k)),
    );
    const image = cache[i];
    function show() {
      if (selected !== i || current === image) return;
      const previous = current;
      current = image;
      screen.insertBefore(image, target);
      if (reduced) {
        previous.remove();
        return;
      }
      const fade = image.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 340,
        easing: "ease-out",
      });
      fade.onfinish = () => {
        if (current !== previous) previous.remove();
      };
    }
    if (image.complete && image.naturalWidth) show();
    else image.addEventListener("load", show, { once: true });
  }
  swatches.forEach((button, i) => (button.onclick = () => choose(i)));
  // A real pointer move avoids changing the saved finish when the page reloads
  // under a stationary cursor, or when the intro reveals the hit area.
  let over = false;
  target.onpointermove = (e) => {
    if (e.pointerType === "touch" || over) return;
    over = true;
    choose((selected + 1) % paints.length);
  };
  target.onpointerleave = () => {
    over = false;
  };
  target.onclick = (e) => {
    if (!over || e.detail === 0) choose((selected + 1) % paints.length);
  };
  return () => {
    if (movie === selected) return;
    movie = selected;
    video.poster = still(movie);
    video.src = clip(movie);
  };
}
