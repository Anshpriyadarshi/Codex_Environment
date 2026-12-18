import { parseCode } from "./entry.js";
export function scanGate(panel, review) {
  // Permission prompts can remain open after the user closes the scanner.
  const closed = new Promise((resolve) =>
    panel.addEventListener("close", resolve, { once: true }),
  );
  return Promise.race([closed, readCamera(panel, review)]);
}

async function readCamera(panel, review) {
  const video = panel.querySelector("video");
  let stream;
  try {
    const detector = new BarcodeDetector({ formats: ["qr_code"] });
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    });
    if (!panel.open) return;
    video.srcObject = stream;
    while (panel.open) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      if (!panel.open || video.readyState < 2) continue;
      const [code] = await detector.detect(video);
      if (!panel.open || !code) continue;
      const [ref, token] = parseCode(code.rawValue) ?? [];
      if (token) {
        await review(ref, token, panel);
        return;
      }
    }
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
    if (panel.open) panel.close();
  }
}
