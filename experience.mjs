import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const out = "output/playwright";
mkdirSync(out, { recursive: true });
const base = "http://localhost:8069";
const errors = [];
async function open(theme, width) {
  const page = await browser.newPage({
    viewport: { width, height: 910 },
    colorScheme: theme,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(9000);
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 150));
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400)
      errors.push(r.status() + " " + r.url().split("?")[0]);
  });
  return page;
}
async function check(p, route, selector, theme, name) {
  const response = await p.goto(base + route);
  assert.equal(response.status(), 200);
  await p.locator(selector).first().waitFor();
  await p.evaluate(() => document.fonts.ready);
  assert.equal(await p.locator("html").getAttribute("data-theme"), theme);
  assert(
    await p.evaluate(() => document.body.scrollWidth <= innerWidth),
    route + " overflow",
  );
  if (name)
    await p.screenshot({ path: out + "/" + name + ".jpg", quality: 92 });
}
try {
  for (const mode of ["dark", "light"]) {
    const p = await open(mode, 1440);
    for (const w of [1440, 1120, 820, 390, 320]) {
      await p.setViewportSize({ width: w, height: 910 });
      for (const [path, sel, name] of [
        ["/park", "#find", "home"],
        ["/park/login", "#email", "login"],
        ["/park/search", ".columns", "search"],
        ["/park/site/1/bays", ".slots", "plan"],
      ]) {
        await check(
          p,
          path,
          sel,
          mode,
          [1440, 390].includes(w) ? name + mode + w : null,
        );
      }
    }
    const opposite = mode === "light" ? "dark" : "light";
    await p.locator(".theme-switch").click();
    await p.reload();
    await p.locator(".slots").waitFor();
    assert.equal(await p.locator("html").getAttribute("data-theme"), opposite);
    for (const path of ["/web/signup", "/web/reset_password", "/web/login"])
      await check(p, path, ".pp-bar", opposite);
    console.log(
      mode,
      "five widths, toggle, reload, signup, recovery and native login passed",
    );
    await p.close();
  }
  const p = await open("dark", 1280);
  await check(p, "/park/site/1/bays", ".open", "dark");
  await p.locator(".open").first().click();
  const bay = await p.locator(".chosen").innerText();
  await p.locator("[data-do=hold]").click();
  const submit = p.locator("#authenticate [type=submit]");
  await submit.click();
  assert.equal(await p.locator("[aria-invalid=true]").count(), 2);
  await p.fill("#email", "invalid");
  await submit.click();
  assert.match(await p.innerText("#email-error"), /valid/);
  await p.fill("#email", "driver@park.test");
  await p.fill("#password", "bad-password");
  await p.getByLabel("Show password").click();
  assert.equal(await p.locator("#password").getAttribute("type"), "text");
  await p.getByLabel("Hide password").click();
  await submit.click();
  await p.getByRole("alert").filter({ hasText: "Check the email" }).waitFor();
  const password =
    process.env.PARK_DEMO ||
    readFileSync(
      (process.env.DBDIR || "/tmp/parkdb") + "/demo-key",
      "utf8",
    ).trim();
  await p.fill("#password", password);
  await submit.click();
  await p.waitForURL("**/park/site/1/bays");
  await p.getByText("Log out").waitFor();
  assert.equal(await p.locator(".chosen").innerText(), bay);
  assert(await p.evaluate(() => !localStorage.getItem("password")));
  await check(p, "/my/park", ".work h2", "dark", "driver");
  await check(p, "/my/account", ".pp-bar", "dark");
  console.log(
    "Validation, reveal, incorrect password, Odoo authentication, bay return and profile passed",
  );
  for (const [role, control] of [
    ["manager", "manage:"],
    ["driver", "add"],
    ["operator", null],
  ]) {
    const dashboard = await open("dark", 320);
    await dashboard.goto(base + "/park/login");
    await dashboard.locator('[data-do="demo:' + role + '"]').click();
    await dashboard.locator(".work").waitFor();
    for (const theme of ["dark", "light"]) {
      assert(
        await dashboard.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
      if (control) {
        await dashboard
          .locator('[data-do^="' + control + '"]')
          .first()
          .click();
        const panel = dashboard.locator("dialog");
        const [background, ink, overflow] = await panel.evaluate((el) => [
          getComputedStyle(el).backgroundColor,
          getComputedStyle(el).color,
          el.scrollWidth - el.clientWidth,
        ]);
        assert.equal(overflow, 0);
        assert.equal(
          background,
          theme === "dark" ? "rgb(23, 25, 29)" : "rgb(255, 255, 255)",
        );
        assert.notEqual(background, ink);
        await dashboard.screenshot({ path: out + "/" + role + theme + ".jpg" });
        await dashboard.keyboard.press("Escape");
      }
      await dashboard.locator(".theme-switch").click();
    }
    await dashboard.close();
  }
  console.log("Staff and driver dashboards, dark and light dialogs passed");
  assert.deepEqual(errors, []);
} finally {
  console.log(errors);
  await browser.close();
}
