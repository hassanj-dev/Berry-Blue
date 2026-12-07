// Rules of the two room games. Pure functions: no database, no browser. The server runs them to check
// every move, and the page uses the same types to draw the board.

export type RoomGame = "tictactoe" | "connect4";
export type Seat = 0 | 1;
export type Cell = Seat | null;

export type RoomState = {
  // Which seats are taken. Seat 0 is the player who made the room.
  joined: [boolean, boolean];
  status: "waiting" | "playing" | "finished";
  turn: Seat;
  winner: Seat | "draw" | null;
  // Tic-tac-toe: 9 cells. Connect 4: 42 cells, row by row from the top (7 columns, 6 rows).
  board: Cell[];
  // The cells that made the win, for highlighting.
  winLine: number[] | null;
  // Who started this round. It alternates on a rematch.
  starter: Seat;
  scores: [number, number];
  lastMove: number | null;
};

export const GAMES: { id: RoomGame; name: string; blurb: string }[] = [
  {
    id: "tictactoe",
    name: "Tic-Tac-Toe",
    blurb: "Three in a row wins. Quick, one round at a time.",
  },
  {
    id: "connect4",
    name: "Connect 4",
    blurb: "Drop discs and line up four before your friend does.",
  },
];

export function isRoomGame(value: unknown): value is RoomGame {
  return value === "tictactoe" || value === "connect4";
}

export const C4_COLS = 7;
export const C4_ROWS = 6;

function emptyBoard(game: RoomGame): Cell[] {
  return Array<Cell>(game === "tictactoe" ? 9 : C4_COLS * C4_ROWS).fill(null);
}

export function newRoomState(game: RoomGame): RoomState {
  return {
    joined: [true, false],
    status: "waiting",
    turn: 0,
    winner: null,
    board: emptyBoard(game),
    winLine: null,
    starter: 0,
    scores: [0, 0],
    lastMove: null,
  };
}

const TTT_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function tttWinLine(board: Cell[]): number[] | null {
  for (const line of TTT_LINES) {
    const [a, b, c] = line;
    if (board[a] !== null && board[a] === board[b] && board[a] === board[c]) return line;
  }
  return null;
}

function c4WinLine(board: Cell[], index: number): number[] | null {
  const player = board[index];
  if (player === null) return null;
  const row = Math.floor(index / C4_COLS);
  const col = index % C4_COLS;

  for (const [dr, dc] of [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ]) {
    const line = [index];
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < C4_ROWS && c >= 0 && c < C4_COLS && board[r * C4_COLS + c] === player) {
        line.push(r * C4_COLS + c);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (line.length >= 4) return line.slice(0, 4);
  }
  return null;
}

export type MoveResult = { ok: true; state: RoomState } | { ok: false; error: string };

// move: tic-tac-toe = cell number 0 to 8. Connect 4 = column number 0 to 6.
export function applyMove(game: RoomGame, state: RoomState, seat: Seat, move: unknown): MoveResult {
  if (state.status !== "playing") return { ok: false, error: "The game is not running." };
  if (state.turn !== seat) return { ok: false, error: "It is not your turn." };
  if (typeof move !== "number" || !Number.isInteger(move)) {
    return { ok: false, error: "Invalid move." };
  }

  const board = [...state.board];
  let index: number;

  if (game === "tictactoe") {
    if (move < 0 || move > 8) return { ok: false, error: "Invalid move." };
    if (board[move] !== null) return { ok: false, error: "That square is taken." };
    index = move;
  } else {
    if (move < 0 || move >= C4_COLS) return { ok: false, error: "Invalid move." };
    let row = C4_ROWS - 1;
    while (row >= 0 && board[row * C4_COLS + move] !== null) row -= 1;
    if (row < 0) return { ok: false, error: "That column is full." };
    index = row * C4_COLS + move;
  }

  board[index] = seat;
  const winLine = game === "tictactoe" ? tttWinLine(board) : c4WinLine(board, index);
  const full = board.every((cell) => cell !== null);

  const next: RoomState = {
    ...state,
    board,
    lastMove: index,
    winLine,
    turn: seat === 0 ? 1 : 0,
  };

  if (winLine) {
    next.status = "finished";
    next.winner = seat;
    const scores: [number, number] = [state.scores[0], state.scores[1]];
    scores[seat] += 1;
    next.scores = scores;
  } else if (full) {
    next.status = "finished";
    next.winner = "draw";
  }

  return { ok: true, state: next };
}

// A new round. The other player starts, and the scores stay.
export function rematch(game: RoomGame, state: RoomState): MoveResult {
  if (state.status !== "finished") return { ok: false, error: "The round is not over yet." };
  const starter: Seat = state.starter === 0 ? 1 : 0;
  return {
    ok: true,
    state: {
      ...state,
      status: "playing",
      board: emptyBoard(game),
      winner: null,
      winLine: null,
      lastMove: null,
      starter,
      turn: starter,
    },
  };
}

// Light checks for state read back from the database (jsonb can hold anything).
export function isRoomState(value: unknown): value is RoomState {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<RoomState>;
  return (
    Array.isArray(s.board) &&
    Array.isArray(s.joined) &&
    Array.isArray(s.scores) &&
    (s.status === "waiting" || s.status === "playing" || s.status === "finished")
  );
}
