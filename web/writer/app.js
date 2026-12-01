"use strict";

(() => {
  const canvas = document.querySelector("#qtcanvas");
  const input = document.querySelector("#file");
  const save = document.querySelector("#save");
  const create = document.querySelector("#new");
  const saveAs = document.querySelector("#save-as");
  const filename = document.querySelector("#filename");
  const dirtyLabel = document.querySelector("#dirty");
  const ime = document.querySelector("#ime");
  const overlayInput = document.querySelector("#inline-ime");
  const overlayButton = document.querySelector("#inline-start");
  const status = document.querySelector("#status");
  const params = new URLSearchParams(location.search);
  const validation = document.body.dataset.mode === "validation";
  const composing = new Set();
  let rpc;
  let ready = false;
  let expired = false;
  let fileOperation = false;
  let nextDocument = 0;
  let current;
  let dirty = false;
  let editsPending = 0;

  const report = message => { status.textContent = message; };
  const displayError = error => report(String(error.message || error));
  const blocked = () => !ready || rpc?.failure || fileOperation;
  const request = (command, options, limit) => rpc.request(command, {
    documentId: current?.id, ...options,
  }, limit);

  function updateControls() {
    input.disabled = Boolean(blocked());
    if (create) create.disabled = input.disabled;
    save.disabled = input.disabled || !current;
    if (saveAs) saveAs.disabled = save.disabled;
    if (overlayButton) overlayButton.disabled = save.disabled;
    ime.disabled = save.disabled;
    if (overlayInput) overlayInput.disabled = save.disabled;
    if (dirtyLabel) dirtyLabel.textContent = current
      ? (dirty || editsPending ? "저장하지 않은 변경 사항" : "변경 사항 없음") : "열린 문서 없음";
  }

  function applyIme(field, command, options) {
    if (!current || blocked()) return Promise.reject(new Error("문서 작업이 끝난 뒤 입력하세요."));
    const changes = command !== "moveCursor";
    if (changes) editsPending++;
    const followCaret = field === overlayInput;
    return request(command, { ...options, followCaret }).then(position => {
      if (followCaret) overlay.follow(position);
    }).finally(() => {
      if (changes) editsPending--;
      updateControls();
    });
  }

  for (const field of [ime, overlayInput].filter(Boolean)) {
    installIme(field, (command, options) => applyIme(field, command, options), displayError, active => {
      if (active) composing.add(field);
      else composing.delete(field);
    });
  }
  if (validation && params.has("ime")) {
    document.querySelector("#ime-label").hidden = false;
    const help = document.querySelector("#ime-help");
    if (help) help.hidden = false;
  }

  const overlay = overlayButton ? mountWriterOverlay(canvas, overlayInput, overlayButton,
    () => Boolean(current) && !blocked() && !rpc.busy && !composing.size, () => request("caret"), report,
    () => composing.has(overlayInput)) : null;

  // Native canvas edits must not overtake an accepted HTML commit or file action.
  for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "keydown", "keyup", "wheel"]) {
    canvas.addEventListener(type, event => {
      if (fileOperation || rpc?.busy || composing.size || rpc?.failure) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { capture: true });
  }
  canvas.addEventListener("contextmenu", event => event.preventDefault());
  canvas.addEventListener("keydown", event => event.preventDefault());

  window.addEventListener("beforeunload", event => {
    if (!dirty && !editsPending && !composing.size) return;
    event.preventDefault();
    event.returnValue = "";
  });

  async function fileAction(action) {
    if (blocked()) return;
    if (composing.size) {
      report("한글 조합을 완료한 뒤 다시 시도하세요.");
      return;
    }
    fileOperation = true;
    updateControls();
    try {
      await action();
    } catch (error) {
      displayError(error);
    } finally {
      fileOperation = false;
      updateControls();
    }
  }

  async function open(file) {
    await fileAction(async () => {
      if (current && (await request("modified") || dirty) &&
          !window.confirm("저장하지 않은 변경 사항이 있습니다. 다른 문서를 열까요?")) return;
      report(file ? "문서를 여는 중" : "새 문서를 만드는 중");
      const id = ++nextDocument;
      let source;
      if (!FS.analyzePath("/tmp/office").exists) FS.mkdir("/tmp/office");
      try {
        if (file) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b ||
              bytes[2] !== 0x03 || bytes[3] !== 0x04) throw new Error("ODT 파일 형식을 확인해 주세요.");
          source = `/tmp/office/input-${id}.odt`;
          FS.writeFile(source, bytes);
        }
        const result = await request("open", { source, nextDocumentId: id });
        if (current?.source) FS.unlink(current.source);
        current = { id, source, name: file?.name || "제목 없음.odt" };
        dirty = !result.watchesChanges;
      } catch (error) {
        if (source && !rpc.failure && FS.analyzePath(source).exists) FS.unlink(source);
        throw error;
      }
      if (filename) filename.value = current.name;
      overlay?.invalidate();
      canvas.style.visibility = "visible";
      canvas.focus();
      window.dispatchEvent(new Event("resize"));
      report(file ? "문서 열림" : "새 문서 준비 완료");
    });
  }

  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (file) await open(file);
    input.value = "";
  });
  create?.addEventListener("click", () => open(null));

  async function saveDocument(as = false) {
    if (!current) return;
    const name = as ? filename.value.trim() : current.name;
    if (!name || /[\\/\\\\\u0000-\u001f]/.test(name)) {
      report("저장할 ODT 파일 이름을 확인해 주세요.");
      filename?.focus();
      return;
    }
    await fileAction(async () => {
      await request("save");
      const bytes = FS.readFile("/tmp/office/output.odt");
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.oasis.opendocument.text" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = /\.odt$/i.test(name) ? name : `${name}.odt`;
      link.hidden = true;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (as) {
        current.name = link.download;
        filename.value = current.name;
      }
      report("ODT 다운로드 완료");
    });
  }

  save.addEventListener("click", () => saveDocument());
  saveAs?.addEventListener("click", () => saveDocument(true));
  if (!validation) {
    document.addEventListener("keydown", event => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s" || event.isComposing) return;
      event.preventDefault();
      if (event.shiftKey) filename?.focus();
      else saveDocument();
    }, true);
  }

  if (validation && params.has("test")) {
    window.writerValidation = {
      request, busy: () => Boolean(rpc?.busy),
      async pdf() {
        await request("pdf");
        return Array.from(FS.readFile("/tmp/office/evidence.pdf"));
      },
      timeout: () => request("dropReply", {}, 100),
    };
  }

  function start() {
    if (!window.isSecureContext || !window.crossOriginIsolated ||
        typeof SharedArrayBuffer !== "function" || typeof WebAssembly !== "object" ||
        typeof Worker !== "function") {
      report("이 브라우저에서 Writer를 실행하려면 WebAssembly, Worker와 교차 출처 격리가 필요합니다.");
      return;
    }
    window.Module = {
      canvas,
      arguments: [`--language=${params.get("ui") === "en-US" ? "en-US" : "ko"}`],
      preRun: [() => {
        FS.mkdirTree("/instdir/program/resource/ko/LC_MESSAGES");
        FS.mkdirTree("/fonts");
      }],
      uno_scripts: ["/zeta.js", ...(validation && params.has("test") ? ["/writer-diagnostics.js"] : []), "/office.js"],
    };
    const engine = document.createElement("script");
    engine.src = "/soffice.js";
    const startup = setTimeout(() => {
      expired = true;
      rpc?.stop(new Error("Writer 시작 시간이 초과되었습니다."));
      report("Writer 시작 시간이 초과되었습니다. 페이지를 다시 여세요.");
    }, 120000);
    engine.onerror = () => {
      clearTimeout(startup);
      report("Writer 실행 파일을 읽을 수 없습니다.");
    };
    engine.onload = async () => {
      try {
        rpc = createWriterRpc(await Module.uno_main, {
          onState() {
            if (rpc?.failure) {
              if (current) dirty = true;
              displayError(rpc.failure);
            }
            updateControls();
          },
          onEvent(data) {
            if (data.ready && !expired) {
              clearTimeout(startup);
              ready = true;
              updateControls();
              report("새 문서를 만들거나 ODT 파일을 선택하세요.");
            } else if (data.event === "modified" && current?.id === data.documentId) {
              dirty = true;
              updateControls();
            }
          },
        });
      } catch (error) {
        clearTimeout(startup);
        displayError(error);
      }
    };
    document.body.append(engine);
  }

  updateControls();
  start();
})();
