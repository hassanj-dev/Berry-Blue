// The player's key for a room lives in this browser only. It is what proves "this is player 1".
const key = (code: string) => `bb-room-${code}`;

export function readToken(code: string): string | null {
  try {
    return localStorage.getItem(key(code));
  } catch {
    return null;
  }
}

export function saveToken(code: string, token: string) {
  try {
    localStorage.setItem(key(code), token);
  } catch {
    // storage blocked: the player can still play, but a page refresh loses the seat
  }
}
