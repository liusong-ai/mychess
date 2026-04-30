// src/game/chessEngine.ts
import type { Board, Piece, Color, Square, CastlingRights, Move, GameState } from "../types";

/**
 * Initialize a standard chess starting board.
 */
export function initBoard(): Board {
  const empty: Board = {} as Board;
  // Fill all squares with null first
  const files = ["a","b","c","d","e","f","g","h"];
  for (let r = 1; r <= 8; r++) {
    for (const f of files) {
      const sq = `${f}${r}` as Square;
      empty[sq] = null;
    }
  }

  const backRank: Piece[] = [
    { type: "r", color: "w" },
    { type: "n", color: "w" },
    { type: "b", color: "w" },
    { type: "q", color: "w" },
    { type: "k", color: "w" },
    { type: "b", color: "w" },
    { type: "n", color: "w" },
    { type: "r", color: "w" },
  ];

  // Place white pieces
  files.forEach((f, i) => {
    const pawnSq = `${f}2` as Square;
    empty[pawnSq] = { type: "p", color: "w" };
    const backSq = `${f}1` as Square;
    empty[backSq] = backRank[i];
  });

  // Place black pieces (mirror)
  files.forEach((f, i) => {
    const pawnSq = `${f}7` as Square;
    empty[pawnSq] = { type: "p", color: "b" };
    const backSq = `${f}8` as Square;
    // clone piece and switch color
    const piece = { ...backRank[i], color: "b" as Color };
    empty[backSq] = piece;
  });

  return empty;
}

/** Default castling rights at start of game */
export const initialCastlingRights: CastlingRights = {
  wK: true,
  wQ: true,
  bK: true,
  bQ: true,
};

/** Helper to clone a board (shallow copy is fine because pieces are immutable) */
export function cloneBoard(board: Board): Board {
  return { ...board } as Board;
}

/** Simple move executor – does not validate legality, just updates the board */
export function makeMove(state: GameState, move: Move): GameState {
  const newBoard = cloneBoard(state.board);
  newBoard[move.to] = newBoard[move.from];
  newBoard[move.from] = null;

  // Handle pawn promotion if provided
  if (move.promotion && newBoard[move.to]) {
    newBoard[move.to] = { ...newBoard[move.to]!, type: move.promotion };
  }

  const nextTurn: Color = state.turn === "w" ? "b" : "w";

  return {
    ...state,
    board: newBoard,
    turn: nextTurn,
    history: [...state.history, move],
    // Reset enPassant after a non-pawn double move – will be set by rule engine elsewhere
    enPassant: null,
    status: "playing",
  };
}
