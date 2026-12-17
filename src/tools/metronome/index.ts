import { CLICK_SOUNDS, type ClickSound } from "../../audio/clicks";
import { clampBpm, MAX_BPM, MIN_BPM, Scheduler } from "../../audio/Scheduler";
import { workerTimers } from "../../audio/workerTimers";
import {
  formatBar,
  parseGrouping,
  parsePresets,
  parseSequence,
  pulsePlan,
  tapTempo,
  type AccentMode,
  type Bar,
  type BeatLevel,
  type BeatUnit,
  type MetronomeConfig,
  type Pulse,
} from "../../core/metronome";
import { checkbox, field, segmented, select, slider } from "../../ui/components/controls";
import { clear, h } from "../../ui/dom";
import { defineTool, type ToolContext } from "../../exercises/types";

export interface MetronomeState {
  bpm: number;
  presets: number[];
  sound: ClickSound;
  /** sound for accented beats; "same" = the normal sound, higher */
  accentSound: ClickSound | "same";
  volume: number;
  beats: number;
  unit: BeatUnit;
  grouping: string;
  useSequence: boolean;
  sequence: string;
  subdivision: 1 | 2 | 3 | 4;
  accent: AccentMode;
  pattern: BeatLevel[];
  flash: boolean;
}

export const METRONOME_DEFAULTS: MetronomeState = {
  bpm: 120,
  presets: [100, 110, 120, 130, 140, 150, 160],
  sound: "click",
  accentSound: "same",
  volume: 0.8,
  beats: 4,
  unit: 4,
  grouping: "",
  useSequence: false,
  sequence: "4/4*3, 7/8(2+2+3)",
  subdivision: 1,
  accent: "none",
  pattern: [],
  flash: false,
};

const STEPS = [-10, -5, -1, 1, 5, 10] as const;

