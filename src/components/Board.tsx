import React from "react";
import type { Board, Square } from "../types";
import PieceComponent from "./Piece";

interface Props {
  board: Board;
  onSquareClick?: (square: Square) => void;
  selectedSquare?: Square;
}

const files = ["a","b","c","d","e","f","g","h"]; // left to right

export default function BoardComponent({ board, onSquareClick, selectedSquare }: Props) {
  const squares: Square[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    for (const file of files) {
      squares.push(`${file}${rank}` as Square);
    }
  }

  return (
    <div className="grid grid-cols-8 gap-0 w-full max-w-md mx-auto">
      {squares.map((sq) => {
        const piece = board[sq];
        const isDark = (files.indexOf(sq[0]) + parseInt(sq[1])) % 2 === 1;
        const bgClass = isDark ? "bg-gray-600" : "bg-gray-200";
        const highlight = selectedSquare === sq ? "ring-4 ring-blue-500" : "";
        return (
          <div
            key={sq}
            className={`${bgClass} aspect-square flex items-center justify-center cursor-pointer ${highlight}`}
            onClick={() => onSquareClick && onSquareClick(sq)}
          >
            {piece && <PieceComponent piece={piece} />}
          </div>
        );
      })}
    </div>
  );
}
