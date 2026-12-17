# Tower of Hanoi stack challenge (BIC2214)

A browser game built with plain HTML, CSS and JavaScript. No libraries, no build step.
## Run it on your computer

1. Unzip `tower-of-hanoi.zip`.
2. Open the `tower-of-hanoi` folder and double-click `index.html`. It opens in Edge or Chrome.
3. Make the browser window full screen (F11) so the whole game fits one screen with no scrolling.

No install and no server are needed. With internet the Inter font loads; offline it falls back to Segoe UI.

Later you can host the same folder on GitHub Pages (steps at the end).

## Code map

| File | What it holds | Brief / rubric link |
|---|---|---|
| `js/stack.js` | `Stack` class: `push`, `pop`, `peek`, `isEmpty` (all O(1)) | Data structures, each peg is a stack |
| `js/solver.js` | `minMoves(n)` = 2^n − 1, recursive `solveHanoi(n, from, to, via)` that records the call stack for every move, `nextOptimalMove()` for hints | Recursion, T(n) = 2T(n−1) + 1 |
| `js/game.js` | `HanoiGame` model: three `Stack` pegs, `move()` with the LIFO and size rules, `undo()`, `hint()` | Core rules, illegal-move messages |
| `js/timer.js` | `ChallengeTimer`: 20:00 countdown, alerts at 05:00 and 01:00, timeout callback. Uses the real clock, never pauses | Timer criterion |
| `js/app.js` | Controller and view: draws pegs and disks, click and drag input, move log, hint/undo/restart/difficulty, victory modal, Time's up summary, Learning Mode | Controls, learning mode, UI |
| `index.html` | Page layout: header with timer, Challenge tab, Learning Mode tab, modals | |
| `style.css` | Layout and colours in the Meowmentum look: dark purple theme by default, a Light mode button for projectors, Inter font. On a laptop or desktop the whole app fits one screen (no page scrolling); disk size follows the board height. On a phone or small window it becomes a normal scrolling page | Responsive design |

The model (`stack.js`, `solver.js`, `game.js`, `timer.js`) never touches the page. `app.js` reads input, calls the model, then redraws. This split is the architecture to describe in the report.

## Features checked against the brief

- Peg A — Source, Peg B — Spare, Peg C — Target. 3 disks start on Peg A. Disk 1 green, Disk 2 purple, Disk 3 red, Disk 4 orange, Disk 5 blue (Meowmentum's habit colours).
- Click a peg to pick up its top disk, click another peg to drop it. Dragging the top disk also works. Keys A, B, C work too.
- Illegal moves are blocked with a reason, logged in red, and the move counter does not change.
- Challenge length: pick 5, 10, 20 or 30 minutes next to the timer before you press Start. 20 minutes is the default because the brief asks for it; the picker locks once the challenge starts.
- Timer starts on Start Challenge and never pauses (hints, undo, restart, difficulty change, Learning Mode).
- Alerts at 05:00 and 01:00. At 00:00 everything locks, autoplay stops, and the Final Summary shows puzzles completed, levels cleared, total moves, total hints.
- Difficulty 3, 4, 5 disks (minimum 7, 15, 31). Victory screen compares your moves with the minimum and offers the next level.
- Pause (button or key P): freezes the board and Auto-solve. By default the 20-minute timer keeps running, because the brief says it must run continuously. To make Pause stop the timer too, set `PAUSE_STOPS_TIMER = true` at the top of `js/app.js` (this may cost Timer marks).
- Auto-solve: plays the optimal moves from wherever the disks are now, one every 0.6 s, using the recursive `nextOptimalMove()` in `js/solver.js`. Press Stop to take over again. An auto-solved puzzle is not counted as a puzzle you solved. It stops at 00:00 like everything else.
- Learning Mode: Previous, Next, Autoplay, Pause, Reset. Each step shows the pop/push and the recursive call stack. Click any step in the list to jump to it.

## Shorter timer for the video

Add `?start=70` to the address (seconds) to start the timer at 01:10, so the 1-minute alert and the timeout fit in the video. `?start=310` also shows the 5-minute alert.
You can also add `#demo-70` to the end of the address.

## Test cases (report section 4)

| ID | Steps | Expected | Result |
|---|---|---|---|
| TC-01 | Start, click empty Peg B as the source | "Source peg contains no disks." Counter stays 0 | Pass |
| TC-02 | Move Disk 1 A→C, then try Disk 2 A→C | Blocked: "Disk 2 cannot be placed on top of smaller Disk 1." Counter stays 1, invalid move logged | Pass |
| TC-03 | Let the timer reach 00:00 | Board and controls lock, Time's up summary shows | Pass |
| TC-04 | Make 5 moves, press Undo | Board returns to the state after move 4, counter shows 4 | Pass |
| TC-05 | Run Learning Mode autoplay while the challenge runs | Timer keeps counting down; at 00:00 autoplay stops | Pass |

Also checked: the 3-disk solver gives the brief's 7 moves (A→C, A→B, C→B, A→C, B→A, B→C, A→C), and pressing Hint from any position solves 3, 4 and 5 disks in the minimum moves.

## Put it on GitHub Pages

1. On github.com, create a new public repository, for example `tower-of-hanoi`.
2. Upload every file in this folder (keep the `js` folder) with "Add file → Upload files", then Commit.
3. Go to Settings → Pages. Under "Build and deployment", pick "Deploy from a branch", branch `main`, folder `/ (root)`, Save.
4. After about a minute the link shows at the top of that page, like `https://<your-username>.github.io/tower-of-hanoi/`.
