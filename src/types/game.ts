export type GameState =
  | 'INTRO'
  | 'MODE_SELECT'
  | 'ONLINE_LOBBY'
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';

export type GameMode = '1P_AI' | '2P_LOCAL' | 'ONLINE';
export type PacingMode = 'TURN_BASED' | 'SIMULTANEOUS';
export type AIDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type ArenaId = 'study' | 'art' | 'exam' | 'lab' | 'geometry' | 'library';
export type PlayerId = 1 | 2;

export type PenStyle =
  | 'ballpoint'
  | 'fountain'
  | 'marker'
  | 'gel'
  | 'drafting';

export type PowerdriveKind =
  | 'fireball'
  | 'thunderstrike'
  | 'shockwave'
  | 'ricochet_orb'
  | 'rail_beam';

export interface PowerdriveSpec {
  kind: PowerdriveKind;
  name: string;
  description: string;
  color: string;
}

export interface PowerdriveEffect {
  id: string;
  kind: PowerdriveKind;
  owner: PlayerId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  bouncesLeft: number;
  hitApplied: boolean;
  color: string;
}

export interface PenSpec {
  id: string;
  name: string;
  tagline: string;
  style: PenStyle;
  length: number;
  radius: number;
  mass: number;
  restitution: number;
  friction: number;
  powerMultiplier: number;
  unlockCost: number;
  material: 'plastic' | 'brass' | 'rubber';
  statPower: number; // 1-5 UI bar
  statSpeed: number; // 1-5 UI bar
  statBounce: number; // 1-5 UI bar
  powerdrive: PowerdriveSpec;
}

export interface RectObstacle {
  id: string;
  kind: 'eraser' | 'ruler';
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  restitution: number;
  label?: string;
  color: string;
  accentColor: string;
}

export interface CircleObstacle {
  id: string;
  kind: 'compass_pivot' | 'sharpener';
  x: number;
  y: number;
  radius: number;
  restitution: number;
  color: string;
  accentColor: string;
}

export type ArenaObstacle = RectObstacle | CircleObstacle;

export interface InkPuddle {
  id: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
  color: string;
  dragFactor: number;
}

export type PowerUpKind = 'power' | 'heavy' | 'bounce';

export interface DeskPowerUp {
  id: string;
  kind: PowerUpKind;
  x: number;
  y: number;
  radius: number;
  bobPhase: number;
}

export interface DeskRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ArenaSpec {
  id: ArenaId;
  name: string;
  subtitle: string;
  hazardSummary: string;
  deskRect: DeskRect;
  woodBase: string;
  woodGrain: string;
  woodBevel: string;
  matRect?: DeskRect;
  matStyle: 'notebook' | 'sketchpad' | 'exam_sheet' | 'graph' | 'blueprint' | 'leather';
  warningBorder: boolean;
  obstacles: ArenaObstacle[];
  puddles: InkPuddle[];
}

export interface PenEntity {
  player: PlayerId;
  spec: PenSpec;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  halfLength: number;
  radius: number;
  mass: number;
  baseMass: number;
  inertia: number;
  restitution: number;
  baseRestitution: number;
  friction: number;
  powerScale: number;
  falling: boolean;
  fallProgress: number; // 0 to 1
  fallVx: number;
  fallVy: number;
  stamina: number; // 0 to 100 for SIMULTANEOUS mode
  specialCharge: number; // 0 to 100 built by pen hits, triggers Right-Click Overdrive
  overdriveTimer: number; // active overdrive dash seconds remaining
  powerBoostReady: boolean;
  heavyTurns: number;
  bouncyTurns: number;
  inInk: boolean;
  nearEdge: boolean;
  primaryColor: string;
  secondaryColor: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  kind: 'spark' | 'dust' | 'ink' | 'star';
  rotation: number;
  vRot: number;
}

export interface FloatingCallout {
  text: string;
  x: number;
  y: number;
  vy: number;
  alpha: number;
  scale: number;
  color: string;
}

