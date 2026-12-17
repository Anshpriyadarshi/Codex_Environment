import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const url = "http://localhost:8069/park";
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 940 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(9500);
  const shot = async (name) => {
    await p.waitForTimeout(240);
    await p.screenshot({ path: "/tmp/finish-" + name + ".jpg", quality: 93 });
  };
  const color = async (name) => {
    await p.waitForSelector("[data-paint=" + name + "][aria-pressed=true]");
    assert.equal(
      await p.evaluate(() => localStorage.getItem("parkpilot.paint")),
      name,
    );
    await p.waitForFunction(
      (id) =>
        document.querySelector(".paint-image:last-of-type").src.includes(id) &&
        document.querySelector(".paint-image:last-of-type").naturalWidth > 0,
      name === "jade" ? "parked" : name,
    );
  };
  await p.goto(url);
  await p.locator(".parked").waitFor();
  await shot("original");
  const hover = async () => {
    const box = await p.locator(".paint-target").boundingBox();
    const x = box.x + box.width * 0.7,
      y = box.y + box.height * 0.586;
    await p.mouse.move(x, y);
    await p.mouse.move(x + 10, y + 3);
  };
  await hover();
  await shot("blue");
  console.log("Hover", await p.locator(".paint-note strong").innerText());
  await color("cobalt");
  await p.reload();
  await color("cobalt");
  await p.locator(".parked").waitFor();
  await p.mouse.move(10, 20);
  for (const width of [390, 320, 768, 1024, 1280, 1920]) {
    await p.setViewportSize({ width, height: 960 });
    await shot(width);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  if (!process.env.PREVIEW) {
    await hover();
    await color("ruby");
    await p.locator("[data-paint=gold]").click();
    await color("gold");
    await p.emulateMedia({
      reducedMotion: "no-preference",
      colorScheme: "dark",
    });
    await p.reload();
    await p.waitForFunction(
      () => document.querySelector("video")?.currentTime > 0.3,
    );
    assert(
      (await p.locator("video").evaluate((el) => el.currentSrc)).includes(
        "gold.mp4",
      ),
    );
    await p.locator(".parked").waitFor();
    await color("gold");
    await shot("dark");
    await p.locator("[data-paint=ruby]").click();
    await color("ruby");
    await p.locator(".transport").click();
    await p.waitForFunction(
      () => document.querySelector("video")?.currentTime > 0.3,
    );
    assert(
      (await p.locator("video").evaluate((el) => el.currentSrc)).includes(
        "ruby.mp4",
      ),
    );
    await p.locator(".transport").click();
    await color("ruby");
    const phone = await b.newPage({
      viewport: { width: 390, height: 880 },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    await phone.goto(url);
    await phone.waitForSelector(".parked");
    await phone.touchscreen.tap(210, 244);
    assert.equal(
      await phone.locator(".paint-note strong").innerText(),
      "Cobalt blue",
    );
    await phone.reload();
    await phone.waitForSelector("[data-paint=cobalt][aria-pressed=true]");
    await phone.close();
  }
  assert.deepEqual(errors, []);
  console.log("PASS paint controls and layout");
} finally {
  await b.close();
}
