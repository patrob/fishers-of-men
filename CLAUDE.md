# Fishers of Men

A third-person 3D browser game: play as one of the disciples, before and after Pentecost. So far it is Peter in six beats and John in five, with climbing, rooftops, crowds and patrols, and no combat.

- Design: `design/game-brief.md`. Credits and licences: `CREDITS.md`.
- Stack: Vite, React 19, React Three Fiber, Drei, Rapier, Ecctrl, three.quarks, Tone.js, TypeScript, Playwright.

## Commands

- `npm run dev`: play on this computer
- `npm run verify`: typecheck, lint, unit, build, e2e. It must pass before a PR.
- `npm run fps`: frame rate in every beat. Build first.
- `ASSETS_DIR=... PEOPLE_DIR=... npm run assets`: rebuild `public/{surfaces,skies,models,people}` from the downloaded CC0 packs. The headers in `scripts/` say what each step needs.
- `PEOPLE_DIR=... npm run portraits`: render the menu faces after changing a disciple's look

## Where things are

- `src/data/`: beats, roads (whose beat is whose), towns and patrols, disciples, scripture, music, tuning. Most changes start here.
- `src/game/`: story machine and stealth rules (pure), store, settings, input, save, debug hook
- `src/scene/`: shared 3D parts. `src/scene/people/`: everyone is one instanced, GPU-posed cast. `src/beats/`: one scene per place.
- `scripts/blender/`: builds the people and their movement with Blender and MPFB
- `src/ui/`: HTML over the canvas. `src/audio/`: synthesised sound.

## Always

- No combat: being seen restarts the walk, and nobody is hurt. No ads, tracking, or outside requests or links. Kid-friendly; icons before words.
- Show Jesus with respect. Scripture is World English Bible, word for word.
- Only CC0 assets, each listed in `CREDITS.md`.
- Desktop browsers only: Chrome and Safari on a Mac, High by default. Everything needed to play works by keyboard and mouse; a gamepad is a bonus.
- This repo is public. Commit nothing private. No deploys and no CI without being asked.

## Roles

Five roles in `.claude/agents/`, cut down from Claude Code Game Studios: game-designer, gameplay-programmer, technical-artist, writer, qa-tester. Small changes need none of them. For a new beat: designer, then programmer and artist, then writer and tester as reviewers who did not build it.
