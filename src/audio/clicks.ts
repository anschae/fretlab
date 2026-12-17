/**
 * Synthesized metronome sounds (no sample files, so they work offline).
 * Each sound is a short Web Audio graph started at an exact clock time.
 *
 * `level`: 1 = normal beat; > 1 = accent (louder and higher);
 * < 1 = subdivision (quieter). `gain` is the metronome volume (0–1).
 */
export const CLICK_SOUNDS = ["click", "woodblock", "stick", "beep", "hihat", "cowbell"] as const;
export type ClickSound = (typeof CLICK_SOUNDS)[number];

export interface ClickOptions {
  sound?: ClickSound;
  level?: number;
  gain?: number;
}

let noiseBuffer: AudioBuffer | null = null;
function noise(ctx: BaseAudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const len = Math.floor(ctx.sampleRate * 0.3);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 12345;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    data[i] = (seed / 0x3fffffff - 1) * 0.9;
  }
  noiseBuffer = buf;
  return buf;
}

function envelope(ctx: BaseAudioContext, t: number, peak: number, attack: number, decay: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function tone(ctx: BaseAudioContext, out: AudioNode, t: number, type: OscillatorType, freq: number, peak: number, decay: number): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const env = envelope(ctx, t, peak, 0.002, decay);
  osc.connect(env).connect(out);
  osc.start(t);
  osc.stop(t + decay + 0.02);
  osc.onended = () => env.disconnect();
}

function noiseHit(ctx: BaseAudioContext, out: AudioNode, t: number, filter: BiquadFilterType, freq: number, q: number, peak: number, decay: number): void {
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  const env = envelope(ctx, t, peak, 0.001, decay);
  src.connect(f).connect(env).connect(out);
  src.start(t);
  src.stop(t + decay + 0.02);
  src.onended = () => env.disconnect();
}

export function playClickSound(ctx: BaseAudioContext, out: AudioNode, time: number, opts: ClickOptions = {}): void {
  const t = Math.max(time, ctx.currentTime);
  const level = opts.level ?? 1;
  const gain = opts.gain ?? 1;
  const accent = level > 1;
  const peak = Math.min(1, gain * 0.5 * (accent ? 1 : level * 0.72));
  const up = accent ? 1.5 : 1;
  switch (opts.sound ?? "click") {
    case "click":
      tone(ctx, out, t, "square", 1175 * up, peak * 0.7, 0.04);
      break;
    case "woodblock":
      tone(ctx, out, t, "sine", 880 * up, peak, 0.06);
      tone(ctx, out, t, "triangle", 1760 * up, peak * 0.35, 0.025);
      noiseHit(ctx, out, t, "bandpass", 1600 * up, 6, peak * 0.4, 0.015);
      break;
    case "stick":
      noiseHit(ctx, out, t, "bandpass", 3200 * up, 1.5, peak * 1.2, 0.03);
      tone(ctx, out, t, "sine", 520 * up, peak * 0.4, 0.02);
      break;
    case "beep":
      tone(ctx, out, t, "sine", 1000 * up, peak, 0.07);
      break;
    case "hihat":
      noiseHit(ctx, out, t, "highpass", accent ? 6000 : 7500, 0.7, peak * 0.9, accent ? 0.09 : 0.045);
      break;
    case "cowbell":
      tone(ctx, out, t, "square", 540 * up, peak * 0.35, 0.22);
      tone(ctx, out, t, "square", 800 * up, peak * 0.35, 0.22);
      break;
  }
}
