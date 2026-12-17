import { pitchAt, type Position } from "../core/fretboard";
import { harmonize, spellScale } from "../core/harmony";
import { scalePatterns } from "../core/patterns";
import { mod } from "../core/pitch";
import { formatDegree, getFamily, getScaleType, SCALE_FAMILIES } from "../core/scales";
import { generateVoicings } from "../core/voicings";
import { chordDiagram, voicingText } from "../ui/components/ChordDiagram";
import { boardOptionsFromSettings, Fretboard, type FretMark } from "../ui/components/Fretboard";
import { h } from "../ui/dom";
import type { IconName } from "../ui/icons";
import type { Text } from "../core/scales";
import type { TheoryContext } from "./TheoryPages";

/**
 * Concept pages: text from src/content/theory/<id>.<lang>.md, plus a figure
 * generated from the core logic for the active tuning.
 */
export interface Concept {
  id: string;
  icon: IconName;
  lead: Text;
}

export const CONCEPTS: readonly Concept[] = [
  {
    id: "intervals",
    icon: "fretboard",
    lead: {
      en: "Interval shapes on the neck, and why the B string is different.",
      de: "Intervall-Griffbilder auf dem Hals – und warum die H-Saite anders ist.",
    },
  },
  { id: "modes", icon: "scales", lead: { en: "One scale, seven starting points.", de: "Eine Tonleiter, sieben Startpunkte." } },
  {
    id: "parent-scales",
    icon: "theory",
    lead: { en: "The five 7-note families every mode comes from.", de: "Die fünf 7-Ton-Familien, aus denen alle Modi stammen." },
  },
  {
    id: "chords-from-scales",
    icon: "chords",
    lead: { en: "Stack thirds and every scale gives you its chords.", de: "Terzen schichten – und jede Tonleiter liefert ihre Akkorde." },
  },
  {
    id: "reading-diagrams",
    icon: "chords",
    lead: { en: "Chord diagrams and Roman numerals in two minutes.", de: "Akkorddiagramme und römische Ziffern in zwei Minuten." },
  },
  { id: "caged-3nps", icon: "fretboard", lead: { en: "Two ways to organise scales on the neck.", de: "Zwei Arten, Tonleitern auf dem Hals zu ordnen." } },
];

const INTERVAL_SHORT = ["R", "m2", "M2", "m3", "M3", "P4", "TT", "P5", "m6", "M6", "m7", "M7"];

function board(ctx: TheoryContext, frets: { min: number; max: number }, marks: FretMark[]): HTMLElement {
  const b = new Fretboard(
    boardOptionsFromSettings(ctx.settings, ctx.tuning, ctx.t, { frets, stringLabel: (i) => ctx.names.pc((ctx.tuning.strings[i] ?? 0) % 12) }),
  );
  b.setMarks(marks);
  return b.el;
}

function table(head: string[], rows: (string | HTMLElement)[][]): HTMLElement {
  return h(
    "table",
    { class: "stats-table concept-table" },
    h("thead", null, h("tr", null, ...head.map((x) => h("th", null, x)))),
    h("tbody", null, ...rows.map((r) => h("tr", null, ...r.map((c) => h("td", null, c))))),
  );
}

