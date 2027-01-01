// The props the game ships. All sources are Kenney kits, CC0 1.0 (see CREDITS.md).
const FOLIAGE = new Set(['palm', 'palmBend', 'grassTuft', 'bush', 'bushLow', 'olive', 'cypress', 'flowerRed', 'flowerYellow', 'flowerPurple']);
const pick = (kit, entries) => Object.entries(entries).map(([name, file]) => ({ name, kit, file, foliage: FOLIAGE.has(name) }));

export const PROPS = [
  ...pick('pirate-kit', {
    boat: 'boat-row-large', ship: 'ship-small', palm: 'palm-straight', palmBend: 'palm-bend',
    rockA: 'rocks-a', rockB: 'rocks-b', rockC: 'rocks-c', barrel: 'barrel', crate: 'crate',
    grassTuft: 'grass', paddle: 'tool-paddle',
  }),
  ...pick('nature-kit', {
    pot: 'pot_large', potSmall: 'pot_small', bush: 'plant_bush', bushLow: 'plant_bushSmall', olive: 'tree_oak',
    flowerRed: 'flower_redA', flowerYellow: 'flower_yellowA', flowerPurple: 'flower_purpleA', stone: 'rock_smallA',
  }),
  ...pick('fantasy-town-kit', {
    stall: 'stall', stallRed: 'stall-red', stallGreen: 'stall-green', cart: 'cart', cypress: 'tree-high-round',
  }),
  ...pick('food-kit', { loaf: 'loaf-round', bowl: 'bowl' }),
  ...pick('survival-kit', { fishLarge: 'fish-large' }),
];
