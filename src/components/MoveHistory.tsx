import React from "react";
import type { Move } from "../types";

interface Props {
  moves: Move[];
}

export default function MoveHistory({ moves }: Props) {
  return (
    <div className="p-4 bg-gray-50 rounded shadow overflow-y-auto max-h-48">
      <h3 className="font-semibold mb-2">Move History</h3>
      {moves.length === 0 ? (
        <p className="text-sm text-gray-500">No moves yet.</p>
      ) : (
        <ol className="list-decimal list-inside space-y-1">
          {moves.map((m, i) => (
            <li key={i} className="text-sm">
              {m.from}-{m.to}{m.promotion ? `=${m.promotion}` : ""}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
