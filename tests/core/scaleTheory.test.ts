import { describe, expect, it } from "vitest";
import { chordPitchClasses } from "../../src/core/chords";
import { chordsFromNotes, harmonize, spellScale } from "../../src/core/harmony";
import { formatSpelled } from "../../src/core/notation";
import { mod, spelledPitchClass } from "../../src/core/pitch";
import { getFamily, getScaleType, parentRoot, SCALE_FAMILIES, SCALE_TYPES, stepPattern } from "../../src/core/scales";
import { dropLowest, standardTuning } from "../../src/core/tuning";
import { generateVoicings } from "../../src/core/voicings";

const EN = { system: "en" as const, accidentals: "mixed" as const };
const names = (root: number, id: string, prefer: "auto" | "sharp" | "flat" = "auto") =>
  spellScale(root, getScaleType(id), prefer)
    .notes.map((n) => formatSpelled(n, EN))
    .join(" ");

describe("scale families", () => {
  it("every mode is a rotation of its parent", () => {
    for (const fam of SCALE_FAMILIES) {
      if (fam.id === "blues" || fam.id === "symmetric") continue;
      const parent = getScaleType(fam.scales[0]!).semitones;
      fam.scales.forEach((id, k) => {
        const rotated = parent.map((_, i) => mod(parent[(i + k) % parent.length]! - parent[k]!, 12));
        expect(getScaleType(id).semitones).toEqual(rotated);
      });
    }
  });
  it("known formulas", () => {
    const f = (id: string) => getScaleType(id).semitones;
    expect(f("dorian")).toEqual([0, 2, 3, 5, 7, 9, 10]);
    expect(f("phrygianDominant")).toEqual([0, 1, 4, 5, 7, 8, 10]);
    expect(f("lydianDominant")).toEqual([0, 2, 4, 6, 7, 9, 10]);
    expect(f("altered")).toEqual([0, 1, 3, 4, 6, 8, 10]);
    expect(f("hungarianMinor")).toEqual([0, 2, 3, 6, 7, 8, 11]);
    expect(f("dorianSharp4")).toEqual([0, 2, 3, 6, 7, 9, 10]);
    expect(f("harmonicMajor")).toEqual([0, 2, 4, 5, 7, 8, 11]);
    expect(f("lydianFlat3")).toEqual([0, 2, 3, 6, 7, 9, 11]);
    expect(f("minorPentatonic")).toEqual([0, 3, 5, 7, 10]);
    expect(f("major")).toEqual(f("ionian")); // old id still works
  });
  it("degree labels and step patterns", () => {
    expect(getScaleType("ultralocrian").degrees).toEqual(["1", "b2", "b3", "b4", "b5", "b6", "bb7"]);
    expect(getScaleType("lydianSharp2").degrees).toEqual(["1", "#2", "3", "#4", "5", "6", "7"]);
    expect(stepPattern(getScaleType("harmonicMinor")).join(" ")).toBe("W H W W H W+H H");
  });
  it("characteristic notes", () => {
    expect(getScaleType("dorian").characteristic).toEqual(["6"]);
    expect(getScaleType("phrygianDominant").characteristic).toEqual(["3"]);
    expect(getScaleType("lydianDominant").characteristic).toEqual(["#4"]);
    expect(getScaleType("hungarianMinor").characteristic).toEqual(["#4"]);
    for (const s of SCALE_TYPES) expect(s.characteristic.length, s.id).toBeGreaterThan(0);
  });
  it("relative root", () => {
    // E Phrygian has the notes of C major; A Phrygian dominant those of D harmonic minor
    expect(parentRoot(4, getScaleType("phrygian"))).toBe(0);
    expect(parentRoot(9, getScaleType("phrygianDominant"))).toBe(2);
    expect(getFamily("harmonicMinor").scales).toHaveLength(7);
  });
});

