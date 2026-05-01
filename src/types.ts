export type View = 'home' | 'game' | 'settings' | 'online_lobby';
export type GameMode = 'pvp' | 'pve' | 'eve' | 'online';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type LobbyTab = 'list' | 'create' | 'join';
export type WarmupStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface AiConfig {
  endpoint: string;
  model: string;
  provider: string;
  apiKey: string;
}

export interface OnlineRoom {
  roomId: string;
  name: string;
  status: 'waiting' | 'playing' | 'finished';
  white: { nickname: string } | null;
  black: { nickname: string } | null;
  fen: string;
  history: string[];
  lastMove: { from: string; to: string } | null;
  clocks: { w: number; b: number };
  spectatorCount?: number;
}

export interface RoomSummary {
  roomId: string;
  name: string;
  hasPassword: boolean;
  status: 'waiting' | 'playing' | 'finished';
  playerCount: number;
  spectatorCount: number;
}

export const DEFAULT_CONFIG: AiConfig = {
  endpoint: 'http://192.168.50.62:1234/v1',
  model: '',
  provider: 'lm-studio',
  apiKey: '',
};

export const CLOCK_INIT = 10 * 60;

export const BOARD_THEMES = [
  {
    id: 'classic',
    light: '#eeeed2', dark: '#769656',
    coordinateLight: '#5f7f45', coordinateDark: '#f3f4d8',
    selected: 'rgba(124, 58, 237, 0.42)', lastMove: 'rgba(59, 130, 246, 0.28)',
    opponentLastMove: 'rgba(245, 158, 11, 0.55)', opponentRing: 'rgba(251, 191, 36, 0.9)',
    option: 'rgba(16, 185, 129, 0.62)', capture: 'rgba(16, 185, 129, 0.82)',
  },
  {
    id: 'walnut',
    light: '#f0d9b5', dark: '#b58863',
    coordinateLight: '#8a5d3a', coordinateDark: '#f8ead8',
    selected: 'rgba(124, 58, 237, 0.42)', lastMove: 'rgba(37, 99, 235, 0.28)',
    opponentLastMove: 'rgba(234, 88, 12, 0.5)', opponentRing: 'rgba(251, 146, 60, 0.9)',
    option: 'rgba(5, 150, 105, 0.62)', capture: 'rgba(5, 150, 105, 0.82)',
  },
  {
    id: 'paper',
    light: '#f8fafc', dark: '#94a3b8',
    coordinateLight: '#64748b', coordinateDark: '#f8fafc',
    selected: 'rgba(124, 58, 237, 0.38)', lastMove: 'rgba(37, 99, 235, 0.24)',
    opponentLastMove: 'rgba(217, 119, 6, 0.46)', opponentRing: 'rgba(245, 158, 11, 0.95)',
    option: 'rgba(5, 150, 105, 0.62)', capture: 'rgba(5, 150, 105, 0.82)',
  },
  {
    id: 'blue',
    light: '#dbeafe', dark: '#3b82f6',
    coordinateLight: '#2563eb', coordinateDark: '#eff6ff',
    selected: 'rgba(124, 58, 237, 0.42)', lastMove: 'rgba(15, 23, 42, 0.22)',
    opponentLastMove: 'rgba(250, 204, 21, 0.5)', opponentRing: 'rgba(254, 240, 138, 0.95)',
    option: 'rgba(16, 185, 129, 0.65)', capture: 'rgba(16, 185, 129, 0.85)',
  },
  {
    id: 'midnight',
    light: '#4a4a5a', dark: '#1e1e2e',
    coordinateLight: '#6b6b80', coordinateDark: '#3a3a4a',
    selected: 'rgba(139, 92, 246, 0.55)', lastMove: 'rgba(99, 102, 241, 0.38)',
    opponentLastMove: 'rgba(245, 158, 11, 0.55)', opponentRing: 'rgba(251, 191, 36, 0.9)',
    option: 'rgba(52, 211, 153, 0.65)', capture: 'rgba(52, 211, 153, 0.85)',
  },
  {
    id: 'purple',
    light: '#e8d5f5', dark: '#7c3aed',
    coordinateLight: '#5b21b6', coordinateDark: '#f3e8ff',
    selected: 'rgba(16, 185, 129, 0.48)', lastMove: 'rgba(37, 99, 235, 0.3)',
    opponentLastMove: 'rgba(234, 88, 12, 0.5)', opponentRing: 'rgba(251, 146, 60, 0.9)',
    option: 'rgba(16, 185, 129, 0.65)', capture: 'rgba(16, 185, 129, 0.85)',
  },
  {
    id: 'forest',
    light: '#d4e8c2', dark: '#4a7a3a',
    coordinateLight: '#3a5e2c', coordinateDark: '#eaf5e0',
    selected: 'rgba(124, 58, 237, 0.42)', lastMove: 'rgba(37, 99, 235, 0.28)',
    opponentLastMove: 'rgba(220, 38, 38, 0.5)', opponentRing: 'rgba(248, 113, 113, 0.9)',
    option: 'rgba(234, 179, 8, 0.65)', capture: 'rgba(234, 179, 8, 0.85)',
  },
  {
    id: 'coral',
    light: '#fde8e0', dark: '#c0614a',
    coordinateLight: '#943d2c', coordinateDark: '#fff0eb',
    selected: 'rgba(124, 58, 237, 0.42)', lastMove: 'rgba(37, 99, 235, 0.28)',
    opponentLastMove: 'rgba(5, 150, 105, 0.5)', opponentRing: 'rgba(52, 211, 153, 0.9)',
    option: 'rgba(16, 185, 129, 0.65)', capture: 'rgba(16, 185, 129, 0.85)',
  },
  {
    id: 'marble',
    light: '#f2ede8', dark: '#8c7b6e',
    coordinateLight: '#6b5c52', coordinateDark: '#faf8f5',
    selected: 'rgba(124, 58, 237, 0.42)', lastMove: 'rgba(37, 99, 235, 0.28)',
    opponentLastMove: 'rgba(217, 119, 6, 0.46)', opponentRing: 'rgba(245, 158, 11, 0.95)',
    option: 'rgba(5, 150, 105, 0.62)', capture: 'rgba(5, 150, 105, 0.82)',
  },
] as const;

