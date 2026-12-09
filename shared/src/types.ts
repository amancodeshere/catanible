export type ResourceType = 'lumber' | 'brick' | 'wool' | 'grain' | 'ore';

export type TerrainType =
  | 'forest'
  | 'hills'
  | 'pasture'
  | 'fields'
  | 'mountains'
  | 'desert';

export type PortType = '3:1' | ResourceType;

export type DevCardType =
  | 'knight'
  | 'victoryPoint'
  | 'roadBuilding'
  | 'yearOfPlenty'
  | 'monopoly';

export type PlayerColor =
  | 'red'
  | 'blue'
  | 'orange'
  | 'white'
  | 'green'
  | 'brown'
  | 'purple'
  | 'pink';

export type MapType = keyof typeof import('./maps.js').MAPS;

export type BoardLayout = 'balanced' | 'classic' | 'random';

export type TurnSpeed = 'veryFast' | 'fast' | 'medium' | 'slow' | 'unlimited';

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export type GamePhase =
  | 'SETUP_SETTLEMENT_1'
  | 'SETUP_ROAD_1'
  | 'SETUP_SETTLEMENT_2'
  | 'SETUP_ROAD_2'
  | 'PRE_ROLL'
  | 'DISCARD'
  | 'MOVE_ROBBER'
  | 'STEAL'
  | 'MAIN'
  | 'ROAD_BUILDING'
  | 'YEAR_OF_PLENTY'
  | 'MONOPOLY'
  | 'GAME_OVER';

export type ResourceMap = Record<ResourceType, number>;

export interface HexTileData {
  id: string;
  q: number;
  r: number;
  x: number;
  y: number;
  terrain: TerrainType;
  numberToken: number | null;
  vertexIds: string[];
  edgeIds: string[];
  hasRobber: boolean;
}

export interface VertexBuilding {
  playerId: string;
  type: 'settlement' | 'city';
}

export interface VertexData {
  id: string;
  x: number;
  y: number;
  hexIds: string[];
  edgeIds: string[];
  adjacentVertexIds: string[];
  port: PortType | null;
  building: VertexBuilding | null;
}

export interface EdgeData {
  id: string;
  vertexIds: [string, string];
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  hexIds: string[];
  adjacentEdgeIds: string[];
  isCauseway?: true;
  road: { playerId: string } | null;
}

export interface HarborData {
  id: string;
  type: PortType;
  edgeId: string;
  vertexIds: [string, string];
  x: number;
  y: number;
  angle: number;
}

export interface BoardBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface BoardState {
  hexes: Record<string, HexTileData>;
  vertices: Record<string, VertexData>;
  edges: Record<string, EdgeData>;
  harbors: HarborData[];
  hexOrder: string[];
  bounds: BoardBounds;
}

export interface DevCardInstance {
  id: string;
  type: DevCardType;
  boughtOnTurn: number;
}

export interface PiecesRemaining {
  roads: number;
  settlements: number;
  cities: number;
}

export interface PlayerState {
  id: string;
  name: string;
  avatar: string;
  color: PlayerColor;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  connected: boolean;
  resources: ResourceMap;
  devCards: DevCardInstance[];
  playedKnights: number;
  longestRoadLength: number;
  visibleVP: number;
  hiddenVP: number;
  hasLongestRoad: boolean;
  hasLargestArmy: boolean;
  piecesRemaining: PiecesRemaining;
  mustDiscardCount: number;
  hasDiscarded: boolean;
}

export interface PublicPlayerState {
  id: string;
  name: string;
  avatar: string;
  color: PlayerColor;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  connected: boolean;
  resourceCount: number;
  devCardCount: number;
  playedKnights: number;
  longestRoadLength: number;
  visibleVP: number;
  hasLongestRoad: boolean;
  hasLargestArmy: boolean;
  piecesRemaining: PiecesRemaining;
  mustDiscardCount: number;
  hasDiscarded: boolean;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  targetPlayerIds: string[] | null;
  give: ResourceMap;
  want: ResourceMap;
  responses: Record<string, 'pending' | 'accepted' | 'declined'>;
  status: 'open' | 'completed' | 'cancelled';
  createdAt: number;
  autoDeclinedPlayerIds?: string[];
  declinedOnTurn?: number;
  counterOfId?: string;
}

export interface RollDistributionEvent {
  playerId: string;
  hexId: string;
  resource: ResourceType;
  amount: number;
}

