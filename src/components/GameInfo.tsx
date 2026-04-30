import React from "react";
import type { GameState } from "../types";

interface Props {
  state: GameState;
}

export default function GameInfo({ state }: Props) {
  const turn = state.turn === "w" ? "White" : "Black";
  const statusMap: Record<string, string> = {
    playing: "Playing",
    check: "Check!",
    mate: "Checkmate",
    draw: "Draw",
  };
  return (
    <div className="p-4 bg-gray-100 rounded shadow mb-4">
      <p className="font-semibold">Turn: {turn}</p>
      <p>Status: {statusMap[state.status] ?? state.status}</p>
      {state.winner && <p>Winner: {state.winner === "w" ? "White" : "Black"}</p>}
    </div>
  );
}
