const { chromium, firefox } = require("playwright");
const assert = require("node:assert/strict");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");

const engine = process.env.WRITER_BROWSER === "firefox" ? firefox : chromium;
const base = process.env.WRITER_URL || "http://127.0.0.1:8765/";
const output = process.argv[2] || ".phase2/evidence/phase4";

async function main() {
  await mkdir(output, { recursive: true });
  const browser = await engine.launch({ headless: true,
    executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, acceptDownloads: true });
    const network = [];
    page.on("request", request => {
      if (/^https?:/.test(request.url())) network.push(new URL(request.url()).origin);
    });

    await page.goto(new URL("/writer?test=1", base).href, { waitUntil: "domcontentloaded" });
    const label = page.locator("#dirty");
    const status = page.getByRole("status");
    const newDoc = page.getByRole("button", { name: "새 문서" });
    await newDoc.waitFor({ timeout: 120000 });
    await page.locator("#new:enabled").waitFor({ timeout: 120000 });
    assert.equal(await page.evaluate(() => typeof window.writerValidation), "undefined");
    await newDoc.click();
    await status.getByText("새 문서 준비 완료").waitFor();
    assert.equal(await label.textContent(), "변경 사항 없음");

    const canvas = page.locator("#qtcanvas");
    const rect = await canvas.boundingBox();
    const x = rect.x + 410;
    const y = rect.y + 269;
    await page.mouse.click(x, y);
    await page.getByRole("button", { name: "커서 근처에서 한글 입력" }).click();
    const overlay = page.locator("#inline-ime");
    await overlay.waitFor({ state: "visible" });
    assert.ok(Math.abs((await overlay.boundingBox()).x - x) <= 2);
    assert.equal(await overlay.evaluate(node => document.activeElement === node), true);
    assert.equal(await overlay.evaluate(node => getComputedStyle(node).textDecorationLine), "underline");
    await overlay.evaluate(node => {
      node.dispatchEvent(new CompositionEvent("compositionstart"));
      node.value = "ㅎ";
      node.dispatchEvent(new CompositionEvent("compositionupdate", { data: "ㅎ" }));
      node.dispatchEvent(new InputEvent("input", { data: "ㅎ", isComposing: true }));
    });
    await page.screenshot({ path: path.join(output, "inline-preedit.png") });
    assert.equal(await label.textContent(), "변경 사항 없음");
    await overlay.evaluate(node => {
      for (const text of ["한", "한", "글"]) {
        node.dispatchEvent(new CompositionEvent("compositionstart"));
        node.dispatchEvent(new CompositionEvent("compositionend", { data: text }));
        node.value = text;
        node.dispatchEvent(new InputEvent("input", { data: text, inputType: "insertText" }));
      }
      // Queue keyboard editing and the file action before Worker replies.
      node.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace" }));
      node.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      node.value = "다음";
      node.dispatchEvent(new InputEvent("input", { data: "다음", inputType: "insertText" }));
    });

    const beforeUnload = await page.evaluate(() =>
      !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
    assert.equal(beforeUnload, true);

    await page.locator("#filename").fill("새-문서");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "다른 이름으로 저장" }).click();
    const file = await download.catch(async error => {
      throw new Error(`${error.message}\nWriter status: ${await status.textContent()}`);
    });
    assert.equal(file.suggestedFilename(), "새-문서.odt");
    await file.saveAs(path.join(output, "inline-saved.odt"));
    await status.getByText("ODT 다운로드 완료").waitFor();
    assert.match(await label.textContent(), /저장하지 않은/);

    let guarded = false;
    page.once("dialog", async dialog => {
      guarded = dialog.type() === "beforeunload";
      await dialog.dismiss();
    });
    await page.reload({ timeout: 9000 }).catch(error => {
      if (!guarded) throw error;
    });
    assert.equal(guarded, true);
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#file").setInputFiles(path.join(output, "inline-saved.odt"));
    await status.getByText("문서 열림").waitFor();

    await page.close({ runBeforeUnload: false });
    const lab = await browser.newPage();
    const url = new URL(base);
    url.searchParams.set("test", "1");
    await lab.goto(url.href, { waitUntil: "domcontentloaded" });
    await lab.locator("#file:enabled").waitFor({ timeout: 120000 });
    await lab.locator("#file").setInputFiles(path.join(output, "macro.odt"));
    await lab.locator("#save:enabled").waitFor({ timeout: 40000 });
    const inspected = await lab.evaluate(() => writerValidation.request("inspect"));
    assert.match(inspected.text, /한국어 Writer 검증/);
    assert.doesNotMatch(inspected.text, /PHASE4-MACRO-EXECUTED/);
    assert.match(await lab.evaluate(() => writerValidation.request("loadEvent")), /Standard\.Module1\.Phase4Probe/);

    // Hold a Worker reply to force file replacement to queue behind accepted input.
    await lab.evaluate(() => {
      window.queuedEdit = Promise.all([
        writerValidation.request("holdReply"),
        writerValidation.request("insertText", { text: "개편-경쟁-시험" }),
      ]);
    });
    let kept = false;
    lab.once("dialog", async dialog => {
      kept = /저장하지 않은/.test(dialog.message());
      await dialog.dismiss();
    });
    await lab.locator("#file").setInputFiles("tests/fixtures/korean-writer.odt");
    await lab.locator("#save:enabled").waitFor();
    assert.equal(kept, true);
    assert.match((await lab.evaluate(() => writerValidation.request("inspect"))).text, /개편-경쟁-시험/);

    await assert.rejects(lab.evaluate(() => writerValidation.request("workerError")), /검증용 Worker 오류/);
    assert.ok(await lab.evaluate(() => writerValidation.request("inspect")));
    const errors = await lab.evaluate(async () => {
      const outcomes = await Promise.allSettled([writerValidation.timeout(), writerValidation.request("save")]);
      return outcomes.map(outcome => [outcome.status, outcome.reason?.message]);
    });
    for (const [kind, message] of errors) {
      assert.equal(kind, "rejected");
      assert.match(message, /응답 시간/);
    }
    assert.equal(await lab.locator("#save").isDisabled(), true);
    assert.ok(network.every(origin => origin === new URL(base).origin));
    await writeFile(path.join(output, "foundation.json"),
      JSON.stringify({ browser: browser.version(), guarded, macroMarker: false, errors }, null, 2) + "\n");
    console.log(`Writer product, overlay, download, beforeunload, macro fixture and forced Worker failures OK (${browser.version()}).`);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