export interface GameStats {
  diceCounts: Record<number, number>;
  totalRolls: number;
  resourcesGainedByPlayer: Record<string, ResourceMap>;
  resourcesRobbedByPlayer: Record<string, number>;
  tradesCompletedByPlayer: Record<string, number>;
  devCardsBoughtByPlayer: Record<string, number>;
  turnsElapsed: number;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  type: 'roll' | 'build' | 'trade' | 'robber' | 'devCard' | 'award' | 'system' | 'win';
  playerId?: string;
  message: string;
  resources?: Partial<ResourceMap>;
  piece?: 'road' | 'settlement' | 'city';
  exchange?: { give: Partial<ResourceMap>; receive: Partial<ResourceMap>; partnerId?: string };
  dice?: [number, number];
  production?: Record<string, ResourceMap>;
  blockedTerrain?: TerrainType;
}

export interface ChatMessage {
  id: string;
  timestamp: number;
  playerId: string;
  playerName: string;
  color?: PlayerColor;
  text: string;
}

export interface GameSettings {
  mapType: MapType;
  boardLayout: BoardLayout;
  maxPlayers: number;
  vpToWin: number;
  turnSpeed: TurnSpeed;
  discardLimit: number;
  friendlyRobber: boolean;
  balancedDice: boolean;
  hideBankCards: boolean;
  isPrivate: boolean;
  roomName: string;
}

export interface RoomPlayer {
  id: string;
  name: string;
  avatar: string;
  color: PlayerColor;
  isHost: boolean;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  ready: boolean;
  connected: boolean;
}

export interface RoomSummary {
  code: string;
  name: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  mapType: MapType;
  turnSpeed: TurnSpeed;
  vpToWin: number;
  started: boolean;
  isPrivate: boolean;
}

export interface RoomState {
  code: string;
  settings: GameSettings;
  players: RoomPlayer[];
  started: boolean;
  createdAt: number;
}

export interface LegalActions {
  canRoll: boolean;
  canEndTurn: boolean;
  canBuyDevCard: boolean;
  canTrade: boolean;
  legalSettlementVertexIds: string[];
  legalRoadEdgeIds: string[];
  legalCityVertexIds: string[];
  legalRobberHexIds: string[];
  playableDevCardIds: string[];
  tradeRatios: Record<ResourceType, number>;
}

export interface GameState {
  gameId: string;
  roomCode: string;
  settings: GameSettings;
  board: BoardState;
  players: PlayerState[];
  playerOrder: string[];
  setupOrder: string[];
  setupIndex: number;
  lastSetupSettlementVertexId: string | null;
  phase: GamePhase;
  returnPhaseAfterRobber: 'PRE_ROLL' | 'MAIN';
  returnPhaseAfterDev: 'PRE_ROLL' | 'MAIN';
  activePlayerId: string;
  turnNumber: number;
  turnDeadline: number | null;
  lastDice: [number, number] | null;
  lastRollEvents: RollDistributionEvent[];
  balancedDiceDeck: number[];
  bank: ResourceMap;
  devDeck: DevCardType[];
  activeTrades: TradeOffer[];
  stealCandidates: string[];
  roadBuildingRemaining: number;
  playedDevCardThisTurn: boolean;
  longestRoadHolder: string | null;
  largestArmyHolder: string | null;
  winnerId: string | null;
  logs: LogEntry[];
  stats: GameStats;
}

export interface ClientGameState {
  gameId: string;
  roomCode: string;
  settings: GameSettings;
  board: BoardState;
  players: PublicPlayerState[];
  myPlayerId: string | null;
  myResources: ResourceMap;
  availableTradeResources: ResourceType[];
  myDevCards: DevCardInstance[];
  myHiddenVP: number;
  phase: GamePhase;
  activePlayerId: string;
  turnNumber: number;
  turnDeadline: number | null;
  lastDice: [number, number] | null;
  lastRollEvents: RollDistributionEvent[];
  bank: ResourceMap;
  devDeckCount: number;
  activeTrades: TradeOffer[];
  stealCandidates: string[];
  roadBuildingRemaining: number;
  playedDevCardThisTurn: boolean;
  longestRoadHolder: string | null;
  largestArmyHolder: string | null;
  winnerId: string | null;
  logs: LogEntry[];
  stats: GameStats;
  legalActions: LegalActions;
}