export type BoardThemeId = typeof BOARD_THEMES[number]['id'];

export const PIECE_THEMES = [
  { id: 'cburnett',    name: 'Cburnett' },
  { id: 'merida',      name: 'Merida' },
  { id: 'alpha',       name: 'Alpha' },
  { id: 'staunty',     name: 'Staunty' },
  { id: 'maestro',     name: 'Maestro' },
  { id: 'tatiana',     name: 'Tatiana' },
  { id: 'companion',   name: 'Companion' },
  { id: 'chess7',      name: 'Chess7' },
  { id: 'horsey',      name: 'Horsey' },
  { id: 'pixel',       name: 'Pixel' },
  { id: 'mpchess',     name: 'MPChess' },
  { id: 'letter',      name: 'Letter' },
  { id: 'dubrovny',    name: 'Dubrovny' },
  { id: 'kosal',       name: 'Kosal' },
  { id: 'pirouetti',   name: 'Pirouetti' },
  { id: 'fresca',      name: 'Fresca' },
  { id: 'governor',    name: 'Governor' },
  { id: 'fantasy',     name: 'Fantasy' },
  { id: 'icpieces',    name: 'IC Pieces' },
  { id: 'shapes',      name: 'Shapes' },
  { id: 'spatial',     name: 'Spatial' },
  { id: 'reillycraig', name: 'Reilly Craig' },
  { id: 'riohacha',    name: 'Riohacha' },
] as const;

export type PieceThemeId = typeof PIECE_THEMES[number]['id'];

export function getStoredBoardTheme(): BoardThemeId {
  const stored = localStorage.getItem('chess_board_theme');
  return BOARD_THEMES.some(t => t.id === stored) ? stored as BoardThemeId : 'classic';
}

export function getStoredPieceTheme(): PieceThemeId {
  const stored = localStorage.getItem('chess_piece_theme');
  return PIECE_THEMES.some(t => t.id === stored) ? stored as PieceThemeId : 'cburnett';
}
