import { positionsOfPitchClass } from "../../core/fretboard";
import { CATEGORIES, type AppModule, type Category } from "../../exercises/types";
import type { Services } from "../../services";
import { summarize } from "../../state/stats";
import { noteOfTheDay } from "../../tools/note-drill/logic";
import { boardOptionsFromSettings, Fretboard } from "../components/Fretboard";
import { h, clear } from "../dom";
import { icon, type IconName } from "../icons";
import { ExerciseRunner } from "../runner/ExerciseRunner";
import { applyAppearance } from "../theme";
import { renderSettingsPage } from "./SettingsPage";
import { theoryMessages } from "../../theory/messages";
import { renderConcept, renderOverview, renderScalePage, type TheoryContext } from "../../theory/TheoryPages";
import { getScaleType, SCALE_FAMILIES } from "../../core/scales";

type Page = "home" | "practice" | "theory" | "tools" | "settings" | "stats";
type Route = { page: Page } | { page: "module"; id: string } | { page: "theory"; kind: "scale" | "concept"; id: string };

function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const p = parts[0];
  if (p === "theory" && (parts[1] === "scale" || parts[1] === "concept") && parts[2]) return { page: "theory", kind: parts[1], id: decodeURIComponent(parts[2]) };
  if (p === "settings" || p === "stats" || p === "practice" || p === "tools" || p === "theory") return { page: p };
  if ((p === "ex" || p === "tool") && parts[1]) return { page: "module", id: decodeURIComponent(parts[1]) };
  return { page: "home" };
}

const CATEGORY_ICON: Record<Category, IconName> = {
  ear: "ear",
  fretboard: "fretboard",
  chords: "chords",
  scales: "scales",
  rhythm: "rhythm",
  theory: "theory",
};

const NAV: { page: Page; key: string; icon: IconName }[] = [
  { page: "home", key: "nav.home", icon: "home" },
  { page: "practice", key: "nav.practice", icon: "practice" },
  { page: "theory", key: "nav.theory", icon: "theory" },
  { page: "tools", key: "nav.tools", icon: "tools" },
  { page: "stats", key: "nav.stats", icon: "stats" },
  { page: "settings", key: "nav.settings", icon: "settings" },
];

const href = (r: string) => `#/${r}`;

/**
 * App shell: header + navigation, a hash router (works on GitHub Pages
 * without server rewrites), the "tap to start" overlay and toasts.
 */
export class AppShell {
  private readonly main = h("main", { id: "main", tabindex: "-1" });
  private readonly header = h("header", { class: "app-header" });
  private readonly tabbar = h("nav", { class: "tabbar" });
  private readonly toasts = h("div", { class: "toasts", "aria-live": "polite" });
  private readonly overlay = h("div", { class: "start-overlay", hidden: true });
  private cleanup: (() => void) | null = null;
  private currentNeedsAudio = false;
  private overlayMode: "hidden" | "start" | "unsupported" = "hidden";

  constructor(
    private readonly root: HTMLElement,
    private readonly app: Services,
    private readonly modules: readonly AppModule[],
  ) {
    for (const m of modules) if (m.messages) app.i18n.register({ en: m.messages.en, de: m.messages.de ?? {} });
    app.i18n.register(theoryMessages);
    root.append(h("a", { class: "skip-link", href: "#main" }, "Skip to content"), this.header, this.main, this.tabbar, this.overlay, this.toasts);
    applyAppearance(app.settings.appearance);
    app.onSettingsChange(() => applyAppearance(app.settings.appearance));
    window.addEventListener("hashchange", () => this.route());
    app.i18n.onChange(() => this.route());

    // First user gesture anywhere unlocks audio (autoplay policy)
    const unlock = () => void app.audio.unlock().then(() => this.updateOverlay());
    window.addEventListener("pointerdown", unlock, { capture: true });
    window.addEventListener("keydown", unlock, { capture: true });
    app.audio.onStateChange(() => this.updateOverlay());
    this.route();
  }

  toast(message: string, action?: { label: string; run: () => void }, ms = 6000): void {
    const el = h(
      "div",
      { class: "toast", role: "status" },
      h("span", null, message),
      action ? h("button", { type: "button", class: "btn small primary", onClick: () => (action.run(), el.remove()) }, action.label) : null,
      h("button", { type: "button", class: "btn small ghost", "aria-label": this.app.t("common.close"), onClick: () => el.remove() }, "×"),
    );
    this.toasts.append(el);
    if (!action) setTimeout(() => el.remove(), ms);
  }

