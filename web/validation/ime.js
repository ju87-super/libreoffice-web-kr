"use strict";

// The textarea owns preedit. Writer receives one committed string per composition.
function installIme(field, send, onError) {
  let composing = false;
  let trailingCommit = "";
  let queue = Promise.resolve();

  function enqueue(command, options) {
    queue = queue.then(() => send(command, options)).catch(onError);
  }

  function commit(text) {
    if (text) enqueue("insertText", { text });
  }

  field.addEventListener("compositionstart", () => {
    composing = true;
    trailingCommit = "";
  });
  field.addEventListener("compositionend", event => {
    composing = false;
    trailingCommit = event.data || "";
    commit(trailingCommit);
    field.value = "";
  });

  function isTrailing(event) {
    return trailingCommit && event.data === trailingCommit &&
      ["insertText", "insertFromComposition", "insertCompositionText"].includes(event.inputType);
  }

  field.addEventListener("beforeinput", event => {
    if (!composing && isTrailing(event) && event.cancelable) {
      event.preventDefault();
      trailingCommit = "";
    }
  });
  field.addEventListener("input", event => {
    if (composing || event.isComposing) return;
    if (!isTrailing(event)) commit(field.value);
    trailingCommit = "";
    field.value = "";
  });

  field.addEventListener("keydown", event => {
    if (composing || event.isComposing || event.keyCode === 229) return;
    trailingCommit = "";
    if (!event.altKey && !event.ctrlKey && !event.metaKey &&
        (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      enqueue("moveCursor", { left: event.key === "ArrowLeft", extend: event.shiftKey });
    }
  });
}
