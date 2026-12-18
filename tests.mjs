import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const base = "http://127.0.0.1:" + (process.env.PP_TEST_PORT || "8069");
async function session(login) {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(45000);
  page.on("pageerror", (e) => console.error(e));
  await page.goto(base);
  const click = async (s) =>
    page
      .locator('[data-do="' + s + '"]')
      .first()
      .click();
  await click("login");
  await click("demo:" + login);
  await page.getByText("Log out").waitFor();
  const api = async (op, args = {}) =>
    page.evaluate(
      async (payload) => {
        let r = await fetch("/pp/action", {
          method: "POST",
          body: new URLSearchParams({
            payload: JSON.stringify(payload),
            csrf_token: document.querySelector("[name=csrf]").content,
          }),
        });
        return r.json();
      },
      { op, kind: "Car", hours: 1, ...args },
    );
  return { page, click, api };
}
try {
  const [a, b, o, m] = await Promise.all(
    ["driver", "guest2", "operator", "manager"].map(session),
  );
  const read = await a.api("read"),
    second = await b.api("read");
  const site = read.sites[0].id,
    bay = read.sites[0].bays.find((x) => x.code == "B07").id;
  assert.equal(read.sites.flatMap((s) => s.bays).length, 100);
  assert.equal((await o.api("read")).sites.length, 1);
  assert.equal((await m.api("read")).role, "admin");
  console.log("roles and inventory passed");
  await a.page.goto(base + "/park/site/" + site + "/bays");
  await a.click("view");
  await a.page.locator("#scene canvas").waitFor();
  await a.click("view");
  await a.click("bay:" + bay);
  for (const width of [390, 820, 1440]) {
    await a.page.setViewportSize({ width, height: 900 });
    assert(
      await a.page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
  }
  let race = await Promise.all([
    a.api("hold", { site, bay, car: read.cars[0].id }),
    b.api("hold", { site, bay, car: second.cars[0].id }),
  ]);
  console.log(race);
  assert.equal(race.filter((x) => x.ref).length, 1);
  const winner = race[0].ref ? a : b,
    loser = winner == a ? b : a;
  const ref = race.find((x) => x.ref).ref;
  assert((await loser.api("pay", { ref, site, method: "Demo UPI" })).error);
  await winner.page.goto(base + "/my/park/checkout/" + ref);
  await winner.click("pay");
  await winner.page.locator("#qr").waitFor();
  let pass = (await winner.api("read")).bookings[0];
  assert.equal(pass.paid, 3000);
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
  });
  const entryLink = base + "/park/entry#" + pass.ref + "." + pass.token;
  await phone.goto(entryLink);
  await phone
    .getByRole("heading", { name: "Entry allowed", exact: true })
    .waitFor();
  assert.equal(await phone.locator("dialog[open]").count(), 1);
  assert.equal(await phone.evaluate(() => location.hash), "");
  await phone.getByRole("button", { name: "Close" }).click();
  assert.equal(await phone.locator("dialog[open]").count(), 0);
  assert.equal((await winner.api("read")).bookings[0].state, "confirmed");
  assert.deepEqual(await o.api("review", { site, ref }), {});
  assert((await o.api("enter", { site, ref, plate: "WRONG" })).error);
  assert.deepEqual(
    await o.api("enter", { site, ref, plate: pass.plate, scan: pass.token }),
    {},
  );
  await phone.goto(base + "/park/entry");
  await phone.reload();
  await phone.getByText("Entry not allowed", { exact: true }).waitFor();
  await phone.goto("about:blank");
  await phone.goto(entryLink);
  await phone.getByText("Entry not allowed", { exact: true }).waitFor();
  await phone.close();
  console.log("Phone entry validation and used-pass denial passed");
  await winner.page
    .getByRole("heading", { name: "Exit pass", exact: true })
    .waitFor();
  await winner.click("extend");
  await winner.page.getByText("Paid ₹60").waitFor();
  assert.deepEqual(await o.api("review", { site, ref }), {});
  assert(
    (
      await o.api("exit", {
        site,
        ref,
        plate: pass.plate,
        scan: pass.token,
        fee: 0,
      })
    ).error,
  );
  await o.page.reload();
  await o.click("review:" + ref);
  await o.page.locator("#plate").fill(pass.plate);
  await o.click("exit");
  await o.page.getByText(ref + " · completed").waitFor();
  await winner.page
    .getByRole("heading", { name: "Receipt", exact: true })
    .waitFor();
  await winner.page.getByText("Paid ₹60").waitFor();
  for (const width of [390, 820, 1440]) {
    await winner.page.setViewportSize({ width, height: 900 });
    assert(
      await winner.page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
  }
  console.log(
    "pass, denial checks, entry, extension, manual exit and receipt passed",
  );
  const r = await a.api("hold", { site, bay, car: read.cars[0].id });
  assert(r.ref);
  assert.deepEqual(
    await a.api("pay", { site, ref: r.ref, method: "Demo card" }),
    {},
  );
  assert.deepEqual(
    await a.api("cancel", { site, ref: r.ref, refund: 3000 }),
    {},
  );
  assert.equal((await a.api("read")).bookings[0].paid, 0);
  console.log("refund passed");
} finally {
  await browser.close();
}
