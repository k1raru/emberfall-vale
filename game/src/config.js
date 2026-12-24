// Emberfall Vale — shared constants and the quest script.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 3400;
export const WORLD_H = 2500;

export const LANDMARKS = [
  { id: 'village', name: 'Emberfall Village', x: 700, y: 1750, icon: '⌂' },
  { id: 'mill', name: 'Old Mill', x: 1250, y: 1450, icon: '✦' },
  { id: 'falls', name: 'Silver Falls', x: 2750, y: 620, icon: '≈' },
  { id: 'shrine', name: 'Sun Shrine', x: 2950, y: 1900, icon: '☀' },
  { id: 'watch', name: 'Gale Watchtower', x: 620, y: 520, icon: '♜' },
  { id: 'grove', name: 'Whisper Grove', x: 1800, y: 900, icon: '♣' },
  { id: 'camp', name: 'Tinker Camp', x: 2150, y: 2050, icon: '⚒' },
  { id: 'peak', name: 'Cinder Peak', x: 3000, y: 300, icon: '▲' },
];

export const QUESTS = [
  {
    id: 'shards', giver: 'Elder Mira', title: 'Shards of the Hearth',
    text: 'The hearth-fire scattered ember shards across the vale. Gather 6 and bring them home.',
    kind: 'collect', need: 6, reward: 'Mira blesses your boots: +15% speed.',
  },
  {
    id: 'wolves', giver: 'Captain Bram', title: 'Teeth in the Treeline',
    text: 'Ash-wolves prowl the Whisper Grove road. Drive off 5 of them.',
    kind: 'slay', need: 5, reward: 'Bram sharpens your blade: +1 damage.',
  },
  {
    id: 'herbs', giver: 'Herbalist Sefa', title: 'Moonpetal for the Mill',
    text: 'Moonpetals bloom by Silver Falls. Pick 4, then carry them to the Old Mill.',
    kind: 'collect', need: 4, reward: 'Sefa brews a tonic: +40 max health.',
  },
  {
    id: 'shrine', giver: 'Elder Mira', title: 'Light the Sun Shrine',
    text: 'Carry the hearth-flame east and light the Sun Shrine brazier.',
    kind: 'visit', need: 1, reward: 'The vale remembers your name. You win.',
  },
];

export const NPC_LINES = {
  mira: ['The vale is wide, walker. Follow the gold route on your map (M).',
         'Ember shards glow orange. Your horse, Bramble, waits by the fence — press F.'],
  bram: ['Wolves fear a swung blade. Click toward them, or tap Space.',
         'Sprint with Shift, but mind your stamina bar.'],
  sefa: ['Moonpetals only open near falling water. Silver Falls, north-east.',
         'Eat a berry (E near a bush) when your health runs low.'],
  tinker: ['Fine roads here, if you know them. The map shows every landmark.',
           'Cinder Peak is cold and rich in shards. Dress warm, swing hard.'],
};

export const COLORS = {
  grass: '#79a85b', grassDark: '#6b9a4f', meadow: '#8fbc67', forest: '#4e7d43',
  sand: '#e3d29b', water: '#4a90c2', waterDeep: '#35709e', rock: '#8d8577',
  path: '#c9b083', roof: '#a34a3a', wall: '#e8dcc0', wood: '#7a5a38',
  ink: '#241a10', parchment: '#f3e7c8', gold: '#e8b23a', ember: '#ff7a2f',
};
