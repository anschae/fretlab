# Fretlab

Ear and fretboard trainer for 6-, 7- and 8-string guitars (standard, drop and later custom tunings).
Runs entirely in the browser, works offline as an installable PWA, and needs no backend.

**Live:** https://anschae.github.io/fretlab/

Status and roadmap: [PROGRESS.md](PROGRESS.md). Full specification: [SPEC.md](SPEC.md).

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173/fretlab/
npm test           # Vitest (music theory, generators, storage, DSP)
npm run lint
npm run build      # static site in dist/
npm run preview    # serve dist/ at http://localhost:4173/fretlab/
```

Node 20 or newer.

## Deploy (GitHub Pages)

Every push to `main` runs `.github/workflows/deploy.yml` (lint → test → build → deploy).

One-time setup in the repository: **Settings → Pages → Build and deployment → Source: “GitHub Actions”**.

The app is served from `/fretlab/`; Vite's `base`, the service-worker scope and the manifest `start_url` all use that path (see `vite.config.ts`).
If the repository is renamed, change `BASE` there.

## Architecture in one minute

```
src/core/        pure music theory (no DOM), fully unit-tested: pitch, tunings, scales (families
                 + modes by rotation), harmony (spelling, harmonization), voicings (chord shapes),
                 patterns (3NPS, CAGED, boxes), metronome (meters, pulse plans)
src/audio/       AudioEngine, Instrument interface, Karplus-Strong synth, click sounds,
                 look-ahead Scheduler + Web Worker timer
src/exercises/   one folder per exercise + registry.ts
src/tools/       non-quiz tools (metronome, note finder, one-note drill)
src/theory/      theory section: overview, scale pages, concept pages, progressions
src/content/     explanation texts (Markdown, one file per scale/concept and language)
src/ui/          DOM helpers, components (Fretboard, AnswerButtons …), ExerciseRunner, app shell
src/state/       settings, statistics, versioned storage with migrations + backup
src/i18n/        en.ts / de.ts (exercises bring their own strings)
src/data/        editable data files (e.g. interval reference songs)
```

### How to add …

- **a scale or mode**: add one entry in `src/core/scales.ts` (a new mode of an existing family, a new
  rotation family with `rotationFamily(...)`, or a scale in a `collection(...)`). Formula, degree
  labels, spelling, harmonization, fingering patterns and the fretboard all follow automatically.
  Then add `src/content/theory/<id>.en.md` and `<id>.de.md` (four `##` sections, see existing files)
  and a progression in `src/theory/progressions.ts`. The tests check that all three exist.
- **an explanation text**: edit the Markdown file in `src/content/theory/` — no code change needed.
  German texts use Swiss spelling (ss, no ß).
- **a basics page**: add it to `CONCEPTS` in `src/theory/concepts.ts` (optionally with a figure in
  `conceptFigure`) and add its two Markdown files.
- **a chord type**: one `chord(...)` line in `src/core/chords.ts`.
- **a metronome sound**: add it to `CLICK_SOUNDS` and the `switch` in `src/audio/clicks.ts`, plus its
  name in the metronome's messages.

Short version for an exercise: create `src/exercises/my-exercise/index.ts` exporting a
`defineExercise({...})` object (see `src/exercises/types.ts`), then add one import and one line to
`src/exercises/registry.ts`. Navigation, routing and the statistics page pick it up automatically.

## Browser notes

- Click-based exercises: current Chrome, Edge, Firefox and Safari (desktop and mobile).
- On iPhone/iPad the silent switch can mute web audio.
- Settings and statistics live in `localStorage`. Export a backup now and then (Settings → Your data); Safari in particular can clear storage.
