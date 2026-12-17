import { chromium } from "playwright-core";
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
const file = readFileSync("/tmp/car.glb");
if (
  createHash("sha256").update(file).digest("hex") !==
  "c272098089d78c5cd9fd9f24ff50ee8acf8d932c55f2d55fc10adb6c8998966b"
)
  throw Error("Check the model revision");
const js = (
  await build({ entryPoints: ["motion/drive.js"], bundle: true, write: false })
).outputFiles[0].text;
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.route("http://render.local/**", (r) =>
    r.request().url().endsWith(".glb")
      ? r.fulfill({ body: file })
      : r.fulfill({ body: "<body></body>", contentType: "text/html" }),
  );
  page.on("console", (m) => console.log(m.text().slice(0, 700)));
  page.on("pageerror", console.error);
  await page.goto("http://render.local/");
  await page.evaluate(
    (hex) => {
      window.paintHex = hex;
    },
    Number(process.env.PAINT) || 0,
  );
  await page.addScriptTag({ content: js });
  await page.evaluate(() => window.ready);
  mkdirSync("/tmp/drive", { recursive: true });
  for (const frame of process.argv.length > 2
    ? process.argv.slice(2).map(Number)
    : Array.from({ length: 193 }, (_, i) => i)) {
    const data = await page.evaluate((n) => window.frame(n / 192), frame);
    writeFileSync(
      "/tmp/drive/" + frame + ".jpg",
      Buffer.from(data.split(",")[1], "base64"),
    );
    if (frame % 10 === 0) console.log(frame, new Date());
  }
} finally {
  await browser.close();
}
