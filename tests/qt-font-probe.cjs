const { chromium } = require("playwright");
const { mkdir } = require("node:fs/promises");
const path = require("node:path");

async function main() {
  const output = process.argv[2] || ".phase2/evidence/qt-font";
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 980 } });
    page.on("pageerror", error => console.error(error.message));
    await page.goto(process.env.WRITER_URL || "http://127.0.0.1:8769/");
    await page.locator("#file:enabled").waitFor({ timeout: 120000 });
    await page.locator("#file").setInputFiles("tests/fixtures/korean-writer.odt");
    await page.locator("#save:enabled").waitFor({ timeout: 40000 });
    const canvas = page.locator("canvas");
    await canvas.screenshot({ path: path.join(output, "main.png") });
    const bounds = await canvas.boundingBox();
    await page.mouse.click(bounds.x + 20, bounds.y + 11);
    await page.waitForTimeout(350);
    await canvas.screenshot({ path: path.join(output, "file.png") });
    await page.mouse.click(bounds.x + 105, bounds.y + 43);
    await page.waitForTimeout(550);
    await canvas.screenshot({ path: path.join(output, "submenu.png") });
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.mouse.click(bounds.x + 20, bounds.y + 11);
    await page.waitForTimeout(250);
    await page.mouse.click(bounds.x + 105, bounds.y + 457);
    await page.waitForTimeout(550);
    await canvas.screenshot({ path: path.join(output, "export-submenu.png") });
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.mouse.click(bounds.x + 20, bounds.y + 11);
    await page.waitForTimeout(250);
    await page.mouse.click(bounds.x + 65, bounds.y + 621);
    await page.waitForTimeout(1000);
    await canvas.screenshot({ path: path.join(output, "dialog.png") });
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
