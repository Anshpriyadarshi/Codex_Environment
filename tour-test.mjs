import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const page = await b.newPage({ viewport: { width: 1440, height: 960 } });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = async (name) =>
    page.screenshot({ path: "/tmp/" + name + ".jpg", quality: 92 });
  await page.goto("http://localhost:8069/park");
  await page.getByText("Replay intro").waitFor();
  await shot("showroom");
  await page.locator("#find button").click();
  await page.locator(".tour-stage canvas").waitFor({ timeout: 12000 });
  await page.waitForTimeout(3800);
  await shot("park");
  const camera = async (name) =>
    page.locator("[data-camera=" + name + "]").click();
  await camera("follow");
  await page.waitForTimeout(1200);
  await shot("follow");
  await camera("top");
  await page.waitForTimeout(600);
  await shot("top");
  await camera("orbit");
  await page.getByText("All three cars parked").waitFor({ timeout: 30000 });
  await shot("parked");
  await camera("play");
  await page.waitForTimeout(1200);
  await camera("play");
  await page.setViewportSize({ width: 390, height: 900 });
  await page.locator(".virtual").scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await shot("phone");
  await page.locator(".columns a.primary").first().click();
  await page.locator("[data-do=tour]").click();
  await page.locator("dialog canvas").waitFor();
  await page.keyboard.press("Escape");
  assert.deepEqual(errors, []);
  console.log(
    "PASS virtual garage, all arrivals, cameras, replay, pause and mobile tour",
  );
} finally {
  console.log(errors);
  await b.close();
}
