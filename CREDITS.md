# Credits and licences

Every asset in this repository is **Creative Commons Zero (CC0 1.0)** or made in code for this game. Credit is not required; we give it gladly.

## Surfaces, skies and props: Poly Haven (polyhaven.com), CC0 1.0

Resized, recoloured and packed by `scripts/optimize-assets.mjs`. `scripts/assets.config.mjs` lists which file comes from which asset.

| What | Poly Haven assets |
|---|---|
| `public/surfaces/` | clay_plaster, sandstone_blocks_05, sandstone_blocks_08, coral_stone_wall, marble_01, coast_sand_01, grass_path_2, aerial_grass_rock, weathered_planks, clay_roof_tiles_02, rough_linen, palm_bark |
| `public/skies/` | qwantani_night_puresky, qwantani_sunrise_puresky, qwantani_morning_puresky, kloofendal_43d_clear_puresky, qwantani_late_afternoon_puresky, belfast_sunset_puresky |
| `public/models/` | ceramic_vase_01, ceramic_vase_03, antique_ceramic_vase_01, jug_01, wicker_basket_02, wine_barrel_01, wooden_crate_01, wooden_crate_02, wooden_bowl_01, wooden_stool_01, wooden_bucket_01, stone_fire_pit, large_castle_door, namaqualand_boulder_02 |

`public/surfaces/foliage.webp` (leaves and grass) is drawn by the same script.

## People: MakeHuman community, CC0 1.0

The bodies, skins, eyes, hair and clothes in `public/people/` are made by `scripts/blender/make_people.py` with Blender and the MPFB 2 add-on. The add-on's own code is GPL and is not part of this repository; what it makes is CC0.

| Pack | Used | By |
|---|---|---|
| MakeHuman system assets | base body, skins, eyes, eyebrows, short and long hair | MakeHuman team |
| Body parts 05 | two beards | grinsegold, rehmanpolanski |
| Suits 02 | robe and hood, mail tunic | donitz, rehmanpolanski |

Nobody is modelled on a real person. `scripts/portraits.mjs` renders the faces in the menus from the same bodies.

## Movement: Quaternius (quaternius.com), CC0 1.0

Universal Animation Library and Universal Animation Library 2, retargeted to our people by `scripts/blender/make_motion.py`. Climbing, praying, blessing, sitting on the ground and hauling nets are posed in that script.

## Made in code

Buildings, towns, boats, trees, loaves, fish, baskets, the dove, water, icons, maps and all sound.

## Scripture

Quoted from the **World English Bible**, which is in the **public domain**. The text is checked in tests against the `world-english-bible` npm package.

## Software

three.js, React, React Three Fiber, Drei, react-three-rapier, react-three-postprocessing, Ecctrl, three.quarks, Tone.js, zustand, Vite, glTF Transform, meshoptimizer and others (MIT). postprocessing (Zlib). N8AO (CC0). Rapier, TypeScript, Playwright and sharp (Apache-2.0).

The role files in `.claude/agents/`, the rules in `.claude/rules/` and the brief format are adapted from **Claude Code Game Studios**, © 2026 Donchitos, MIT. Its licence is in `.claude/LICENSE-claude-code-game-studios`.
