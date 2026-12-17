import { mod, type Midi, type PitchClass } from "./pitch";
import type { Tuning } from "./tuning";

/**
 * Generates playable chord shapes for any tuning (6/7/8 strings, drop,
 * custom). A shape fixes, per string, either a fret or "muted". Rules:
 * - every chord tone sounds (the perfect 5th may be left out of 4+ note chords)
 * - the lowest sounding note is the root (root position)
 * - fretted notes span at most 4 frets (max − min ≤ 3)
 * - at most 4 fingers; a barre (one finger across several strings at the
 *   lowest fret) counts as one finger
 * - 3 to 6 sounding strings, at most one muted string between them
 * Results are ranked by playability and spread over the neck and over the
 * string the root is on.
 */

export interface Voicing {
  /** per string, lowest string first; null = muted */
  frets: (number | null)[];
  /** lowest fretted fret (0 if only open strings) */
  minFret: number;
  maxFret: number;
  barre: { fret: number; from: number; to: number } | null;
  fingers: number;
  /** index of the string that plays the root in the bass */
  rootString: number;
  /** sounding MIDI notes, low to high */
  midis: Midi[];
  score: number;
}

export interface VoicingOptions {
  maxFret?: number;
  /** maximum fret span (max − min), default 3 = four frets */
  span?: number;
  maxStrings?: number;
  /** how many shapes to return */
  limit?: number;
  /** allow the perfect fifth to be omitted from chords with 4+ notes */
  omitFifth?: boolean;
}

interface Partial {
  frets: (number | null)[];
}

function fingerCount(frets: readonly (number | null)[]): { fingers: number; barre: Voicing["barre"] } {
  const fretted = frets.map((f, i) => ({ f, i })).filter((x): x is { f: number; i: number } => x.f !== null && x.f > 0);
  if (fretted.length === 0) return { fingers: 0, barre: null };
  const min = Math.min(...fretted.map((x) => x.f));
  const atMin = fretted.filter((x) => x.f === min);
  let barre: Voicing["barre"] = null;
  let fingers = fretted.length;
  if (atMin.length >= 2) {
    const from = atMin[0]!.i;
    const to = atMin[atMin.length - 1]!.i;
    // a barre presses every string between its ends: they must all sound at
    // the barre fret or higher (no open or muted strings under the finger)
    let ok = true;
    for (let s = from; s <= to; s++) {
      const f = frets[s];
      if (f === null || f === undefined || f < min) ok = false;
    }
    if (ok) {
      barre = { fret: min, from, to };
      fingers = 1 + fretted.filter((x) => x.f > min).length;
    }
  }
  return { fingers, barre };
}

/**
 * All good shapes for a chord. `pcs[0]` is the root; `fifth` (optional) is the
 * pitch class that may be omitted.
 */
export function generateVoicings(tuning: Tuning, pcs: readonly PitchClass[], opts: VoicingOptions = {}): Voicing[] {
  const maxFret = opts.maxFret ?? 15;
  const span = opts.span ?? 3;
  const maxStrings = opts.maxStrings ?? 6;
  const limit = opts.limit ?? 12;
  const root = mod(pcs[0]!, 12);
  const chordSet = new Set(pcs.map((p) => mod(p, 12)));
  const fifth = mod(root + 7, 12);
  const optional = new Set<PitchClass>(opts.omitFifth !== false && chordSet.size >= 4 && chordSet.has(fifth) ? [fifth] : []);
  const n = tuning.strings.length;
  const seen = new Set<string>();
  const results: Voicing[] = [];

  for (let lo = 0; lo <= maxFret - span; lo++) {
    const hi = lo + span;
    // options per string inside this window (plus open strings in low positions)
    const options: (number | null)[][] = tuning.strings.map((open) => {
      const o: (number | null)[] = [null];
      if (lo <= 3 && chordSet.has(mod(open, 12))) o.push(0);
      for (let f = Math.max(1, lo); f <= hi; f++) if (chordSet.has(mod(open + f, 12))) o.push(f);
      return o;
    });
    const walk = (s: number, acc: Partial): void => {
      if (s === n) return evaluate(acc.frets);
      for (const f of options[s]!) {
        acc.frets[s] = f;
        walk(s + 1, acc);
      }
      acc.frets[s] = null;
    };
    const evaluate = (frets: (number | null)[]): void => {
      const sounding = frets.map((f, i) => (f === null ? -1 : i)).filter((i) => i >= 0);
      if (sounding.length < Math.min(3, chordSet.size) || sounding.length > maxStrings) return;
      const first = sounding[0]!;
      const last = sounding[sounding.length - 1]!;
      const interiorMutes = last - first + 1 - sounding.length;
      if (interiorMutes > 1) return;
      const midis = sounding.map((i) => tuning.strings[i]! + frets[i]!);
      // the bass (lowest pitch) must be the root
      const lowest = Math.min(...midis);
      if (mod(lowest, 12) !== root || mod(midis[0]!, 12) !== root) return;
      // all required tones present
      const present = new Set(midis.map((m) => mod(m, 12)));
      for (const p of chordSet) if (!present.has(p) && !optional.has(p)) return;
      const fretted = sounding.map((i) => frets[i]!).filter((f) => f > 0);
      const min = fretted.length ? Math.min(...fretted) : 0;
      const max = fretted.length ? Math.max(...fretted) : 0;
      if (max - min > span) return;
      const openCount = sounding.filter((i) => frets[i] === 0).length;
      // open strings only in open-position shapes
      if (openCount > 0 && max > 4) return;
      const { fingers, barre } = fingerCount(frets);
      if (fingers > 4) return;
      const key = frets.map((f) => (f === null ? "x" : f)).join(",");
      if (seen.has(key)) return;
      seen.add(key);
      const doubled = midis.length - present.size;
      // higher = better
      const score =
        sounding.length * 3 - // fuller chords
        fingers * 1.5 -
        (max - min) * 2 -
        interiorMutes * 3 -
        doubled * 0.5 -
        (chordSet.size - present.size) * 2 + // a left-out fifth costs a bit
        (openCount > 0 && min <= 3 ? 2 : 0) -
        min * 0.05;
      results.push({ frets: [...frets], minFret: min, maxFret: max, barre, fingers, rootString: first, midis: [...midis].sort((a, b) => a - b), score });
    };
    walk(0, { frets: Array(n).fill(null) });
  }

  // best shape per (root string, root fret, open or not), best first
  results.sort((a, b) => b.score - a.score);
  const picked: Voicing[] = [];
  const used = new Set<string>();
  for (const v of results) {
    const rootFret = v.frets[v.rootString]!;
    const area = `${v.rootString}:${rootFret}:${v.frets.some((f) => f === 0)}`;
    if (used.has(area)) continue;
    used.add(area);
    picked.push(v);
    if (picked.length >= limit) break;
  }
  return picked.sort((a, b) => a.minFret - b.minFret || a.rootString - b.rootString);
}
