"use strict";

function mountWriterOverlay(canvas, field, button, available, readCaret, report, composing) {
  let anchor;
  let reference;
  let visible = false;

  function close() {
    visible = false;
    reference = null;
    field.hidden = true;
    field.value = "";
  }

  function invalidate() {
    anchor = null;
    reference = null;
    if (!composing()) close();
  }

  function place(x, y) {
    field.style.left = `${Math.max(4, Math.min(x, window.innerWidth - 240))}px`;
    field.style.top = `${Math.max(4, Math.min(y + 4, window.innerHeight - 42))}px`;
  }

  function follow(position) {
    if (!visible || !anchor || !position || !reference || position.zoom !== reference.zoom) return;
    // UNO returns document coordinates in 1/100 mm, without viewport scroll.
    // The pointer supplies the initial viewport origin for this editing session.
    const scale = 96 * position.zoom / 254000;
    const x = anchor.x + (position.x - reference.x) * scale;
    const y = anchor.y + (position.y - reference.y) * scale;
    if (Number.isFinite(x) && Number.isFinite(y)) place(x, y);
  }

  canvas.addEventListener("pointerup", event => {
    if (event.button !== 0 || !available()) return;
    const bounds = canvas.getBoundingClientRect();
    if (event.clientY < bounds.top + 105) return invalidate();
    anchor = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("wheel", invalidate, { passive: true });
  canvas.addEventListener("keydown", invalidate);
  window.addEventListener("resize", invalidate);
  window.addEventListener("scroll", invalidate, true);

  button.addEventListener("click", async () => {
    if (composing()) return;
    if (visible) {
      close();
      canvas.focus();
      return;
    }
    if (!available() || !anchor) {
      report("본문에서 입력할 위치를 클릭한 뒤 한글 입력을 시작하세요.");
      return;
    }
    const activation = anchor;
    place(anchor.x, anchor.y);
    visible = true;
    field.hidden = false;
    field.focus();
    try {
      const position = await readCaret();
      if (visible && anchor === activation) reference = position;
    } catch (error) {
      report(error.message);
    }
  });
  field.addEventListener("keydown", event => {
    if (event.key === "Escape" && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      close();
      canvas.focus();
    }
  });
  field.addEventListener("blur", () => {
    // Some input methods finish composition as focus leaves the input.
    setTimeout(() => {
      if (!composing() && document.activeElement !== field && document.activeElement !== button) close();
    }, 0);
  });
  return { invalidate, follow };
}
