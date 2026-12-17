import { mod, type PitchClass } from "../../core/pitch";
import type { Tuning } from "../../core/tuning";
import type { Voicing } from "../../core/voicings";
import { s } from "../dom";

/**
 * Vertical chord diagram (strings left = lowest → right = highest, nut on
 * top), the way chord charts are printed. Works for 6, 7 and 8 strings.
 * Root notes are squares (like the root marks on the fretboard).
 */
export interface ChordDiagramOptions {
  tuning: Tuning;
  voicing: Voicing;
  rootPc: PitchClass;
  /** accessible description, e.g. "Em7: x 7 9 7 8 7" */
  label: string;
  /** rows shown (frets), default 4 */
  rows?: number;
}

export function chordDiagram(o: ChordDiagramOptions): SVGSVGElement {
  const n = o.tuning.strings.length;
  const rows = Math.max(4, o.rows ?? 4, o.voicing.maxFret - o.voicing.minFret + 1);
  const gap = n > 6 ? 15 : 18;
  const rowH = 22;
  const left = 22;
  const top = 26;
  const width = left + gap * (n - 1) + 16;
  const height = top + rowH * rows + 10;
  // first fret row: open-position shapes start at the nut
  const base = o.voicing.maxFret <= rows ? 1 : o.voicing.minFret;
  const x = (str: number) => left + str * gap;
  const y = (fret: number) => top + (fret - base + 0.5) * rowH;

  const svg = s("svg", { class: "chord-diagram", viewBox: `0 0 ${width} ${height}`, width, height, role: "img", "aria-label": o.label });
  // frets and nut
  for (let r = 0; r <= rows; r++) {
    svg.append(s("line", { x1: x(0), x2: x(n - 1), y1: top + r * rowH, y2: top + r * rowH, class: r === 0 && base === 1 ? "cd-nut" : "cd-fret" }));
  }
  for (let i = 0; i < n; i++) svg.append(s("line", { x1: x(i), x2: x(i), y1: top, y2: top + rows * rowH, class: "cd-string" }));
  if (base > 1) svg.append(s("text", { x: 4, y: top + rowH * 0.5 + 4, class: "cd-base" }, `${base}`));

  // barre
  const b = o.voicing.barre;
  if (b && b.to > b.from) {
    svg.append(s("rect", { x: x(b.from) - 6, y: y(b.fret) - 6, width: x(b.to) - x(b.from) + 12, height: 12, rx: 6, class: "cd-barre" }));
  }

  o.voicing.frets.forEach((f, str) => {
    if (f === null) {
      svg.append(s("text", { x: x(str), y: top - 9, class: "cd-mute", "text-anchor": "middle" }, "×"));
      return;
    }
    const isRoot = mod(o.tuning.strings[str]! + f, 12) === mod(o.rootPc, 12);
    if (f === 0) {
      svg.append(s("circle", { cx: x(str), cy: top - 13, r: 4.5, class: ["cd-open", isRoot && "root"].filter(Boolean).join(" ") }));
      return;
    }
    if (isRoot) svg.append(s("rect", { x: x(str) - 6.5, y: y(f) - 6.5, width: 13, height: 13, rx: 3, class: "cd-dot root" }));
    else svg.append(s("circle", { cx: x(str), cy: y(f), r: 6.5, class: "cd-dot" }));
  });
  return svg;
}

/** "x 3 2 0 1 0" */
export function voicingText(v: Voicing): string {
  return v.frets.map((f) => (f === null ? "x" : String(f))).join(" ");
}
