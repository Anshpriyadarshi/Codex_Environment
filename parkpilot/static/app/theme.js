// Run before the first stylesheet so the first paint uses the saved palette.
(() => {
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const key = "parkpilot.theme";
  function preference() {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function update(value = preference()) {
    const dark = value === "dark" || (value !== "light" && system.matches);
    root.dataset.theme = dark ? "dark" : "light";
    root.style.colorScheme = root.dataset.theme;
    document.querySelectorAll(".theme-switch").forEach(button => {
      button.setAttribute("aria-pressed", String(dark));
      button.title = dark ? "Use light theme" : "Use dark theme";
    });
    window.dispatchEvent(new Event("park-theme"));
  }
  update();
  system.addEventListener("change", () => update());
  window.addEventListener("storage", event => { if (event.key === key) update(); });
  window.addEventListener("pageshow", () => update());
  document.addEventListener("click", event => {
    if (!event.target.closest(".theme-switch")) return;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem(key, next); } catch { /* Private browsing */ }
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.startViewTransition(() => update(next));
    } else update(next);
  });
})();
