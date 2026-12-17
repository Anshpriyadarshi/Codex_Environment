import { chromium } from "playwright-core";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(8000);
  await page.goto("http://localhost:8069/park");
  async function press(selector) {
    await page.waitForSelector(selector);
    for (let i = 0; i < 65; i++) {
      if (
        await page.evaluate((s) => document.activeElement.matches(s), selector)
      ) {
        await page.keyboard.press("Enter");
        return;
      }
      await page.keyboard.press("Tab");
    }
    throw Error("Keyboard cannot reach " + selector);
  }
  await press("[data-do=login]");
  await press('[data-do="demo:driver"]');
  await page.getByText("Log out").waitFor();
  await press("#find button");
  await press(".columns a.primary");
  await press(".slots .open");
  await press("[data-do=hold]");
  await press("[data-do=pay]");
  await page.locator("#qr").waitFor();
  await press("[data-do=cancel]");
  await press("[data-do=release]");
  await page.getByText("Receipt").waitFor();
  console.log("PASS: keyboard booking and cancellation on a 390 px viewport");
} finally {
  await browser.close();
}
