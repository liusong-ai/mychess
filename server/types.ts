export interface Player {
  socketId: string;
  nickname: string;
  token: string; // reconnection token
}

export interface Room {
  roomId: string;
  name: string;
  password: string;
  isPublic: boolean;
  status: 'waiting' | 'playing' | 'finished';
  white: Player | null;
  black: Player | null;
  spectators: string[]; // socket IDs
  fen: string;
  history: string[];
  lastMove: { from: string; to: string } | null;
  clocks: { w: number; b: number };
  clockInterval?: ReturnType<typeof setInterval>;
  createdAt: number;
}

export interface RoomSummary {
  roomId: string;
  name: string;
  hasPassword: boolean;
  status: Room['status'];
  playerCount: number;
  spectatorCount: number;
}
