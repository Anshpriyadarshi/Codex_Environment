import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  await mkdir("output/playwright", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.shifts = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (!e.hadRecentInput) window.shifts += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("http://localhost:8069/park");
  await page.locator("#find").waitFor();
  console.log(
    "Search visible (ms)",
    await page.evaluate(() => Math.round(performance.now())),
  );
  await page.getByText("Replay intro").waitFor();
  console.log("Initial layout shift", await page.evaluate(() => window.shifts));
  for (const width of [1440, 820, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(450);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    await page.screenshot({ path: "output/playwright/" + width + ".png" });
  }
  const start = Date.now();
  await page.locator("[data-do=preview]").click();
  await page.locator("#scene canvas").waitFor({ timeout: 5000 });
  console.log("Demo startup including scroll (ms)", Date.now() - start);
  await page.waitForTimeout(4300);
  await page.screenshot({ path: "output/playwright/demo.png" });
  await page.keyboard.press("Escape");
  await page.locator("dialog").waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
  console.log("PASS: three viewport widths, WebGL demo and close");
} finally {
  await browser.close();
}
