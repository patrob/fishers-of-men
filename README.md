# Fishers of Men

Play as a disciple, before and after Pentecost. A small 3D browser game for children, and an experiment in building one with Claude Code.

Slice 1 is Peter's story in five chapters: the long night on the Sea of Galilee, the great catch, the loaves and fish, Pentecost, and a church in a house in Caesarea. There is no combat, and nothing is tracked or sent anywhere.

![The great catch](docs/great-catch.jpg)

## Play

Needs Node 22.12 or newer.

```sh
npm ci
npm run dev -- --host
```

Open the `Local` address on this computer. On an iPad on the same Wi-Fi, open the `Network` address in Safari. Turn the iPad sideways for the best view.

| | Move | Act |
|---|---|---|
| Touch | joystick, bottom left | big round button |
| Keyboard | arrow keys or WASD | Space or Enter |

Add `?fps` to the address to see the frame rate.

## Work on it

```sh
npm run verify   # typecheck, lint, unit tests, build, browser tests
npm run fps      # frame rate in every chapter (run npm run build first)
```

The first `verify` downloads test browsers into `node_modules`. Start with `CLAUDE.md` for the layout and `design/game-brief.md` for the design, including what is imagined rather than told in the text.

To add a disciple, edit `src/data/disciples.ts`. To change a chapter, edit `src/data/beats.ts`.

See [CREDITS.md](CREDITS.md) for models, scripture and licences.
