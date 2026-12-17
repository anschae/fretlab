import { isNatural, type PitchClass } from "../../core/pitch";
import { h } from "../../ui/dom";
import type { Translate } from "../../i18n";

/**
 * Optional restriction of a fretboard exercise to a set of notes, e.g. the
 * notes of E Dorian when the exercise is opened from a theory page
 * ("Practice this scale"). `label` is the display name ("E Dorian").
 */
export interface NoteFilter {
  label: string;
  pcs: PitchClass[];
}

export function pcAllowed(pc: PitchClass, s: { naturalsOnly: boolean; noteFilter?: NoteFilter | null }): boolean {
  if (s.noteFilter && !s.noteFilter.pcs.includes(pc)) return false;
  return !s.naturalsOnly || isNatural(pc);
}

/** "Only notes of E Dorian ✕" chip shown in the exercise settings. */
export function noteFilterChip(t: Translate, filter: NoteFilter | null | undefined, onClear: () => void): HTMLElement | null {
  if (!filter) return null;
  return h(
    "div",
    { class: "notice row wrap" },
    h("span", null, t("shared.noteFilter", { name: filter.label })),
    h("button", { type: "button", class: "btn small", onClick: onClear }, t("shared.noteFilter.clear")),
  );
}
