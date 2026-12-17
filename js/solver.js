/**
 * solver.js — recursive Tower of Hanoi solver.
 *
 * hanoi(n, from, to, via):
 *   1. move the top n-1 disks from `from` to `via`   (sub-tower)
 *   2. move disk n from `from` to `to`               (one move)
 *   3. move the n-1 disks from `via` to `to`         (sub-tower)
 *
 * Moves: T(n) = 2T(n-1) + 1, T(1) = 1  =>  T(n) = 2^n - 1
 */

/** Minimum number of moves for n disks. */
function minMoves(n) {
  return Math.pow(2, n) - 1;
}

/**
 * Builds the full optimal move list.
 * Each move also records the recursive call stack at that moment,
 * so Learning Mode can show which sub-tower is being solved.
 */
function solveHanoi(n, from = "A", to = "C", via = "B") {
  const moves = [];
  const callStack = [];

  function hanoi(k, src, dst, aux) {
    if (k === 0) return;
    callStack.push(`hanoi(${k}, ${src}, ${dst}, ${aux})`);
    hanoi(k - 1, src, aux, dst);
    moves.push({
      disk: k,
      from: src,
      to: dst,
      depth: callStack.length,
      callStack: callStack.slice(),
    });
    hanoi(k - 1, aux, dst, src);
    callStack.pop();
  }

  hanoi(n, from, to, via);
  return moves;
}

/**
 * Hint: the optimal next move from ANY legal position.
 * pos[d] is the peg ("A"/"B"/"C") where disk d sits (d = 1 smallest).
 * To put disks 1..k on `target`:
 *   - if disk k is already on target, solve disks 1..k-1 onto target;
 *   - otherwise disks 1..k-1 must first go to the third peg,
 *     and once they are there, disk k moves to target.
 * Returns null when disks 1..k are already on target.
 */
function nextOptimalMove(pos, k, target) {
  if (k === 0) return null;
  if (pos[k] === target) return nextOptimalMove(pos, k - 1, target);
  const other = ["A", "B", "C"].find((p) => p !== pos[k] && p !== target);
  const sub = nextOptimalMove(pos, k - 1, other);
  return sub || { disk: k, from: pos[k], to: target };
}

if (typeof module !== "undefined") module.exports = { minMoves, solveHanoi, nextOptimalMove };
