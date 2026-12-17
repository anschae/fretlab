import { CHORD_TYPES, chordPitchClasses, getChordType, identifyChord, type ChordType } from "./chords";
import { mod, simpleSpelling, spelledPitchClass, transposeSpelled, type PitchClass, type SpelledNote } from "./pitch";
import { type ScaleType } from "./scales";

/**
 * Spelling and harmonization of scales. Pure functions, no DOM.
 */

/** Total accidentals, with double accidentals counting extra. */
function spellingCost(notes: readonly SpelledNote[]): number {
  return notes.reduce((a, n) => a + Math.abs(n.accidental) + (Math.abs(n.accidental) >= 2 ? 3 : 0), 0);
}

/** The scale's notes from a spelled root; 7-note scales use every letter once. */
export function spellScaleFrom(root: SpelledNote, type: ScaleType): SpelledNote[] {
  return type.semitones.map((semi, i) => transposeSpelled(root, type.steps[i]!, semi));
}

export interface RootSpelling {
  root: SpelledNote;
  notes: SpelledNote[];
  /** the other spelling of a black-key root (e.g. C♯ for D♭), if any */
  alternative: { root: SpelledNote; notes: SpelledNote[] } | null;
}

/**
 * Spells a scale on a root pitch class. For black keys both spellings are
 * tried; the one with fewer accidentals (double accidentals cost extra) wins,
 * ties go to the usual name (C♯, E♭, F♯, A♭, B♭). `prefer` forces one.
 */
export function spellScale(root: PitchClass, type: ScaleType, prefer: "auto" | "sharp" | "flat" = "auto"): RootSpelling {
  const pc = mod(root, 12);
  const sharp = simpleSpelling(pc, "sharp");
  const flat = simpleSpelling(pc, "flat");
  if (sharp.accidental === 0) return { root: sharp, notes: spellScaleFrom(sharp, type), alternative: null };
  const a = { root: sharp, notes: spellScaleFrom(sharp, type) };
  const b = { root: flat, notes: spellScaleFrom(flat, type) };
  const usual = [1, 6].includes(pc) ? "sharp" : "flat";
  let pick: "sharp" | "flat";
  if (prefer !== "auto") pick = prefer;
  else {
    const ca = spellingCost(a.notes);
    const cb = spellingCost(b.notes);
    pick = ca < cb ? "sharp" : cb < ca ? "flat" : usual;
  }
  const chosen = pick === "sharp" ? a : b;
  return { ...chosen, alternative: pick === "sharp" ? b : a };
}

// ---------------------------------------------------------------- harmonization

/** Chord qualities that stacked thirds can produce (order = preference). */
const TRIADS = ["maj", "min", "dim", "aug", "majb5", "dimbb3"].map(getChordType);
const SEVENTHS = ["maj7", "m7", "7", "m7b5", "mMaj7", "maj7#5", "dim7", "m6", "7b5", "dim7bb3"].map(getChordType);

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

/** Roman-numeral suffix after the numeral (case already shows major/minor). */
const ROMAN_SUFFIX: Record<string, string> = {
  maj: "",
  min: "",
  dim: "°",
  aug: "+",
  majb5: "(♭5)",
  dimbb3: "°(𝄫3)",
  maj7: "maj7",
  m7: "7",
  "7": "7",
  m7b5: "ø7",
  mMaj7: "(maj7)",
  "maj7#5": "+maj7",
  dim7: "°7",
  m6: "6",
  "7b5": "7♭5",
  dim7bb3: "°7(𝄫3)",
  "7#5": "+7",
  "6": "6",
  sus2: "sus2",
  sus4: "sus4",
  "7sus4": "7sus4",
  "5": "5",
  add9: "add9",
  "7b9": "7♭9",
};

function isMinorQuality(c: ChordType): boolean {
  const semis = chordPitchClasses(0, c);
  return semis.includes(3) && !semis.includes(4);
}

