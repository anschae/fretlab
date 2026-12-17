import { chordPitchClasses, getChordType } from "../core/chords";
import { MAX_FRET, pitchAt, positionsOfPitchClass, type Position } from "../core/fretboard";
import { chordsFromNotes, harmonize, spellScale, type DiatonicChord } from "../core/harmony";
import { patternSystemsFor, scalePatterns, type Pattern, type PatternSystem } from "../core/patterns";
import { mod, spelledPitchClass, type Midi, type PitchClass, type SpelledNote } from "../core/pitch";
import {
  formatDegree,
  getFamily,
  getScaleType,
  neighbourModes,
  parentOf,
  parentRoot,
  SCALE_FAMILIES,
  SCALE_TYPES,
  stepPattern,
  findScaleType,
  type ScaleType,
} from "../core/scales";
import { generateVoicings, type Voicing } from "../core/voicings";
import type { ToolContext } from "../exercises/types";
import type { NoteFilter } from "../exercises/shared/noteFilter";
import { chordDiagram, voicingText } from "../ui/components/ChordDiagram";
import { checkbox, field, segmented, select } from "../ui/components/controls";
import { boardOptionsFromSettings, Fretboard, type FretMark, type MarkKind } from "../ui/components/Fretboard";
import { clear, h } from "../ui/dom";
import { icon } from "../ui/icons";
import { contentSource, contentTitle, renderMarkdown } from "./content";
import { conceptFigure, CONCEPTS } from "./concepts";
import { PROGRESSIONS } from "./progressions";

export interface TheoryContext extends ToolContext {
  lang: "en" | "de";
  /** Opens a fretboard exercise restricted to these notes. */
  practice(exerciseId: string, filter: NoteFilter): void;
}

export interface TheoryState {
  root: PitchClass;
  spelling: "auto" | "sharp" | "flat";
  labels: "names" | "degrees" | "intervals" | "none";
  system: PatternSystem | null;
  /** -1 = whole neck */
  position: number;
  chordSize: 3 | 4;
  drone: boolean;
  compareId: string | null;
  showDiff: boolean;
}

export const THEORY_DEFAULTS: TheoryState = {
  root: 4,
  spelling: "auto",
  labels: "degrees",
  system: null,
  position: -1,
  chordSize: 4,
  drone: true,
  compareId: null,
  showDiff: false,
};

const INTERVAL_NAME: Record<string, string> = {
  "1": "R",
  b2: "m2",
  "2": "M2",
  "#2": "A2",
  bb3: "d3",
  b3: "m3",
  "3": "M3",
  b4: "d4",
  "4": "P4",
  "#4": "A4",
  b5: "d5",
  "5": "P5",
  "#5": "A5",
  b6: "m6",
  "6": "M6",
  "#6": "A6",
  bb7: "d7",
  b7: "m7",
  "7": "M7",
};

export const href = (path: string): string => `#/theory${path ? `/${path}` : ""}`;

function scaleName(s: ScaleType, lang: "en" | "de"): string {
  return s.name[lang];
}

// ====================================================================== overview