const messages = {
  en: {
    "mt.title": "Metronome",
    "mt.description": "Steady click with presets, odd meters, groupings and meter changes.",
    "mt.how": "Tempo is always counted in quarter notes, like in Cubase or Logic.",
    "mt.start": "Start",
    "mt.stop": "Stop",
    "mt.tap": "Tap",
    "mt.tempo": "Tempo",
    "mt.bpmInput": "Tempo in BPM",
    "mt.presets": "Presets",
    "mt.step": "{d} BPM",
    "mt.sound": "Sound",
    "mt.preview": "Preview",
    "mt.sound.click": "Classic click",
    "mt.sound.woodblock": "Woodblock",
    "mt.sound.stick": "Stick",
    "mt.sound.beep": "Beep",
    "mt.sound.hihat": "Hi-hat",
    "mt.sound.cowbell": "Cowbell",
    "mt.accentSound": "Accent sound",
    "mt.accentSound.same": "Same sound, higher",
    "mt.accent": "Accents",
    "mt.accent.none": "None",
    "mt.accent.first": "Beat 1",
    "mt.accent.groups": "Groups",
    "mt.accent.custom": "Custom",
    "mt.accent.customHint": "Tap the beat dots above: normal → accent → mute.",
    "mt.accent.groupsHint": "Accents the first beat of each group (set a grouping below).",
    "mt.meter": "Time signature",
    "mt.beats": "Beats per bar",
    "mt.unit": "Beat unit",
    "mt.grouping": "Grouping",
    "mt.groupingHint": "e.g. 2+2+3 for 7/8. Empty = no grouping.",
    "mt.groupingInvalid": "The groups must add up to {n}.",
    "mt.useSequence": "Meter changes",
    "mt.sequenceHint": "Bars in order, repeating, e.g. 4/4*3, 7/8(2+2+3). *3 = three bars.",
    "mt.sequenceInvalid": "Can't read this. Example: 4/4*2, 7/8(2+2+3), 5/8",
    "mt.subdivision": "Subdivision",
    "mt.sub.1": "None",
    "mt.sub.2": "2 (eighths)",
    "mt.sub.3": "3 (triplets)",
    "mt.sub.4": "4 (sixteenths)",
    "mt.volume": "Volume",
    "mt.flash": "Big flash on every beat (for practising loud)",
    "mt.presetsEdit": "Preset tempos",
    "mt.presetsHint": "Comma-separated, {min}–{max} BPM.",
    "mt.keys": "Space: start/stop · ←/→: ±1 · Shift+←/→: ±5 · PgUp/PgDn: ±10 · T: tap",
    "mt.noAudio": "Sound is not available; the beat is shown only.",
    "mt.barOf": "Bar {bar} · {meter}",
    "mt.beatLabel": "Beat {n}: {level}",
    "mt.level.0": "mute",
    "mt.level.1": "normal",
    "mt.level.2": "accent",
  },
  de: {
    "mt.title": "Metronom",
    "mt.description": "Gleichmässiger Klick mit Presets, ungeraden Takten, Gruppierungen und Taktwechseln.",
    "mt.how": "Das Tempo zählt immer in Viertelnoten, wie in Cubase oder Logic.",
    "mt.start": "Start",
    "mt.stop": "Stopp",
    "mt.tap": "Tippen",
    "mt.tempo": "Tempo",
    "mt.bpmInput": "Tempo in BPM",
    "mt.presets": "Presets",
    "mt.step": "{d} BPM",
    "mt.sound": "Klang",
    "mt.preview": "Anhören",
    "mt.sound.click": "Klassischer Klick",
    "mt.sound.woodblock": "Holzblock",
    "mt.sound.stick": "Stick",
    "mt.sound.beep": "Piepton",
    "mt.sound.hihat": "Hi-Hat",
    "mt.sound.cowbell": "Kuhglocke",
    "mt.accentSound": "Klang für Betonungen",
    "mt.accentSound.same": "Gleicher Klang, höher",
    "mt.accent": "Betonungen",
    "mt.accent.none": "Keine",
    "mt.accent.first": "Schlag 1",
    "mt.accent.groups": "Gruppen",
    "mt.accent.custom": "Eigene",
    "mt.accent.customHint": "Tippe oben auf die Schlag-Punkte: normal → betont → stumm.",
    "mt.accent.groupsHint": "Betont den ersten Schlag jeder Gruppe (Gruppierung unten festlegen).",
    "mt.meter": "Taktart",
    "mt.beats": "Schläge pro Takt",
    "mt.unit": "Notenwert",
    "mt.grouping": "Gruppierung",
    "mt.groupingHint": "z. B. 2+2+3 für 7/8. Leer = keine Gruppierung.",
    "mt.groupingInvalid": "Die Gruppen müssen zusammen {n} ergeben.",
    "mt.useSequence": "Taktwechsel",
    "mt.sequenceHint": "Takte der Reihe nach, wiederholt, z. B. 4/4*3, 7/8(2+2+3). *3 = drei Takte.",
    "mt.sequenceInvalid": "Nicht lesbar. Beispiel: 4/4*2, 7/8(2+2+3), 5/8",
    "mt.subdivision": "Unterteilung",
    "mt.sub.1": "Keine",
    "mt.sub.2": "2 (Achtel)",
    "mt.sub.3": "3 (Triolen)",
    "mt.sub.4": "4 (Sechzehntel)",
    "mt.volume": "Lautstärke",
    "mt.flash": "Grosses Aufblinken bei jedem Schlag (zum lauten Üben)",
    "mt.presetsEdit": "Preset-Tempi",
    "mt.presetsHint": "Mit Komma getrennt, {min}–{max} BPM.",
    "mt.keys": "Leertaste: Start/Stopp · ←/→: ±1 · Shift+←/→: ±5 · Bild↑/Bild↓: ±10 · T: Tippen",
    "mt.noAudio": "Ton ist nicht verfügbar; der Schlag wird nur angezeigt.",
    "mt.barOf": "Takt {bar} · {meter}",
    "mt.beatLabel": "Schlag {n}: {level}",
    "mt.level.0": "stumm",
    "mt.level.1": "normal",
    "mt.level.2": "betont",
  },
};

