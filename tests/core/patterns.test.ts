import { describe, expect, it } from "vitest";
import { pitchAt } from "../../src/core/fretboard";
import { mod } from "../../src/core/pitch";
import { scalePatterns } from "../../src/core/patterns";
import { getScaleType, scalePitchClasses } from "../../src/core/scales";
import { dropLowest, standardTuning } from "../../src/core/tuning";

const TUNINGS = [standardTuning(6), standardTuning(7), standardTuning(8), dropLowest(standardTuning(6)), dropLowest(standardTuning(7))];
const shape = (p: { notes: { string: number; fret: number }[] }, strings: number) =>
  Array.from({ length: strings }, (_, s) => p.notes.filter((n) => n.string === s).map((n) => n.fret).join(" ")).join(" | ");

describe("scale patterns", () => {
  it("E minor pentatonic box 1 in standard tuning", () => {
    const pcs = scalePitchClasses(4, getScaleType("minorPentatonic"));
    const boxes = scalePatterns(standardTuning(6), pcs, "boxes");
    expect(boxes).toHaveLength(5);
    expect(shape(boxes[0]!, 6)).toBe("0 3 | 0 2 | 0 2 | 0 2 | 0 3 | 0 3");
  });
  it("G major 3NPS starting on G (fret 3)", () => {
    const pcs = scalePitchClasses(7, getScaleType("ionian"));
    const p = scalePatterns(standardTuning(6), pcs, "3nps").find((x) => x.notes[0]!.fret === 3)!;
    expect(shape(p, 6)).toBe("3 5 7 | 3 5 7 | 4 5 7 | 4 5 7 | 5 7 8 | 5 7 8");
  });
  it("C major CAGED: the E-shape position at frets 7-10", () => {
    const pcs = scalePitchClasses(0, getScaleType("ionian"));
    const caged = scalePatterns(standardTuning(6), pcs, "caged", { parentMajorRoot: 0 });
    expect(caged).toHaveLength(5);
    const e = caged.find((p) => p.minFret === 7)!;
    expect(shape(e, 6)).toBe("7 8 10 | 7 8 10 | 7 9 10 | 7 9 10 | 8 10 | 7 8 10");
  });
  it("every note of every pattern belongs to the scale, for 6/7/8 strings and drop tunings", () => {
    for (const tun of TUNINGS) {
      for (const [id, system] of [["dorian", "3nps"], ["harmonicMinor", "3nps"], ["minorPentatonic", "boxes"], ["aeolian", "caged"], ["blues", "windows"], ["diminishedHW", "windows"], ["wholeTone", "windows"]] as const) {
        const s = getScaleType(id);
        const pcs = scalePitchClasses(9, s);
        const pats = scalePatterns(tun, pcs, system, { parentMajorRoot: mod(9 + 3, 12) });
        expect(pats.length, `${id} ${system} ${tun.id}`).toBeGreaterThan(0);
        for (const p of pats) {
          for (const n of p.notes) expect(pcs).toContain(mod(pitchAt(tun, n), 12));
          if (system === "3nps" || system === "boxes") expect(new Set(p.notes.map((n) => n.string)).size).toBe(tun.strings.length);
          expect(p.maxFret - p.minFret).toBeLessThanOrEqual(system === "3nps" ? 7 : system === "windows" ? 4 : 6) // drop tunings stretch the lowest string a little;
        }
      }
    }
  });
});
