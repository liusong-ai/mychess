import React from "react";
import type { AnalysisInfo } from "../hooks/useChessGame";

interface Props {
  analysis: AnalysisInfo;
}

export default function AnalysisPanel({ analysis }: Props) {
  const { score, depth, pv } = analysis;
  return (
    <div className="mt-4 p-3 border rounded bg-white shadow-sm w-full max-w-md">
      <h3 className="font-semibold mb-2">AI Analysis</h3>
      {score !== undefined && (
        <p>
          <strong>Score:</strong> {score > 0 ? "+" : ""}{score.toFixed(2)}
        </p>
      )}
      {depth !== undefined && (
        <p>
          <strong>Depth:</strong> {depth}
        </p>
      )}
      {pv && pv.length > 0 && (
        <div>
          <strong>Principal Variation:</strong>
          <ol className="list-decimal list-inside ml-4">
            {pv.map((move, i) => (
              <li key={i}>{move}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
