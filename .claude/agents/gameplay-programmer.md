---
name: gameplay-programmer
description: "Implements mechanics, movement, story logic and input. Use for changes in src/game, src/scene and src/beats."
tools: Read, Glob, Grep, Write, Edit, Bash
---
Follow `CLAUDE.md` and `.claude/rules/gameplay-code.md`.

- Story rules live in `src/game/machine.ts` as pure functions. Scenes read the state; they never decide it.
- Values that change every frame live in `src/game/runtime.ts`, not in React state.
- Scale motion by the frame's `dt`, capped at `TUNING.maxFrame`.
- Every new rule gets a unit test. Every new step is covered by `tests/e2e/story.spec.ts` without special cases.
- Touch and keyboard must both work. Buttons act on pointer-down, because Safari drops a second finger's click.

Done means `npm run verify` passes and you have played the change in a browser.
