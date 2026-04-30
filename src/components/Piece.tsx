import React from "react";
import type { Piece } from "../types";

// Simple Unicode representation for each piece/color
const unicodeMap: Record<string, string> = {
  w_p: "♙",
  w_r: "♖",
  w_n: "♘",
  w_b: "♗",
  w_q: "♕",
  w_k: "♔",
  b_p: "♟︎",
  b_r: "♜",
  b_n: "♞",
  b_b: "♝",
  b_q: "♛",
  b_k: "♚",
};

interface Props {
  piece: Piece;
}

export default function PieceComponent({ piece }: Props) {
  const key = `${piece.color}_${piece.type}`;
  // Apply Tailwind colors: white pieces get a light gray with subtle glow, black pieces get dark gray
  const colorClass = piece.color === 'w' ? 'text-gray-100 drop-shadow-[0_2px_2px_rgba(255,255,255,0.5)]' : 'text-gray-800';
  return (
    <span className={`text-4xl select-none ${colorClass}`} aria-label={key}>
      {unicodeMap[key] ?? "?"}
    </span>
  );
}