export type GameAction =
  | { type: 'PLACE_SETTLEMENT'; playerId: string; vertexId: string }
  | { type: 'PLACE_ROAD'; playerId: string; edgeId: string }
  | { type: 'ROLL_DICE'; playerId: string; forcedDice?: [number, number] }
  | { type: 'DISCARD'; playerId: string; resources: ResourceMap }
  | { type: 'MOVE_ROBBER'; playerId: string; hexId: string }
  | { type: 'STEAL_FROM'; playerId: string; targetPlayerId: string }
  | { type: 'BUILD_ROAD'; playerId: string; edgeId: string }
  | { type: 'BUILD_SETTLEMENT'; playerId: string; vertexId: string }
  | { type: 'UPGRADE_CITY'; playerId: string; vertexId: string }
  | { type: 'BUY_DEV_CARD'; playerId: string }
  | { type: 'PLAY_DEV_CARD'; playerId: string; cardId: string }
  | { type: 'SELECT_YEAR_OF_PLENTY'; playerId: string; resources: [ResourceType, ResourceType] }
  | { type: 'SELECT_MONOPOLY'; playerId: string; resource: ResourceType }
  | { type: 'BANK_TRADE'; playerId: string; give: ResourceType; giveAmount: number; receive: ResourceType }
  | { type: 'CREATE_TRADE_OFFER'; playerId: string; give: ResourceMap; want: ResourceMap; targetPlayerIds: string[] | null; counterOfId?: string }
  | { type: 'RESPOND_TRADE'; playerId: string; tradeId: string; response: 'accepted' | 'declined' }
  | { type: 'CONFIRM_TRADE'; playerId: string; tradeId: string; acceptedByPlayerId: string }
  | { type: 'CANCEL_TRADE'; playerId: string; tradeId: string }
  | { type: 'END_TURN'; playerId: string };

export interface LeaderboardEntry {
  name: string;
  avatar: string;
  gamesPlayed: number;
  wins: number;
  totalVP: number;
  elo: number;
}

export interface GameActionResult {
  ok: boolean;
  error?: string;
}

export interface ClientToServerEvents {
  'lobby:list': () => void;
  'room:create': (payload: {
    playerName: string;
    avatar: string;
    playerToken: string;
    settings?: Partial<GameSettings>;
  }) => void;
  'room:join': (payload: {
    code: string;
    playerName: string;
    avatar: string;
    playerToken: string;
  }) => void;
  'room:rejoin': (payload: {
    code: string;
    playerToken: string;
    playerName: string;
    avatar: string;
  }) => void;
  'room:leave': () => void;
  'room:updateSettings': (payload: Partial<GameSettings>) => void;
  'room:pickColor': (payload: { color: PlayerColor }) => void;
  'room:toggleReady': () => void;
  'room:addBot': (payload?: { difficulty?: BotDifficulty }) => void;
  'room:removeBot': (payload: { botId: string }) => void;
  'room:kick': (payload: { targetPlayerId: string }) => void;
  'room:startGame': () => void;
  'room:playVsBots': (payload: {
    playerName: string;
    avatar: string;
    playerToken: string;
    difficulty?: BotDifficulty;
    mapType?: MapType;
  }) => void;
  'room:quickMatch': (payload: {
    playerName: string;
    avatar: string;
    playerToken: string;
    mapType?: MapType;
  }) => void;
  'room:chat': (payload: { text: string }) => void;
  'game:placeSettlement': (payload: { vertexId: string }) => void;
  'game:placeRoad': (payload: { edgeId: string }) => void;
  'game:rollDice': () => void;
  'game:discard': (payload: { resources: ResourceMap }) => void;
  'game:moveRobber': (payload: { hexId: string }) => void;
  'game:stealFrom': (payload: { targetPlayerId: string }) => void;
  'game:buildRoad': (payload: { edgeId: string }) => void;
  'game:buildSettlement': (payload: { vertexId: string }) => void;
  'game:upgradeCity': (payload: { vertexId: string }) => void;
  'game:buyDevCard': () => void;
  'game:playDevCard': (payload: { cardId: string }) => void;
  'game:selectYearOfPlenty': (payload: { resources: [ResourceType, ResourceType] }) => void;
  'game:selectMonopoly': (payload: { resource: ResourceType }) => void;
  'game:bankTrade': (
    payload: { give: ResourceType; giveAmount: number; receive: ResourceType },
    reply: (result: GameActionResult) => void
  ) => void;
  'game:createTradeOffer': (payload: {
    give: ResourceMap;
    want: ResourceMap;
    targetPlayerIds: string[] | null;
    counterOfId?: string;
  }, reply: (result: GameActionResult) => void) => void;
  'game:respondTrade': (payload: { tradeId: string; response: 'accepted' | 'declined' }) => void;
  'game:confirmTrade': (payload: { tradeId: string; acceptedByPlayerId: string }) => void;
  'game:cancelTrade': (payload: { tradeId: string }) => void;
  'game:endTurn': () => void;
  'game:rematch': () => void;
}

export interface ServerToClientEvents {
  'lobby:rooms': (rooms: RoomSummary[]) => void;
  'room:joined': (payload: { code: string; playerId: string }) => void;
  'room:state': (room: RoomState) => void;
  'room:kicked': (payload: { reason: string }) => void;
  'game:state': (state: ClientGameState) => void;
  'game:chat': (msg: ChatMessage) => void;
  'game:error': (payload: { message: string }) => void;
}
