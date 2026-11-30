const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");

const base = process.env.WRITER_URL || "http://127.0.0.1:8765/";
const input = process.argv[2] || "tests/fixtures/korean-writer.odt";
const output = process.argv[3] || ".phase2/evidence/web";
const marker = process.env.WRITER_MARKER || "WebWriter-";
const expectFonts = process.env.WRITER_BASELINE !== "1";

async function main() {
  await mkdir(output, { recursive: true });
  const wasm = await fetch(new URL("soffice.wasm", base), { method: "HEAD" });
  assert.equal(wasm.status, 200);
  assert.equal(wasm.headers.get("content-type"), "application/wasm");

  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    headless: true,
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 980 }, acceptDownloads: true });
    const page = await context.newPage();
    page.on("pageerror", error => console.error("Writer page:", error.message));
    page.on("console", event => {
      if (event.type() === "error") console.error("Writer console:", event.text().slice(0, 450));
    });
    const nonlocal = [];
    context.on("request", request => {
      const url = new URL(request.url());
      if (/^https?:$/.test(url.protocol) && url.origin !== new URL(base).origin) nonlocal.push(url.origin);
    });

    const target = new URL(base);
    target.searchParams.set("test", "1");
    if (!expectFonts) target.searchParams.set("ui", "en-US");
    const response = await page.goto(target.href, { waitUntil: "domcontentloaded" });
    assert.equal((await response.allHeaders())["cross-origin-opener-policy"], "same-origin");
    assert.equal((await response.allHeaders())["cross-origin-embedder-policy"], "require-corp");
    assert.deepEqual(await page.evaluate(() => [crossOriginIsolated, typeof SharedArrayBuffer]), [true, "function"]);
    await page.locator("#file:enabled").waitFor({ timeout: 120000 });
    await page.locator("#file").setInputFiles(input);
    await page.locator("#save:enabled").waitFor({ timeout: 40000 });
    const canvas = page.locator("canvas");
    await canvas.screenshot({ path: path.join(output, "writer-open.png") });
    const bounds = await canvas.boundingBox();
    await page.mouse.click(bounds.x + 19, bounds.y + 11);
    await canvas.screenshot({ path: path.join(output, "writer-menu.png") });
    await page.keyboard.press("Escape");

    const inspect = () => page.evaluate(() => writerValidation.request("inspect"));
    const opened = await inspect();
    console.log("Writer Format menu label:", opened.formatMenu);
    assert.match(opened.formatMenu, expectFonts ? /서식/ : /F~?ormat/);
    assert.match(opened.text, /漢字 한자, English ABC 123!/);
    const koreanFonts = ["Noto Sans CJK KR", "Noto Serif CJK KR"];
    for (const font of koreanFonts) assert.equal(opened.fonts.includes(font), expectFonts, font);
    console.log("Engine Korean fonts:", opened.fonts.filter(name => koreanFonts.includes(name)));

    await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + 185);
    await page.keyboard.press("Control+Home");
    await page.keyboard.type(marker);
    const edited = await inspect();
    assert.ok(edited.text.includes(marker), "Writer did not receive the editable ASCII marker");

    // DevTools injection and DOM events do not exercise the OS input method.
    await canvas.focus();
    await page.evaluate(() => {
      window.compositionEvidence = [];
      const control = document.createElement("textarea");
      control.id = "ime-control";
      control.style.cssText = "position:fixed;left:-10000px;top:0";
      document.body.append(control);
      for (const type of ["compositionstart", "compositionupdate", "compositionend", "beforeinput", "input"]) {
        document.addEventListener(type, event => {
          compositionEvidence.push({
            target: event.target.id, type, data: event.data, trusted: event.isTrusted,
          });
        }, true);
      }
    });
    const cdp = await context.newCDPSession(page);
    async function compose() {
      await cdp.send("Input.imeSetComposition", { text: "ㅎ", selectionStart: 1, selectionEnd: 1 });
      await cdp.send("Input.imeSetComposition", { text: "한", selectionStart: 1, selectionEnd: 1 });
      await cdp.send("Input.imeSetComposition", { text: "", selectionStart: 0, selectionEnd: 0 });
      await cdp.send("Input.insertText", { text: "한" });
    }
    await compose();
    const cdpText = (await inspect()).text;
    await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      for (const [type, data] of [["compositionstart", ""], ["compositionupdate", "한"], ["compositionend", "한"]]) {
        canvas.dispatchEvent(new CompositionEvent(type, { data, bubbles: true }));
      }
    });
    const syntheticText = (await inspect()).text;
    await page.locator("#ime-control").focus();
    await compose();
    const events = await page.evaluate(() => compositionEvidence);
    const ime = {
      events,
      cdpChangedWriter: edited.text !== cdpText,
      syntheticChangedWriter: cdpText !== syntheticText,
    };
    for (const type of ["compositionstart", "compositionupdate", "compositionend"]) {
      assert.ok(events.some(event => event.target === "ime-control" && event.type === type), type);
      assert.ok(events.some(event => event.target === "qtcanvas" && event.type === type && !event.trusted),
        type + " was not observed in the synthetic canvas probe");
    }
    await writeFile(path.join(output, "ime.json"), JSON.stringify(ime, null, 2) + "\n");
    console.log("Textarea composition events:", [...new Set(events.filter(event =>
      event.target === "ime-control" && event.trusted && event.type.startsWith("composition"))
      .map(event => event.type))]);
    console.log("Composition changed Writer:", ime.cdpChangedWriter, ime.syntheticChangedWriter);
    await canvas.focus();

    assert.equal(await page.evaluate(() => writerValidation.request("updateIndexes")), 1);
    const downloadEvent = page.waitForEvent("download");
    await page.locator("#save").click();
    await (await downloadEvent).saveAs(path.join(output, "saved.odt"));
    try {
      const pdf = await page.evaluate(() => writerValidation.pdf());
      await writeFile(path.join(output, "writer.pdf"), Buffer.from(pdf));
    } catch (error) {
      console.error("PDF export failed:", error.message);
      throw error;
    }
    await canvas.screenshot({ path: path.join(output, "writer-edited.png") });
    assert.deepEqual(nonlocal, []);
    console.log("Passed ODT open/edit/save, index update, PDF export, headers and local requests.");
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
