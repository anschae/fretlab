# Progress

Source of truth: [SPEC.md](SPEC.md).

| Step | What | Status |
|---|---|---|
| 1 | Project setup (Vite, TS strict, ESLint, Vitest, Pages workflow, PWA) | done |
| 2 | `core/` + unit tests (pitch, intervals, chords, scales, tuning + drop, fretboard, notation EN/DE, RNG) | done — patterns/progressions/rhythm come with their modules |
| 3 | Audio engine + Karplus-Strong (AudioWorklet, buffer fallback, tuning tests E1–E6) | done |
| 4 | App shell, settings page, i18n (EN+DE), storage with migrations + backup export/import, registry, ExerciseRunner | done |
| 5 | Fretboard SVG component (any string count, fret range, orientation, left-handed, markers, click + keyboard, labelled marks) | done |
| 6 | Modules 1 (interval-ear), 2a (fretboard-name-note), 2b (fretboard-find-note: single / find all / timed) | done |
| — | **Stopped for feedback** — try the first modules on the guitar | ← here |
| — | One-note drill tool (`src/tools/note-drill/`) + look-ahead `audio/Scheduler.ts` + metronome click | done (extra, from feedback) |
| — | Step 0 of extension 2: feedback TODOs (English note names by default, Actions on Node 24, *Show all notes* tool, *Find all notes* as its own exercise) | done |
| — | Extension 2, part 1: design refresh (themes, dashboard, navigation, modern fretboard) | done |
| — | Extension 2, part 2: metronome (`src/tools/metronome/`, worker timer, sounds, accents, meters, meter changes) | done |
| — | Extension 2, part 3: theory core (scale families by rotation, spelling, harmonization, voicing generator, patterns) | done |
| — | Extension 2, part 3: theory pages, 46 scales + 6 basics pages, texts EN + DE, practice links | done |
| 7 | Chord core + chord JSON data + chord modules | later |

## Notes for the review

- Verified in headless Chrome: all three exercises, German H/B naming, 8-string Drop E, left-handed + lowest-string-on-top, timed mode, find-all, keyboard navigation, phone portrait/landscape, offline reload via the service worker.
- The AudioWorklet synth was rendered offline in Chrome: sample-accurate onset and correct pitch from E1 (41 Hz) to E6.
- Not testable here: how the synth *sounds* to you, Safari/iOS behaviour, and touch feel on a real phone — that's what the feedback round is for.
- Interval reference songs are in `src/data/interval-hints.json` (editable).

## One-note drill (added from feedback)

Practice tool for learning the neck: one note, every string in turn (low → high → low), one step per metronome beat; play it and say the name.
- Note picker with personal best tempo per note, *note of the day* and *next in the circle of fourths*.
- Modes: *show the position* or *test me* (only the string lights up, inlays hidden, position shown one step later).
- Fret zones 0–11 / 1–12 / 12–23 (exactly one hit per string), 1/2/4 beats per note, count-in, optional reference note.
- A full round at an unchanged tempo is saved as the best for that note; at 80 bpm it suggests the next note.
- `audio/Scheduler.ts` is the sample-accurate look-ahead scheduler from SPEC step 11 (drift-tested over 5 min) — reuse it for the metronome tool.
- `ToolContext` gained `unlockAudio()` and `load/save` (per-tool persisted state); `AudioPort` gained `now()` and `click()`.

## TODO (from feedback, not yet implemented)

- [x] Note names: English convention (B, B♭) by default, even when the UI language is German (currently the German UI defaults to German H/B). Done: default is `en` for both UI languages; storage schema 2 migrates saved settings once to English names.
- [x] GitHub Actions: update actions to versions that run on Node 24 (deprecation warning for Node 20).
- [x] **Show all notes (practice tool):** pick a note → every position of that note is shown on the fretboard (active tuning, global fret range). Implement as a `Tool` (`src/tools/note-finder/`), registered in the registry like an exercise.
- [x] **Find all notes (quiz):** the app picks a note, the user must click it *everywhere* on the fretboard. Already exists as mode "Find all" in `fretboard-find-note` (default frets 0–12). Done: its own exercise `fretboard-find-all` (same logic, mode fixed to *all*, frets 0–24 by default, own stats).

## Design refresh (extension 2, part 1)

- Tokens in `src/styles.css`; dark theme in `:root`, light theme in `:root[data-theme="light"]` and in the `prefers-color-scheme: light` block (keep both in sync). `src/ui/theme.ts` sets `data-theme` / `data-fb-skin` on `<html>`; `index.html` applies the saved theme before the first paint.
- New settings: `appearance.theme` (system/dark/light), `appearance.fretboardSkin` (modern/classic). No migration needed (merged with defaults).
- Routes: `#/` home, `#/practice`, `#/tools`, `#/stats`, `#/settings`, `#/ex/<id>`, `#/tool/<id>`.
- Modules can set `icon` (see `src/ui/icons.ts`); otherwise the category icon is used.
- New mark kinds for the theory section: `characteristic` (diamond) and `chord` (double ring); `root` is now a rounded square.
- Contrast checked for both themes (text, muted text, accent buttons, feedback, all mark colours): all ≥ 4.5 : 1; the minor fret numbers are ≥ 4.5 : 1 too.

## Metronome and theory (extension 2, parts 2 and 3)

- Metronome: pure logic in `src/core/metronome.ts` (meters, groupings, sequences, pulse plan, tap tempo); the `Scheduler` now takes a `stepFactor` for variable step lengths and runs on `audio/workerTimers.ts`. Tests check exact beat times over 10 minutes and tempo changes.
- Theory core: `core/scales.ts` (families, modes by rotation, names/character EN+DE, characteristic notes), `core/harmony.ts` (spelling, harmonization, Roman numerals), `core/voicings.ts` (chord shapes for any tuning), `core/patterns.ts` (3NPS, boxes, CAGED, windows). All tested.
- Theory UI: `src/theory/` (`TheoryPages.ts`, `concepts.ts`, `content.ts` with a small Markdown renderer, `progressions.ts`). State is stored under exercise id `theory`.
- Content: `src/content/theory/<id>.<en|de>.md`; a test checks that every scale and basics page has both languages with the same sections.
- Fretboard exercises have an optional `noteFilter` (set by "Practice" on a scale page, shown as a removable chip in the exercise settings).
- Not done (optional in the prompt): curated chord JSON overlay for voicings — shapes are fully generated. Scale quizzes (SPEC module 6) don't exist yet; the practice links use *Find the note* and *Name the note* with the scale's notes.
