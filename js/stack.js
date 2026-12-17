/**
 * stack.js — Stack ADT used for every peg.
 *
 * Each peg (A, B, C) is one Stack. The top of the stack is the top disk.
 * All operations are O(1) because they only touch the end of the array.
 *
 *   push(x)   put a disk on top            O(1)
 *   pop()     remove and return top disk   O(1)
 *   peek()    look at top disk, no change  O(1)
 *   isEmpty() true when no disks           O(1)
 */
class Stack {
  constructor() {
    this.items = [];
  }

  push(item) {
    this.items.push(item);
  }

  pop() {
    if (this.isEmpty()) {
      throw new Error("Stack underflow: cannot pop from an empty stack.");
    }
    return this.items.pop();
  }

  peek() {
    return this.isEmpty() ? null : this.items[this.items.length - 1];
  }

  isEmpty() {
    return this.items.length === 0;
  }

  size() {
    return this.items.length;
  }

  /** Bottom-to-top copy, used only for drawing. */
  toArray() {
    return this.items.slice();
  }

  clear() {
    this.items = [];
  }
}

if (typeof module !== "undefined") module.exports = { Stack };
