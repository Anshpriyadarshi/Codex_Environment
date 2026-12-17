import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1350, height: 850 },
    reducedMotion: "reduce",
  });
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 140));
  });
  await p.goto("http://localhost:8069/park/search");
  const stage = p.locator(".tour-stage");
  await p.locator("canvas").first().waitFor({ timeout: 10000 });
  const click = async (name) => p.locator("[data-lens=" + name + "]").click();
  const shot = async (name) => {
    await p.waitForTimeout(380);
    await stage.screenshot({ path: "/tmp/" + name + ".jpg" });
    console.log(name);
  };
  await shot("newpark");
  await p.locator("[data-camera=aisle]").click();
  await shot("aisle");
  for (let i = 0; i < 7; i++) {
    await click("next");
    await shot("car" + i);
  }
  const canvas = stage.locator("canvas");
  const box = await canvas.boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  let snapshot = await canvas.screenshot();
  async function changed(name) {
    await p.waitForTimeout(320);
    const next = await canvas.screenshot();
    assert(!snapshot.equals(next), name);
    snapshot = next;
    console.log(name);
  }
  for (const button of ["left", "right"]) {
    await p.mouse.move(x, y);
    await p.mouse.down({ button });
    await p.mouse.move(x + 85, y - 15, { steps: 6 });
    await p.mouse.up({ button });
    await changed(button === "left" ? "orbit" : "pan");
  }
  await p.mouse.wheel(0, -190);
  await changed("zoom");
  await p.locator("[data-camera=orbit]").click();
  await p.waitForTimeout(350);
  await canvas.click({
    position: { x: box.width * 0.585, y: box.height * 0.345 },
  });
  await changed("focus");
  await click("in");
  await click("out");
  await click("expand");
  await shot("expand");
  assert(await stage.evaluate((el) => el.clientHeight > innerHeight * 0.65));
  await p.keyboard.press("Escape");
  assert(!(await p.locator(".expanded").count()));
  await p.setViewportSize({ width: 360, height: 790 });
  await p.locator(".virtual").screenshot({ path: "/tmp/jphone.jpg" });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
} finally {
  await b.close();
}
