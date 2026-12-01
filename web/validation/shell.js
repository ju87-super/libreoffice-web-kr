"use strict";

const canvas = document.querySelector("canvas");
const input = document.querySelector("#file");
const save = document.querySelector("#save");
const ime = document.querySelector("#ime");
const status = document.querySelector("#status");
const params = new URLSearchParams(location.search);
const requestTimeout = 30000;
let channel;
let pending;
let unusable = false;
let openedFile;
let nextRequest = 0;
let nextDocument = 0;
let fileOperation = false;

function updateControls() {
  input.disabled = !channel || unusable || fileOperation || !!pending;
  save.disabled = input.disabled || !openedFile;
  ime.disabled = !openedFile || unusable || fileOperation;
}

function request(command, options = {}) {
  if (!channel || unusable || pending) throw new Error("Writer가 다른 작업을 처리 중이거나 다시 시작해야 합니다.");
  const id = ++nextRequest;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      unusable = true;
      pending = null;
      updateControls();
      reject(new Error("Writer 응답 시간이 초과되었습니다. 페이지를 다시 여세요."));
    }, requestTimeout);
    pending = { id, resolve, reject, timeout };
    updateControls();
    channel.postMessage({ ...options, id, command });
  });
}

function displayError(error) {
  status.textContent = String(error.message || error);
}

function start() {
  if (!crossOriginIsolated || typeof SharedArrayBuffer !== "function") {
    throw new Error("브라우저의 교차 출처 격리 설정을 확인해 주세요.");
  }
  const language = params.get("ui") === "en-US" ? "en-US" : "ko";
  window.Module = {
    canvas,
    arguments: [`--language=${language}`],
    // The generated loader knows only the original data pack directories.
    preRun: [() => {
      FS.mkdirTree("/instdir/program/resource/ko/LC_MESSAGES");
      FS.mkdirTree("/fonts");
    }],
    uno_scripts: ["/zeta.js", "/office.js"],
  };
  const engine = document.createElement("script");
  engine.src = "/soffice.js";
  const startup = setTimeout(() => {
    unusable = true;
    updateControls();
    displayError(new Error("Writer 시작 시간이 초과되었습니다."));
  }, 120000);
  engine.onerror = () => {
    clearTimeout(startup);
    displayError("Writer 실행 파일을 읽을 수 없습니다.");
  };
  engine.onload = async () => {
    try {
      channel = await Module.uno_main;
      channel.onmessage = ({ data }) => {
        if (data.ready) {
          clearTimeout(startup);
          if (!unusable) status.textContent = "ODT 파일을 선택하세요.";
          updateControls();
        } else if (pending && data.id === pending.id) {
          const { resolve, reject, timeout } = pending;
          clearTimeout(timeout);
          pending = null;
          updateControls();
          if (data.error) reject(new Error(data.error));
          else resolve(data.result);
        }
      };
    } catch (error) {
      clearTimeout(startup);
      displayError(error);
    }
  };
  document.body.append(engine);
}

canvas.addEventListener("contextmenu", event => event.preventDefault());
canvas.addEventListener("keydown", event => event.preventDefault());

if (params.has("ime")) {
  document.querySelector("#ime-label").hidden = false;
  document.querySelector("#ime-help").hidden = false;
  installIme(ime, async (command, options) => {
    if (!openedFile || fileOperation) throw new Error("Writer 문서를 먼저 여세요.");
    await request(command, options);
  }, displayError);
}

input.addEventListener("change", async () => {
  const file = input.files[0];
  if (!file) return;
  fileOperation = true;
  updateControls();
  let source;
  try {
    if (openedFile && await request("modified") &&
        !window.confirm("저장하지 않은 변경 사항이 있습니다. 다른 문서를 열까요?")) return;
    status.textContent = "문서를 여는 중";
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b ||
        bytes[2] !== 0x03 || bytes[3] !== 0x04) {
      throw new Error("ODT 파일 형식을 확인해 주세요.");
    }
    if (!FS.analyzePath("/tmp/office").exists) FS.mkdir("/tmp/office");
    source = `/tmp/office/input-${++nextDocument}.odt`;
    FS.writeFile(source, bytes);
    await request("open", { source });
    if (openedFile) FS.unlink(openedFile.source);
    openedFile = { source, name: file.name };
    canvas.style.visibility = "visible";
    canvas.focus();
    window.dispatchEvent(new Event("resize"));
    status.textContent = "문서 열림";
  } catch (error) {
    if (source && !unusable && FS.analyzePath(source).exists) FS.unlink(source);
    displayError(error);
  } finally {
    input.value = "";
    fileOperation = false;
    updateControls();
  }
});

save.addEventListener("click", async () => {
  fileOperation = true;
  updateControls();
  try {
    await request("save");
    download(FS.readFile("/tmp/office/output.odt"), openedFile.name, "application/vnd.oasis.opendocument.text");
    status.textContent = "ODT 다운로드 완료";
  } catch (error) {
    displayError(error);
  } finally {
    fileOperation = false;
    updateControls();
  }
});

function download(bytes, name, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

if (params.has("test")) {
  window.writerValidation = {
    request,
    busy: () => !!pending,
    async pdf() {
      await request("pdf");
      return Array.from(FS.readFile("/tmp/office/evidence.pdf"));
    },
  };
}

try {
  start();
} catch (error) {
  displayError(error);
}
