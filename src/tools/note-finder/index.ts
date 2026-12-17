import { MAX_FRET, pitchAt, positionsOfPitchClass, type FretRange } from "../../core/fretboard";
import { pitchClass, type PitchClass } from "../../core/pitch";
import { checkbox, field, segmented } from "../../ui/components/controls";
import { boardOptionsFromSettings, Fretboard } from "../../ui/components/Fretboard";
import { clear, h } from "../../ui/dom";
import { ALL_PCS } from "../../exercises/shared/controls";
import { defineTool, type ToolContext } from "../../exercises/types";

export interface NoteFinderSettings {
  pc: PitchClass;
  /** "global" = fret range from the settings, "neck" = 0–24 */
  range: "global" | "neck";
  octaves: boolean;
  playOnClick: boolean;
}

export const NOTE_FINDER_DEFAULTS: NoteFinderSettings = { pc: 4, range: "neck", octaves: false, playOnClick: true };

const messages = {
  en: {
    "nf.title": "Show all notes",
    "nf.description": "Pick a note and see every place it lives on your neck.",
    "nf.how": "Every position of the chosen note on the active tuning. Click a dot to hear it.",
    "nf.note": "Note",
    "nf.range": "Frets",
    "nf.range.global": "From settings ({from}–{to})",
    "nf.range.neck": "Whole neck (0–{to})",
    "nf.octaves": "Show octave numbers (E2, E3 …)",
    "nf.playOnClick": "Play a note when clicked",
    "nf.count": "{n} positions",
  },
  de: {
    "nf.title": "Alle Töne zeigen",
    "nf.description": "Wähle einen Ton und sieh, wo er überall auf deinem Hals liegt.",
    "nf.how": "Alle Lagen des gewählten Tons im aktiven Tuning. Klicke einen Punkt an, um ihn zu hören.",
    "nf.note": "Ton",
    "nf.range": "Bünde",
    "nf.range.global": "Aus den Einstellungen ({from}–{to})",
    "nf.range.neck": "Ganzer Hals (0–{to})",
    "nf.octaves": "Oktavnummern zeigen (E2, E3 …)",
    "nf.playOnClick": "Ton beim Anklicken spielen",
    "nf.count": "{n} Lagen",
  },
};

class NoteFinder {
  private s: NoteFinderSettings;
  private readonly root = h("div", { class: "note-finder stack" });
  private readonly controls = h("div", { class: "exercise-settings" });
  private readonly heading = h("div", { class: "nf-heading" });
  private readonly board: Fretboard;

  constructor(
    container: HTMLElement,
    private readonly ctx: ToolContext,
  ) {
    this.s = { ...ctx.load(NOTE_FINDER_DEFAULTS) };
    this.board = new Fretboard(this.boardOptions());
    const t = ctx.t;
    this.root.append(
      h("div", { class: "page-head" }, h("h2", null, t("nf.title")), h("p", { class: "muted" }, t("nf.how"))),
      this.heading,
      h("p", { class: "rotate-hint muted" }, t("fretboard.rotate")),
      this.board.el,
      this.controls,
    );
    container.append(this.root);
    this.render();
  }

  destroy = (): void => {
    this.root.remove();
  };

  private frets(): FretRange {
    return this.s.range === "neck" ? { min: 0, max: MAX_FRET } : this.ctx.settings.frets;
  }

  private boardOptions() {
    const { ctx } = this;
    return boardOptionsFromSettings(ctx.settings, ctx.tuning, ctx.t, {
      frets: this.frets(),
      stringLabel: (i) => ctx.names.pc((ctx.tuning.strings[i] ?? 0) % 12),
      isSelectable: (p) => pitchClass(pitchAt(ctx.tuning, p)) === this.s.pc,
      onSelect: (p) => {
        if (!this.s.playOnClick) return;
        void ctx.unlockAudio().then((ok) => {
          if (!ok) return;
          ctx.audio.stop();
          ctx.audio.playNote(pitchAt(ctx.tuning, p));
        });
      },
    });
  }

  private update(patch: Partial<NoteFinderSettings>): void {
    this.s = { ...this.s, ...patch };
    this.ctx.save(this.s);
    this.render();
  }

  private render(): void {
    const { ctx, s } = this;
    const t = ctx.t;
    const frets = this.frets();
    const positions = positionsOfPitchClass(ctx.tuning, s.pc, { frets });
    this.board.update(this.boardOptions());
    this.board.setMarks(
      positions.map((pos) => ({
        pos,
        kind: "note" as const,
        label: s.octaves ? ctx.names.midi(pitchAt(ctx.tuning, pos)) : ctx.names.pc(s.pc),
      })),
    );

    clear(this.heading);
    this.heading.append(h("strong", { class: "big-note" }, ctx.names.pc(s.pc)), h("span", { class: "muted" }, t("nf.count", { n: positions.length })));

    clear(this.controls);
    const picker = h(
      "div",
      { class: "note-picker", role: "radiogroup", "aria-label": t("nf.note") },
      ...ALL_PCS.map((pc) =>
        h(
          "button",
          {
            type: "button",
            role: "radio",
            "aria-checked": String(pc === s.pc),
            class: ["btn", "note-choice", pc === s.pc && "primary"],
            onClick: () => this.update({ pc }),
          },
          ctx.names.button(pc),
        ),
      ),
    );
    const g = ctx.settings.frets;
    this.controls.append(
      h(
        "div",
        { class: "exercise-settings-body" },
        field(t("nf.note"), picker),
        field(
          t("nf.range"),
          segmented(
            t("nf.range"),
            [
              { value: "neck" as const, label: t("nf.range.neck", { to: MAX_FRET }) },
              { value: "global" as const, label: t("nf.range.global", { from: g.min, to: g.max }) },
            ],
            s.range,
            (range) => this.update({ range }),
          ),
        ),
        checkbox(t("nf.octaves"), s.octaves, (octaves) => this.update({ octaves })),
        checkbox(t("nf.playOnClick"), s.playOnClick, (playOnClick) => this.update({ playOnClick })),
      ),
    );
  }
}

export const noteFinder = defineTool({
  kind: "tool",
  id: "note-finder",
  icon: "dot",
  titleKey: "nf.title",
  descriptionKey: "nf.description",
  category: "fretboard",
  messages,
  render(container, ctx) {
    const tool = new NoteFinder(container, ctx);
    return tool.destroy;
  },
});
