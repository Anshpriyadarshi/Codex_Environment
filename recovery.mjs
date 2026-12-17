import { chromium } from "playwright-core";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage();
  await p.goto("http://localhost:8069/park");
  await p.locator("#find button").waitFor();
  await p.evaluate(
    () => (document.querySelector("[name=csrf]").content = "invalid"),
  );
  let attempts = 0;
  await p.route("**/pp/availability?*", (r) =>
    ++attempts <= 2 ? r.fulfill({ status: 503 }) : r.continue(),
  );
  await p.waitForSelector("#connection");
  await p.waitForSelector("#connection", { state: "detached" });
  await p.waitForFunction(
    () => document.querySelector("[name=csrf]").content !== "invalid",
  );
  console.log("PASS availability reconnect");
  await p.goto("http://localhost:8069/park/site/1/bays");
  await p.locator(".slots .open").nth(12).click();
  await p.locator("[data-do=view]").click();
  await p.locator("#scene canvas").waitFor();
  await p.waitForTimeout(3550);
  await p.locator("#scene").screenshot({ path: "/tmp/plan.jpg" });
  console.log("PASS selected bay rendered");
} finally {
  await browser.close();
}
