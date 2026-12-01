const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const env = vm.createContext({});
vm.runInContext(fs.readFileSync("web/validation/ime.js", "utf8"), env);

test("a commit is sent once, preedit and cancellation never mutate Writer", async () => {
  const field = Object.assign(new EventTarget(), { value: "" });
  const calls = [];
  const errors = [];
  env.installIme(field, (...args) => calls.push(args), error => errors.push(error));

  function fire(type, props = {}) {
    const event = Object.assign(new Event(type, { cancelable: true }), props);
    return field.dispatchEvent(event);
  }

  fire("compositionstart");
  field.value = "갑";
  fire("compositionupdate", { data: "갑" });
  fire("input", { data: "갑", isComposing: true });
  fire("compositionend", { data: "값" });
  assert.equal(fire("beforeinput", { data: "값", inputType: "insertText" }), false);

  fire("compositionstart");
  fire("compositionupdate", { data: "취소" });
  fire("compositionend", { data: "" });
  fire("keydown", { key: "ArrowLeft", shiftKey: true });
  field.value = "Latin";
  fire("input", { data: "Latin", inputType: "insertText" });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    ["insertText", { text: "값" }],
    ["moveCursor", { left: true, extend: true }],
    ["insertText", { text: "Latin" }],
  ]);
  assert.deepEqual(errors, []);
});
