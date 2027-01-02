# Fishers of Men

Play as a disciple, before and after Pentecost. A third-person 3D browser game for children, and an experiment in building one with Claude Code.

Two disciples can be played, and each keeps their own place.

- **Peter**, in six chapters: the long night on the Sea of Galilee, the great catch, the loaves and fish, Pentecost in Jerusalem, a church in a house in Caesarea, and the night the prison gate opened.
- **John**, in five: mending nets when Jesus calls, the bright mountain, the race to the empty tomb, the Beautiful Gate, and a house in Ephesus. The last comes from church tradition, not the Bible, and the game says so.

Climb towers, run across rooftops, hide in the market crowd and slip past the patrols. There is no combat, nobody is hurt, and nothing is tracked or sent anywhere.

![Jerusalem](docs/jerusalem.jpg)

## Play

Needs Node 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the `Local` address in Chrome or Safari on this computer.

| | Keyboard and mouse | Gamepad |
|---|---|---|
| Move | WASD or arrow keys | left stick |
| Look | click the game, then move the mouse (Esc lets go) | right stick |
| Act | Space, Enter, E or click | A / ✕ |
| Jump, or climb a wall ahead | Space | A / ✕ |
| Run | hold Shift | X / ▢ |
| Town map, mission log | M, J | Y / △, Select |

Running off a roof leaps the gap if there is something to land on. Three or more townspeople close by hide you from the guards. If a guard does see you, the walk starts again.

The button with three bars changes the picture quality: Low, Medium or High. It starts on High. The button with a mouse sets how fast the camera turns, and the one with a note mutes the sound. All three are remembered. Add `?fps` to the address to see the frame rate.

## Work on it

```sh
npm run verify   # typecheck, lint, unit tests, build, browser tests
npm run fps      # frame rate in every chapter (run npm run build first)
```

The first `verify` downloads test browsers into `node_modules`. Start with `CLAUDE.md` for the layout and `design/game-brief.md` for the design, including what is imagined rather than told in the text.

To add a disciple, edit `src/data/disciples.ts`. To change a chapter, edit `src/data/beats.ts`. To change a town, a patrol or a rooftop route, edit `src/data/towns.ts`.

The code is under the [MIT licence](LICENSE). The art is CC0 and the scripture is public domain: see [CREDITS.md](CREDITS.md).
