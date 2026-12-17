import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({
  viewport: { width: 1440, height: 920 },
  colorScheme: "light",
});
p.setDefaultTimeout(10000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const click = (op) =>
  p
    .locator('[data-do="' + op + '"]')
    .first()
    .click();
try {
  await p.goto("http://localhost:8069/park");
  await p.getByText("Replay intro").waitFor();
  await p.screenshot({ path: "output/playwright/pearl.jpg" });
  const progress = () => p.locator(".mini-car").getAttribute("transform");
  const before = await progress();
  await p.locator("#how").scrollIntoViewIfNeeded();
  await p.waitForTimeout(1350);
  assert.notEqual(await progress(), before);
  const card = p.locator("#how article").first();
  await card.hover({ position: { x: 40, y: 50 } });
  await p.waitForTimeout(500);
  assert(
    await card.evaluate((e) => e.style.getPropertyValue("--depth").length > 0),
  );
  await p.locator("#locations").scrollIntoViewIfNeeded();
  await p.waitForTimeout(1300);
  await p.screenshot({ path: "output/playwright/locations.jpg" });
  await p.locator("header .theme-switch").click();
  await p.waitForSelector('html[data-theme="dark"]');
  await p.waitForTimeout(400);
  await click("preview");
  await p.locator("#scene canvas").waitFor();
  await p.keyboard.press("Escape");
  await click("login");
  await p.locator("#email").waitFor();
  await p.waitForTimeout(1100);
  await p.screenshot({ path: "output/playwright/access.jpg" });
  await p.locator(".logo").click();
  await p.selectOption("#arrival", "later");
  await p
    .locator("[type=datetime-local]")
    .fill(new Date(Date.now() + 30 * 3600000).toISOString().slice(0, 16));
  await Promise.all([p.waitForEvent("load"), p.getByText("Set time").click()]);
  await p.selectOption("#hours", "2");
  await p.selectOption("#kind", "SUV");
  await p.locator("#find button").click();
  await p.waitForURL("**/park/search");
  assert.equal(await p.inputValue("#kind"), "SUV");
  assert.equal(await p.inputValue("#hours"), "2");
  await Promise.all([p.waitForEvent("load"), p.check("[data-filter=covered]")]);
  assert(await p.isChecked("[data-filter=covered]"));
  await p.fill("[data-filter=max]", "90");
  await Promise.all([p.waitForEvent("load"), p.keyboard.press("Tab")]);
  assert.equal(await p.inputValue("[data-filter=max]"), "90");
  await p.locator(".columns a.primary").first().click();
  await click("view");
  await p.locator("#scene canvas").waitFor();
  await p.locator(".theme-switch").click();
  await p.waitForSelector("html[data-theme=light]");
  await p.waitForTimeout(500);
  await click("view");
  await p.locator(".slots").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Scroll, hover, scene, theme, demo, login, date, vehicle, duration, price and checkbox passed",
  );
} finally {
  console.log(errors);
  await browser.close();
}
