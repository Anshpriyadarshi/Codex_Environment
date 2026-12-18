export const entryPath = "/park/entry";

export function passCode(booking) {
  const code = booking.ref + "." + booking.token;
  return booking.state === "confirmed"
    ? location.origin + entryPath + "#" + code
    : code;
}

export function parseCode(value) {
  let raw = value;
  if (value.startsWith("https://") || value.startsWith("http://")) {
    try {
      const url = new URL(value);
      if (url.pathname !== entryPath) return null;
      raw = url.hash.slice(1);
    } catch {
      return null;
    }
  }
  return /^PP[A-F0-9]{10}\.[A-Za-z0-9_-]{32,64}$/.test(raw)
    ? raw.split(".")
    : null;
}

export function entryPage(main, logo) {
  // Pass credentials stay out of the URL sent to the web server.
  let code = parseCode(location.hash.slice(1));
  history.replaceState(null, "", entryPath);
  document.title = "Entry check | ParkPilot";
  main.innerHTML = `<section class="entry-check">${logo}
    <p>Parking entry pass</p>
    <dialog aria-labelledby="entry-title">
      <div class="entry-mark" aria-hidden="true"></div>
      <h2 id="entry-title"></h2><p></p>
      <button class="primary">Close</button>
    </dialog></section>`;
  const popup = main.querySelector("dialog");
  const mark = popup.querySelector(".entry-mark");
  const title = popup.querySelector("h2");
  const message = popup.querySelector("p");
  let timer,
    generation = 0;
  const show = (state, heading, text) => {
    popup.dataset.state = state;
    mark.textContent = state === "yes" ? "✓" : state === "wait" ? "…" : "!";
    title.textContent = heading;
    message.textContent = text;
    if (!popup.open) popup.showModal();
  };
  function clear() {
    generation++;
    clearTimeout(timer);
    if (popup.open) popup.close();
  }
  async function check() {
    clearTimeout(timer);
    const id = ++generation;
    const denied = () =>
      show("no", "Entry not allowed", "Check your reservation and entry time.");
    if (!code) return denied();
    show("wait", "Checking pass…", "Please wait for confirmation.");
    try {
      const result = await fetch("/pp/entry", {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
        body: new URLSearchParams({
          ref: code[0],
          token: code[1],
          csrf_token: document.querySelector("[name=csrf]").content,
        }),
      });
      if (!result.ok) throw Error();
      const data = await result.json();
      if (generation !== id || !popup.open) return;
      if (!data.allowed || !(data.seconds > 0)) return denied();
      show("yes", "Entry allowed", data.garage + " · Bay " + data.bay);
      timer = setTimeout(check, Math.min(15, data.seconds) * 1000);
    } catch {
      if (generation === id && popup.open)
        show(
          "no",
          "Could not check pass",
          "Scan the QR code again when you have a connection.",
        );
    }
  }
  popup.querySelector("button").onclick = clear;
  popup.oncancel = clear;
  window.addEventListener("pagehide", clear);
  window.addEventListener("hashchange", () => {
    code = parseCode(location.hash.slice(1));
    history.replaceState(null, "", entryPath);
    check();
  });
  document.addEventListener("visibilitychange", () => {
    if (!popup.open) return;
    if (document.hidden) {
      generation++;
      clearTimeout(timer);
      show("wait", "Checking pass…", "Please wait for confirmation.");
    } else check();
  });
  check();
}
