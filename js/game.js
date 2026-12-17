/**
 * game.js — the game model (no drawing code here).
 *
 * Three pegs, each a Stack. A move is pop() from the source
 * and push() onto the target, only if the rules allow it:
 *   - the source must not be empty
 *   - a larger disk may never go on a smaller disk
 * Illegal moves change nothing: the move counter stays the same.
 */
var StackRef = typeof Stack !== "undefined" ? Stack : require("./stack.js").Stack;
var SolverRef = typeof solveHanoi !== "undefined"
  ? { minMoves, nextOptimalMove }
  : require("./solver.js");

const PEG_NAMES = { A: "Peg A", B: "Peg B", C: "Peg C" };

class HanoiGame {
  constructor(n = 3) {
    this.reset(n);
  }

  reset(n = this.n) {
    this.n = n;
    this.pegs = { A: new StackRef(), B: new StackRef(), C: new StackRef() };
    for (let d = n; d >= 1; d--) this.pegs.A.push(d); // biggest at bottom
    this.moves = 0;
    this.history = [];        // successful moves, used by Undo and the log
    this.invalidAttempts = 0;
    this.solved = false;
  }

  minMoves() {
    return SolverRef.minMoves(this.n);
  }

  /** Checks a move without doing it. Returns null if legal, or the reason. */
  checkMove(from, to) {
    if (from === to) return "Pick a different peg as the target.";
    const src = this.pegs[from];
    const dst = this.pegs[to];
    if (src.isEmpty()) return "Source peg contains no disks.";
    const disk = src.peek();
    const top = dst.peek();
    if (top !== null && top < disk) {
      return `Disk ${disk} cannot be placed on top of smaller Disk ${top}.`;
    }
    return null;
  }

  /**
   * Tries a move. Returns { ok: true, disk } or { ok: false, reason }.
   * On success: pop from source, push to target, moves + 1, log it.
   */
  move(from, to) {
    if (this.solved) return { ok: false, reason: "Puzzle already solved." };
    const reason = this.checkMove(from, to);
    if (reason) {
      this.invalidAttempts++;
      return { ok: false, reason };
    }
    const disk = this.pegs[from].pop();
    this.pegs[to].push(disk);
    this.moves++;
    this.history.push({ disk, from, to });
    this.solved = this.pegs.C.size() === this.n;
    return { ok: true, disk };
  }

  /** Undo the last successful move: pop from its target, push back. */
  undo() {
    if (this.history.length === 0) return null;
    const last = this.history.pop();
    const disk = this.pegs[last.to].pop();
    this.pegs[last.from].push(disk);
    this.moves--;
    this.solved = false;
    return last;
  }

  /** pos[d] = peg letter of disk d. */
  positions() {
    const pos = [];
    for (const p of ["A", "B", "C"]) {
      for (const d of this.pegs[p].toArray()) pos[d] = p;
    }
    return pos;
  }

  /** Optimal next move from the current position (for Hint). */
  hint() {
    if (this.solved) return null;
    return SolverRef.nextOptimalMove(this.positions(), this.n, "C");
  }
}

if (typeof module !== "undefined") module.exports = { HanoiGame, PEG_NAMES };
