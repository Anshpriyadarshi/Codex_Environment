import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  await Promise.all(
    [1440, 390, 820].map(async (width) => {
      const page = await browser.newPage({ viewport: { width, height: 915 } });
      page.on("pageerror", (e) => console.log(e));
      page.on("console", (m) => {
        if (m.type() === "error") console.log(m.text());
      });
      await page.goto("http://localhost:8069/park");
      const sample = async (name) => {
        console.log(
          width,
          name,
          await page
            .locator("video")
            .evaluate((v) => [
              v.currentTime,
              v.paused,
              v.currentSrc,
              v.error?.message,
            ]),
        );
        await page.screenshot({ path: "/tmp/" + width + name + ".jpg" });
      };
      await page.waitForTimeout(1300);
      await sample("early");
      await page.waitForTimeout(1260);
      await sample("turn");
      await page.waitForTimeout(1730);
      await sample("end");
      assert(await page.locator("video").evaluate((v) => v.ended));
      await page.locator(".transport").click();
      await page.waitForFunction(
        () => document.querySelector("video").currentTime > 0.15,
      );
      await page.locator(".transport").click();
      assert(await page.locator("video").evaluate((v) => v.paused));
      await page.locator("#how").scrollIntoViewIfNeeded();
      await page.waitForTimeout(1250);
      await sample("how");
    }),
  );
} finally {
  await browser.close();
}
