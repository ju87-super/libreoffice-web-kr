const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const scope = vm.createContext({ setTimeout, clearTimeout });
vm.runInContext(fs.readFileSync("web/writer/rpc.js", "utf8"), scope);

test("accepted text, movement and save preserve order and document identity", async () => {
  const sent = [];
  const port = { postMessage: data => sent.push(data) };
  const writer = scope.createWriterRpc(port);
  const promises = [
    writer.request("insertText", { documentId: 9, text: "한" }),
    writer.request("insertText", { documentId: 9, text: "한" }),
    writer.request("moveCursor", { documentId: 9 }),
    writer.request("save", { documentId: 9 }),
  ];
  assert.equal(sent.length, 1);
  for (const command of ["insertText", "insertText", "moveCursor", "save"]) {
    const job = sent.at(-1);
    assert.equal(job.command, command);
    assert.equal(job.documentId, 9);
    port.onmessage({ data: { id: job.id, result: command } });
  }
  assert.deepEqual(await Promise.all(promises), ["insertText", "insertText", "moveCursor", "save"]);
  assert.equal(writer.busy, false);
});

test("worker application error rejects one request and the next reply succeeds", async () => {
  const sent = [];
  const port = { postMessage: data => sent.push(data) };
  const writer = scope.createWriterRpc(port);
  const failed = assert.rejects(writer.request("open"), /invalid/);
  const next = writer.request("save");
  port.onmessage({ data: { id: sent[0].id, error: "invalid" } });
  port.onmessage({ data: { id: sent[1].id, result: "saved" } });
  await failed;
  assert.equal(await next, "saved");
});

test("lost response rejects queued work once and ignores late responses", async () => {
  const sent = [];
  const port = { postMessage: data => sent.push(data) };
  const writer = scope.createWriterRpc(port, { timeout: 5 });
  const rejected = [writer.request("insertText"), writer.request("save")].map(
    promise => assert.rejects(promise, /응답 시간/));
  await Promise.all(rejected);
  assert.equal(sent.length, 1);
  port.onmessage({ data: { id: sent[0].id, result: "late" } });
  await assert.rejects(writer.request("open"), /응답 시간/);
  assert.equal(writer.busy, false);
});

test("postMessage exceptions and messageerror reject queued work", async () => {
  const unavailable = scope.createWriterRpc({ postMessage() { throw new Error("closed"); } });
  await assert.rejects(unavailable.request("save"), /보낼 수 없습니다/);
  const port = { postMessage() {} };
  const writer = scope.createWriterRpc(port);
  const rejected = [writer.request("insertText"), writer.request("save")].map(
    promise => assert.rejects(promise, /읽을 수 없습니다/));
  port.onmessageerror();
  await Promise.all(rejected);
});
