import { s } from "./dom";

/**
 * Small inline SVG icons (24×24, stroked with currentColor), so they follow
 * the theme and work offline without an icon font. Purely decorative: every
 * icon sits next to a text label and is hidden from screen readers.
 */
const PATHS = {
  home: ["M4 11.5 12 5l8 6.5", "M6.5 10v9h11v-9", "M10 19v-5h4v5"],
  practice: ["M12 3v3", "M12 18v3", "M3 12h3", "M18 12h3", "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"],
  tools: ["M8 21h8", "M9.5 21 12 4l2.5 17", "M12 4l5 6", "M10.5 13.5h3"],
  stats: ["M5 20V11", "M10 20V5", "M15 20v-7", "M20 20V8", "M3 20h18"],
  settings: ["M4 7h10", "M18 7h2", "M4 17h4", "M12 17h8", "M16 4.5v5", "M10 14.5v5"],
  theory: ["M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5Z", "M5 20.5A2.5 2.5 0 0 1 7.5 18H19v3H7.5", "M9 7.5h6", "M9 11h4"],
  ear: ["M7 9a5 5 0 1 1 10 0c0 3-2.5 3.8-3 6.5-.4 2.3-1.8 3.5-3.5 3.5A3 3 0 0 1 7.5 17", "M10 9.5a2 2 0 1 1 4 0c0 1.2-1 1.6-1.5 2.5"],
  fretboard: ["M3 7h18v10H3Z", "M8 7v10", "M13 7v10", "M18 7v10", "M3 10.3h18", "M3 13.7h18"],
  chords: ["M6 3v18", "M10 3v18", "M14 3v18", "M18 3v18", "M6 7h12", "M6 12h12", "M6 17h12"],
  scales: ["M4 19h3v-3h3v-3h3v-3h3V7h4"],
  rhythm: ["M9 18V6l10-2v12", "M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z", "M19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z"],
  metronome: ["M8.5 3h7l3.5 18H5Z", "M12 15 16.5 6", "M7 15h10"],
  dot: ["M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"],
} as const;

export type IconName = keyof typeof PATHS;

export function icon(name: IconName, size = 22): SVGSVGElement {
  return s(
    "svg",
    {
      class: "icon",
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 1.75,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      focusable: "false",
    },
    ...PATHS[name].map((d) => s("path", { d })),
  );
}

export function isIconName(x: string | undefined): x is IconName {
  return !!x && x in PATHS;
}
