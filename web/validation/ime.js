"use strict";

// The DOM owns preedit. Submit each commit synchronously to the document FIFO.
function installIme(field, send, onError, onComposition = () => {}) {
  let composing = false;
  let trailingCommit = "";

  function enqueue(command, options) {
    try {
      Promise.resolve(send(command, options)).catch(onError);
    } catch (error) {
      onError(error);
    }
  }

  function commit(text) {
    if (text) enqueue("insertText", { text });
  }

  field.addEventListener("compositionstart", () => {
    composing = true;
    trailingCommit = "";
    onComposition(true);
  });
  field.addEventListener("compositionend", event => {
    composing = false;
    trailingCommit = event.data || "";
    commit(trailingCommit);
    field.value = "";
    onComposition(false);
  });

  function isTrailing(event) {
    return trailingCommit && event.data === trailingCommit &&
      ["insertText", "insertFromComposition", "insertCompositionText"].includes(event.inputType);
  }

  field.addEventListener("beforeinput", event => {
    if (!composing && isTrailing(event) && event.cancelable) event.preventDefault();
  });
  field.addEventListener("input", event => {
    if (composing || event.isComposing) return;
    if (!isTrailing(event)) commit(field.value);
    trailingCommit = "";
    field.value = "";
  });
  field.addEventListener("focus", () => { trailingCommit = ""; });

  field.addEventListener("keydown", event => {
    if (composing || event.isComposing || event.keyCode === 229) return;
    trailingCommit = "";
    if (!event.altKey && !event.ctrlKey && !event.metaKey &&
        (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      enqueue("moveCursor", { left: event.key === "ArrowLeft", extend: event.shiftKey });
    }
    const key = event.key.toLowerCase();
    const shortcut = event.ctrlKey || event.metaKey;
    if (shortcut && (key === "z" || key === "y")) {
      event.preventDefault();
      enqueue("editKey", { key: key === "y" || event.shiftKey ? "redo" : "undo" });
    } else if (!shortcut && !event.altKey && (key === "enter" || key === "backspace")) {
      event.preventDefault();
      enqueue("editKey", { key });
    }
  });
}
