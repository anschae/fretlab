import type { TimerApi } from "./Scheduler";

let worker: Worker | null = null;
let nextId = 1;
const callbacks = new Map<number, () => void>();

function getWorker(): Worker | null {
  if (worker) return worker;
  if (typeof Worker === "undefined") return null;
  try {
    worker = new Worker(new URL("./timerWorker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<number>) => callbacks.get(e.data)?.();
    return worker;
  } catch {
    return null;
  }
}

/**
 * Timer API backed by a Web Worker (keeps time in background tabs), with a
 * fallback to normal timers where workers are not available.
 */
export function workerTimers(): TimerApi {
  const w = getWorker();
  if (!w) {
    return {
      setInterval: (fn, ms) => globalThis.setInterval(fn, ms),
      clearInterval: (id) => globalThis.clearInterval(id as ReturnType<typeof setInterval>),
    };
  }
  return {
    setInterval(fn, ms) {
      const id = nextId++;
      callbacks.set(id, fn);
      w.postMessage({ cmd: "start", id, ms });
      return id;
    },
    clearInterval(id) {
      callbacks.delete(id as number);
      w.postMessage({ cmd: "stop", id });
    },
  };
}