export function conceptFigure(id: string, ctx: TheoryContext): HTMLElement | null {
  const lang = ctx.lang;
  const fig = (...children: HTMLElement[]) => h("figure", { class: "concept-figure" }, ...children);
  switch (id) {
    case "intervals": {
      // root on the lowest string at fret 5; every interval within reach on the next strings
      const root: Position = { string: 0, fret: 5 };
      const rootMidi = pitchAt(ctx.tuning, root);
      const marks: FretMark[] = [];
      for (let s = 0; s < Math.min(4, ctx.tuning.strings.length); s++) {
        for (let f = 2; f <= 9; f++) {
          const d = pitchAt(ctx.tuning, { string: s, fret: f }) - rootMidi;
          if (d < 0 || d > 12) continue;
          marks.push({ pos: { string: s, fret: f }, kind: d === 0 || d === 12 ? "root" : "note", label: d === 12 ? "8va" : INTERVAL_SHORT[d] });
        }
      }
      return fig(board(ctx, { min: 0, max: 10 }, marks));
    }
    case "modes": {
      const major = getScaleType("ionian");
      const notes = spellScale(0, major).notes;
      const fam = getFamily("major");
      return fig(
        table(
          [lang === "de" ? "Modus" : "Mode", lang === "de" ? "Töne (alle aus C-Dur)" : "Notes (all from C major)", lang === "de" ? "Formel" : "Formula"],
          fam.scales.map((sid, k) => {
            const s = getScaleType(sid);
            return [s.name[lang], notes.map((_, i) => ctx.names.spelled(notes[(i + k) % 7]!)).join(" "), s.degrees.map(formatDegree).join(" ")];
          }),
        ),
      );
    }
    case "parent-scales": {
      return fig(
        table(
          [lang === "de" ? "Familie" : "Family", lang === "de" ? "Mutter-Tonleiter auf C" : "Parent scale on C", lang === "de" ? "Formel" : "Formula"],
          SCALE_FAMILIES.filter((f) => !["pentatonic", "blues", "symmetric"].includes(f.id)).map((f) => {
            const s = getScaleType(f.scales[0]!);
            return [
              f.name[lang],
              spellScale(0, s)
                .notes.map((n) => ctx.names.spelled(n))
                .join(" "),
              s.degrees.map(formatDegree).join(" "),
            ];
          }),
        ),
      );
    }
    case "chords-from-scales": {
      const s = getScaleType("ionian");
      const notes = spellScale(0, s).notes;
      const hm = harmonize(notes, s)!;
      return fig(
        table(
          [
            lang === "de" ? "Stufe" : "Degree",
            lang === "de" ? "Dreiklang" : "Triad",
            lang === "de" ? "Septakkord" : "Seventh chord",
            lang === "de" ? "Töne" : "Notes",
          ],
          hm.sevenths.map((c, i) => {
            const tri = hm.triads[i]!;
            return [
              `${tri.roman} / ${c.roman}`,
              `${ctx.names.spelled(tri.root)}${tri.type.symbol}`,
              `${ctx.names.spelled(c.root)}${c.type.symbol}`,
              c.notes.map((n) => ctx.names.spelled(n)).join(" "),
            ];
          }),
        ),
      );
    }
    case "reading-diagrams": {
      const pcs = [0, 4, 7];
      const vs = generateVoicings(ctx.tuning, pcs, { limit: 12 });
      const pick = [vs.find((v) => v.frets.some((f) => f === 0)), vs.find((v) => v.barre)].filter((v): v is NonNullable<typeof v> => !!v);
      return fig(
        h(
          "div",
          { class: "row wrap concept-diagrams" },
          ...pick.map((v) =>
            h(
              "div",
              { class: "chord-card" },
              h("span", { class: "chord-name" }, "C"),
              chordDiagram({ tuning: ctx.tuning, voicing: v, rootPc: 0, label: `C: ${voicingText(v)}` }),
              h("span", { class: "muted small" }, voicingText(v)),
            ),
          ),
        ),
      );
    }
    case "caged-3nps": {
      const s = getScaleType("ionian");
      const pcs = spellScale(7, s).notes.map((_, i) => mod(7 + s.semitones[i]!, 12));
      const three = scalePatterns(ctx.tuning, pcs, "3nps")[1];
      const caged = scalePatterns(ctx.tuning, pcs, "caged", { parentMajorRoot: 7 })[2];
      const toMarks = (p: typeof three): FretMark[] =>
        (p?.notes ?? []).map((n) => ({
          pos: { string: n.string, fret: n.fret },
          kind: n.degree === 0 ? "root" : "note",
          label: formatDegree(s.degrees[n.degree]!),
        }));
      return fig(
        h("p", { class: "muted small" }, lang === "de" ? "G-Dur, 3 Töne pro Saite:" : "G major, 3 notes per string:"),
        board(ctx, { min: 0, max: 15 }, toMarks(three)),
        h("p", { class: "muted small" }, lang === "de" ? "G-Dur, eine CAGED-Lage:" : "G major, one CAGED position:"),
        board(ctx, { min: 0, max: 15 }, toMarks(caged)),
      );
    }
    default:
      return null;
  }
}
