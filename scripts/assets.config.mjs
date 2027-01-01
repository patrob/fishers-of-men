// What the game ships, and where each piece comes from. Everything is CC0: see CREDITS.md.

/** Tiling surfaces. `grey` removes the colour, so the game can tint the surface. */
export const SURFACES = [
  { name: 'plaster', from: 'clay_plaster', grey: 0.78 },
  { name: 'stone', from: 'sandstone_blocks_05', lift: 1.25 },
  { name: 'ashlar', from: 'sandstone_blocks_08', lift: 1.2 },
  { name: 'rubble', from: 'coral_stone_wall', lift: 1.15 },
  { name: 'paving', from: 'marble_01', lift: 0.95 },
  { name: 'sand', from: 'coast_sand_01', lift: 1.5 },
  { name: 'dirt', from: 'grass_path_2', lift: 1.15 },
  { name: 'grass', from: 'aerial_grass_rock', lift: 1.0 },
  { name: 'wood', from: 'weathered_planks', lift: 1.5 },
  { name: 'tiles', from: 'clay_roof_tiles_02', lift: 1.0 },
  { name: 'linen', from: 'rough_linen', grey: 0.8 },
  { name: 'bark', from: 'palm_bark', lift: 1.9 },
];

/** Skies: a picture to look at, and a small HDR that lights the scene. */
export const SKIES = [
  { name: 'night', from: 'qwantani_night_puresky' },
  { name: 'dawn', from: 'qwantani_sunrise_puresky' },
  { name: 'morning', from: 'qwantani_morning_puresky' },
  { name: 'day', from: 'kloofendal_43d_clear_puresky' },
  { name: 'golden', from: 'qwantani_late_afternoon_puresky' },
  { name: 'evening', from: 'belfast_sunset_puresky' },
];

/** Props share one picture of 16 tiles. `size` is the height in metres, `tris` the budget. `only` picks named meshes. `clay` drops the painted pattern, and the game tints it. */
export const PROPS = [
  { name: 'vase', clay: true, from: 'ceramic_vase_01', size: 0.55, tris: 700 },
  { name: 'jar', clay: true, from: 'antique_ceramic_vase_01', size: 0.9, tris: 700 },
  { name: 'amphora', clay: true, from: 'ceramic_vase_03', size: 0.7, tris: 700 },
  { name: 'jug', clay: true, from: 'jug_01', size: 0.34, tris: 500 },
  { name: 'hamper', from: 'wicker_basket_02', size: 0.5, tris: 1100 },
  { name: 'cask', from: 'wine_barrel_01', size: 0.95, tris: 900 },
  { name: 'crate', from: 'wooden_crate_01', size: 0.55, tris: 700 },
  { name: 'box', from: 'wooden_crate_02', size: 0.5, tris: 700 },
  { name: 'bowl', from: 'wooden_bowl_01', size: 0.12, tris: 500 },
  { name: 'stool', from: 'wooden_stool_01', size: 0.45, tris: 600 },
  { name: 'bucket', from: 'wooden_bucket_01', size: 0.36, tris: 600 },
  { name: 'firepit', from: 'stone_fire_pit', size: 0.3, tris: 1200 },
  { name: 'door', from: 'large_castle_door', size: 2.2, tris: 900, only: /mesh/ },
  { name: 'rock', from: 'namaqualand_boulder_02', size: 1, tris: 700 },
];
