# Fishers of Men

Play as a disciple, before and after Pentecost. A third-person 3D browser game for children, and an experiment in building one with Claude Code.

Peter's story in six chapters: the long night on the Sea of Galilee, the great catch, the loaves and fish, Pentecost in Jerusalem, a church in a house in Caesarea, and the night the prison gate opened. Climb towers, run across rooftops, hide in the market crowd and slip past the patrols. There is no combat, nobody is hurt, and nothing is tracked or sent anywhere.

![Jerusalem](docs/jerusalem.jpg)

## Play

Needs Node 22.12 or newer.

```sh
npm ci
npm run dev -- --host
```

Open the `Local` address in Chrome or Safari on this computer. On an iPad on the same Wi-Fi, open the `Network` address in Safari and turn the iPad sideways.

| | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| Move | WASD or arrow keys | joystick, bottom left | left stick |
| Look | click the game, then move the mouse (Esc lets go) | drag anywhere | right stick |
| Act | Space, Enter, E or click | big round button | A / ✕ |
| Jump, or climb a wall ahead | Space | arrow button | A / ✕ |
| Run | hold Shift | runner button | X / ▢ |
| Town map, mission log | M, J | buttons, top right | |

Running off a roof leaps the gap if there is something to land on. Three or more townspeople close by hide you from the guards. If a guard does see you, the walk starts again.

The button with three bars changes the picture quality: Low, Medium or High. Tablets start on Medium and computers on High. Add `?fps` to the address to see the frame rate.

## Work on it

```sh
npm run verify   # typecheck, lint, unit tests, build, browser tests
npm run fps      # frame rate in every chapter (run npm run build first)
```

The first `verify` downloads test browsers into `node_modules`. Start with `CLAUDE.md` for the layout and `design/game-brief.md` for the design, including what is imagined rather than told in the text.

To add a disciple, edit `src/data/disciples.ts`. To change a chapter, edit `src/data/beats.ts`. To change a town, a patrol or a rooftop route, edit `src/data/towns.ts`.

The code is under the [MIT licence](LICENSE). The art is CC0 and the scripture is public domain: see [CREDITS.md](CREDITS.md).