/** Bars for the current state (falls back to the simple meter if the sequence is invalid). */
export function barsFor(s: MetronomeState): Bar[] {
  if (s.useSequence) {
    const seq = parseSequence(s.sequence);
    if (seq) return seq;
  }
  return [{ beats: s.beats, unit: s.unit, groups: parseGrouping(s.grouping, s.beats) ?? [], repeat: 1 }];
}

export function configFor(s: MetronomeState): MetronomeConfig {
  return { bpm: s.bpm, bars: barsFor(s), subdivision: s.subdivision, accent: s.accent, pattern: s.pattern };
}

class Metronome {
  private s: MetronomeState;
  private readonly root = h("div", { class: "metronome stack" });
  private readonly main = h("section", { class: "metro-main" });
  private readonly bpmBox = h("div", { class: "metro-bpm" });
  private readonly startBtn = h("button", { type: "button", class: "btn primary big metro-start" });
  private readonly dots = h("div", { class: "metro-dots", role: "group" });
  private readonly barInfo = h("p", { class: "muted small metro-bar" });
  private readonly presetRow = h("div", { class: "metro-presets" });
  private readonly sliderWrap = h("div", { class: "metro-slider" });
  private readonly settingsBox = h("div", { class: "exercise-settings" });
  private readonly notice = h("p", { class: "notice", hidden: true });
  private scheduler: Scheduler | null = null;
  private plan: Pulse[] = [];
  /** scheduler index where the current plan started */
  private planOffset = 0;
  private timeouts = new Set<ReturnType<typeof setTimeout>>();
  private taps: number[] = [];
  private editingBpm = false;
  private wakeLock: { release(): Promise<void> } | null = null;
  private audioOk = false;
  private settingsRenders = 0;

  constructor(
    container: HTMLElement,
    private readonly ctx: ToolContext,
  ) {
    this.s = { ...METRONOME_DEFAULTS, ...ctx.load(METRONOME_DEFAULTS) };
    const t = ctx.t;
    this.startBtn.addEventListener("click", () => void this.toggle());
    const tap = h("button", { type: "button", class: "btn big", onClick: () => this.tap() }, t("mt.tap"));
    const steps = (sign: -1 | 1) =>
      STEPS.filter((d) => Math.sign(d) === sign).map((d) =>
        h(
          "button",
          { type: "button", class: "btn metro-step", "aria-label": t("mt.step", { d: d > 0 ? `+${d}` : `${d}` }), onClick: () => this.setBpm(this.s.bpm + d) },
          d > 0 ? `+${d}` : `−${-d}`,
        ),
      );
    this.main.append(
      this.bpmBox,
      h(
        "div",
        { class: "metro-tempo-row" },
        h("div", { class: "metro-steps" }, ...steps(-1)),
        this.sliderWrap,
        h("div", { class: "metro-steps" }, ...steps(1)),
      ),
      this.presetRow,
      h("div", { class: "metro-transport" }, this.startBtn, tap),
      this.dots,
      this.barInfo,
    );
    this.root.append(
      h("div", { class: "page-head" }, h("h2", null, t("mt.title")), h("p", { class: "muted" }, t("mt.how"))),
      this.notice,
      this.main,
      h("p", { class: "keys-hint muted" }, t("mt.keys")),
      this.settingsBox,
    );
    container.append(this.root);
    window.addEventListener("keydown", this.onKey);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.rebuildPlan();
    this.renderAll();
  }

  destroy = (): void => {
    this.stop();
    window.removeEventListener("keydown", this.onKey);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.root.remove();
  };

  // ------------------------------------------------------------ state

  private get running(): boolean {
    return this.scheduler?.running ?? false;
  }

  private update(patch: Partial<MetronomeState>, opts: { plan?: boolean; settings?: boolean } = {}): void {
    this.s = { ...this.s, ...patch };
    this.ctx.save(this.s);
    if (opts.plan) this.rebuildPlan();
    if (opts.settings !== false) this.renderSettings();
    this.renderDots(-1);
  }

