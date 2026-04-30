import { useState, useCallback, useEffect } from "react";
import type { GameState, Square, Move } from "../types";
import { initialGameState } from "../game/state";
import { makeMove } from "../game/chessEngine";
import { isLegalMove } from "../game/rules";
import { callLsStudioAI, LSStudioRequest } from "../api/lsStudio";

export interface AnalysisInfo {
  score?: number;
  depth?: number;
  pv?: string[];
}

export default function useChessGame(selectedModelId: string | null) {
  const [state, setState] = useState<GameState>(initialGameState);
  const [selected, setSelected] = useState<Square | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisInfo | null>(null);

  // Human move handler
  const handleSquareClick = useCallback(
    (sq: Square) => {
      if (!selected) {
        const piece = state.board[sq];
        if (piece && piece.color === state.turn) {
          setSelected(sq);
        }
        return;
      }

      const move: Move = { from: selected, to: sq };
      // clear previous AI analysis when player acts
      setAnalysis(null);

      if (isLegalMove(state, move)) {
        const newState = makeMove(state, move);
        setState(newState);
      }
      setSelected(null);
    },
    [selected, state]
  );

  // AI turn – we assume AI always plays black ("b")
  useEffect(() => {
    if (!selectedModelId) return; // no model chosen yet
    if (state.turn !== "b") return; // only request when it's black's turn
    if (state.history.length === 0) return; // wait for at least one human move

    const aiColor: "w" | "b" = state.turn;
    const request: LSStudioRequest = {
      modelId: selectedModelId,
      board: state.board as any,
      turn: aiColor,
      lastMove: state.history[state.history.length - 1],
    };

    (async () => {
      try {
        const resp = await callLsStudioAI(request);
        const aiMove: Move = { from: resp.move.from as Square, to: resp.move.to as Square };
        if (resp.move.promotion) aiMove.promotion = resp.move.promotion as any;
        const newState = makeMove(state, aiMove);
        setState(newState);
        setAnalysis({ score: resp.score, depth: resp.depth, pv: resp.pv });
      } catch (e) {
        console.error("AI request failed", e);
      }
    })();
  }, [state.turn, state.history, selectedModelId]);

  return { state, selected, onSquareClick: handleSquareClick, analysis };
}
