"use strict";

function createWriterRpc(port, { timeout = 30000, onEvent = () => {}, onState = () => {} } = {}) {
  let nextId = 0;
  let active;
  let stopped;
  const queue = [];

  function stop(error) {
    if (stopped) return;
    stopped = error;
    if (active) {
      clearTimeout(active.timer);
      active.reject(error);
      active = null;
    }
    for (const job of queue.splice(0)) job.reject(error);
    onState();
  }

  function pump() {
    if (stopped || active || !queue.length) return;
    active = queue.shift();
    const { data, limit } = active;
    active.timer = setTimeout(() => stop(new Error("Writer 응답 시간이 초과되었습니다. 페이지를 다시 여세요.")), limit);
    try {
      port.postMessage(data);
    } catch {
      stop(new Error("Writer Worker로 요청을 보낼 수 없습니다. 페이지를 다시 여세요."));
    }
  }

  port.onmessageerror = () => stop(new Error("Writer Worker 메시지를 읽을 수 없습니다. 페이지를 다시 여세요."));
  port.onmessage = ({ data }) => {
    if (stopped) return;
    if (data.event || data.ready) {
      onEvent(data);
      return;
    }
    if (!active || data.id !== active.data.id) return;
    const job = active;
    clearTimeout(job.timer);
    active = null;
    if (data.error) job.reject(new Error(data.error));
    else job.resolve(data.result);
    pump();
    onState();
  };

  return {
    stop,
    get failure() { return stopped; },
    get busy() { return Boolean(active || queue.length); },
    request(command, options = {}, limit = timeout) {
      if (stopped) return Promise.reject(stopped);
      return new Promise((resolve, reject) => {
        queue.push({ data: { ...options, command, id: ++nextId }, resolve, reject, limit });
        onState();
        pump();
      });
    },
  };
}
