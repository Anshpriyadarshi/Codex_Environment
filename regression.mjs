import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-gpu", "--disable-webgl"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const site = {
    name: "Atrium Garage",
    id: 1,
    layout: { columns: 5, walks: { "Central Gate": 120 } },
    rates: { Car: 30 },
    bays: Array.from({ length: 50 }, (_, i) => ({
      id: i + 1,
      code: (i < 25 ? "A" : "B") + String((i % 25) + 1).padStart(2, "0"),
      fits: i % 25 !== 0,
      status: "free",
    })),
  };
  let role = "guest";
  let bookings = [];
  let requests = 0;
  await page.route("**/*", (r) => {
    const url = new URL(r.request().url());
    const path = url.pathname;
    if (path.startsWith("/parkpilot/"))
      return r.fulfill({ path: path.slice(1) });
    if (path === "/pp/availability") {
      requests++;
      const { summary } = JSON.parse(url.searchParams.get("filters"));
      return r.fulfill({
        json: {
          role,
          sites: [site],
          cars: [],
          bookings: summary ? [] : bookings,
          now: new Date().toISOString(),
          name: "Test",
          csrf: "test",
        },
      });
    }
    if (r.request().isNavigationRequest())
      return r.fulfill({
        contentType: "text/html",
        body: '<meta name="csrf"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/parkpilot/static/app/style.css"><main><div class="boot"></div></main><script type="module" src="/parkpilot/static/app/main.js"></script>',
      });
    return r.abort();
  });
  const base = "https://park.test";
  const garage = base + "/park/site/1/bays";
  await page.goto(garage);
  await page.waitForSelector(".slots button");
  assert.equal(await page.locator(".slots button").count(), 25);
  await page.locator('[data-do="bay:27"]').focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector(".chosen:focus");
  await page.click('[data-do="floor:A"]');
  await page.reload();
  await page.waitForSelector(".slots button");
  assert.equal(await page.locator(".chosen").count(), 0);
  assert.equal(
    await page.locator(".slots button").first().textContent(),
    "A01",
  );
  await page.evaluate(() => (sessionStorage.searchPP = "{"));
  await page.reload();
  await page.waitForSelector(".slots button");
  await page.goto(garage.replace("/1/", "/999/"));
  await page.getByText("Garage not found").waitFor();
  assert.equal(await page.locator(".slots").count(), 0);
  await page.goto(base + "/park/search");
  await page.selectOption("#arrival", "later");
  await page.fill("input[type=datetime-local]", "2001-01-01T00:00");
  await page.getByText("Set time").press("Enter");
  assert(await page.locator("dialog").isVisible());
  await page.keyboard.press("Escape");
  await page.locator('[data-filter="max"]').focus();
  const before = requests;
  await page.waitForTimeout(5500);
  assert(requests > before);
  role = "operator";
  await page.goto(base + "/my/park");
  await page.fill("#ref", "PP789");
  await page.evaluate(() => (window.dashboardId = "same"));
  site.bays[3].status = "held";
  await page.waitForFunction(() =>
    document.querySelector(".work")?.textContent.includes("49 of 50"),
  );
  assert.equal(await page.inputValue("#ref"), "PP789");
  assert.equal(await page.evaluate(() => window.dashboardId), "same");
  await page.evaluate(() => {
    window.BarcodeDetector = class {};
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: async () => new MediaStream() },
    });
  });
  await page.click('[data-do="scan"]');
  await page.click('dialog [data-do="close"]');
  await page.waitForSelector("dialog", { state: "detached" });
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
  });
  await page.click('[data-do="scan"]');
  await page.click('dialog [data-do="close"]');
  await page.waitForSelector("dialog", { state: "detached" });
  await page.click('[data-do="scan"]');
  await page.waitForSelector("dialog[open]");
  await page.keyboard.press("Escape");
  role = "driver";
  const now = Date.now();
  bookings = [
    {
      ref: "PP1234",
      site: 1,
      bay: "A02",
      state: "parked",
      events: [],
      plate: "TEST",
      kind: "Car",
      paid: 36000,
      rate: 3000,
      fee: 0,
      start: new Date(now - 1000).toISOString(),
      end: new Date(now - 1000 + 12 * 3600000).toISOString(),
    },
  ];
  await page.goto(base + "/my/park/trip/PP1234");
  await page.waitForSelector(".pass");
  assert.equal(await page.locator('[data-do="extend"]').count(), 0);
  await page.evaluate(() => (window.testPageId = "original"));
  site.bays[4].status = "maintenance";
  const reads = requests;
  await page.waitForTimeout(3500);
  assert(requests > reads);
  assert.equal(await page.evaluate(() => window.testPageId), "original");
  assert.deepEqual(errors, []);
  for (const [name, check] of [
    ["reports", (m) => assert.equal(m.csvRow(['A,"B"', "x"]), '"A,""B""",x')],
    [
      "layout",
      (m) =>
        assert.equal(
          m.nearest(
            {
              ...site,
              bays: site.bays
                .slice(0, 6)
                .map((b, i) => ({ ...b, fits: i >= 4 })),
            },
            "A",
            false,
          ).code,
          "A06",
        ),
    ],
    [
      "search-state",
      (m) => {
        const now = Date.now();
        const [min, max] = m.arrivalBounds(now);
        assert(m.validArrival(min, now) && m.validArrival(max, now));
        assert(!m.validArrival("2001-01-01T00:00", now));
      },
    ],
  ]) {
    const source = await readFile(
      new URL("./src/" + name + ".js", import.meta.url),
    );
    check(
      await import("data:text/javascript;base64," + source.toString("base64")),
    );
  }
  // Simulate a dropped first response and a phone without native dialog support.
  await page.addInitScript(() => {
    HTMLDialogElement.prototype.showModal = undefined;
  });
  const attempts = [];
  await page.route("**/pp/entry", (r) => {
    const attempt = new URLSearchParams(r.request().postData()).get("attempt");
    attempts.push(attempt);
    if (attempts.length === 1) return r.abort();
    return r.fulfill({
      json:
        attempt === attempts[0]
          ? { allowed: true, seconds: 60, garage: "Atrium Garage", bay: "A02" }
          : { allowed: false, used: true },
    });
  });
  const entry = base + "/park/entry#PP0123456789." + "x".repeat(32);
  await page.goto(entry);
  await page.getByText("Entry allowed", { exact: true }).waitFor();
  assert(attempts[0] && attempts[0] === attempts[1]);
  assert.equal(await page.locator("dialog.entry-fallback[open]").count(), 1);
  await page.getByRole("button", { name: "Close" }).click();
  await page.goto(entry);
  await page.getByText("Already scanned", { exact: true }).waitFor();
  assert.notEqual(attempts[0], attempts.at(-1));
  assert.deepEqual(errors, []);
  console.log("Offline parking regression checks passed");
} finally {
  await browser.close();
}
