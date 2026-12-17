/**
 * Pure metronome logic: meters, groupings, meter-change sequences, and the
 * "pulse plan" the scheduler plays. No DOM, no audio.
 *
 * Tempo convention (like Cubase/Logic): BPM is always the quarter note.
 * A beat of an n/8 meter lasts half a quarter, an n/16 beat a quarter of it.
 */

export type BeatUnit = 2 | 4 | 8 | 16;
export type AccentMode = "none" | "first" | "groups" | "custom";
/** 0 = mute, 1 = normal, 2 = accent */
export type BeatLevel = 0 | 1 | 2;

export interface Meter {
  beats: number;
  unit: BeatUnit;
  /** e.g. [2, 2, 3] for 7/8; sums to `beats`. Empty = no grouping. */
  groups: number[];
}

export interface Bar extends Meter {
  /** how many times this bar is repeated in a sequence */
  repeat: number;
}

export interface MetronomeConfig {
  bpm: number;
  bars: Bar[];
  subdivision: 1 | 2 | 3 | 4;
  accent: AccentMode;
  /** per-beat levels for accent mode "custom" (first bar of the sequence) */
  pattern: BeatLevel[];
}

export interface Pulse {
  /** index of the bar in the expanded sequence */
  bar: number;
  /** beat in the bar (0-based) */
  beat: number;
  /** subdivision within the beat (0 = on the beat) */
  sub: number;
  beatsInBar: number;
  /** 0 = mute, 0.55 = subdivision, 1 = beat, 2 = accent */
  level: number;
  /** length relative to a quarter note */
  quarters: number;
}

export const UNITS: readonly BeatUnit[] = [2, 4, 8, 16];
export const MAX_BEATS = 32;

/** "7/8" → { beats: 7, unit: 8 } */
export function parseMeter(text: string): { beats: number; unit: BeatUnit } | null {
  const m = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(text);
  if (!m) return null;
  const beats = Number(m[1]);
  const unit = Number(m[2]) as BeatUnit;
  if (beats < 1 || beats > MAX_BEATS || !UNITS.includes(unit)) return null;
  return { beats, unit };
}

/** "2+2+3" for 7 beats → [2, 2, 3]; empty text → []; invalid → null */
export function parseGrouping(text: string, beats: number): number[] | null {
  const trimmed = text.trim();
  if (trimmed === "") return [];
  if (!/^\d+(\s*\+\s*\d+)*$/.test(trimmed)) return null;
  const groups = trimmed.split("+").map((x) => Number(x.trim()));
  if (groups.some((g) => g < 1)) return null;
  return groups.reduce((a, b) => a + b, 0) === beats ? groups : null;
}

/**
 * A sequence of bars, e.g. "4/4*2, 7/8(2+2+3)" = two bars of 4/4, then one
 * bar of 7/8 grouped 2+2+3; the sequence repeats. Returns null if invalid.
 */
export function parseSequence(text: string): Bar[] | null {
  const parts = text
    .split(/[,;]/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  const bars: Bar[] = [];
  for (const part of parts) {
    const m = /^(\d{1,2}\s*\/\s*\d{1,2})\s*(?:\(([^)]*)\))?\s*(?:[*x×]\s*(\d{1,2}))?$/i.exec(part);
    if (!m) return null;
    const meter = parseMeter(m[1] ?? "");
    if (!meter) return null;
    const groups = parseGrouping(m[2] ?? "", meter.beats);
    if (groups === null) return null;
    const repeat = m[3] ? Number(m[3]) : 1;
    if (repeat < 1 || repeat > 64) return null;
    bars.push({ ...meter, groups, repeat });
  }
  return bars;
}

export function formatBar(b: Meter): string {
  return `${b.beats}/${b.unit}${b.groups.length > 1 ? ` (${b.groups.join("+")})` : ""}`;
}

export function formatSequence(bars: readonly Bar[]): string {
  return bars.map((b) => `${b.beats}/${b.unit}${b.groups.length > 1 ? `(${b.groups.join("+")})` : ""}${b.repeat > 1 ? `*${b.repeat}` : ""}`).join(", ");
}

/** Beats where a group starts, e.g. [2,2,3] → {0, 2, 4} */
export function groupStarts(groups: readonly number[]): Set<number> {
  const starts = new Set<number>([0]);
  let acc = 0;
  for (const g of groups) {
    starts.add(acc);
    acc += g;
  }
  return starts;
}

function beatLevel(cfg: MetronomeConfig, bar: Bar, beat: number, isFirstBar: boolean): BeatLevel {
  switch (cfg.accent) {
    case "none":
      return 1;
    case "first":
      return beat === 0 ? 2 : 1;
    case "groups":
      return groupStarts(bar.groups).has(beat) ? 2 : 1;
    case "custom":
      if (!isFirstBar) return beat === 0 ? 2 : 1;
      return cfg.pattern[beat] ?? 1;
  }
}

/** All pulses of one cycle of the sequence, in order. */
export function pulsePlan(cfg: MetronomeConfig): Pulse[] {
  const out: Pulse[] = [];
  let barIndex = 0;
  cfg.bars.forEach((bar, seqIndex) => {
    for (let r = 0; r < bar.repeat; r++) {
      for (let beat = 0; beat < bar.beats; beat++) {
        const lvl = beatLevel(cfg, bar, beat, seqIndex === 0);
        const beatQuarters = 4 / bar.unit;
        for (let sub = 0; sub < cfg.subdivision; sub++) {
          out.push({
            bar: barIndex,
            beat,
            sub,
            beatsInBar: bar.beats,
            level: sub === 0 ? lvl : lvl === 0 ? 0 : 0.55,
            quarters: beatQuarters / cfg.subdivision,
          });
        }
      }
      barIndex++;
    }
  });
  return out;
}

/** Seconds from the start to pulse `index` (the plan repeats). */
export function pulseTime(plan: readonly Pulse[], bpm: number, index: number): number {
  const quarter = 60 / bpm;
  const cycle = plan.reduce((a, p) => a + p.quarters, 0);
  const full = Math.floor(index / plan.length);
  let t = full * cycle;
  for (let i = 0; i < index % plan.length; i++) t += plan[i]!.quarters;
  return t * quarter;
}

/** Average tempo from tap times (seconds); uses the last 4 taps. */
export function tapTempo(taps: readonly number[]): number | null {
  const recent = taps.slice(-4);
  if (recent.length < 2) return null;
  const gaps: number[] = [];
  for (let i = 1; i < recent.length; i++) gaps.push(recent[i]! - recent[i - 1]!);
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  return avg > 0 ? 60 / avg : null;
}

/** "100, 110, 120" → [100, 110, 120] (valid, unique, sorted); invalid entries are dropped. */
export function parsePresets(text: string, min: number, max: number): number[] {
  const nums = text
    .split(/[\s,;]+/)
    .map((x) => Number(x))
    .filter((n) => Number.isFinite(n) && n >= min && n <= max)
    .map((n) => Math.round(n));
  return [...new Set(nums)].sort((a, b) => a - b).slice(0, 16);
}