  private setBpm(bpm: number): void {
    const v = clampBpm(bpm);
    this.s = { ...this.s, bpm: v };
    this.ctx.save(this.s);
    this.scheduler?.setTempo(v);
    this.renderBpm();
    this.renderPresets();
  }

  private rebuildPlan(): void {
    // keep the custom pattern as long as the first bar
    const first = barsFor(this.s)[0];
    if (first && this.s.pattern.length !== first.beats) {
      this.s = { ...this.s, pattern: Array.from({ length: first.beats }, (_, i) => this.s.pattern[i] ?? (i === 0 ? 2 : 1)) };
    }
    this.plan = pulsePlan(configFor(this.s));
    if (this.scheduler) {
      // the new plan starts with the next unscheduled step (a fresh bar)
      this.planOffset = this.scheduler.nextIndex;
      const plan = this.plan;
      const offset = this.planOffset;
      this.scheduler.setStepFactor((i) => plan[(((i - offset) % plan.length) + plan.length) % plan.length]!.quarters);
    }
  }

  private pulseAt(index: number): Pulse {
    const n = this.plan.length;
    return this.plan[(((index - this.planOffset) % n) + n) % n]!;
  }

  // ------------------------------------------------------------ transport

  private async toggle(): Promise<void> {
    if (this.running) this.stop();
    else await this.start();
  }

  private async start(): Promise<void> {
    this.audioOk = await this.ctx.unlockAudio();
    this.notice.hidden = this.audioOk;
    this.notice.textContent = this.audioOk ? "" : this.ctx.t("mt.noAudio");
    const audio = this.ctx.audio;
    const clock = this.audioOk ? { now: () => audio.now() } : { now: () => performance.now() / 1000 };
    this.planOffset = 0;
    const plan = this.plan;
    this.scheduler = new Scheduler({
      clock,
      bpm: this.s.bpm,
      timers: workerTimers(),
      stepFactor: (i) => plan[i % plan.length]!.quarters,
      onBeat: (time, index) => {
        const p = this.pulseAt(index);
        if (this.audioOk && p.level > 0) {
          const accent = p.level > 1;
          const sound = accent && this.s.accentSound !== "same" ? this.s.accentSound : this.s.sound;
          audio.click(time, accent, { sound, level: accent && this.s.accentSound !== "same" ? 1.2 : p.level, gain: this.s.volume });
        }
        if (p.sub === 0) this.at(time - clock.now(), () => this.showBeat(p));
      },
    });
    this.scheduler.start();
    void this.requestWakeLock();
    this.renderTransport();
  }

  private stop(): void {
    this.scheduler?.stop();
    this.scheduler = null;
    for (const id of this.timeouts) clearTimeout(id);
    this.timeouts.clear();
    void this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
    this.renderTransport();
    this.renderDots(-1);
  }

  private at(delaySec: number, fn: () => void): void {
    const id = setTimeout(
      () => {
        this.timeouts.delete(id);
        fn();
      },
      Math.max(0, delaySec * 1000),
    );
    this.timeouts.add(id);
  }

  private tap(): void {
    const now = performance.now() / 1000;
    const last = this.taps[this.taps.length - 1];
    if (last !== undefined && now - last > 2) this.taps = [];
    this.taps.push(now);
    const bpm = tapTempo(this.taps);
    if (bpm) this.setBpm(bpm);
  }

  private async requestWakeLock(): Promise<void> {
    const wl = (navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock;
    if (!wl || !this.running) return;
    try {
      this.wakeLock = await wl.request("screen");
    } catch {
      /* not allowed (e.g. battery saver) — the metronome still works */
    }
  }

  private onVisibility = (): void => {
    // the browser releases the wake lock when the page is hidden
    if (document.visibilityState === "visible" && this.running) void this.requestWakeLock();
  };

  private onKey = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName ?? "";
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const step = e.shiftKey ? 5 : 1;
    if (e.key === " " && tag !== "BUTTON") {
      e.preventDefault();
      void this.toggle();
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      this.setBpm(this.s.bpm + step);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      this.setBpm(this.s.bpm - step);
    } else if (e.key === "PageUp") {
      e.preventDefault();
      this.setBpm(this.s.bpm + 10);
    } else if (e.key === "PageDown") {
      e.preventDefault();
      this.setBpm(this.s.bpm - 10);
    } else if (e.key === "t" || e.key === "T") {
      this.tap();
    }
  };

