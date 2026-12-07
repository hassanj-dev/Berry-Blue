"use client";

import { C4_COLS, C4_ROWS, type RoomGame, type RoomState, type Seat } from "@/lib/rooms/logic";

// Seat 0 and seat 1 look different in shape or colour, so the board is readable without colour too.
const c4Color = (seat: Seat) => (seat === 0 ? "bg-red-500" : "bg-amber-400");

export function RoomBoard({
  game,
  state,
  mySeat,
  canMove,
  onMove,
}: {
  game: RoomGame;
  state: RoomState;
  mySeat: Seat | null;
  canMove: boolean;
  onMove: (move: number) => void;
}) {
  const win = new Set(state.winLine ?? []);

  if (game === "tictactoe") {
    return (
      <div
        role="grid"
        aria-label="Tic-Tac-Toe board"
        className="mx-auto grid w-full max-w-[22rem] grid-cols-3 gap-2"
      >
        {state.board.map((cell, index) => {
          const open = canMove && cell === null;
          return (
            <button
              key={index}
              type="button"
              disabled={!open}
              onClick={() => onMove(index)}
              aria-label={
                cell === null
                  ? `Square ${index + 1}, empty`
                  : `Square ${index + 1}, ${cell === 0 ? "X" : "O"}`
              }
              className={
                "grid aspect-square place-items-center rounded-xl border text-5xl font-bold transition-colors " +
                (win.has(index) ? "border-brand bg-brand/20 " : "border-border bg-foreground/5 ") +
                (open ? "cursor-pointer hover:bg-foreground/10 " : "") +
                (cell === 0 ? "text-red-500" : "text-amber-400")
              }
            >
              {cell === 0 ? "X" : cell === 1 ? "O" : ""}
            </button>
          );
        })}
      </div>
    );
  }

  // Connect 4: the player taps a column, the server decides where the disc lands.
  return (
    <div className="mx-auto w-full max-w-md">
      <div
        role="grid"
        aria-label="Connect 4 board"
        className="grid gap-1.5 rounded-2xl bg-blue-700 p-2"
        style={{ gridTemplateColumns: `repeat(${C4_COLS}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: C4_COLS * C4_ROWS }, (_, index) => {
          const col = index % C4_COLS;
          const cell = state.board[index];
          const columnOpen = canMove && state.board[col] === null;
          return (
            <button
              key={index}
              type="button"
              tabIndex={index < C4_COLS ? 0 : -1}
              disabled={!columnOpen}
              onClick={() => onMove(col)}
              aria-label={
                cell === null
                  ? `Column ${col + 1}, empty`
                  : `Column ${col + 1}, ${cell === 0 ? "red" : "yellow"} disc`
              }
              className={
                "aspect-square rounded-full transition-colors " +
                (cell === null ? "bg-background " : c4Color(cell) + " ") +
                (win.has(index) ? "ring-4 ring-white " : "") +
                (columnOpen ? "cursor-pointer hover:brightness-125" : "")
              }
            />
          );
        })}
      </div>
      {mySeat !== null ? (
        <p className="mt-2 text-center text-xs text-muted">
          You are {mySeat === 0 ? "red" : "yellow"}. Tap a column to drop a disc.
        </p>
      ) : null}
    </div>
  );
}
