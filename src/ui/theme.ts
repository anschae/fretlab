import type { GlobalSettings } from "../state/settings";

/**
 * Applies the appearance settings to <html>:
 * - `data-theme="dark" | "light"` (absent = follow the system setting)
 * - `data-fb-skin="modern" | "classic"`
 * and keeps the browser/PWA title-bar colour in sync with the theme.
 *
 * The colours themselves live only in styles.css (design tokens).
 */

/** Must match --bg of each theme in styles.css. */
const CHROME_COLOR = { dark: "#14171d", light: "#eef1f5" } as const;

const systemDark = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
let current: GlobalSettings["appearance"] | null = null;

export function effectiveTheme(choice: GlobalSettings["appearance"]["theme"]): "dark" | "light" {
  if (choice !== "system") return choice;
  return systemDark && !systemDark.matches ? "light" : "dark";
}

function updateChromeColor(): void {
  if (!current) return;
  const color = CHROME_COLOR[effectiveTheme(current.theme)];
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);
  }
  meta.content = color;
}

export function applyAppearance(a: GlobalSettings["appearance"]): void {
  current = a;
  const root = document.documentElement;
  if (a.theme === "system") delete root.dataset.theme;
  else root.dataset.theme = a.theme;
  root.dataset.fbSkin = a.fretboardSkin;
  updateChromeColor();
}

systemDark?.addEventListener("change", updateChromeColor);
