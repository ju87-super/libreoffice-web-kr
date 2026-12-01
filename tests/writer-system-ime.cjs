const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdir } = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium", headless: false,
    args: ["--ozone-platform=x11", "--gtk-version=3"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1420, height: 920 } });
    await page.goto((process.env.WRITER_URL || "http://127.0.0.1:8765/") + "?test=1&ime=1");
    await page.locator("#file:enabled").waitFor({ timeout: 90000 });
    await page.locator("#file").setInputFiles("tests/fixtures/korean-writer.odt");
    await page.locator("#save:enabled").waitFor();
    await page.bringToFront();
    await page.locator("#ime").click();
    const initial = await page.evaluate(() => writerValidation.request("selectText", { text: "English XYZ" }));
    assert.equal(initial, "English XYZ");
    await page.evaluate(() => {
      window.events = [];
      for (const name of ["compositionstart", "compositionupdate", "compositionend", "beforeinput", "input"]) {
        document.querySelector("#ime").addEventListener(name, event => {
          events.push([event.type, event.data, event.isTrusted]);
        });
      }
    });
    const read = () => page.evaluate(() => writerValidation.request("inspect")).then(result => result.text);
    const select = text => page.evaluate(text => writerValidation.request("selectText", { text }), text);
    async function press(...keys) {
      execFileSync("xdotool", ["key", "--delay", "120", ...keys], { timeout: 10000 });
      await delay(550);
    }
    execFileSync("ibus", ["engine", "hangul"], { timeout: 20000 });
    console.log("System engine:", execFileSync("ibus", ["engine"], { encoding: "utf8", timeout: 5000 }).trim());
    await delay(500);
    await press("g", "k", "s", "r", "m", "f", "space");
    assert.match(await read(), /한글\s+456!/);
    const composition = await page.evaluate(() => events);
    assert.ok(composition.some(([type, value, trusted]) =>
      type === "compositionupdate" && value.includes("한") && trusted));

    assert.equal(await select("English ABC"), "English ABC");
    await press("r", "k", "q", "t", "BackSpace", "space");
    assert.match(await read(), /갑\s+123!/);
    const preedit = await page.evaluate(() => events.filter(([type]) => type === "compositionupdate"));
    assert.ok(preedit.some(([, value]) => value === "값"));
    assert.ok(preedit.some(([, value]) => value === "갑"));

    assert.equal(await select("Writer fixture"), "Writer fixture");
    const beforeCancel = await read();
    await press("g", "k", "s", "BackSpace", "BackSpace", "BackSpace");
    assert.equal(await read(), beforeCancel);
    await press("g", "k", "s", "Escape");
    assert.match(await read(), /검증 문서 끝 · 한$/);
    // With the Debian IBus Hangul defaults Escape commits and switches to Latin.
    assert.equal(await select("검증 문서 끝 · 한"), "검증 문서 끝 · 한");

    await press("l", "a", "t", "i", "n", "space", "Shift+space");
    assert.match(await read(), /\nlatin $/);
    await press("g", "k", "s", "space");
    assert.match(await read(), /\nlatin 한 $/);
    console.log("Linux IBus: OS composition, final consonant, empty preedit, Escape commit, and Shift+Space switch verified.");

    const product = await browser.newPage({ viewport: { width: 1420, height: 920 }, acceptDownloads: true });
    await product.goto(new URL("/writer", process.env.WRITER_URL || "http://127.0.0.1:8765/").href);
    await product.locator("#new:enabled").waitFor({ timeout: 90000 });
    await product.locator("#new").click();
    await product.locator("#save:enabled").waitFor();
    await product.bringToFront();
    const bounds = await product.locator("canvas").boundingBox();
    await product.mouse.click(bounds.x + 365, bounds.y + 155);
    await product.locator("#inline-start").click();
    const overlay = product.locator("#inline-ime");
    await overlay.waitFor({ state: "visible" });
    await overlay.evaluate(node => {
      node.addEventListener("compositionupdate", event => {
        if (event.isTrusted) node.dataset.preedit = event.data;
      });
    });
    execFileSync("ibus", ["engine", "hangul"], { timeout: 20000 });
    await press("g", "k", "s");
    assert.equal(await overlay.getAttribute("data-preedit"), "한");
    const output = ".phase2/evidence/phase4-linux";
    await mkdir(output, { recursive: true });
    await product.screenshot({ path: `${output}/preedit.png` });
    await press("space");
    const download = product.waitForEvent("download");
    await product.locator("#save").click();
    await (await download).saveAs(`${output}/native-overlay.odt`);
    console.log("Linux IBus: trusted preedit at the overlay and ODT export verified.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
