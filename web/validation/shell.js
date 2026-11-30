"use strict";

const canvas = document.querySelector("canvas");
const input = document.querySelector("#file");
const save = document.querySelector("#save");
const status = document.querySelector("#status");
const params = new URLSearchParams(location.search);
let channel;
let pending;
let openedFile;

function request(command, options = {}) {
  if (!channel || pending) throw new Error("Writer가 다른 작업을 처리하고 있습니다.");
  return new Promise((resolve, reject) => {
    pending = { resolve, reject };
    channel.postMessage({ command, ...options });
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
    // The generated data loader knows only the base package directories.
    preRun: [() => FS.mkdirTree("/instdir/program/resource/ko/LC_MESSAGES")],
    uno_scripts: ["/zeta.js", "/office.js"],
  };
  const engine = document.createElement("script");
  engine.src = "/soffice.js";
  engine.onerror = () => displayError("Writer 실행 파일을 읽을 수 없습니다.");
  engine.onload = async () => {
    try {
      channel = await Module.uno_main;
      channel.onmessage = ({ data }) => {
        if (data.ready) {
          input.disabled = false;
          status.textContent = "ODT 파일을 선택하세요.";
        } else if (pending) {
          const { resolve, reject } = pending;
          pending = null;
          if (data.error) reject(new Error(data.error));
          else resolve(data.result);
        }
      };
    } catch (error) {
      displayError(error);
    }
  };
  document.body.append(engine);
}

canvas.addEventListener("contextmenu", event => event.preventDefault());
canvas.addEventListener("keydown", event => event.preventDefault());

input.addEventListener("change", async () => {
  const file = input.files[0];
  if (!file) return;
  input.disabled = true;
  save.disabled = true;
  openedFile = null;
  status.textContent = "문서를 여는 중";
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!FS.analyzePath("/tmp/office").exists) FS.mkdir("/tmp/office");
    FS.writeFile("/tmp/office/input.odt", bytes);
    await request("open");
    openedFile = file.name;
    canvas.style.visibility = "visible";
    canvas.focus();
    window.dispatchEvent(new Event("resize"));
    save.disabled = false;
    status.textContent = "문서 열림";
  } catch (error) {
    displayError(error);
  } finally {
    input.value = "";
    input.disabled = false;
  }
});

save.addEventListener("click", async () => {
  input.disabled = true;
  save.disabled = true;
  try {
    await request("save");
    download(FS.readFile("/tmp/office/output.odt"), openedFile, "application/vnd.oasis.opendocument.text");
    status.textContent = "ODT 다운로드 완료";
  } catch (error) {
    displayError(error);
  } finally {
    save.disabled = false;
    input.disabled = false;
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
  // The test interface sends only named UNO operations to the existing document.
  window.writerValidation = {
    request,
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