describe("spelling", () => {
  it("examples", () => {
    expect(names(0, "harmonicMinor")).toBe("C D E♭ F G A♭ B");
    expect(names(0, "altered")).toBe("C D♭ E♭ F♭ G♭ A♭ B♭");
    expect(names(1, "ionian")).toBe("D♭ E♭ F G♭ A♭ B♭ C"); // not C♯ major (7 sharps)
    expect(names(6, "ionian")).toBe("F♯ G♯ A♯ B C♯ D♯ E♯"); // tie: usual name
    expect(names(6, "ionian", "flat")).toBe("G♭ A♭ B♭ C♭ D♭ E♭ F");
    expect(names(4, "phrygianDominant")).toBe("E F G♯ A B C D");
    expect(names(9, "minorPentatonic")).toBe("A C D E G");
    expect(names(0, "diminishedHW")).toBe("C D♭ E♭ E F♯ G A B♭");
  });
  it("every 7-note scale uses each letter once and matches its formula, in all keys", () => {
    for (const s of SCALE_TYPES) {
      for (let root = 0; root < 12; root++) {
        const { notes } = spellScale(root, s);
        notes.forEach((n, i) => expect(spelledPitchClass(n)).toBe(mod(root + s.semitones[i]!, 12)));
        if (s.semitones.length === 7) expect(new Set(notes.map((n) => n.letter)).size, `${s.id} on ${root}`).toBe(7);
        for (const n of notes) expect(Math.abs(n.accidental)).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe("harmonization", () => {
  const romans = (id: string, which: "triads" | "sevenths", root = 0) => harmonize(spellScale(root, getScaleType(id)).notes, getScaleType(id))![which].map((c) => c.roman);
  it("major", () => {
    expect(romans("ionian", "triads")).toEqual(["I", "ii", "iii", "IV", "V", "vi", "vii°"]);
    expect(romans("ionian", "sevenths")).toEqual(["Imaj7", "ii7", "iii7", "IVmaj7", "V7", "vi7", "viiø7"]);
    expect(romans("dorian", "sevenths")).toEqual(["i7", "ii7", "♭IIImaj7", "IV7", "v7", "viø7", "♭VIImaj7"]);
  });
  it("harmonic minor, melodic minor, harmonic major", () => {
    expect(romans("harmonicMinor", "sevenths")).toEqual(["i(maj7)", "iiø7", "♭III+maj7", "iv7", "V7", "♭VImaj7", "vii°7"]);
    expect(romans("melodicMinor", "sevenths")).toEqual(["i(maj7)", "ii7", "♭III+maj7", "IV7", "V7", "viø7", "viiø7"]);
    expect(romans("harmonicMajor", "sevenths")).toEqual(["Imaj7", "iiø7", "iii7", "iv(maj7)", "V7", "♭VI+maj7", "vii°7"]);
    expect(romans("phrygianDominant", "triads")).toEqual(["I", "♭II", "iii°", "iv", "v°", "♭VI+", "♭vii"]);
  });
  it("every 7-note scale harmonizes in every key", () => {
    for (const s of SCALE_TYPES.filter((x) => x.semitones.length === 7)) {
      for (let root = 0; root < 12; root++) {
        const h = harmonize(spellScale(root, s).notes, s)!;
        for (const c of [...h.triads, ...h.sevenths]) expect(chordPitchClasses(spelledPitchClass(c.root), c.type)).toEqual(c.pcs);
      }
    }
  });
  it("chords from the notes of a pentatonic", () => {
    const s = getScaleType("minorPentatonic");
    const chords = chordsFromNotes(spellScale(9, s).notes, s);
    const onRoot = chords.filter((c) => c.index === 0).map((c) => c.type.id);
    expect(onRoot[0]).toBe("m7"); // A C E G
    for (const c of chords) for (const p of c.pcs) expect(spellScale(9, s).notes.map(spelledPitchClass)).toContain(p);
  });
});

describe("voicings", () => {
  const key = (frets: (number | null)[]) => frets.map((f) => (f === null ? "x" : f)).join(",");
  it("finds the classic shapes", () => {
    const six = standardTuning(6);
    const c = generateVoicings(six, [0, 4, 7]).map((v) => key(v.frets));
    expect(c).toContain("x,3,2,0,1,0");
    expect(c).toContain("x,3,5,5,5,3");
    expect(c).toContain("8,10,10,9,8,8");
    expect(generateVoicings(six, [9, 0, 4]).map((v) => key(v.frets))).toContain("x,0,2,2,1,0");
  });
  it("every shape is playable and has exactly the chord's notes, for 6/7/8 strings and drop tunings", () => {
    const tunings = [standardTuning(6), standardTuning(7), standardTuning(8), dropLowest(standardTuning(6)), dropLowest(standardTuning(8))];
    const s = getScaleType("harmonicMinor");
    const h = harmonize(spellScale(4, s).notes, s)!;
    for (const tun of tunings) {
      for (const chord of [...h.triads, ...h.sevenths]) {
        const vs = generateVoicings(tun, chord.pcs);
        expect(vs.length, `${chord.roman} on ${tun.id}`).toBeGreaterThan(0);
        for (const v of vs) {
          const pcs = new Set(v.midis.map((m) => mod(m, 12)));
          for (const p of pcs) expect(chord.pcs).toContain(p);
          const fifth = mod(chord.pcs[0]! + 7, 12);
          for (const p of chord.pcs) if (p !== fifth || chord.pcs.length < 4) expect(pcs.has(p)).toBe(true);
          expect(mod(v.midis[0]!, 12)).toBe(chord.pcs[0]);
          expect(v.maxFret - v.minFret).toBeLessThanOrEqual(3);
          expect(v.fingers).toBeLessThanOrEqual(4);
        }
      }
    }
  });
});
