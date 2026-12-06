import type {
  DevCardType,
  GameSettings,
  PlayerColor,
  ResourceMap,
  ResourceType,
  TerrainType,
  TurnSpeed,
} from './types.js';

export const RESOURCES: ResourceType[] = ['lumber', 'brick', 'wool', 'grain', 'ore'];

export const EMPTY_RESOURCES = (): ResourceMap => ({
  lumber: 0,
  brick: 0,
  wool: 0,
  grain: 0,
  ore: 0,
});

export const BUILD_COSTS = {
  road: { lumber: 1, brick: 1, wool: 0, grain: 0, ore: 0 },
  settlement: { lumber: 1, brick: 1, wool: 1, grain: 1, ore: 0 },
  city: { lumber: 0, brick: 0, wool: 0, grain: 2, ore: 3 },
  devCard: { lumber: 0, brick: 0, wool: 1, grain: 1, ore: 1 },
} as const satisfies Record<string, ResourceMap>;

export const INITIAL_PIECES = {
  roads: 15,
  settlements: 5,
  cities: 4,
} as const;

export const TERRAIN_TO_RESOURCE: Record<TerrainType, ResourceType | null> = {
  forest: 'lumber',
  hills: 'brick',
  pasture: 'wool',
  fields: 'grain',
  mountains: 'ore',
  desert: null,
};

export const RESOURCE_META: Record<
  ResourceType,
  { label: string; color: string; bg: string; border: string; emoji: string }
> = {
  lumber: { label: 'Lumber', color: '#1b6e35', bg: '#d7f3df', border: '#279148', emoji: '🌲' },
  brick: { label: 'Brick', color: '#a83c24', bg: '#fce0d8', border: '#d95338', emoji: '🧱' },
  wool: { label: 'Wool', color: '#4d8b26', bg: '#eaf7d9', border: '#75b83b', emoji: '🐑' },
  grain: { label: 'Grain', color: '#b07b08', bg: '#fdf3cf', border: '#e5a918', emoji: '🌾' },
  ore: { label: 'Ore', color: '#4b5563', bg: '#e5e7eb', border: '#6b7280', emoji: '🪨' },
};

export const PLAYER_COLORS: PlayerColor[] = [
  'red',
  'blue',
  'orange',
  'white',
  'green',
  'brown',
  'purple',
  'pink',
];

export const PLAYER_COLOR_HEX: Record<
  PlayerColor,
  { fill: string; stroke: string; text: string; light: string; label: string }
> = {
  red: { fill: '#e03131', stroke: '#9b1c1c', text: '#ffffff', light: '#ffe3e3', label: 'Red' },
  blue: { fill: '#1c7ed6', stroke: '#104e8b', text: '#ffffff', light: '#d0ebff', label: 'Blue' },
  orange: { fill: '#f76707', stroke: '#a84300', text: '#ffffff', light: '#ffe8cc', label: 'Orange' },
  white: { fill: '#f8f9fa', stroke: '#495057', text: '#212529', light: '#f1f3f5', label: 'White' },
  green: { fill: '#2b8a3e', stroke: '#1b5e20', text: '#ffffff', light: '#d3f9d8', label: 'Green' },
  brown: { fill: '#8d5524', stroke: '#5a3312', text: '#ffffff', light: '#f2e2d2', label: 'Brown' },
  purple: { fill: '#7950f2', stroke: '#4c2aa8', text: '#ffffff', light: '#ede9fe', label: 'Purple' },
  pink: { fill: '#e64980', stroke: '#9c234d', text: '#ffffff', light: '#ffdeeb', label: 'Pink' },
};

export const PIP_COUNT: Record<number, number> = {
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  8: 5,
  9: 4,
  10: 3,
  11: 2,
  12: 1,
};

export const TURN_SPEED_SECONDS: Record<TurnSpeed, number> = {
  veryFast: 20,
  fast: 30,
  medium: 60,
  slow: 120,
  unlimited: 0,
};

export const AVATARS = [
  '🦊',
  '🐺',
  '🦁',
  '🐻',
  '🦉',
  '🦅',
  '🐸',
  '🐙',
  '🐼',
  '🐯',
  '🦄',
  '🐲',
];

export const DEV_CARD_META: Record<
  DevCardType,
  { label: string; description: string }
> = {
  knight: {
    label: 'Knight',
    description: 'Move the Robber to a new hex and steal 1 random resource from an adjacent player.',
  },
  victoryPoint: {
    label: 'Victory Point',
    description: '+1 hidden Victory Point (automatically revealed when you reach the winning score).',
  },
  roadBuilding: {
    label: 'Road Building',
    description: 'Place 2 free roads anywhere legal on the board.',
  },
  yearOfPlenty: {
    label: 'Year of Plenty',
    description: 'Take any 2 resource cards of your choice from the bank.',
  },
  monopoly: {
    label: 'Monopoly',
    description: 'Choose 1 resource type and take all cards of that type from every opponent.',
  },
};

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  mapType: 'classic4p',
  boardLayout: 'balanced',
  maxPlayers: 4,
  vpToWin: 10,
  turnSpeed: 'medium',
  discardLimit: 7,
  friendlyRobber: false,
  balancedDice: false,
  hideBankCards: false,
  isPrivate: false,
  roomName: 'Catanible Table',
};
