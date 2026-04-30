// src/game/rules.ts
import type { GameState, Move, Square, Piece, Color } from "../types";
import { cloneBoard } from "./chessEngine";

/**
 * Determine if a move is legal according to basic chess rules.
 * This implementation covers standard piece movement and simple checks for
 * staying on the board, not capturing own pieces, and pawn forward moves.
 * Advanced rules (castling, en‑passant, promotion handling, check detection)
 * are left as TODOs for further refinement.
 */
export function isLegalMove(state: GameState, move: Move): boolean {
  const piece = state.board[move.from];
  if (!piece) return false; // no piece at source
  const target = state.board[move.to];
  if (target && target.color === piece.color) return false; // cannot capture own

  const fileDiff = move.to.charCodeAt(0) - move.from.charCodeAt(0);
  const rankDiff = parseInt(move.to[1]) - parseInt(move.from[1]);
  const absFile = Math.abs(fileDiff);
  const absRank = Math.abs(rankDiff);

  switch (piece.type) {
    case "p": // pawn
      return isLegalPawnMove(state, piece.color, move, fileDiff, rankDiff, target);
    case "r": // rook
      if (fileDiff !== 0 && rankDiff !== 0) return false;
      return isPathClear(state.board, move.from, move.to);
    case "n": // knight
      return (absFile === 1 && absRank === 2) || (absFile === 2 && absRank === 1);
    case "b": // bishop
      if (absFile !== absRank) return false;
      return isPathClear(state.board, move.from, move.to);
    case "q": // queen combines rook and bishop
      if (fileDiff === 0 || rankDiff === 0 || absFile === absRank) {
        return isPathClear(state.board, move.from, move.to);
      }
      return false;
    case "k": // king (no castling yet)
      return (absFile <= 1 && absRank <= 1);
    default:
      return false;
  }
}

function isLegalPawnMove(
  state: GameState,
  color: Color,
  move: Move,
  fileDiff: number,
  rankDiff: number,
  target: Piece | null
): boolean {
  const direction = color === "w" ? 1 : -1;
  // Simple forward one square
  if (fileDiff === 0 && rankDiff === direction && !target) return true;
  // Initial double step
  const startRank = color === "w" ? 2 : 7;
  if (
    fileDiff === 0 &&
    rankDiff === 2 * direction &&
    parseInt(move.from[1]) === startRank &&
    !target &&
    // Ensure square in between is empty
    state.board[`${move.from[0]}${parseInt(move.from[1]) + direction}` as Square] === null
  ) {
    return true;
  }
  // Captures diagonally
  if (Math.abs(fileDiff) === 1 && rankDiff === direction && target && target.color !== color) {
    return true;
  }
  // TODO: en‑passant handling
  return false;
}

/**
 * Verify that squares between `from` and `to` are empty (excluding endpoints).
 * Works for straight lines (rook, bishop, queen).
 */
function isPathClear(board: Record<string, Piece | null>, from: Square, to: Square): boolean {
  const fileStep = Math.sign(to.charCodeAt(0) - from.charCodeAt(0));
  const rankStep = Math.sign(parseInt(to[1]) - parseInt(from[1]));

  let curFile = from.charCodeAt(0) + fileStep;
  let curRank = parseInt(from[1]) + rankStep;

  while (curFile !== to.charCodeAt(0) || curRank !== parseInt(to[1])) {
    const sq = `${String.fromCharCode(curFile)}${curRank}` as Square;
    if (board[sq] !== null) return false;
    curFile += fileStep;
    curRank += rankStep;
  }
  return true;
}
