// Chess piece and game state type definitions
export type Square = `${string}${number}`; // e.g., "a1" .. "h8"
export type PieceType = 'p' | 'r' | 'n' | 'b' | 'q' | 'k';
export type Color = 'w' | 'b';

export interface Piece {
  type: PieceType;
  color: Color;
}

export type Board = Record<Square, Piece | null>;

export interface CastlingRights {
  wK: boolean; // white king-side
  wQ: boolean; // white queen-side
  bK: boolean; // black king-side
  bQ: boolean; // black queen-side
}

export interface Move {
  from: Square;
  to: Square;
  promotion?: PieceType; // for pawn promotion
}

export interface GameState {
  board: Board;
  turn: Color;
  castling: CastlingRights;
  enPassant: Square | null;
  history: Move[];
  status: 'playing' | 'check' | 'mate' | 'draw';
  winner?: Color;
}