  /** Which top-level section a route belongs to (module pages: practice or tools). */
  private section(route: Route): Page {
    if (route.page !== "module") return route.page;
    const m = this.modules.find((x) => x.id === route.id);
    return m?.kind === "tool" ? "tools" : "practice";
  }

  private renderHeader(route: Route): void {
    const t = this.app.t;
    const current = this.section(route);
    clear(this.header);
    clear(this.tabbar);
    const link = (item: (typeof NAV)[number], cls: string) =>
      h(
        "a",
        { href: href(item.page === "home" ? "" : item.page), class: [cls, item.page === current && "active"], "aria-current": item.page === current ? "page" : undefined },
        icon(item.icon, 20),
        h("span", null, t(item.key)),
      );
    this.header.append(
      h("a", { href: href(""), class: "brand", "aria-label": t("app.title") }, h("img", { src: `${import.meta.env.BASE_URL}favicon.svg`, alt: "", width: 28, height: 28 }), h("span", null, t("app.title"))),
      h("nav", { class: "top-nav", "aria-label": t("nav.menu") }, ...NAV.map((item) => link(item, "nav-link"))),
      h("a", { href: href("settings"), class: "tuning-pill", title: t("home.changeTuning") }, this.app.tuningName(this.app.tuning)),
    );
    this.tabbar.setAttribute("aria-label", t("nav.menu"));
    this.tabbar.append(...NAV.map((item) => link(item, "tab")));
  }

  private route(): void {
    const route = parseRoute(location.hash);
    this.cleanup?.();
    this.cleanup = null;
    clear(this.main);
    this.renderHeader(route);
    this.currentNeedsAudio = false;
    this.overlayMode = "hidden";
    clear(this.overlay);
    this.overlay.hidden = true;
    const unsubHeader = this.app.onSettingsChange(() => this.renderHeader(route));

    let cleanup: () => void = () => undefined;
    if (route.page === "settings") cleanup = renderSettingsPage(this.main, this.app, (m) => this.toast(m));
    else if (route.page === "stats") cleanup = this.renderStats();
    else if (route.page === "module") cleanup = this.renderModule(route.id);
    else if (route.page === "theory") cleanup = this.renderTheory(route);
    else if (route.page === "practice") cleanup = this.renderList("practice");
    else if (route.page === "tools") cleanup = this.renderList("tools");
    else cleanup = this.renderHome();
    this.cleanup = () => {
      unsubHeader();
      cleanup();
    };
    this.updateOverlay();
    document.title = this.app.t("app.title");
  }

  private moduleHref(m: AppModule): string {
    return href(`${m.kind === "tool" ? "tool" : "ex"}/${m.id}`);
  }

  /** One row in a module list: icon, title, description, progress. */
  private moduleRow(m: AppModule): HTMLElement {
    const t = this.app.t;
    const sum = m.kind === "exercise" ? summarize(this.app.stats[m.id]) : null;
    const pct = sum && sum.attempts ? Math.round((sum.accuracy ?? 0) * 100) : null;
    return h(
      "li",
      null,
      h(
        "a",
        { class: "module-row", href: this.moduleHref(m) },
        h("span", { class: "module-icon" }, icon(m.icon ?? CATEGORY_ICON[m.category])),
        h("span", { class: "module-text" }, h("strong", null, t(m.titleKey)), m.descriptionKey ? h("span", { class: "muted" }, t(m.descriptionKey)) : null),
        m.kind === "exercise"
          ? h(
              "span",
              { class: "module-progress", title: pct === null ? t("home.notStarted") : t("home.progress", { p: pct, n: sum?.attempts ?? 0 }) },
              pct === null
                ? h("span", { class: "muted small" }, "–")
                : [h("span", { class: "meter", style: `--p:${pct}%`, "aria-hidden": "true" }), h("span", { class: "small" }, `${pct} %`)],
            )
          : null,
      ),
    );
  }

  /** Modules grouped by category, each group as a titled list. */
  private moduleGroups(mods: readonly AppModule[]): HTMLElement {
    const t = this.app.t;
    const wrap = h("div", { class: "module-groups" });
    for (const cat of CATEGORIES) {
      const inCat = mods.filter((m) => m.category === cat);
      if (inCat.length === 0) continue;
      wrap.append(
        h(
          "section",
          { class: "module-group" },
          h("h2", null, icon(CATEGORY_ICON[cat], 18), t(`category.${cat}`)),
          h("ul", { class: "module-list" }, ...inCat.map((m) => this.moduleRow(m))),
        ),
      );
    }
    return wrap;
  }

