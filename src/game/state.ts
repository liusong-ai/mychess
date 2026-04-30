// src/game/state.ts
import type { Board, GameState, CastlingRights } from "../types";
import { initBoard, initialCastlingRights } from "./chessEngine";

export const initialGameState: GameState = {
  board: initBoard(),
  turn: "w",
  castling: { ...initialCastlingRights },
  enPassant: null,
  history: [],
  status: "playing",
};
