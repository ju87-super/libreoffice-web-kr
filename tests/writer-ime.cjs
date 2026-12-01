const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { mkdir } = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
const path = require("node:path");

const fixture = "tests/fixtures/korean-writer.odt";
const output = process.argv[2] || ".phase2/evidence/phase3-ime";

async function main() {
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, acceptDownloads: true });
    const url = new URL(process.env.WRITER_URL || "http://127.0.0.1:8765/");
    url.searchParams.set("test", "1");
    url.searchParams.set("ime", "1");
    const outside = [];
    page.on("request", request => {
      if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== url.origin) outside.push(request.url());
    });
    const response = await page.goto(url.href);
    assert.match(response.headers()["content-security-policy"], /connect-src 'self'/);
    await page.locator("#file:enabled").waitFor({ timeout: 120000 });
    await page.locator("#file").setInputFiles(fixture);
    await page.locator("#save:enabled").waitFor({ timeout: 40000 });
    const field = page.locator("#ime");
    const canvas = page.locator("canvas");
    const run = (command, options) => page.evaluate(
      ([command, options]) => writerValidation.request(command, options), [command, options]);
    const text = async () => (await run("inspect")).text;
    async function waitText(expected) {
      let received;
      const deadline = Date.now() + 8000;
      do {
        received = await page.evaluate(async () => writerValidation.busy()
          ? null : (await writerValidation.request("inspect")).text);
        if (received === expected) return;
        await delay(40);
      } while (Date.now() < deadline);
      assert.equal(received, expected);
    }
    const original = await text();
    await field.focus();
    assert.equal(await run("selectText", { text: "English XYZ" }), "English XYZ");

    await field.evaluate(el => {
      for (const [type, data] of [
        ["compositionstart", ""], ["compositionupdate", "가"],
        ["compositionupdate", "갑"], ["compositionupdate", "값"],
      ]) el.dispatchEvent(new CompositionEvent(type, { data, bubbles: true }));
    });
    assert.equal(await text(), original, "The preedit buffer must stay outside Writer");
    await field.evaluate(el => {
      el.dispatchEvent(new CompositionEvent("compositionend", { data: "값", bubbles: true }));
      el.value = "값";
      el.dispatchEvent(new InputEvent("input", { data: "값", inputType: "insertText", bubbles: true }));
    });
    await waitText(original.replace("English XYZ", "값"));
    const afterCommit = await text();
    assert.equal(afterCommit, original.replace("English XYZ", "값"));

    await field.evaluate(el => {
      el.dispatchEvent(new CompositionEvent("compositionstart"));
      el.dispatchEvent(new CompositionEvent("compositionupdate", { data: "취소" }));
      el.dispatchEvent(new CompositionEvent("compositionend", { data: "" }));
    });
    assert.equal(await text(), afterCommit);

    await canvas.focus();
    await page.keyboard.press("Control+z");
    await waitText(original);
    await page.keyboard.press("Control+y");
    await waitText(afterCommit);

    await field.focus();
    await field.press("ArrowLeft");
    // This is the ordinary Latin input path after an IME commit.
    await field.fill("Latin-");
    const finalText = original.replace("English XYZ", "Latin-값");
    await waitText(finalText);

    let canceled = false;
    page.once("dialog", async dialog => {
      canceled = /저장하지 않은/.test(dialog.message());
      await dialog.dismiss();
    });
    await page.locator("#file").setInputFiles(fixture);
    await page.locator("#save:enabled").waitFor({ timeout: 15000 });
    assert.ok(canceled, "Dirty document did not trigger the replacement warning");
    assert.equal(await text(), finalText);

    // Confirming replacement still keeps the old document when validation fails.
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#file").setInputFiles({
      name: "invalid.odt", mimeType: "application/vnd.oasis.opendocument.text", buffer: Buffer.from("invalid"),
    });
    await page.getByRole("status").getByText("ODT 파일 형식을 확인해 주세요.").waitFor();
    assert.equal(await text(), finalText);
    const download = page.waitForEvent("download");
    await page.locator("#save").click();
    const saved = path.join(output, "ime-saved.odt");
    await (await download).saveAs(saved);

    if (process.env.WRITER_EXTERNAL_FIXTURE) {
      page.once("dialog", dialog => dialog.accept());
      await page.locator("#file").setInputFiles(process.env.WRITER_EXTERNAL_FIXTURE);
      await page.getByRole("status").getByText("문서 열림").waitFor();
      assert.match(await text(), /검증용 외부 링크/);
    }
    assert.deepEqual(outside, []);
    console.log("IME bridge: single commit, styled selection, cancel, undo/redo, cursor, mixed text, safe replacement.");
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
