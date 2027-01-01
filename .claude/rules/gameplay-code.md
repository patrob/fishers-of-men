---
paths:
  - "src/game/**"
  - "src/scene/**"
  - "src/beats/**"
---
# Gameplay code

- Gameplay values live in `src/data/`, not in scene code. Scenery coordinates may stay with the scene.
- Time-dependent motion uses the frame's `dt`.
- Game logic does not import UI. They meet in the store.
- State changes go through `reduce` in `src/game/machine.ts`; its header is the transition table.
- Never swallow an error. Call `warn('IDENTIFIER', error)`, which logs one line with an identifier and a code.