export function renderOverview(container: HTMLElement, ctx: TheoryContext): () => void {
  const t = ctx.t;
  const lang = ctx.lang;
  const listBox = h("div", { class: "module-groups theory-families" });
  const empty = h("p", { class: "muted", hidden: true });
  const search = h("input", {
    type: "search",
    class: "theory-search",
    placeholder: t("th.searchPlaceholder"),
    "aria-label": t("th.search"),
  }) as HTMLInputElement;

  const norm = (x: string) =>
    x
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/♭/g, "b")
      .replace(/♯/g, "#");

  const render = () => {
    const q = norm(search.value.trim());
    clear(listBox);
    let count = 0;
    for (const fam of SCALE_FAMILIES) {
      const scales = fam.scales.map(getScaleType).filter((s) => {
        if (!q) return true;
        const hay = norm([s.name.en, s.name.de, ...s.aka, s.character.en, s.character.de, s.degrees.join(" "), fam.name.en, fam.name.de].join(" "));
        return q.split(/\s+/).every((w) => hay.includes(w));
      });
      if (!scales.length) continue;
      count += scales.length;
      listBox.append(
        h(
          "section",
          { class: "module-group" },
          h("h2", null, icon("scales", 18), fam.name[lang]),
          h("p", { class: "muted small family-lead" }, fam.description[lang]),
          h(
            "ul",
            { class: "module-list" },
            ...scales.map((s) =>
              h(
                "li",
                null,
                h(
                  "a",
                  { class: "module-row scale-row", href: href(`scale/${s.id}`) },
                  h(
                    "span",
                    { class: "mode-num", "aria-hidden": "true" },
                    fam.scales.length > 1 && s.family !== "blues" && s.family !== "symmetric" ? String(s.mode) : "·",
                  ),
                  h("span", { class: "module-text" }, h("strong", null, scaleName(s, lang)), h("span", { class: "muted" }, s.character[lang])),
                  h("span", { class: "degrees small" }, s.degrees.map(formatDegree).join(" ")),
                ),
              ),
            ),
          ),
        ),
      );
    }
    empty.hidden = count > 0;
    empty.textContent = t("th.noResults", { q: search.value });
  };
  search.addEventListener("input", render);

  const page = h(
    "div",
    { class: "page theory-page" },
    h("div", { class: "page-head" }, h("h1", null, t("th.title")), h("p", { class: "lead" }, t("th.lead"))),
    h(
      "section",
      { class: "module-group concept-group" },
      h("h2", null, icon("theory", 18), t("th.concepts")),
      h(
        "ul",
        { class: "module-list concept-list" },
        ...CONCEPTS.map((c) =>
          h(
            "li",
            null,
            h(
              "a",
              { class: "module-row", href: href(`concept/${c.id}`) },
              h("span", { class: "module-icon" }, icon(c.icon)),
              h("span", { class: "module-text" }, h("strong", null, contentTitle(c.id, lang) ?? c.id), h("span", { class: "muted" }, c.lead[lang])),
            ),
          ),
        ),
      ),
    ),
    h("div", { class: "theory-search-row" }, search),
    empty,
    listBox,
  );
  render();
  container.append(page);
  return () => page.remove();
}

// ====================================================================== concept page

export function renderConcept(container: HTMLElement, ctx: TheoryContext, id: string): () => void {
  const c = CONCEPTS.find((x) => x.id === id);
  const src = contentSource(id, ctx.lang);
  if (!c || !src) {
    location.hash = href("");
    return () => undefined;
  }
  const prose = renderMarkdown(src);
  const page = h(
    "div",
    { class: "page theory-page concept-page" },
    h("a", { class: "back-link", href: href("") }, "← ", ctx.t("th.back")),
    h("h1", null, contentTitle(id, ctx.lang) ?? id),
    prose,
  );
  // the figure goes after the introduction, before the first section
  const fig = conceptFigure(id, ctx);
  if (fig) prose.insertBefore(fig, prose.querySelector("h3"));
  container.append(page);
  return () => page.remove();
}

// ====================================================================== scale page

export function renderScalePage(container: HTMLElement, ctx: TheoryContext, id: string): () => void {
  const type = findScaleType(id);
  if (!type) {
    location.hash = href("");
    return () => undefined;
  }
  const page = new ScalePage(container, ctx, type);
  return page.destroy;
}

class ScalePage {
  private s: TheoryState;
  private readonly root = h("div", { class: "page theory-page scale-page" });
  private readonly head = h("header", { class: "scale-head" });
  private readonly facts = h("section", { class: "panel-section scale-facts" });
  private readonly boardSection = h("section", { class: "panel-section scale-board" });
  private readonly boardControls = h("div", { class: "board-controls" });
  private readonly legend = h("p", { class: "muted small legend" });
  private readonly chordsSection = h("section", { class: "panel-section scale-chords" });
  private readonly explain = h("section", { class: "panel-section scale-explain" });
  private readonly related = h("section", { class: "panel-section scale-related" });
  private readonly board: Fretboard;
  private notes: SpelledNote[] = [];
  private alternative: SpelledNote | null = null;
  private pcs: PitchClass[] = [];
  private selectedChord: DiatonicChord | null = null;
  private voicingIndex = new Map<string, number>();
  private voicingCache = new Map<string, Voicing[]>();
  private timers = new Set<ReturnType<typeof setTimeout>>();

  constructor(
    container: HTMLElement,
    private readonly ctx: TheoryContext,
    private readonly type: ScaleType,
  ) {
    this.s = { ...THEORY_DEFAULTS, ...ctx.load(THEORY_DEFAULTS) };
    const systems = this.systems();
    if (!this.s.system || !systems.includes(this.s.system)) this.s.system = systems[0] ?? null;
    if (!this.s.compareId || !findScaleType(this.s.compareId) || this.s.compareId === type.id) this.s.compareId = type.compareWith ?? null;
    this.board = new Fretboard(this.boardOptions());
    this.boardSection.append(
      h("h2", null, ctx.t("th.fretboard")),
      this.boardControls,
      h("p", { class: "rotate-hint muted" }, ctx.t("fretboard.rotate")),
      this.board.el,
      this.legend,
    );
    this.root.append(
      h("a", { class: "back-link", href: href("") }, "← ", ctx.t("th.back")),
      this.head,
      this.facts,
      this.boardSection,
      this.chordsSection,
      this.explain,
      this.related,
    );
    container.append(this.root);
    this.spell();
    this.renderAll();
    requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  }

