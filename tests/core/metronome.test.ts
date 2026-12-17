import { describe, expect, it } from "vitest";
import { Scheduler } from "../../src/audio/Scheduler";
import {
  formatSequence,
  parseGrouping,
  parseMeter,
  parsePresets,
  parseSequence,
  pulsePlan,
  pulseTime,
  tapTempo,
  type MetronomeConfig,
} from "../../src/core/metronome";

const cfg = (over: Partial<MetronomeConfig> = {}): MetronomeConfig => ({
  bpm: 120,
  bars: [{ beats: 4, unit: 4, groups: [], repeat: 1 }],
  subdivision: 1,
  accent: "none",
  pattern: [],
  ...over,
});

describe("parsing", () => {
  it("meters", () => {
    expect(parseMeter("7/8")).toEqual({ beats: 7, unit: 8 });
    expect(parseMeter(" 4 / 4 ")).toEqual({ beats: 4, unit: 4 });
    expect(parseMeter("7/7")).toBeNull();
    expect(parseMeter("0/4")).toBeNull();
  });
  it("groupings must add up", () => {
    expect(parseGrouping("2+2+3", 7)).toEqual([2, 2, 3]);
    expect(parseGrouping("", 7)).toEqual([]);
    expect(parseGrouping("3+3", 7)).toBeNull();
    expect(parseGrouping("2+x", 7)).toBeNull();
  });
  it("sequences round-trip", () => {
    const bars = parseSequence("4/4*2, 7/8(2+2+3)");
    expect(bars).toEqual([
      { beats: 4, unit: 4, groups: [], repeat: 2 },
      { beats: 7, unit: 8, groups: [2, 2, 3], repeat: 1 },
    ]);
    expect(formatSequence(bars!)).toBe("4/4*2, 7/8(2+2+3)");
    expect(parseSequence("4/4, 7/8(3+3)")).toBeNull();
    expect(parseSequence("")).toBeNull();
  });
  it("presets", () => {
    expect(parsePresets("160, 100 110;120 abc 999 100", 20, 300)).toEqual([100, 110, 120, 160]);
  });
  it("tap tempo averages the last taps", () => {
    expect(tapTempo([0])).toBeNull();
    expect(tapTempo([0, 0.5, 1, 1.5])).toBeCloseTo(120);
    expect(tapTempo([0, 10, 10.5, 11, 11.5])).toBeCloseTo(120);
  });
});

describe("pulse plan", () => {
  it("no accent on beat 1 by default", () => {
    const plan = pulsePlan(cfg());
    expect(plan.map((p) => p.level)).toEqual([1, 1, 1, 1]);
  });
  it("accent modes", () => {
    expect(pulsePlan(cfg({ accent: "first" })).map((p) => p.level)).toEqual([2, 1, 1, 1]);
    const seven = cfg({ accent: "groups", bars: [{ beats: 7, unit: 8, groups: [2, 2, 3], repeat: 1 }] });
    expect(pulsePlan(seven).map((p) => p.level)).toEqual([2, 1, 2, 1, 2, 1, 1]);
    const custom = cfg({ accent: "custom", pattern: [2, 0, 1, 2] });
    expect(pulsePlan(custom).map((p) => p.level)).toEqual([2, 0, 1, 2]);
  });
  it("subdivisions are quieter and share the beat", () => {
    const plan = pulsePlan(cfg({ subdivision: 2, accent: "first" }));
    expect(plan.map((p) => p.level)).toEqual([2, 0.55, 1, 0.55, 1, 0.55, 1, 0.55]);
    expect(plan.every((p) => p.quarters === 0.5)).toBe(true);
  });
  it("beat times: 4/4 at 120 = 0.5 s per beat", () => {
    const plan = pulsePlan(cfg());
    expect([0, 1, 2, 3, 4, 8].map((i) => pulseTime(plan, 120, i))).toEqual([0, 0.5, 1, 1.5, 2, 4]);
  });
  it("7/8 at quarter = 120: eighths are 0.25 s, bar = 1.75 s", () => {
    const plan = pulsePlan(cfg({ bars: [{ beats: 7, unit: 8, groups: [2, 2, 3], repeat: 1 }] }));
    expect(pulseTime(plan, 120, 1)).toBeCloseTo(0.25);
    expect(pulseTime(plan, 120, 7)).toBeCloseTo(1.75);
  });
  it("meter changes: 4/4 ×2 then 7/8", () => {
    const plan = pulsePlan(cfg({ bars: parseSequence("4/4*2, 7/8")! }));
    expect(plan.length).toBe(4 + 4 + 7);
    expect(plan[8]!.beatsInBar).toBe(7);
    expect(pulseTime(plan, 120, 8)).toBeCloseTo(4); // two 4/4 bars
    expect(pulseTime(plan, 120, 15)).toBeCloseTo(4 + 1.75); // + one 7/8 bar
  });
});

describe("scheduler with variable steps", () => {
  const fake = () => {
    let t = 0;
    return { clock: { now: () => t }, advance: (d: number) => (t += d), timers: { setInterval: () => 1, clearInterval: () => {} } };
  };
  it("plays the plan's exact times and never drifts", () => {
    const f = fake();
    const plan = pulsePlan(cfg({ bars: parseSequence("4/4, 7/8(2+2+3)")! }));
    const times: number[] = [];
    const s = new Scheduler({ clock: f.clock, timers: f.timers, bpm: 137, startDelay: 0, stepFactor: (i) => plan[i % plan.length]!.quarters, onBeat: (t) => times.push(t) });
    s.start();
    for (let k = 0; k < 600 * 40; k++) {
      f.advance(0.025);
      s.tick();
    } // 10 minutes
    for (let i = 0; i < times.length; i += 97) expect(times[i]).toBeCloseTo(pulseTime(plan, 137, i), 9);
  });
  it("tempo change takes effect on the next step, without gap or double click", () => {
    const f = fake();
    const times: number[] = [];
    const s = new Scheduler({ clock: f.clock, timers: f.timers, bpm: 120, startDelay: 0, lookAhead: 0.1, onBeat: (t) => times.push(t) });
    s.start();
    while (times.length < 3) {
      f.advance(0.025);
      s.tick();
    }
    s.setTempo(60);
    while (times.length < 6) {
      f.advance(0.025);
      s.tick();
    }
    const gaps = times.slice(1).map((t, i) => +(t - times[i]!).toFixed(6));
    expect(gaps).toEqual([0.5, 0.5, 0.5, 1, 1]);
  });
});