  // ------------------------------------------------------------ view

  private renderAll(): void {
    this.renderBpm();
    this.renderPresets();
    this.renderTransport();
    this.renderDots(-1);
    this.renderSettings();
  }

  private renderBpm(): void {
    const t = this.ctx.t;
    clear(this.bpmBox);
    if (this.editingBpm) {
      const input = h("input", {
        type: "number",
        min: MIN_BPM,
        max: MAX_BPM,
        value: this.s.bpm,
        class: "metro-bpm-input",
        "aria-label": t("mt.bpmInput"),
      }) as HTMLInputElement;
      const done = (commit: boolean) => {
        if (!this.editingBpm) return;
        this.editingBpm = false;
        if (commit && input.value) this.setBpm(Number(input.value));
        else this.renderBpm();
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") done(true);
        if (e.key === "Escape") done(false);
      });
      input.addEventListener("blur", () => done(true));
      this.bpmBox.append(h("span", { class: "metro-note", "aria-hidden": "true" }, "♩ ="), input);
      queueMicrotask(() => {
        input.focus();
        input.select();
      });
    } else {
      this.bpmBox.append(
        h(
          "button",
          {
            type: "button",
            class: "metro-bpm-value",
            "aria-label": `${t("mt.bpmInput")}: ${this.s.bpm}`,
            onClick: () => {
              this.editingBpm = true;
              this.renderBpm();
            },
          },
          h("span", { class: "metro-note", "aria-hidden": "true" }, "♩ ="),
          h("span", { class: "metro-number" }, String(this.s.bpm)),
          h("span", { class: "metro-unit" }, "BPM"),
        ),
      );
    }
    clear(this.sliderWrap);
    const range = h("input", { type: "range", min: MIN_BPM, max: MAX_BPM, step: 1, value: this.s.bpm, "aria-label": t("mt.tempo") }) as HTMLInputElement;
    range.addEventListener("input", () => {
      this.s = { ...this.s, bpm: Number(range.value) };
      this.scheduler?.setTempo(this.s.bpm);
      const num = this.bpmBox.querySelector(".metro-number");
      if (num) num.textContent = range.value;
    });
    range.addEventListener("change", () => this.setBpm(Number(range.value)));
    this.sliderWrap.append(range);
  }

  private renderPresets(): void {
    clear(this.presetRow);
    this.presetRow.setAttribute("aria-label", this.ctx.t("mt.presets"));
    for (const p of this.s.presets) {
      this.presetRow.append(
        h(
          "button",
          {
            type: "button",
            class: ["btn", "small", "metro-preset", p === this.s.bpm && "active"],
            "aria-pressed": String(p === this.s.bpm),
            onClick: () => this.setBpm(p),
          },
          String(p),
        ),
      );
    }
  }

  private renderTransport(): void {
    this.startBtn.textContent = this.running ? `■ ${this.ctx.t("mt.stop")}` : `▶ ${this.ctx.t("mt.start")}`;
    this.main.classList.toggle("running", this.running);
  }

  /** Dots for the bar of `pulse` (or the first bar when stopped); clickable in custom mode. */
  private renderDots(current: number, p?: Pulse): void {
    const t = this.ctx.t;
    const bars = barsFor(this.s);
    const beats = p?.beatsInBar ?? bars[0]?.beats ?? 4;
    const firstBar = !p || this.isFirstBarOfSequence(p);
    const levels = this.levelsFor(beats, p);
    clear(this.dots);
    this.dots.setAttribute("aria-label", t("mt.meter"));
    const custom = this.s.accent === "custom" && firstBar;
    levels.forEach((lvl, i) => {
      const cls = ["metro-dot", `lvl-${lvl}`, i === current && "on"];
      const label = t("mt.beatLabel", { n: i + 1, level: t(`mt.level.${lvl}`) });
      this.dots.append(
        custom ? h("button", { type: "button", class: cls, "aria-label": label, onClick: () => this.cycleLevel(i) }) : h("span", { class: cls, title: label }),
      );
    });
    const barNo = p ? p.bar + 1 : 1;
    const bar = this.expandedBar(p?.bar ?? 0);
    this.barInfo.textContent = bar ? t("mt.barOf", { bar: barNo, meter: formatBar(bar) }) : "";
  }

  private expandedBar(index: number): Bar | undefined {
    let i = 0;
    for (const b of barsFor(this.s)) {
      for (let r = 0; r < b.repeat; r++, i++) if (i === index) return b;
    }
    return undefined;
  }

  private isFirstBarOfSequence(p: Pulse): boolean {
    const first = barsFor(this.s)[0];
    return !!first && p.bar < first.repeat;
  }

  private levelsFor(beats: number, p?: Pulse): BeatLevel[] {
    if (p) {
      const levels: BeatLevel[] = [];
      for (const q of this.plan) if (q.bar === p.bar && q.sub === 0) levels.push(Math.min(2, q.level) as BeatLevel);
      if (levels.length) return levels;
    }
    const plan = pulsePlan({
      ...configFor(this.s),
      bars: barsFor(this.s)
        .slice(0, 1)
        .map((b) => ({ ...b, repeat: 1 })),
    });
    return plan
      .filter((q) => q.sub === 0)
      .map((q) => Math.min(2, q.level) as BeatLevel)
      .slice(0, beats);
  }

  private cycleLevel(i: number): void {
    const next: Record<BeatLevel, BeatLevel> = { 1: 2, 2: 0, 0: 1 };
    const pattern = [...this.s.pattern];
    pattern[i] = next[pattern[i] ?? 1];
    this.update({ pattern }, { plan: true, settings: false });
  }

  private showBeat(p: Pulse): void {
    this.renderDots(p.beat, p);
    if (this.s.flash && p.level > 0) {
      this.main.classList.remove("flash", "flash-accent");
      void this.main.offsetWidth; // restart the animation
      this.main.classList.add(p.level > 1 ? "flash-accent" : "flash");
    }
  }

  private renderSettings(): void {
    const t = this.ctx.t;
    // Blur a focused field first: removing it would fire its "change" event in
    // the middle of clear(), which re-enters this method.
    const active = document.activeElement;
    if (active instanceof HTMLElement && this.settingsBox.contains(active)) {
      const before = this.settingsRenders;
      active.blur();
      if (this.settingsRenders !== before) return; // the change handler already re-rendered
    }
    this.settingsRenders++;
    const s = this.s;
    clear(this.settingsBox);
    const soundOptions = CLICK_SOUNDS.map((v) => ({ value: v, label: t(`mt.sound.${v}`) }));
    const preview = (sound: ClickSound, accent: boolean) => {
      void this.ctx.unlockAudio().then((ok) => {
        if (ok) this.ctx.audio.click(this.ctx.audio.now() + 0.02, accent, { sound, level: accent ? 2 : 1, gain: s.volume });
      });
    };

    const groupingOk = parseGrouping(s.grouping, s.beats) !== null;
    const groupingInput = h("input", {
      type: "text",
      value: s.grouping,
      placeholder: "2+2+3",
      inputmode: "numeric",
      "aria-invalid": String(!groupingOk),
    }) as HTMLInputElement;
    groupingInput.addEventListener("change", () => this.update({ grouping: groupingInput.value.trim() }, { plan: true }));
    const seqOk = parseSequence(s.sequence) !== null;
    const seqInput = h("input", { type: "text", value: s.sequence, class: "wide", "aria-invalid": String(!seqOk) }) as HTMLInputElement;
    seqInput.addEventListener("change", () => this.update({ sequence: seqInput.value.trim() }, { plan: true }));
    const presetInput = h("input", { type: "text", value: s.presets.join(", "), class: "wide" }) as HTMLInputElement;
    presetInput.addEventListener("change", () => {
      const presets = parsePresets(presetInput.value, MIN_BPM, MAX_BPM);
      this.update({ presets: presets.length ? presets : METRONOME_DEFAULTS.presets });
      this.renderPresets();
    });

    const accentHint = s.accent === "custom" ? t("mt.accent.customHint") : s.accent === "groups" ? t("mt.accent.groupsHint") : undefined;

    this.settingsBox.append(
      h(
        "div",
        { class: "exercise-settings-body metro-settings" },
        field(
          t("mt.sound"),
          h(
            "div",
            { class: "row wrap" },
            select(soundOptions, s.sound, (sound) => {
              this.update({ sound });
              preview(sound, false);
            }),
            h("button", { type: "button", class: "btn small", onClick: () => preview(s.sound, false) }, `♪ ${t("mt.preview")}`),
          ),
        ),
        field(
          t("mt.accent"),
          segmented(
            t("mt.accent"),
            (["none", "first", "groups", "custom"] as const).map((v) => ({ value: v, label: t(`mt.accent.${v}`) })),
            s.accent,
            (accent) => this.update({ accent }, { plan: true }),
          ),
          accentHint,
        ),
        s.accent !== "none"
          ? field(
              t("mt.accentSound"),
              h(
                "div",
                { class: "row wrap" },
                select([{ value: "same" as const, label: t("mt.accentSound.same") }, ...soundOptions], s.accentSound, (accentSound) => {
                  this.update({ accentSound });
                  preview(accentSound === "same" ? s.sound : accentSound, true);
                }),
              ),
            )
          : null,
        field(
          t("mt.meter"),
          h(
            "div",
            { class: "row wrap metro-meter" },
            select(
              Array.from({ length: 16 }, (_, i) => ({ value: i + 1, label: String(i + 1) })),
              Math.min(16, s.beats),
              (beats) => this.update({ beats, grouping: parseGrouping(s.grouping, beats) ? s.grouping : "" }, { plan: true }),
            ),
            h("span", { class: "muted", "aria-hidden": "true" }, "/"),
            segmented(
              t("mt.unit"),
              ([4, 8, 16] as const).map((v) => ({ value: v, label: String(v) })),
              s.unit === 2 ? 4 : s.unit,
              (unit) => this.update({ unit }, { plan: true }),
            ),
          ),
        ),
        field(t("mt.grouping"), groupingInput, groupingOk ? t("mt.groupingHint") : t("mt.groupingInvalid", { n: s.beats })),
        checkbox(t("mt.useSequence"), s.useSequence, (useSequence) => this.update({ useSequence }, { plan: true })),
        s.useSequence ? field(t("mt.useSequence"), seqInput, seqOk ? t("mt.sequenceHint") : t("mt.sequenceInvalid")) : null,
        field(
          t("mt.subdivision"),
          segmented(
            t("mt.subdivision"),
            ([1, 2, 3, 4] as const).map((v) => ({ value: v, label: t(`mt.sub.${v}`) })),
            s.subdivision,
            (subdivision) => this.update({ subdivision }, { plan: true }),
          ),
        ),
        field(
          t("mt.volume"),
          slider(
            Math.round(s.volume * 100),
            0,
            100,
            5,
            (v) => `${v} %`,
            (v) => this.update({ volume: v / 100 }, { settings: false }),
          ),
        ),
        checkbox(t("mt.flash"), s.flash, (flash) => this.update({ flash })),
        field(t("mt.presetsEdit"), presetInput, t("mt.presetsHint", { min: MIN_BPM, max: MAX_BPM })),
      ),
    );
  }
}

export const metronome = defineTool({
  kind: "tool",
  id: "metronome",
  icon: "metronome",
  titleKey: "mt.title",
  descriptionKey: "mt.description",
  category: "rhythm",
  messages,
  render(container, ctx) {
    const m = new Metronome(container, ctx);
    return m.destroy;
  },
});