  destroy = (): void => {
    for (const id of this.timers) clearTimeout(id);
    this.ctx.audio.stop();
    this.root.remove();
  };

  // ---------------------------------------------------------------- state

  private systems(): PatternSystem[] {
    return patternSystemsFor(this.type.semitones.length, this.type.family === "major" || this.type.family === "pentatonic");
  }

  private update(patch: Partial<TheoryState>, parts: ("head" | "facts" | "board" | "chords" | "related")[]): void {
    this.s = { ...this.s, ...patch };
    this.ctx.save(this.s);
    if ("root" in patch || "spelling" in patch) this.spell();
    if (parts.includes("head")) this.renderHead();
    if (parts.includes("facts")) this.renderFacts();
    if (parts.includes("board")) this.renderBoard();
    if (parts.includes("chords")) this.renderChords();
    if (parts.includes("related")) this.renderRelated();
  }

  private spell(): void {
    const sp = spellScale(this.s.root, this.type, this.s.spelling);
    this.notes = sp.notes;
    this.alternative = sp.alternative?.root ?? null;
    this.pcs = this.notes.map(spelledPitchClass);
    this.selectedChord = null;
    this.voicingIndex.clear();
  }

  private get nameWithRoot(): string {
    return `${this.ctx.names.spelled(this.notes[0]!)} ${scaleName(this.type, this.ctx.lang)}`;
  }

  // ---------------------------------------------------------------- audio