  private renderHome(): () => void {
    const t = this.app.t;
    const app = this.app;
    const tuning = app.tuning;
    const names = app.names();
    const pc = noteOfTheDay(new Date());
    const frets = { min: 0, max: 12 };
    const positions = positionsOfPitchClass(tuning, pc, { frets });
    const board = new Fretboard(
      boardOptionsFromSettings(app.settings, tuning, t, {
        frets,
        stringLabel: (i) => names.pc((tuning.strings[i] ?? 0) % 12),
      }),
    );
    board.setMarks(positions.map((pos) => ({ pos, kind: "note" as const, label: names.pc(pc) })));

    const exercises = this.modules.filter((m) => m.kind === "exercise");
    const tools = this.modules.filter((m) => m.kind === "tool");
    const page = h(
      "div",
      { class: "page home" },
      h(
        "section",
        { class: "hero" },
        h("div", { class: "hero-text" }, h("h1", null, t("home.title")), h("p", { class: "lead" }, t("home.lead"))),
        h(
          "div",
          { class: "hero-board" },
          h(
            "div",
            { class: "hero-caption" },
            h("p", null, h("strong", null, t("home.today", { note: names.pc(pc) })), " ", h("span", { class: "muted" }, t("home.todayCount", { n: positions.length, tuning: app.tuningName(tuning) }))),
            h(
              "div",
              { class: "row wrap" },
              h("a", { class: "btn primary", href: href("tool/note-drill") }, t("home.drillIt")),
              h("a", { class: "btn ghost", href: href("tool/note-finder") }, t("home.showAll")),
            ),
          ),
          board.el,
        ),
      ),
      h(
        "div",
        { class: "home-columns" },
        this.moduleGroups(exercises),
        h(
          "div",
          { class: "module-groups" },
          h("section", { class: "module-group" }, h("h2", null, icon("tools", 18), t("nav.tools")), h("ul", { class: "module-list" }, ...tools.map((m) => this.moduleRow(m)))),
          h(
            "section",
            { class: "module-group" },
            h("h2", null, icon("theory", 18), t("nav.theory")),
            h(
              "ul",
              { class: "module-list" },
              ...SCALE_FAMILIES.map((f) => {
                const lang = app.settings.language === "de" ? "de" : "en";
                const first = getScaleType(f.scales[0]!);
                return h(
                  "li",
                  null,
                  h(
                    "a",
                    { class: "module-row", href: href(`theory/scale/${first.id}`) },
                    h("span", { class: "module-icon" }, icon("scales")),
                    h("span", { class: "module-text" }, h("strong", null, f.name[lang]), h("span", { class: "muted" }, f.description[lang])),
                  ),
                );
              }),
              h("li", null, h("a", { class: "module-row", href: href("theory") }, h("span", { class: "module-icon" }, icon("theory")), h("span", { class: "module-text" }, h("strong", null, t("th.title")), h("span", { class: "muted" }, t("th.lead"))))),
            ),
          ),
        ),
      ),
      h("p", { class: "muted small coming" }, t("home.comingSoon")),
    );
    this.main.append(page);
    return () => page.remove();
  }

  private theoryContext(): TheoryContext {
    const app = this.app;
    return {
      t: app.t,
      tuning: app.tuning,
      settings: app.settings,
      names: app.names(),
      audio: app.audioPort(),
      lang: app.settings.language === "de" ? "de" : "en",
      unlockAudio: async () => {
        await app.audio.unlock();
        return app.audio.ready();
      },
      load: (defaults) => app.exerciseSettings("theory", defaults),
      save: (value) => app.setExerciseSettings("theory", value),
      practice: (exerciseId, filter) => {
        const m = this.modules.find((x) => x.id === exerciseId);
        if (!m || m.kind !== "exercise") return;
        const current = app.exerciseSettings(exerciseId, m.defaultSettings as Record<string, unknown>);
        app.setExerciseSettings(exerciseId, { ...current, noteFilter: filter });
        location.hash = href(`ex/${exerciseId}`);
      },
    };
  }

  private renderTheory(route: Route): () => void {
    const ctx = this.theoryContext();
    if (route.page === "theory" && "kind" in route) {
      return route.kind === "scale" ? renderScalePage(this.main, ctx, route.id) : renderConcept(this.main, ctx, route.id);
    }
    return renderOverview(this.main, ctx);
  }

  private renderList(which: "practice" | "tools"): () => void {
    const t = this.app.t;
    const mods = this.modules.filter((m) => (which === "tools" ? m.kind === "tool" : m.kind === "exercise"));
    const page = h(
      "div",
      { class: "page list-page" },
      h("div", { class: "page-head" }, h("h1", null, t(`${which}.title`)), h("p", { class: "lead" }, t(`${which}.lead`))),
      this.moduleGroups(mods),
    );
    this.main.append(page);
    return () => page.remove();
  }

