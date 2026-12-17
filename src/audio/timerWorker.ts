/// <reference lib="webworker" />
/**
 * Interval timer in a Web Worker. Browsers throttle main-thread timers in
 * background tabs (down to once per minute in Chrome), which would make the
 * metronome stumble; worker timers keep firing. The worker only sends
 * "tick" messages; all scheduling happens on the audio clock.
 */
const timers = new Map<number, ReturnType<typeof setInterval>>();

self.onmessage = (e: MessageEvent<{ cmd: "start" | "stop"; id: number; ms?: number }>) => {
  const { cmd, id, ms } = e.data;
  if (cmd === "start") {
    clearInterval(timers.get(id));
    timers.set(
      id,
      setInterval(() => self.postMessage(id), ms ?? 25),
    );
  } else {
    clearInterval(timers.get(id));
    timers.delete(id);
  }
};