  private after(sec: number, fn: () => void): void {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, sec * 1000);
    this.timers.add(id);
  }

  /** Root MIDI in the lowest octave that the guitar can play. */
  private rootMidi(): Midi {
    const low = this.ctx.tuning.strings[0]!;
    return low + mod(this.s.root - low, 12);
  }

  private scaleMidis(): Midi[] {
    const p = this.currentPattern();
    if (p) return [...new Set(p.notes.map((n) => n.midi))].sort((a, b) => a - b);
    const r = this.rootMidi() + (this.rootMidi() < 40 ? 12 : 0);
    return [...this.type.semitones.map((x) => r + x), r + 12];
  }

  private async playScale(delay = 0): Promise<number> {
    if (!(await this.ctx.unlockAudio())) return 0;
    const up = this.scaleMidis();
    const seq = [...up, ...up.slice(0, -1).reverse()];
    const gap = 0.26;
    if (this.s.drone) {
      const d = this.rootMidi();
      this.ctx.audio.playNote(d < 36 ? d + 12 : d, delay, seq.length * gap + 0.8);
    }
    seq.forEach((m, i) => this.ctx.audio.playNote(m, delay + 0.05 + i * gap, gap * 1.6));
    return seq.length * gap + 0.3;
  }

  private chordMidis(rootPc: PitchClass, pcs: readonly PitchClass[]): Midi[] {
    const base = 48 + mod(rootPc - 48, 12);
    const rel = pcs.map((p) => mod(p - rootPc, 12));
    return [base - 12, ...rel.map((r) => base + r)];
  }

  private async playChord(c: DiatonicChord, v?: Voicing): Promise<void> {
    if (!(await this.ctx.unlockAudio())) return;
    this.ctx.audio.stop();
    this.ctx.audio.playChord(v ? v.midis : this.chordMidis(spelledPitchClass(c.root), c.pcs), 0, 2.2, 0.03);
  }

  // ---------------------------------------------------------------- render

  private renderAll(): void {
    this.renderHead();
    this.renderFacts();
    this.renderBoard();
    this.renderChords();
    this.renderExplanation();
    this.renderRelated();
  }

  private renderHead(): void {
    const { ctx, type } = this;
    const t = ctx.t;
    const lang = ctx.lang;
    clear(this.head);
    const fam = getFamily(type.family);
    const parentScale = getScaleType(fam.scales[0]!);
    const familyLine = type.family === "blues" || type.family === "symmetric" ? fam.name[lang] : t("th.mode", { n: type.mode, family: scaleName(parentScale, lang) });
    const rootButtons = h(
      "div",
      { class: "root-picker", role: "radiogroup", "aria-label": t("th.root") },
      ...Array.from({ length: 12 }, (_, pc) =>
        h(
          "button",
          {
            type: "button",
            role: "radio",
            "aria-checked": String(pc === this.s.root),
            class: ["btn", "small", "root-choice", pc === this.s.root && "primary"],
            onClick: () => this.update({ root: pc, spelling: "auto" }, ["head", "facts", "board", "chords", "related"]),
          },
          ctx.names.button(pc),
        ),
      ),
    );
    const scaleSelect = h("select", { "aria-label": t("th.scale"), class: "scale-select" }) as HTMLSelectElement;
    for (const f of SCALE_FAMILIES) {
      const group = h("optgroup", { label: f.name[lang] });
      for (const id of f.scales) group.append(h("option", { value: id, selected: id === type.id }, scaleName(getScaleType(id), lang)));
      scaleSelect.append(group);
    }
    scaleSelect.addEventListener("change", () => (location.hash = href(`scale/${scaleSelect.value}`)));

    this.head.append(
      h("p", { class: "muted small eyebrow" }, familyLine),
      h("h1", null, this.nameWithRoot),
      h(
        "p",
        { class: "lead" },
        type.character[lang],
        type.aka.length ? h("span", { class: "muted" }, ` — ${t("th.aka", { names: type.aka.join(", ") })}`) : null,
      ),
      h(
        "div",
        { class: "scale-pickers" },
        field(t("th.root"), rootButtons),
        h(
          "div",
          { class: "row wrap" },
          field(t("th.scale"), scaleSelect),
          this.alternative
            ? h(
                "button",
                {
                  type: "button",
                  class: "btn small ghost spell-toggle",
                  onClick: () =>
                    this.update({ spelling: this.alternative!.accidental > 0 ? "sharp" : "flat" }, ["head", "facts", "board", "chords", "related"]),
                },
                t("th.spellAs", { name: `${ctx.names.spelled(this.alternative)} ${scaleName(type, lang)}` }),
              )
            : null,
        ),
      ),
    );
  }

  private renderFacts(): void {
    const { ctx, type } = this;
    const t = ctx.t;
    clear(this.facts);
    const char = new Set(type.characteristic);
    const row = (label: string, ...cells: HTMLElement[]) =>
      h("div", { class: "fact-row" }, h("span", { class: "fact-label" }, label), h("div", { class: "fact-cells" }, ...cells));
    const noteCells = this.notes.map((n, i) =>
      h("span", { class: ["fact-cell", i === 0 && "is-root", char.has(type.degrees[i]!) && "is-char"] }, ctx.names.spelled(n)),
    );
    const degreeCells = type.degrees.map((d, i) => h("span", { class: ["fact-cell", i === 0 && "is-root", char.has(d) && "is-char"] }, formatDegree(d)));
    const stepCells = stepPattern(type).map((x) => h("span", { class: "fact-cell step" }, x));
    this.facts.append(
      row(t("th.notes"), ...noteCells),
      row(t("th.formula"), ...degreeCells),
      row(t("th.steps"), ...stepCells),
      h("p", { class: "muted small" }, t("th.stepsHint")),
    );
    const lines: (HTMLElement | null)[] = [];
    if (type.characteristic.length) {
      lines.push(
        h(
          "p",
          null,
          h("strong", null, `${t("th.characteristic")}: `),
          type.characteristic.map((d) => `${formatDegree(d)} (${ctx.names.spelled(this.notes[type.degrees.indexOf(d)]!)})`).join(", "),
        ),
      );
    }
    const cmp = type.compareWith ? findScaleType(type.compareWith) : undefined;
    if (cmp && cmp.semitones.length === type.semitones.length) {
      const changes = type.degrees
        .map((d, i) => (type.semitones[i] !== cmp.semitones[i] ? t("th.change", { a: formatDegree(d), b: formatDegree(cmp.degrees[i]!) }) : null))
        .filter(Boolean);
      if (changes.length) {
        lines.push(h("p", null, t("th.vs", { name: scaleName(cmp, ctx.lang), changes: changes.join(", ") })));
      }
    }
    const parent = parentOf(type);
    if (parent && type.mode > 1) {
      const pr = spellScale(parentRoot(this.s.root, type), parent.parent).root;
      lines.push(h("p", null, t("th.parentLine", { parent: `${ctx.names.spelled(pr)} ${scaleName(parent.parent, ctx.lang)}`, n: type.mode })));
    }
    this.facts.append(...lines.filter((x): x is HTMLElement => !!x));
  }

  private boardOptions() {
    const { ctx } = this;
    return boardOptionsFromSettings(ctx.settings, ctx.tuning, ctx.t, {
      frets: { min: 0, max: MAX_FRET },
      stringLabel: (i) => ctx.names.pc((ctx.tuning.strings[i] ?? 0) % 12),
      isSelectable: (p) => this.pcs.includes(mod(pitchAt(ctx.tuning, p), 12)),
      onSelect: (p) => {
        void ctx.unlockAudio().then((ok) => {
          if (!ok) return;
          ctx.audio.stop();
          ctx.audio.playNote(pitchAt(ctx.tuning, p));
        });
      },
    });
  }

  private patterns(): Pattern[] {
    if (!this.s.system) return [];
    const parentMajor =
      this.type.family === "major" ? parentRoot(this.s.root, this.type) : this.type.family === "pentatonic" ? parentRoot(this.s.root, this.type) : undefined;
    return scalePatterns(this.ctx.tuning, this.pcs, this.s.system, { maxFret: MAX_FRET, parentMajorRoot: parentMajor });
  }

  private currentPattern(): Pattern | null {
    if (this.s.position < 0) return null;
    return this.patterns()[this.s.position] ?? null;
  }

  private label(pc: PitchClass): string | undefined {
    const i = this.pcs.indexOf(pc);
    if (i < 0) return undefined;
    const d = this.type.degrees[i]!;
    switch (this.s.labels) {
      case "names":
        return this.ctx.names.spelled(this.notes[i]!);
      case "degrees":
        return formatDegree(d);
      case "intervals":
        return INTERVAL_NAME[d] ?? formatDegree(d);
      case "none":
        return undefined;
    }
  }

  private renderBoard(): void {
    const { ctx, type } = this;
    const t = ctx.t;
    const pats = this.patterns();
    if (this.s.position >= pats.length) this.s.position = -1;
    const pat = this.currentPattern();

    clear(this.boardControls);
    const systems = this.systems();
    const add = (...els: (HTMLElement | null)[]) => this.boardControls.append(...els.filter((e): e is HTMLElement => e !== null));
    const posOptions = [
      { value: -1, label: t("th.wholeNeck") },
      ...pats.map((p, i) => ({ value: i, label: t("th.positionN", { n: i + 1, from: p.minFret, to: p.maxFret }) })),
    ];
    const step = (d: number) => {
      const n = pats.length;
      const next = this.s.position < 0 ? (d > 0 ? 0 : n - 1) : (this.s.position + d + n) % n;
      this.update({ position: next }, ["board"]);
      this.board.reveal(this.currentPattern()?.notes[0] ?? { string: 0, fret: 0 });
    };
    add(
      field(
        t("th.labels"),
        segmented(
          t("th.labels"),
          (["degrees", "names", "intervals", "none"] as const).map((v) => ({ value: v, label: t(`th.labels.${v}`) })),
          this.s.labels,
          (labels) => this.update({ labels }, ["board"]),
        ),
      ),
      systems.length > 1
        ? field(
            t("th.system"),
            segmented(
              t("th.system"),
              systems.map((v) => ({ value: v, label: t(`th.system.${v}`) })),
              this.s.system ?? systems[0]!,
              (system) => this.update({ system, position: this.s.position < 0 ? -1 : 0 }, ["board"]),
            ),
          )
        : null,
      field(
        `${t("th.position")} · ${t(`th.system.${this.s.system ?? systems[0]!}`)}`,
        h(
          "div",
          { class: "row wrap" },
          h("button", { type: "button", class: "btn small", "aria-label": t("th.prevPos"), onClick: () => step(-1) }, "‹"),
          select(posOptions, this.s.position, (position) => {
            this.update({ position }, ["board"]);
            const p = this.currentPattern();
            if (p) this.board.reveal(p.notes[0]!);
          }),
          h("button", { type: "button", class: "btn small", "aria-label": t("th.nextPos"), onClick: () => step(1) }, "›"),
        ),
      ),
      h(
        "div",
        { class: "row wrap board-play" },
        h("button", { type: "button", class: "btn primary", onClick: () => void this.playScale() }, `▶ ${t("th.play")}`),
        checkbox(t("th.drone"), this.s.drone, (drone) => this.update({ drone }, [])),
      ),
    );

    // marks
    const chord = this.selectedChord;
    const chordRoot = chord ? spelledPitchClass(chord.root) : null;
    const char = new Set(type.characteristic.map((d) => this.pcs[type.degrees.indexOf(d)]));
    const positions: Position[] = pat ? pat.notes : this.pcs.flatMap((pc) => positionsOfPitchClass(ctx.tuning, pc, { frets: { min: 0, max: MAX_FRET } }));
    const marks: FretMark[] = positions.map((pos) => {
      const pc = mod(pitchAt(ctx.tuning, pos), 12);
      let kind: MarkKind = "note";
      if (chord) {
        if (pc === chordRoot) kind = "root";
        else if (chord.pcs.includes(pc)) kind = "chord";
      } else if (pc === this.s.root) kind = "root";
      else if (char.has(pc)) kind = "characteristic";
      return { pos: { string: pos.string, fret: pos.fret }, kind, label: this.label(pc) };
    });
    this.board.update(this.boardOptions());
    this.board.setMarks(marks);
    clear(this.legend);
    this.legend.append(chord ? t("th.legendChord") : t("th.legend"));
    if (chord) {
      this.legend.append(" ", h("button", { type: "button", class: "btn small ghost", onClick: () => this.selectChord(null) }, t("th.clearChord")));
    }
  }

  private selectChord(c: DiatonicChord | null): void {
    this.selectedChord = c;
    this.renderBoard();
    for (const el of this.chordsSection.querySelectorAll(".chord-card"))
      el.classList.toggle("selected", c !== null && el.getAttribute("data-key") === this.chordKey(c));
  }

  private chordKey(c: DiatonicChord): string {
    return `${c.index}:${c.type.id}`;
  }

  private voicingsFor(c: DiatonicChord): Voicing[] {
    const key = `${this.ctx.tuning.id}|${c.pcs.join(",")}`;
    let v = this.voicingCache.get(key);
    if (!v) {
      v = generateVoicings(this.ctx.tuning, c.pcs, { limit: 8 });
      this.voicingCache.set(key, v);
    }
    return v;
  }

  private chordName(c: DiatonicChord): string {
    return `${this.ctx.names.spelled(c.root)}${c.type.symbol}`;
  }

  private renderChords(): void {
    const { ctx, type } = this;
    const t = ctx.t;
    clear(this.chordsSection);
    const harm = harmonize(this.notes, type);
    const chords = harm ? (this.s.chordSize === 3 ? harm.triads : harm.sevenths) : chordsFromNotes(this.notes, type, 2);
    this.chordsSection.append(
      ...[
        h("h2", null, harm ? t("th.chords") : t("th.chordsFromNotes")),
        h("p", { class: "muted" }, harm ? t("th.chordsLead") : `${t("th.chordsFromNotesLead")} ${t("th.chordsLead")}`),
        harm
          ? segmented(
              t("th.chords"),
              [
                { value: 3 as const, label: t("th.triads") },
                { value: 4 as const, label: t("th.sevenths") },
              ],
              this.s.chordSize,
              (chordSize) => {
                this.selectedChord = null;
                this.update({ chordSize }, ["chords", "board"]);
              },
            )
          : null,
      ].filter((e): e is HTMLElement => e !== null),
    );
    const grid = h("div", { class: "chord-grid" });
    for (const c of chords) grid.append(this.chordCard(c));
    this.chordsSection.append(grid);
  }

  private chordCard(c: DiatonicChord): HTMLElement {
    const t = this.ctx.t;
    const key = this.chordKey(c);
    const voicings = this.voicingsFor(c);
    const card = h("div", { class: ["chord-card", this.selectedChord && this.chordKey(this.selectedChord) === key && "selected"], "data-key": key });
    const diagramBox = h("div", { class: "chord-diagram-box" });
    const counter = h("span", { class: "muted small" });
    const name = this.chordName(c);
    const show = () => {
      clear(diagramBox);
      const i = this.voicingIndex.get(key) ?? 0;
      const v = voicings[i];
      if (!v) {
        diagramBox.append(h("p", { class: "muted small" }, t("th.noShape")));
        counter.textContent = "";
        return;
      }
      diagramBox.append(chordDiagram({ tuning: this.ctx.tuning, voicing: v, rootPc: spelledPitchClass(c.root), label: `${name}: ${voicingText(v)}` }));
      counter.textContent = t("th.shape", { i: i + 1, n: voicings.length });
    };
    const shift = (d: number) => {
      const n = voicings.length;
      if (!n) return;
      const i = ((this.voicingIndex.get(key) ?? 0) + d + n) % n;
      this.voicingIndex.set(key, i);
      show();
      void this.playChord(c, voicings[i]);
    };
    const select = () => {
      this.selectChord(c);
      void this.playChord(c, voicings[this.voicingIndex.get(key) ?? 0]);
    };
    card.append(
      h(
        "button",
        { type: "button", class: "chord-head", onClick: select, "aria-label": t("th.playChord", { name }) },
        h("span", { class: "roman" }, c.roman),
        h("span", { class: "chord-name" }, name),
        h("span", { class: "muted small chord-notes" }, c.notes.map((n) => this.ctx.names.spelled(n)).join(" ")),
      ),
      diagramBox,
      voicings.length > 1
        ? h(
            "div",
            { class: "row chord-nav" },
            h("button", { type: "button", class: "btn small ghost", "aria-label": t("th.prevShape"), onClick: () => shift(-1) }, "‹"),
            counter,
            h("button", { type: "button", class: "btn small ghost", "aria-label": t("th.nextShape"), onClick: () => shift(1) }, "›"),
          )
        : counter,
    );
    show();
    return card;
  }

  private renderExplanation(): void {
    const { ctx, type } = this;
    const t = ctx.t;
    clear(this.explain);
    this.explain.append(h("h2", null, t("th.explanation")));
    const src = contentSource(type.id, ctx.lang);
    this.explain.append(src ? renderMarkdown(src) : h("p", { class: "muted" }, t("th.missingText")));

    const prog = PROGRESSIONS[type.id];
    if (prog) {
      const names = () =>
        prog
          .map(([off, id]) => {
            const pc = mod(this.s.root + off, 12);
            const inScale = this.pcs.indexOf(pc);
            const root = inScale >= 0 ? this.notes[inScale]! : spellScale(pc, getScaleType("ionian")).root;
            return `${ctx.names.spelled(root)}${getChordType(id).symbol}`;
          })
          .join(" – ");
      const line = h("p", { class: "progression-line" }, names());
      const withScale = h("input", { type: "checkbox", checked: true }) as HTMLInputElement;
      const play = async () => {
        if (!(await ctx.unlockAudio())) return;
        ctx.audio.stop();
        line.textContent = names();
        const len = 1.5;
        prog.forEach(([off, id], i) => {
          const rootPc = mod(this.s.root + off, 12);
          ctx.audio.playChord(this.chordMidis(rootPc, chordPitchClasses(rootPc, getChordType(id))), i * len, len * 1.05, 0.03);
        });
        if (withScale.checked) this.after(prog.length * len, () => void this.playScale());
      };
      this.explain.append(
        h("h3", null, t("th.progression")),
        line,
        h(
          "div",
          { class: "row wrap" },
          h("button", { type: "button", class: "btn", onClick: () => void play() }, `▶ ${t("th.playProgression")}`),
          h("label", { class: "check" }, withScale, h("span", null, t("th.withScale"))),
        ),
      );
    }
  }

  private renderRelated(): void {
    const { ctx, type } = this;
    const t = ctx.t;
    const lang = ctx.lang;
    clear(this.related);
    this.related.append(h("h2", null, t("th.related")));

    const nb = neighbourModes(type);
    if (nb) {
      this.related.append(
        h(
          "div",
          { class: "row wrap" },
          h("a", { class: "btn small", href: href(`scale/${nb[0].id}`) }, `‹ ${t("th.prevMode")}: ${scaleName(nb[0], lang)}`),
          h("a", { class: "btn small", href: href(`scale/${nb[1].id}`) }, `${t("th.nextMode")}: ${scaleName(nb[1], lang)} ›`),
        ),
      );
    }

    // relative: same notes, other roots
    const parent = parentOf(type);
    if (parent) {
      const pRoot = parentRoot(this.s.root, type);
      const parentName = `${ctx.names.spelled(spellScale(pRoot, parent.parent).root)} ${scaleName(parent.parent, lang)}`;
      const items = parent.family.scales.map((id, k) => {
        const m = getScaleType(id);
        const r = mod(pRoot + parent.parent.semitones[k]!, 12);
        const rootName = ctx.names.spelled(spellScale(r, m).root);
        return h(
          "li",
          null,
          id === type.id
            ? h("strong", null, `${rootName} ${scaleName(m, lang)}`)
            : h(
                "a",
                {
                  href: href(`scale/${id}`),
                  onClick: () => {
                    this.s = { ...this.s, root: r, spelling: "auto" };
                    ctx.save(this.s);
                  },
                },
                `${rootName} ${scaleName(m, lang)}`,
              ),
        );
      });
      this.related.append(
        h("h3", null, t("th.relative")),
        h("p", { class: "muted" }, t("th.relativeLead", { name: parentName })),
        h("ul", { class: "relative-list" }, ...items),
      );
    }

    // parallel comparison
    const candidates = SCALE_TYPES.filter((x) => x.id !== type.id && x.semitones.length === type.semitones.length);
    if (candidates.length) {
      const cmp = candidates.find((c) => c.id === this.s.compareId) ?? candidates.find((c) => c.id === type.compareWith) ?? candidates[0]!;
      const cmpNotes = spellScale(this.s.root, cmp, this.notes[0]!.accidental > 0 ? "sharp" : this.notes[0]!.accidental < 0 ? "flat" : "auto").notes;
      const sel = h("select", { "aria-label": t("th.compareWith") }) as HTMLSelectElement;
      for (const f of SCALE_FAMILIES) {
        const ids = f.scales.filter((id) => candidates.some((c) => c.id === id));
        if (!ids.length) continue;
        const g = h("optgroup", { label: f.name[lang] });
        for (const id of ids) g.append(h("option", { value: id, selected: id === cmp.id }, scaleName(getScaleType(id), lang)));
        sel.append(g);
      }
      sel.addEventListener("change", () => this.update({ compareId: sel.value }, ["related", "board"]));
      const rows = type.degrees.map((d, i) => {
        const diff = type.semitones[i] !== cmp.semitones[i];
        return h(
          "tr",
          { class: diff ? "diff" : undefined },
          h("td", null, formatDegree(d), " ", h("span", { class: "muted" }, ctx.names.spelled(this.notes[i]!))),
          h("td", null, formatDegree(cmp.degrees[i]!), " ", h("span", { class: "muted" }, ctx.names.spelled(cmpNotes[i]!))),
        );
      });
      const table = h(
        "table",
        { class: "stats-table compare-table" },
        h(
          "thead",
          null,
          h(
            "tr",
            null,
            h("th", null, `${ctx.names.spelled(this.notes[0]!)} ${scaleName(type, lang)}`),
            h("th", null, `${ctx.names.spelled(cmpNotes[0]!)} ${scaleName(cmp, lang)}`),
          ),
        ),
        h("tbody", null, ...rows),
      );
      const diffBoard = new Fretboard({ ...this.boardOptions(), isSelectable: undefined, onSelect: undefined });
      const cmpPcs = cmpNotes.map(spelledPitchClass);
      const all = [...new Set([...this.pcs, ...cmpPcs])];
      diffBoard.setMarks(
        all.flatMap((pc) =>
          positionsOfPitchClass(ctx.tuning, pc, { frets: { min: 0, max: 15 } }).map((pos) => ({
            pos,
            kind: (pc === this.s.root ? "root" : !cmpPcs.includes(pc) ? "characteristic" : !this.pcs.includes(pc) ? "hint" : "note") as MarkKind,
            label: this.pcs.includes(pc) ? this.label(pc) : formatDegree(cmp.degrees[cmpPcs.indexOf(pc)]!),
          })),
        ),
      );
      diffBoard.update({ ...this.boardOptions(), frets: { min: 0, max: 15 }, isSelectable: undefined, onSelect: undefined });
      const boardWrap = h(
        "div",
        { class: "diff-board", hidden: !this.s.showDiff },
        diffBoard.el,
        h("p", { class: "muted small" }, t("th.legendDiff", { a: scaleName(type, lang), b: scaleName(cmp, lang) })),
      );
      const playBoth = async () => {
        const len = await this.playScale();
        if (!len) return;
        const r = this.rootMidi() + (this.rootMidi() < 40 ? 12 : 0);
        const up = [...cmp.semitones.map((x) => r + x), r + 12];
        const seq = [...up, ...up.slice(0, -1).reverse()];
        seq.forEach((m, i) => ctx.audio.playNote(m, len + 0.4 + i * 0.26, 0.42));
      };
      this.related.append(
        h("h3", null, t("th.parallel")),
        h("p", { class: "muted" }, t("th.parallelLead")),
        h(
          "div",
          { class: "row wrap" },
          field(t("th.compareWith"), sel),
          h("button", { type: "button", class: "btn", onClick: () => void playBoth() }, `▶ ${t("th.playBoth")}`),
        ),
        table,
        checkbox(t("th.showDiff"), this.s.showDiff, (showDiff) => {
          this.s = { ...this.s, showDiff };
          ctx.save(this.s);
          boardWrap.hidden = !showDiff;
        }),
        boardWrap,
      );
    }

    // practice
    const filter: NoteFilter = { label: this.nameWithRoot, pcs: [...this.pcs] };
    this.related.append(
      h("h3", null, t("th.practice")),
      h(
        "div",
        { class: "row wrap" },
        h("button", { type: "button", class: "btn", onClick: () => ctx.practice("fretboard-find-note", filter) }, t("th.practiceFind")),
        h("button", { type: "button", class: "btn", onClick: () => ctx.practice("fretboard-name-note", filter) }, t("th.practiceName")),
      ),
    );
  }
}