/** "b3" + minor chord + m7 → "♭iii7" */
export function romanNumeral(degree: string, chord: ChordType): string {
  const num = Number(degree.replace(/[#b]/g, ""));
  const acc = degree.replace(/\d/g, "").replace("bb", "𝄫").replace(/b/g, "♭").replace(/#/g, "♯");
  const base = ROMAN[(num - 1) % 7] ?? "?";
  const lower = isMinorQuality(chord) || ["dim", "dimbb3", "m7b5", "dim7", "dim7bb3"].includes(chord.id);
  return `${acc}${lower ? base.toLowerCase() : base}${ROMAN_SUFFIX[chord.id] ?? chord.symbol}`;
}

export interface DiatonicChord {
  /** index of the scale note the chord is built on */
  index: number;
  degree: string;
  root: SpelledNote;
  type: ChordType;
  notes: SpelledNote[];
  pcs: PitchClass[];
  roman: string;
}

export interface Harmonization {
  triads: DiatonicChord[];
  sevenths: DiatonicChord[];
}

/** Stacks thirds on every degree of a 7-note scale (triads and seventh chords). */
export function harmonize(notes: readonly SpelledNote[], type: ScaleType): Harmonization | null {
  if (type.semitones.length !== 7) return null;
  const build = (i: number, size: 3 | 4): DiatonicChord => {
    const idx = Array.from({ length: size }, (_, k) => (i + 2 * k) % 7);
    const chordNotes = idx.map((j) => notes[j]!);
    const pcs = chordNotes.map(spelledPitchClass);
    const rel = pcs.map((p) => mod(p - pcs[0]!, 12));
    const chord = identifyChord(rel, size === 3 ? TRIADS : SEVENTHS);
    if (!chord) throw new Error(`No chord type for ${rel.join(",")} in ${type.id}`);
    return { index: i, degree: type.degrees[i]!, root: chordNotes[0]!, type: chord, notes: chordNotes, pcs, roman: romanNumeral(type.degrees[i]!, chord) };
  };
  return {
    triads: Array.from({ length: 7 }, (_, i) => build(i, 3)),
    sevenths: Array.from({ length: 7 }, (_, i) => build(i, 4)),
  };
}

/** Chord types tried for scales that aren't harmonized in thirds (pentatonic, blues, symmetric). */
const FIT_CANDIDATES = ["maj7", "m7", "7", "m7b5", "dim7", "7#5", "7b9", "maj7#5", "7sus4", "6", "m6", "maj", "min", "sus4", "sus2", "aug", "dim", "5"].map(
  getChordType,
);

/**
 * Chords built only from the scale's notes, on each scale note: the largest
 * (most notes) first, at most `perDegree` each. For non-7-note scales.
 */
export function chordsFromNotes(notes: readonly SpelledNote[], type: ScaleType, perDegree = 2): DiatonicChord[] {
  const pcs = notes.map(spelledPitchClass);
  const set = new Set(pcs);
  const out: DiatonicChord[] = [];
  notes.forEach((root, i) => {
    const rootPc = pcs[i]!;
    const fits = FIT_CANDIDATES.filter((c) => chordPitchClasses(rootPc, c).every((p) => set.has(p)));
    const best = fits
      .sort((a, b) => b.tones.length - a.tones.length)
      // skip chords that are a subset of an already chosen one on this root
      .filter((c, k, arr) => !arr.slice(0, k).some((d) => chordPitchClasses(rootPc, c).every((p) => chordPitchClasses(rootPc, d).includes(p))))
      .slice(0, perDegree);
    for (const c of best) {
      const chordPcs = chordPitchClasses(rootPc, c);
      const chordNotes = chordPcs.map((p) => notes[pcs.indexOf(p)] ?? simpleSpelling(p, "flat"));
      out.push({ index: i, degree: type.degrees[i]!, root, type: c, notes: chordNotes, pcs: chordPcs, roman: romanNumeral(type.degrees[i]!, c) });
    }
  });
  return out;
}

export { CHORD_TYPES };