  private renderModule(id: string): () => void {
    const m = this.modules.find((x) => x.id === id);
    if (!m) {
      location.hash = "#/";
      return () => undefined;
    }
    const back = h("a", { href: href(m.kind === "tool" ? "tools" : "practice"), class: "back-link" }, "← ", this.app.t(m.kind === "tool" ? "nav.tools" : "nav.practice"));
    this.main.append(back);
    if (m.kind === "tool") {
      const box = h("div", { class: "page tool" });
      this.main.append(box);
      const app = this.app;
      const stop = m.render(box, {
        t: app.t,
        tuning: app.tuning,
        settings: app.settings,
        names: app.names(),
        audio: app.audioPort(),
        unlockAudio: async () => {
          await app.audio.unlock();
          return app.audio.ready();
        },
        load: (defaults) => app.exerciseSettings(m.id, defaults),
        save: (value) => app.setExerciseSettings(m.id, value),
      });
      return () => {
        stop();
        box.remove();
        back.remove();
      };
    }
    this.currentNeedsAudio = !!m.needsAudio;
    const runner = new ExerciseRunner(m, this.app);
    const page = h("div", { class: "page exercise" });
    this.main.append(page);
    runner.mount(page);
    return () => {
      runner.destroy();
      page.remove();
      back.remove();
    };
  }

  private renderStats(): () => void {
    const t = this.app.t;
    const page = h("div", { class: "page stats-page" }, h("h2", null, t("nav.stats")), h("p", { class: "muted" }, t("stats.placeholder")));
    const table = h("table", { class: "stats-table" });
    table.append(h("thead", null, h("tr", null, h("th", null, ""), h("th", null, t("runner.accuracy")), h("th", null, t("stats.attempts")), h("th", null, ""))));
    const body = h("tbody");
    for (const m of this.modules) {
      if (m.kind !== "exercise") continue;
      const sum = summarize(this.app.stats[m.id]);
      body.append(
        h(
          "tr",
          null,
          h("th", { scope: "row" }, t(m.titleKey)),
          h("td", null, sum.accuracy === null ? "–" : `${Math.round(sum.accuracy * 100)} %`),
          h("td", null, String(sum.attempts)),
          h(
            "td",
            null,
            h(
              "button",
              {
                type: "button",
                class: "btn small ghost",
                disabled: !sum.attempts,
                onClick: () => {
                  if (confirm(t("stats.resetConfirm", { name: t(m.titleKey) }))) {
                    this.app.resetStats(m.id);
                    this.route();
                  }
                },
              },
              t("stats.reset"),
            ),
          ),
        ),
      );
    }
    table.append(body);
    page.append(table);
    this.main.append(page);
    return () => page.remove();
  }

  /**
   * Shows "Tap to start" while an audio exercise is open and audio is locked.
   * Re-renders only when its mode changes (re-rendering during the tap would
   * swallow the click), and when audio becomes available after the overlay
   * was shown, asks the runner to play the pending question.
   */
  private updateOverlay(): void {
    const state = this.app.audio.state;
    const mode: "hidden" | "start" | "unsupported" = !this.currentNeedsAudio
      ? "hidden"
      : state === "unsupported"
        ? "unsupported"
        : state === "running"
          ? "hidden"
          : "start";
    if (mode === this.overlayMode) return;
    const wasStart = this.overlayMode === "start";
    this.overlayMode = mode;
    const t = this.app.t;
    clear(this.overlay);
    this.overlay.hidden = mode === "hidden";
    if (mode === "hidden") {
      if (wasStart && state === "running") {
        void this.app.audio.ready().then(() => window.dispatchEvent(new CustomEvent("fretlab:audio-ready")));
      }
      return;
    }
    if (mode === "unsupported") {
      this.overlay.append(h("div", { class: "start-box" }, h("p", null, t("audio.unsupported"))));
      return;
    }
    const btn = h(
      "button",
      { type: "button", class: "btn primary big", onClick: () => void this.app.audio.unlock() },
      "▶ ",
      t("audio.tapToStart"),
    );
    this.overlay.append(
      h(
        "div",
        { class: "start-box", role: "dialog", "aria-modal": "true", "aria-label": t("audio.tapToStart") },
        btn,
        h("p", { class: "muted" }, t("audio.tapToStartHint")),
        this.app.audio.features.ios ? h("p", { class: "notice" }, "ℹ ", t("audio.iosSilent")) : null,
      ),
    );
    queueMicrotask(() => btn.focus());
  }
}
