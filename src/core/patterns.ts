import { mod, type Midi, type PitchClass } from "./pitch";
import type { Position } from "./fretboard";
import type { Tuning } from "./tuning";

/**
 * Scale fingering patterns, generated for any tuning (6/7/8 strings, drop,
 * custom) instead of being stored per tuning:
 *
 * - "nps": N notes per string, walking up the scale from the lowest string.
 *   3 per string gives the 3NPS system for 7-note scales; 2 per string gives
 *   the five pentatonic boxes. Position k starts on scale note k.
 * - "caged": the fret window of each pentatonic box of the parent major
 *   scale, filled with all scale notes in it — the five CAGED positions.
 * - "windows": all scale notes within a five-fret window, one window per
 *   scale note on the lowest string (for 6- and 8-note scales, where a fixed
 *   number of notes per string would drift across the neck).
 */

export type PatternSystem = "3nps" | "boxes" | "caged" | "windows";

export interface PatternNote extends Position {
  midi: Midi;
  /** index of the scale note (0 = root) */
  degree: number;
}

export interface Pattern {
  index: number;
  notes: PatternNote[];
  minFret: number;
  maxFret: number;
}

/** All MIDI notes of the scale from `low` upwards. */
function scaleNotesFrom(low: Midi, high: Midi, pcs: readonly PitchClass[]): { midi: Midi; degree: number }[] {
  const out: { midi: Midi; degree: number }[] = [];
  for (let m = low; m <= high; m++) {
    const d = pcs.indexOf(mod(m, 12));
    if (d >= 0) out.push({ midi: m, degree: d });
  }
  return out;
}

/**
 * N-notes-per-string pattern starting on scale note `start` on the lowest
 * string. Returns null if it doesn't fit below `maxFret`.
 */
function npsPattern(tuning: Tuning, pcs: readonly PitchClass[], start: number, perString: number, maxFret: number): PatternNote[] | null {
  const low = tuning.strings[0]!;
  const high = tuning.strings[tuning.strings.length - 1]! + maxFret;
  const all = scaleNotesFrom(low, high, pcs);
  // first occurrence of scale note `start` on the lowest string (fret ≥ 0)
  let i = all.findIndex((n) => n.degree === start);
  if (i < 0) return null;
  for (let attempt = 0; attempt < 3; attempt++, i += pcs.length) {
    const notes: PatternNote[] = [];
    let k = i;
    let ok = true;
    for (let s = 0; s < tuning.strings.length && ok; s++) {
      for (let j = 0; j < perString; j++, k++) {
        const n = all[k];
        if (!n) {
          ok = false;
          break;
        }
        const fret = n.midi - tuning.strings[s]!;
        if (fret < 0 || fret > maxFret) {
          ok = false;
          break;
        }
        notes.push({ string: s, fret, midi: n.midi, degree: n.degree });
      }
    }
    if (ok) return notes;
  }
  return null;
}

function windowNotes(tuning: Tuning, pcs: readonly PitchClass[], from: number, to: number, maxFret: number): PatternNote[] {
  const set = new Set(pcs.map((p) => mod(p, 12)));
  const notes: PatternNote[] = [];
  tuning.strings.forEach((open, s) => {
    for (let f = Math.max(0, from); f <= Math.min(maxFret, to); f++) {
      const pc = mod(open + f, 12);
      if (set.has(pc)) notes.push({ string: s, fret: f, midi: open + f, degree: pcs.indexOf(pc) });
    }
  });
  return notes;
}

function finish(index: number, notes: PatternNote[]): Pattern {
  const frets = notes.map((n) => n.fret);
  return { index, notes, minFret: Math.min(...frets), maxFret: Math.max(...frets) };
}

/** All positions of a pattern system, ordered up the neck. */
export function scalePatterns(
  tuning: Tuning,
  pcs: readonly PitchClass[],
  system: PatternSystem,
  opts: { maxFret?: number; parentMajorRoot?: PitchClass } = {},
): Pattern[] {
  const maxFret = opts.maxFret ?? 24;
  if (system === "caged") {
    if (opts.parentMajorRoot === undefined) return [];
    const r = opts.parentMajorRoot;
    const pent = [0, 2, 4, 7, 9].map((x) => mod(r + x, 12));
    const boxes = scalePatterns(tuning, pent, "boxes", { maxFret });
    return boxes.map((box, i) => finish(i, windowNotes(tuning, pcs, box.minFret, box.maxFret, maxFret)));
  }
  if (system === "windows") {
    const open = tuning.strings[0]!;
    const starts = [...new Set(Array.from({ length: 12 }, (_, f) => f).filter((f) => pcs.includes(mod(open + f, 12))))];
    return starts.map((f, i) => finish(i, windowNotes(tuning, pcs, f, f + 4, maxFret)));
  }
  const perString = system === "boxes" ? 2 : 3;
  const out: Pattern[] = [];
  pcs.forEach((_, start) => {
    const notes = npsPattern(tuning, pcs, start, perString, maxFret);
    if (notes) out.push(finish(start, notes));
  });
  return out.sort((a, b) => a.minFret - b.minFret).map((p, i) => ({ ...p, index: i }));
}

/** Which pattern systems make sense for a scale with this many notes. */
export function patternSystemsFor(noteCount: number, majorFamily: boolean): PatternSystem[] {
  if (noteCount === 5) return ["boxes"];
  if (noteCount === 7) return majorFamily ? ["3nps", "caged"] : ["3nps"];
  return ["windows"];
}
