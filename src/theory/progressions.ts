/**
 * A short chord progression or vamp per scale that brings out its sound,
 * played on the scale page. Each chord: semitones above the scale's root and
 * a chord type id (core/chords.ts). Language-independent, so it lives here
 * and not in the content files.
 */
export type ProgressionChord = [semitones: number, chordType: string];

export const PROGRESSIONS: Record<string, ProgressionChord[]> = {
  // major family
  ionian: [
    [0, "maj"],
    [5, "maj"],
    [7, "maj"],
    [0, "maj"],
  ],
  dorian: [
    [0, "m7"],
    [5, "7"],
    [0, "m7"],
    [5, "7"],
  ],
  phrygian: [
    [0, "min"],
    [1, "maj"],
    [0, "min"],
    [1, "maj"],
  ],
  lydian: [
    [0, "maj"],
    [2, "maj"],
    [0, "maj"],
    [2, "maj"],
  ],
  mixolydian: [
    [0, "maj"],
    [10, "maj"],
    [5, "maj"],
    [0, "maj"],
  ],
  aeolian: [
    [0, "min"],
    [8, "maj"],
    [10, "maj"],
    [0, "min"],
  ],
  locrian: [
    [0, "dim"],
    [1, "maj"],
    [0, "m7b5"],
    [1, "maj"],
  ],
  // harmonic minor
  harmonicMinor: [
    [0, "min"],
    [5, "min"],
    [7, "7"],
    [0, "mMaj7"],
  ],
  locrianNat6: [
    [0, "m7b5"],
    [1, "maj7#5"],
    [0, "m7b5"],
    [1, "maj7#5"],
  ],
  ionianSharp5: [
    [0, "maj7#5"],
    [5, "maj"],
    [0, "maj7#5"],
    [5, "maj"],
  ],
  dorianSharp4: [
    [0, "m7"],
    [2, "7"],
    [0, "m7"],
    [2, "7"],
  ],
  phrygianDominant: [
    [0, "maj"],
    [1, "maj"],
    [0, "maj"],
    [10, "min"],
    [1, "maj"],
    [0, "maj"],
  ],
  lydianSharp2: [
    [0, "maj7"],
    [3, "dim"],
    [0, "maj7"],
    [3, "dim"],
  ],
  ultralocrian: [
    [0, "dim7"],
    [1, "min"],
    [0, "dim7"],
    [1, "min"],
  ],
  // melodic minor
  melodicMinor: [
    [0, "mMaj7"],
    [5, "7"],
    [0, "mMaj7"],
    [5, "7"],
  ],
  dorianFlat2: [
    [0, "m7"],
    [1, "maj7#5"],
    [0, "m7"],
    [1, "maj7#5"],
  ],
  lydianAugmented: [
    [0, "maj7#5"],
    [2, "7"],
    [0, "maj7#5"],
    [2, "7"],
  ],
  lydianDominant: [
    [0, "7"],
    [2, "7"],
    [0, "7"],
    [2, "7"],
  ],
  mixolydianFlat6: [
    [0, "maj"],
    [5, "min"],
    [0, "maj"],
    [10, "maj"],
  ],
  locrianNat2: [
    [0, "m7b5"],
    [10, "maj"],
    [0, "m7b5"],
    [8, "7"],
  ],
  altered: [
    [0, "7#5"],
    [5, "min"],
    [0, "7#5"],
    [5, "min"],
  ],
  // harmonic major
  harmonicMajor: [
    [0, "maj"],
    [5, "min"],
    [0, "maj"],
    [5, "min"],
  ],
  dorianFlat5: [
    [0, "m7b5"],
    [3, "mMaj7"],
    [0, "m7b5"],
  ],
  phrygianFlat4: [
    [0, "min"],
    [8, "aug"],
    [0, "min"],
    [1, "min"],
  ],
  lydianFlat3: [
    [0, "mMaj7"],
    [2, "7"],
    [0, "mMaj7"],
    [2, "7"],
  ],
  mixolydianFlat2: [
    [0, "7"],
    [1, "maj7#5"],
    [0, "7"],
    [5, "maj"],
  ],
  lydianAugSharp2: [
    [0, "maj7#5"],
    [3, "dim"],
    [0, "maj7#5"],
    [3, "dim"],
  ],
  locrianDoubleFlat7: [
    [0, "dim7"],
    [1, "maj"],
    [0, "dim7"],
    [1, "maj"],
  ],
  // double harmonic
  doubleHarmonicMajor: [
    [0, "maj"],
    [1, "maj"],
    [0, "maj"],
    [1, "maj"],
  ],
  lydianSharp2Sharp6: [
    [0, "maj7"],
    [3, "min"],
    [0, "maj7"],
    [3, "min"],
  ],
  ultraphrygian: [
    [0, "min"],
    [1, "min"],
    [0, "min"],
    [1, "min"],
  ],
  hungarianMinor: [
    [0, "min"],
    [8, "maj"],
    [7, "maj"],
    [0, "min"],
  ],
  oriental: [
    [0, "majb5"],
    [1, "aug"],
    [0, "majb5"],
    [1, "aug"],
  ],
  ionianSharp2Sharp5: [
    [0, "aug"],
    [9, "min"],
    [0, "aug"],
    [9, "min"],
  ],
  locrianDoubleFlat3DoubleFlat7: [
    [0, "dim7bb3"],
    [1, "maj"],
    [0, "dim7bb3"],
    [1, "maj"],
  ],
  // pentatonic and blues
  majorPentatonic: [
    [0, "maj"],
    [5, "maj"],
    [0, "maj"],
    [7, "maj"],
  ],
  suspendedPentatonic: [
    [0, "7sus4"],
    [10, "maj"],
    [0, "7sus4"],
  ],
  manGong: [
    [0, "min"],
    [8, "maj"],
    [0, "min"],
    [8, "maj"],
  ],
  ritusen: [
    [0, "sus2"],
    [5, "maj"],
    [0, "sus2"],
    [7, "sus4"],
  ],
  minorPentatonic: [
    [0, "m7"],
    [5, "m7"],
    [0, "m7"],
    [10, "maj"],
  ],
  blues: [
    [0, "7"],
    [5, "7"],
    [0, "7"],
    [7, "7"],
    [5, "7"],
    [0, "7"],
  ],
  majorBlues: [
    [0, "7"],
    [5, "7"],
    [0, "7"],
    [7, "7"],
  ],
  // symmetric
  wholeTone: [
    [0, "7#5"],
    [2, "7#5"],
    [0, "7#5"],
  ],
  diminishedHW: [
    [0, "7b9"],
    [3, "7b9"],
    [0, "7b9"],
    [6, "7b9"],
  ],
  diminishedWH: [
    [0, "dim7"],
    [3, "dim7"],
    [0, "dim7"],
  ],
  augmented: [
    [0, "maj7#5"],
    [4, "maj7#5"],
    [0, "maj7#5"],
  ],
};
