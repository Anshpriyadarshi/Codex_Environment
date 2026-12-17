export function showcase() {
  return `<div class="virtual" aria-label="Virtual garage">
 <div class="tour-header"><div><div class="eyebrow">3D preview</div><h2>Inside the garage</h2></div>
 <div class="tour-cameras" role="group" aria-label="Camera view">
 <button data-camera="orbit" aria-pressed="true">Overview</button>
 <button data-camera="follow" aria-pressed="false">Follow car</button>
 <button data-camera="top" aria-pressed="false">Top view</button>
 <button data-camera="aisle" aria-pressed="false">Eye level</button></div></div>
 <div class="tour-stage"><span class="tour-status">Loading garage…</span><div class="lens"><button data-lens="in" aria-label="Zoom in">+</button><button data-lens="out" aria-label="Zoom out">−</button><button data-lens="expand" aria-label="Expand garage">⛶</button></div></div>
 <div class="tour-footer"><p>Sample traffic · Drag to orbit · Right-drag to pan · Scroll or pinch to zoom</p>
 <div class="tour-tools"><button class="outline" data-lens="next">Next car →</button><button class="outline" data-camera="play">Pause</button></div></div>
 </div>`;
}
export function mountTour(host, reduced) {
  let dispose;
  const observer = new IntersectionObserver(
    async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      try {
        const { tour, loadCoupe } = await import("./tour.js");
        await loadCoupe();
        if (host.isConnected) dispose = tour(host, reduced);
      } catch {
        host.classList.add("unavailable");
        host.querySelector(".tour-status").textContent =
          "3D is unavailable. Use the parking plan.";
      }
    },
    { rootMargin: "120px" },
  );
  observer.observe(host);
  const cleanup = () => {
    observer.disconnect();
    dispose?.();
    window.removeEventListener("pagehide", leave);
  };
  function leave(event) {
    if (!event.persisted) cleanup();
  }
  window.addEventListener("pagehide", leave);
  return cleanup;
}
