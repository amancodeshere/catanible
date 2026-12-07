import type { MapType } from './types.js';

type Corner = readonly [q: number, row: number, corner: number];

export interface MapDefinition {
  name: string;
  description: string;
  maxPlayers: 2 | 4 | 6;
  landHexes: 19 | 30 | 60 | 80 | 100;
  // Each row gives its first axial q coordinate, then land (#) and water (.).
  // The r coordinate increases by one per row.
  rows?: ReadonlyArray<readonly [startQ: number, cells: string]>;
  causeways?: ReadonlyArray<readonly [Corner, Corner]>;
  lakeHarbors?: ReadonlyArray<readonly [q: number, row: number]>;
}

export const MAPS = {
  classic4p: {
    name: 'Classic',
    description: 'The original island and 10-point race.',
    maxPlayers: 4,
    landHexes: 19,
  },
  duel1v1: {
    name: 'Duel',
    description: 'Head-to-head on the classic island.',
    maxPlayers: 2,
    landHexes: 19,
  },
  expanded56p: {
    name: 'Expansion',
    description: 'A larger island for five or six players.',
    maxPlayers: 6,
    landHexes: 30,
  },
  crescentBay: {
    name: 'Crescent Bay',
    description: 'A long inner shore wraps around an open bay.',
    maxPlayers: 4,
    landHexes: 19,
    rows: [[1, '####'], [0, '#####'], [-1, '##..#'], [-2, '##'], [-3, '###'], [-3, '##']],
  },
  twinCapes: {
    name: 'Twin Capes',
    description: 'Two northern headlands meet at a broad southern coast.',
    maxPlayers: 4,
    landHexes: 19,
    rows: [[-1, '###.###'], [-2, '###.###'], [-1, '#####'], [0, '##']],
  },
  copperBasin: {
    name: 'Copper Basin',
    description: 'An inland lake gives the middle of the board its own port.',
    maxPlayers: 4,
    landHexes: 19,
    rows: [[0, '####'], [-1, '#####'], [-1, '##.##'], [-2, '####'], [-2, '##']],
    lakeHarbors: [[1, 2]],
  },
  pineIsthmus: {
    name: 'Pine Isthmus',
    description: 'A narrow crossing links two regions with room to expand.',
    maxPlayers: 4,
    landHexes: 19,
    rows: [[-3, '###'], [-4, '####'], [-4, '#####'], [0, '###'], [-1, '####']],
  },
  emberSound: {
    name: 'Ember Sound',
    description: 'A deep channel separates two wide shores.',
    maxPlayers: 6,
    landHexes: 30,
    rows: [[0, '#####'], [-1, '#######'], [-2, '###..###'], [-3, '###..###'], [-3, '###'], [-3, '###']],
  },
  threeLakes: {
    name: 'Three Lakes',
    description: 'Three inland ports open trade routes across a larger island.',
    maxPlayers: 6,
    landHexes: 30,
    rows: [[0, '#####'], [-1, '######'], [-2, '##.##.##'], [-2, '#######'], [-2, '##.##'], [-1, '##']],
    lakeHarbors: [[0, 2], [3, 2], [0, 4]],
  },
  reedwaterBasin: {
    name: 'Reedwater Basin',
    description: 'Three inland lakes turn a compact mainland into a race for the shoreline ports.',
    maxPlayers: 6,
    landHexes: 60,
    rows: [
      [3, '######'], [2, '########'], [0, '###.#####'], [0, '##...####'], [-2, '###..###.#'],
      [-1, '#####.###'], [-1, '#######'], [-1, '#######'], [0, '###'],
    ],
    lakeHarbors: [[2, 4], [4, 5], [6, 4]],
  },
  ternStrait: {
    name: 'Tern Strait',
    description: 'Two near-equal islands face across a channel with three road crossings.',
    maxPlayers: 6,
    landHexes: 60,
    rows: [
      [1, '####....####'], [1, '#####..####'], [0, '#####..#####'], [-1, '#######..####'],
      [-1, '#####..#####'], [0, '####..####'], [0, '##....##'],
    ],
    causeways: [[[5, 1, 0], [7, 2, 3]], [[5, 3, 0], [6, 4, 3]], [[3, 5, 0], [6, 5, 2]]],
  },
  mirrorLakes: {
    name: 'Mirror Lakes',
    description: 'Two broad lakes split the mainland into three corridors, with smaller pools toward the south.',
    maxPlayers: 6,
    landHexes: 80,
    rows: [
      [4, '#######'], [3, '########'], [0, '###.#####.##'], [0, '##...###...##'], [-2, '###..#####.###'],
      [-1, '######.#####'], [-2, '###.#####.##'], [-1, '#######.##'], [-1, '#######'],
    ],
    lakeHarbors: [[2, 4], [8, 4], [1, 6], [5, 5]],
  },
  saltwindIsles: {
    name: 'Saltwind Isles',
    description: 'A long mainland and two offshore islands form a loop through four crossings.',
    maxPlayers: 6,
    landHexes: 80,
    rows: [
      [2, '####....####'], [1, '#####...######'], [0, '#######..#####'], [1, '#####...####'], [4, '##'],
      [1, '#######...##'], [-1, '########..###'], [-1, '########..###'], [0, '#####....##'],
    ],
    causeways: [
      [[6, 2, 5], [9, 1, 2]], [[7, 5, 4], [9, 3, 2]],
      [[6, 7, 5], [9, 6, 2]], [[12, 3, 1], [11, 5, 4]],
    ],
  },
  kingfisherReach: {
    name: 'Kingfisher Reach',
    description: 'A deep inlet separates two long shores joined by a broad southern belt.',
    maxPlayers: 6,
    landHexes: 100,
    rows: [
      [6, '#####'], [3, '##.######'], [1, '####.#######'], [0, '####...#######'], [-2, '#####.....#####'],
      [-1, '#####...######'], [-2, '######...#####'], [-1, '##########'], [-1, '##########'], [0, '########'], [-1, '#####'],
    ],
    causeways: [[[4, 2, 0], [6, 2, 2]], [[3, 5, 0], [7, 5, 2]]],
  },
  crownArchipelago: {
    name: 'Crown Archipelago',
    description: 'Two outer islands and a lake-cut mainland share three crossings across the straits.',
    maxPlayers: 6,
    landHexes: 100,
    rows: [
      [5, '###......###'], [3, '#####....######'], [1, '######....#####'], [1, '######.....####'], [4, '##'],
      [3, '#######....###'], [1, '########...####'], [0, '###.######..####'],
      [-1, '##...#####...###'], [0, '##########'], [1, '#####'],
    ],
    lakeHarbors: [[2, 8]],
    causeways: [[[9, 5, 4], [11, 2, 1]], [[9, 7, 5], [12, 6, 2]], [[15, 3, 1], [14, 5, 4]]],
  },
} as const satisfies Record<string, MapDefinition>;

export const MAP_TYPES = Object.keys(MAPS) as MapType[];
export const CUSTOM_MAP_TYPES = MAP_TYPES.filter((map) => 'rows' in MAPS[map]);
export const LARGE_MAP_TYPES = CUSTOM_MAP_TYPES.filter((map) => MAPS[map].landHexes > 30);

export function isMapType(value: unknown): value is MapType {
  return typeof value === 'string' && Object.hasOwn(MAPS, value);
}