export interface MatchConfig {
  mode: GameMode;
  pacing: PacingMode;
  aiDifficulty: AIDifficulty;
  arenaId: ArenaId;
  roundsToWin: number;
  cpuLevel?: number;
}

export interface CpuLevelSpec {
  level: number;
  name: string;
  arenaId: ArenaId;
  aiDifficulty: AIDifficulty;
  cpuPenId: string;
  roundsToWin: number;
  coinReward: number;
  cpuMassScale: number;
  cpuPowerScale: number;
  cpuStaminaRate: number;
  cpuReactionSec: number;
}

export interface PlayerProfile {
  coins: number;
  wins: number;
  streak: number;
  bestStreak: number;
  cpuLevel: number;
  maxCpuLevelUnlocked: number;
  unlockedPenIds: string[];
  selectedP1Pen: string;
  selectedP2Pen: string;
  audioMuted: boolean;
}

export interface HudSnapshot {
  p1Score: number;
  p2Score: number;
  currentRound: number;
  roundsToWin: number;
  activeTurn: PlayerId;
  turnNumber: number;
  isSettling: boolean;
  aiThinking: boolean;
  p1Stamina: number;
  p2Stamina: number;
  p1SpecialCharge: number;
  p2SpecialCharge: number;
  p1PowerBoost: boolean;
  p2PowerBoost: boolean;
  p1HeavyActive: boolean;
  p2HeavyActive: boolean;
  p1BouncyActive: boolean;
  p2BouncyActive: boolean;
  p1NearEdge: boolean;
  p2NearEdge: boolean;
  lastRoundWinner: PlayerId | null;
  lastKnockoutReason: string;
  reviveUsedThisMatch: boolean;
}

export interface OnlinePenNetState {
  player: PlayerId;
  penId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  falling: boolean;
  fallProgress: number;
  stamina: number;
  specialCharge: number;
  overdriveTimer: number;
  powerBoostReady: boolean;
  heavyTurns: number;
  bouncyTurns: number;
  nearEdge: boolean;
  inInk: boolean;
}

export interface OnlineRoomInfo {
  roomCode: string;
  myPlayer: PlayerId;
  hostConnected: boolean;
  guestConnected: boolean;
  p1PenId: string;
  p2PenId: string;
  arenaId: ArenaId;
  pacing: PacingMode;
  roundsToWin: number;
  phase: 'WAITING' | 'PLAYING' | 'ROUND_SUMMARY' | 'GAME_OVER';
}

export interface OnlineStateSync {
  seq: number;
  serverTime: number;
  p1AckSeq: number;
  p2AckSeq: number;
  pens: [OnlinePenNetState, OnlinePenNetState];
  powerUps: DeskPowerUp[];
  powerdrives: PowerdriveEffect[];
  p1Score: number;
  p2Score: number;
  currentRound: number;
  roundsToWin: number;
  activeTurn: PlayerId;
  turnNumber: number;
  awaitingSettle: boolean;
  lastRoundWinner: PlayerId | null;
  lastKnockoutReason: string;
  phase: 'WAITING' | 'PLAYING' | 'ROUND_SUMMARY' | 'GAME_OVER';
}

export interface OnlineNetEvent {
  kind:
    | 'flick'
    | 'special_launch'
    | 'special_slam'
    | 'pen_clash'
    | 'obstacle'
    | 'ink_enter'
    | 'powerup'
    | 'fall';
  x: number;
  y: number;
  speed?: number;
  player?: PlayerId;
  matA?: 'plastic' | 'brass' | 'rubber';
  matB?: 'plastic' | 'brass' | 'rubber';
  obstacleKind?: ArenaObstacle['kind'];
  powerUpKind?: PowerUpKind;
  powerdriveKind?: PowerdriveKind;
  boosted?: boolean;
  mass?: number;
}
