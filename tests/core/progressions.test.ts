import { describe, expect, it } from "vitest";
import { chordPitchClasses, getChordType } from "../../src/core/chords";
import { mod } from "../../src/core/pitch";
import { SCALE_TYPES } from "../../src/core/scales";
import { PROGRESSIONS } from "../../src/theory/progressions";

// The tonic-area chords must use only scale notes. Exceptions are deliberate:
// resolutions to the parent scale's tonic and pentatonic backing chords.
const OUTSIDE_OK = new Set(["altered:1", "altered:3", "mixolydianFlat2:3", "manGong:0", "manGong:2", "minorPentatonic:1", "minorPentatonic:3", "blues:1", "blues:3", "blues:4", "majorBlues:1", "majorBlues:3", "blues:0", "blues:2", "blues:5", "majorBlues:0", "majorBlues:2", "majorPentatonic:1", "majorPentatonic:3", "ritusen:0", "ritusen:2", "hungarianMinor:0", "hungarianMinor:3", "suspendedPentatonic:1", "minorPentatonic:0", "minorPentatonic:2", "diminishedHW:0", "diminishedHW:1", "diminishedHW:2", "diminishedHW:3"]);

describe("progressions", () => {
  it("exist for every scale and use known chord types", () => {
    for (const s of SCALE_TYPES) {
      const p = PROGRESSIONS[s.id];
      expect(p, s.id).toBeDefined();
      for (const [, id] of p!) expect(() => getChordType(id)).not.toThrow();
    }
  });
  it("chords stay inside the scale (except listed resolutions/backing chords)", () => {
    for (const s of SCALE_TYPES) {
      const set = new Set(s.semitones);
      PROGRESSIONS[s.id]!.forEach(([off, id], i) => {
        if (OUTSIDE_OK.has(`${s.id}:${i}`)) return;
        for (const pc of chordPitchClasses(mod(off, 12), getChordType(id))) expect(set.has(pc), `${s.id} chord ${i} (${off}:${id})`).toBe(true);
      });
    }
  });
});
