# Fishers of Men

A gentle 3D browser game: play as one of the disciples, before and after Pentecost. Slice 1 is Peter, in five beats.

- Design: `design/game-brief.md`. Credits and licences: `CREDITS.md`.
- Stack: Vite, React 19, React Three Fiber, Drei, Rapier, Ecctrl, three.quarks, Tone.js, TypeScript, Playwright.

## Commands

- `npm run dev -- --host`: play, on this computer or an iPad on the same Wi-Fi
- `npm run verify`: typecheck, lint, unit, build, e2e. It must pass before a PR.
- `npm run fps`: frame rate in every beat. Build first.
- `ASSETS_DIR=... npm run assets`: rebuild `public/models/props.glb` from the unzipped Kenney kits

## Where things are

- `src/data/`: beats, disciples, scripture, tuning. Most changes start here.
- `src/game/`: story machine (pure), store, input, save, debug hook
- `src/scene/`: shared 3D parts. `src/beats/`: one scene per place.
- `src/ui/`: HTML over the canvas. `src/audio/`: synthesised sound.

## Always

- No combat. No ads, tracking, or outside requests or links. Kid-friendly; icons before words.
- Show Jesus with respect. Scripture is World English Bible, word for word.
- Only CC0 assets, each listed in `CREDITS.md`.
- Runs on iPad Safari: touch first, few draw calls, pixel ratio capped.
- This repo is public. Commit nothing private. No deploys and no CI without being asked.

## Roles

Five roles in `.claude/agents/`, cut down from Claude Code Game Studios: game-designer, gameplay-programmer, technical-artist, writer, qa-tester. Small changes need none of them. For a new beat: designer, then programmer and artist, then writer and tester as reviewers who did not build it.
