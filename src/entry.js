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
  document.title = "Entry check | ParkPilot";
  main.innerHTML = `<section class="entry-check">${logo}
    <p>Parking entry pass</p>
    <dialog role="dialog" aria-modal="true" aria-labelledby="entry-title">
      <div class="entry-mark" aria-hidden="true"></div>
      <h2 id="entry-title" aria-live="polite"></h2><p></p>
      <button class="primary">Close</button>
    </dialog></section>`;
  const popup = main.querySelector("dialog");
  const mark = popup.querySelector(".entry-mark");
  const title = popup.querySelector("h2");
  const message = popup.querySelector("p");
  let current, timer;

  function show(state, heading, text) {
    popup.dataset.state = state;
    mark.textContent = state === "yes" ? "✓" : state === "wait" ? "…" : "!";
    title.textContent = heading;
    message.textContent = text;
    if (popup.hasAttribute("open")) return;
    try {
      popup.showModal();
    } catch {
      popup.classList.add("entry-fallback");
      popup.setAttribute("open", "");
    }
  }

  function close() {
    current = null;
    clearTimeout(timer);
    if (popup.open && popup.close) popup.close();
    else popup.removeAttribute("open");
  }

  async function check(scan, retry = true) {
    clearTimeout(timer);
    if (!scan || document.hidden) return;
    const denied = () =>
      show("no", "Entry not allowed", "Check your reservation and entry time.");
    if (!scan.code) return denied();
    if (popup.dataset.state !== "yes" || Date.now() >= scan.expires)
      show("wait", "Checking pass…", "Please wait for confirmation.");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const result = await fetch("/pp/entry", {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        body: new URLSearchParams({
          ref: scan.code[0],
          token: scan.code[1],
          attempt: scan.attempt,
          csrf_token: document.querySelector("[name=csrf]").content,
        }),
      });
      if (!result.ok) throw Error();
      const data = await result.json();
      if (current !== scan || document.hidden) return;
      if (data.used)
        return show(
          "no",
          "Already scanned",
          "This entry pass has already been scanned.",
        );
      if (!data.allowed || !(data.seconds > 0)) return denied();
      scan.expires = Date.now() + data.seconds * 1000;
      show("yes", "Entry allowed", data.garage + " · Bay " + data.bay);
      timer = setTimeout(() => check(scan), Math.min(15, data.seconds) * 1000);
    } catch {
      if (current !== scan || document.hidden) return;
      if (retry) {
        show("wait", "Checking pass…", "Reconnecting…");
        timer = setTimeout(() => check(scan, false), 1000);
      } else
        show(
          "no",
          "Could not check pass",
          "Scan the QR code again when you have a connection.",
        );
    } finally {
      clearTimeout(timeout);
    }
  }

  function openScan() {
    // QR credentials stay in the fragment until the scan page runs.
    const code = parseCode(location.hash.slice(1));
    try {
      history.replaceState(null, "", entryPath);
    } catch {
      /* Embedded browser. */
    }
    const attempt = Array.from(
      crypto.getRandomValues(new Uint8Array(16)),
      (n) => n.toString(16).padStart(2, "0"),
    ).join("");
    current = { code, attempt, expires: 0 };
    check(current);
  }

  popup.querySelector("button").onclick = close;
  popup.oncancel = close;
  window.addEventListener("hashchange", openScan);
  window.addEventListener("pagehide", close);
  document.addEventListener("visibilitychange", () => {
    if (!current) return;
    clearTimeout(timer);
    if (document.hidden) {
      current = { ...current, expires: 0 };
      show("wait", "Checking pass…", "Please wait for confirmation.");
    } else check(current);
  });
  openScan();
}
