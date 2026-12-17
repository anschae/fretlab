import { describe, expect, it } from "vitest";
import { SCALE_TYPES } from "../../src/core/scales";
import { CONCEPTS } from "../../src/theory/concepts";

const RAW = import.meta.glob("../../src/content/theory/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const TEXT = new Map(Object.entries(RAW).map(([path, text]) => [path.split("/").pop()!, text]));
const files = new Set(TEXT.keys());
const read = (f: string): string => TEXT.get(f) ?? "";

describe("theory content", () => {
  it("every scale and concept has an English and a German text", () => {
    for (const id of [...SCALE_TYPES.map((s) => s.id), ...CONCEPTS.map((c) => c.id)]) {
      for (const lang of ["en", "de"]) expect(files.has(`${id}.${lang}.md`), `${id}.${lang}.md`).toBe(true);
    }
  });
  it("texts have content, no placeholders, and German uses Swiss spelling (no ß)", () => {
    for (const f of files) {
      const text = read(f);
      expect(text.length, f).toBeGreaterThan(300);
      expect(text, f).not.toMatch(/TODO|lorem|test text|placeholder/i);
      if (f.endsWith(".de.md")) expect(text, f).not.toContain("ß");
    }
  });
  it("scale texts have the same sections in both languages", () => {
    for (const s of SCALE_TYPES) {
      const count = (lang: string) => (read(`${s.id}.${lang}.md`).match(/^## /gm) ?? []).length;
      expect(count("de"), s.id).toBe(count("en"));
      expect(count("en"), s.id).toBe(4);
    }
  });
});
