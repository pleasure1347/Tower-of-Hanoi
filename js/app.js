/**
 * app.js — the controller and view.
 * Reads clicks/drags, calls the model (HanoiGame), then redraws.
 * The model never touches the page, so it can be tested on its own.
 */
{
  const $ = (id) => document.getElementById(id);
  const PEGS = ["A", "B", "C"];
  const ROLE = { A: "Source", B: "Spare", C: "Target" };
  const pegName = (p) => "Peg " + p;

  // ---------- Timer length (20:00 default, or a shorter demo start) ----------
  function startSeconds() {
    const q = new URLSearchParams(location.search).get("start");
    const h = location.hash.match(/^#demo-(\d+)$/);
    const v = q ? parseInt(q, 10) : h ? parseInt(h[1], 10) : NaN;
    return v > 0 && v <= 1200 ? v : 1200;
  }

  // ---------- Settings ----------
  // The brief says the 20-minute timer must run continuously, so by
  // default Pause only freezes the board and Auto-solve. Set this to
  // true if you want Pause to stop the clock too (may cost Timer marks).
  const PAUSE_STOPS_TIMER = false;
  const AUTO_SOLVE_MS = 600; // delay between Auto-solve moves

  // ---------- State ----------
  const game = new HanoiGame(3);
  const stats = { puzzles: 0, levels: new Set(), totalMoves: 0, hints: 0 };
  let started = false;
  let over = false;
  let selected = null;   // peg letter whose top disk is picked up
  let lastMoved = null;  // disk number to animate
  let logNo = 0;
  let paused = false;     // Pause button
  let solveHandle = null; // Auto-solve interval
  let autoUsed = false;   // Auto-solve touched this puzzle, so it is not a player win

  let audio = null;
  const timer = new ChallengeTimer(startSeconds(), {
    onTick: (s) => {
      const t = $("timer");
      t.textContent = ChallengeTimer.format(s);
      t.classList.toggle("warn", s <= 300 && s > 60);
      t.classList.toggle("danger", s <= 60);
    },
    onWarn: (mark) => {
      const text = mark === 300 ? "5 minutes left!" : "1 minute left!";
      const a = $("alert");
      a.textContent = text;
      a.className = "alert" + (mark === 60 ? " danger" : "");
      a.hidden = false;
      beep(mark === 60 ? 2 : 1);
      setTimeout(() => { if (!over) a.hidden = true; }, 6000);
    },
    onTimeout: () => endSession(),
  });
  $("timer").textContent = ChallengeTimer.format(timer.duration);

  // ---------- Challenge length picker (before Start only) ----------
  // 20 minutes is what the brief asks for, so it is the default.
  const lenWords = (sec) => sec % 60 === 0 ? `${sec / 60}-minute` : `${sec}-second`;
  function setLength(sec) {
    timer.duration = sec;
    timer.remaining = sec;
    $("timer").textContent = ChallengeTimer.format(sec);
    $("lenText").textContent = lenWords(sec);
  }
  if (timer.duration !== 1200) { // demo start from ?start=N or #demo-N
    const o = document.createElement("option");
    o.value = String(timer.duration);
    o.textContent = `Demo ${ChallengeTimer.format(timer.duration)}`;
    $("timeSelect").appendChild(o);
    $("timeSelect").value = o.value;
  }
  $("lenText").textContent = lenWords(timer.duration);
  // The same choice also sits in the opening popup, so players pick it before they start.
  $("timeSelect").querySelectorAll("option").forEach((o) => $("coverTime").appendChild(o.cloneNode(true)));
  $("coverTime").value = $("timeSelect").value;
  $("timeSelect").addEventListener("change", (e) => {
    if (started) return;
    setLength(parseInt(e.target.value, 10));
    $("coverTime").value = e.target.value;
  });
  $("coverTime").addEventListener("change", (e) => {
    if (started) return;
    setLength(parseInt(e.target.value, 10));
    $("timeSelect").value = e.target.value;
  });
  $("coverStart").addEventListener("click", () => $("startBtn").click());

  function beep(times) {
    if (!audio) return;
    try {
      for (let i = 0; i < times; i++) {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.frequency.value = 880;
        g.gain.value = 0.15;
        o.connect(g).connect(audio.destination);
        const t0 = audio.currentTime + i * 0.3;
        o.start(t0);
        o.stop(t0 + 0.18);
      }
    } catch (e) { /* sound is optional */ }
  }

  // ---------- Drawing ----------
  function diskWidth(d, n) {
    return 30 + (d / n) * 65; // percent of the peg column
  }

  function drawBoard(el, g, opts = {}) {
    el.innerHTML = PEGS.map((p) => {
      const disks = g.pegs[p].toArray();
      const top = g.pegs[p].peek();
      const diskHtml = disks.map((d) => {
        const cls = ["disk", "d" + d];
        if (opts.interactive && d === top) cls.push("top");
        if (opts.selected === p && d === top) cls.push("selected");
        if (opts.animate === d) cls.push("drop");
        return `<div class="${cls.join(" ")}" data-disk="${d}" data-peg="${p}" style="width:${diskWidth(d, g.n)}%"><span>${d}</span></div>`;
      }).join("");
      const hint = opts.hint && (opts.hint.from === p || opts.hint.to === p) ? " hint" : "";
      return `<div class="peg${hint}" data-peg="${p}" tabindex="${opts.interactive ? 0 : -1}" role="button" aria-label="${pegName(p)}, ${ROLE[p]}, ${disks.length} disks">
        <div class="peg-label">${pegName(p)} — ${ROLE[p]}<small>${disks.length} disk${disks.length === 1 ? "" : "s"}</small></div>
        <div class="stackarea" style="--n:${g.n}"><div class="rod"></div>${diskHtml}</div>
      </div>`;
    }).join("");
  }

  let currentHint = null;
  function render() {
    const playable = started && !over && !paused && !solveHandle;
    drawBoard($("board"), game, { interactive: playable, selected, animate: lastMoved, hint: currentHint });
    lastMoved = null;
    $("moveCount").textContent = game.moves;
    $("minCount").textContent = game.minMoves();
    $("solvedCount").textContent = stats.puzzles;
    $("hintCount").textContent = stats.hints;
    $("board").classList.toggle("locked", !started);
    $("lockCover").hidden = started;
    $("pauseCover").hidden = !paused;
    $("board").classList.toggle("paused", paused);
    const live = started && !over;
    ["hintBtn", "undoBtn", "restartBtn"].forEach((id) => ($(id).disabled = !playable));
    $("difficulty").disabled = started || over; // pick the level before Start; after that only Next level moves up
    $("undoBtn").disabled = !playable || game.history.length === 0;
    $("solveBtn").disabled = !live || paused || game.solved;
    $("solveBtn").textContent = solveHandle ? "Stop" : "Auto-solve";
    $("solveBtn").classList.toggle("on", !!solveHandle);
    $("pauseGameBtn").disabled = !live;
    $("pauseGameBtn").textContent = paused ? "Resume" : "Pause";
    $("pauseGameBtn").classList.toggle("on", paused);
  }

  function say(text, kind = "") {
    const m = $("message");
    m.textContent = text;
    m.className = "message" + (kind ? " " + kind : "");
  }

  function log(text, cls = "") {
    const li = document.createElement("li");
    li.textContent = text;
    if (cls) li.className = cls;
    $("log").appendChild(li);
    $("log").scrollTop = $("log").scrollHeight;
  }

  // ---------- Game actions ----------
  function tryMove(from, to) {
    const disk = game.pegs[from].peek();
    const res = game.move(from, to);
    selected = null;
    currentHint = null;
    if (!res.ok) {
      say("Illegal move: " + res.reason + " Move count stays at " + game.moves + ".", "error");
      log(`Invalid: Disk ${disk} from ${pegName(from)} to ${pegName(to)} (${res.reason})`, "bad");
      render();
      shake(to);
      return;
    }
    stats.totalMoves++;
    lastMoved = res.disk;
    log(`Move ${game.moves}: Disk ${res.disk} from ${pegName(from)} to ${pegName(to)}`);
    say(`Moved Disk ${res.disk} from ${pegName(from)} to ${pegName(to)}.`);
    render();
    if (game.solved) win();
  }

  function shake(p) {
    const el = $("board").querySelector(`.peg[data-peg="${p}"]`);
    if (el) { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }
  }

  function clickPeg(p) {
    if (!started || over || paused || solveHandle || game.solved) return;
    if (selected === null) {
      if (game.pegs[p].isEmpty()) {
        game.invalidAttempts++;
        say("Source peg contains no disks.", "error");
        log(`Invalid: ${pegName(p)} picked as source (Source peg contains no disks.)`, "bad");
        shake(p);
        return;
      }
      selected = p;
      say(`Disk ${game.pegs[p].peek()} picked up from ${pegName(p)}. Now click the target peg.`);
      render();
    } else if (selected === p) {
      selected = null;
      say("Selection cancelled.");
      render();
    } else {
      tryMove(selected, p);
    }
  }

  function win() {
    stopSolve();
    if (!autoUsed) {
      stats.puzzles++;
      stats.levels.add(game.n);
    }
    render();
    const extra = game.moves - game.minMoves();
    $("winTitle").textContent = autoUsed ? "Auto-solve finished" : "Puzzle solved!";
    $("winMoves").textContent = game.moves;
    $("winMin").textContent = game.minMoves();
    $("winText").textContent = autoUsed
      ? "Auto-solve used the recursive hint to finish. It does not count as a puzzle you solved."
      : extra === 0
      ? "Perfect: you matched the minimum number of moves."
      : `You used ${extra} more move${extra === 1 ? "" : "s"} than the minimum.`;
    const nb = $("nextLevelBtn");
    if (game.n < 5) { nb.hidden = false; nb.textContent = `Next level: ${game.n + 1} disks`; }
    else nb.hidden = true;
    say(autoUsed
      ? `Auto-solve finished ${game.n} disks at ${game.moves} moves (minimum ${game.minMoves()}).`
      : `Solved ${game.n} disks in ${game.moves} moves (minimum ${game.minMoves()}).`, "good");
    $("winModal").hidden = false;
  }

  function newPuzzle(n) {
    stopSolve();
    autoUsed = false;
    game.reset(n);
    $("difficulty").value = String(n);
    selected = null;
    currentHint = null;
    log(`New puzzle: ${n} disks (minimum ${game.minMoves()} moves)`, "undo");
    say(`New puzzle with ${n} disks. Minimum is 2^${n} − 1 = ${game.minMoves()} moves.`);
    render();
  }

  // ---------- Controls ----------
  $("startBtn").addEventListener("click", () => {
    if (started) { // the same button becomes Stop: end the challenge and go back to the start menu
      if (window.confirm("Stop the challenge and go back to the start menu? Your progress in this session will be lost.")) {
        timer.stop();
        location.reload();
      }
      return;
    }
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
    started = true;
    $("timeSelect").disabled = true;
    $("startBtn").textContent = "Stop";
    $("startBtn").classList.remove("primary");
    $("startBtn").classList.add("stop");
    $("startBtn").setAttribute("aria-label", "Stop the challenge and go back to the start menu");
    timer.start();
    log(`Challenge started: ${game.n} disks, ${ChallengeTimer.format(timer.duration)} on the clock`, "undo");
    say("Go! Click Peg A to pick up the top disk.");
    render();
  });

  $("hintBtn").addEventListener("click", () => {
    const h = game.hint();
    if (!h) return;
    stats.hints++;
    selected = null;
    currentHint = h;
    say(`Hint: move Disk ${h.disk} from ${pegName(h.from)} to ${pegName(h.to)}.`, "hint");
    render();
  });

  $("undoBtn").addEventListener("click", () => {
    const n = game.moves;
    const last = game.undo();
    if (!last) return;
    selected = null;
    currentHint = null;
    log(`Undo: Move ${n} reverted (Disk ${last.disk} back to ${pegName(last.from)})`, "undo");
    say(`Undid Move ${n}. Move count is now ${game.moves}.`);
    render();
  });

  // ---------- Auto-solve ----------
  // Each tick asks the recursive nextOptimalMove() (game.hint) for the
  // best move from where the disks are now, and makes it. So it also
  // works from a messy position, not only from the start.
  function solveStep() {
    if (over || paused || game.solved) { stopSolve(); render(); return; }
    const h = game.hint();
    if (!h) { stopSolve(); render(); return; }
    const res = game.move(h.from, h.to);
    if (!res.ok) { stopSolve(); render(); return; }
    lastMoved = res.disk;
    currentHint = null;
    log(`Auto ${game.moves}: Disk ${res.disk} from ${pegName(h.from)} to ${pegName(h.to)}`, "auto");
    say(`Auto-solve: Disk ${res.disk} from ${pegName(h.from)} to ${pegName(h.to)}.`, "hint");
    render();
    if (game.solved) win();
  }
  function startSolve() {
    if (solveHandle || !started || over || paused || game.solved) return;
    autoUsed = true;
    selected = null;
    log(`Auto-solve started from move ${game.moves}`, "undo");
    solveHandle = setInterval(solveStep, AUTO_SOLVE_MS);
    render();
  }
  function stopSolve() {
    if (!solveHandle) return;
    clearInterval(solveHandle);
    solveHandle = null;
    if (!over && !game.solved) {
      log("Auto-solve stopped", "undo");
      say("Auto-solve stopped. You can carry on by hand.");
    }
  }
  $("solveBtn").addEventListener("click", () => {
    if (solveHandle) { stopSolve(); render(); } else startSolve();
  });

  // ---------- Pause ----------
  function setPaused(on) {
    if (!started || over || paused === on) return;
    paused = on;
    if (on) {
      stopSolve();
      selected = null;
      currentHint = null;
      if (PAUSE_STOPS_TIMER) timer.pause();
      $("pauseNote").textContent = PAUSE_STOPS_TIMER ? "The timer is paused too." : "The challenge timer keeps running.";
      log("Paused", "undo");
      say(PAUSE_STOPS_TIMER ? "Paused. The timer is stopped." : "Paused. The board is frozen, but the timer keeps running.");
    } else {
      if (PAUSE_STOPS_TIMER) timer.resume();
      log("Resumed", "undo");
      say("Resumed. Your move.");
    }
    render();
  }
  $("pauseGameBtn").addEventListener("click", () => setPaused(!paused));

  $("restartBtn").addEventListener("click", () => newPuzzle(game.n));
  $("difficulty").addEventListener("change", (e) => { if (!started) newPuzzle(parseInt(e.target.value, 10)); });
  $("nextLevelBtn").addEventListener("click", () => { $("winModal").hidden = true; newPuzzle(Math.min(5, game.n + 1)); });
  $("againBtn").addEventListener("click", () => { $("winModal").hidden = true; newPuzzle(game.n); });
  $("newSessionBtn").addEventListener("click", () => location.reload());
  // Back to the start menu: ends this challenge and resets time and disks, like Stop
  $("menuBtn").addEventListener("click", () => { timer.stop(); location.reload(); });

  // Click / keyboard on pegs
  $("board").addEventListener("click", (e) => {
    if (dragJustEnded) return;
    const peg = e.target.closest(".peg");
    if (peg) clickPeg(peg.dataset.peg);
  });
  $("board").addEventListener("keydown", (e) => {
    const peg = e.target.closest(".peg");
    if (peg && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); clickPeg(peg.dataset.peg); }
  });
  document.addEventListener("keydown", (e) => {
    if ($("viewPlay").hidden || e.target.matches("select,input")) return;
    const k = e.key.toUpperCase();
    if (PEGS.includes(k)) clickPeg(k);
    if (k === "P" && started && !over) setPaused(!paused);
    if (e.key === "Escape" && selected) { selected = null; render(); }
  });

  // ---------- Drag the top disk ----------
  let drag = null;
  let dragJustEnded = false;
  $("board").addEventListener("pointerdown", (e) => {
    const d = e.target.closest(".disk.top");
    if (!d || !started || over || paused || solveHandle) return;
    drag = { el: d, from: d.dataset.peg, x: e.clientX, y: e.clientY, moving: false };
    d.setPointerCapture(e.pointerId);
  });
  $("board").addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.moving && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    if (!drag.moving) {
      const r = drag.el.getBoundingClientRect();
      drag.w = r.width; drag.h = r.height;
      drag.el.style.width = r.width + "px";
      drag.el.classList.add("dragging");
      drag.moving = true;
    }
    drag.el.style.left = e.clientX - drag.w / 2 + "px";
    drag.el.style.top = e.clientY - drag.h / 2 + "px";
    $("board").querySelectorAll(".peg").forEach((p) => p.classList.remove("drop-target"));
    const hit = pegAt(e.clientX, e.clientY);
    if (hit) hit.classList.add("drop-target");
  });
  $("board").addEventListener("pointerup", (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.moving) return; // a plain click; the click handler deals with it
    dragJustEnded = true;
    setTimeout(() => (dragJustEnded = false), 50);
    const target = pegAt(e.clientX, e.clientY);
    if (target && target.dataset.peg !== d.from) tryMove(d.from, target.dataset.peg);
    else { selected = null; render(); }
  });
  function pegAt(x, y) {
    return [...$("board").querySelectorAll(".peg")].find((p) => {
      const r = p.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
  }

  // ---------- Time's up ----------
  function endSession() {
    over = true;
    selected = null;
    stopAuto();
    stopSolve();
    paused = false;
    document.querySelectorAll("main button, main select").forEach((b) => (b.disabled = true));
    $("winModal").hidden = true;
    $("alert").textContent = "Time's up!";
    $("alert").className = "alert danger";
    $("alert").hidden = false;
    beep(3);
    render();
    log("Time's up: the challenge has ended", "bad");
    say("Time's up! All moves are locked.", "error");
    $("sumPuzzles").textContent = stats.puzzles;
    $("sumLevels").textContent = stats.levels.size
      ? [...stats.levels].sort().map((n) => n + " disks").join(", ")
      : "None";
    $("sumMoves").textContent = stats.totalMoves;
    $("sumHints").textContent = stats.hints;
    $("timeUp").hidden = false;
  }

  // ---------- Tabs ----------
  document.querySelectorAll(".tab").forEach((t) =>
    t.addEventListener("click", () => {
      const learn = t.dataset.view === "learn";
      $("viewPlay").hidden = learn;
      $("viewLearn").hidden = !learn;
      $("tabPlay").classList.toggle("on", !learn);
      $("tabLearn").classList.toggle("on", learn);
      $("tabPlay").setAttribute("aria-selected", String(!learn));
      $("tabLearn").setAttribute("aria-selected", String(learn));
    })
  );

  // ---------- Learning Mode ----------
  let ln = { n: 3, moves: solveHanoi(3), step: 0, game: new HanoiGame(3) };
  let autoHandle = null;

  function learnGoto(step) {
    ln.step = Math.max(0, Math.min(step, ln.moves.length));
    ln.game.reset(ln.n);
    for (let i = 0; i < ln.step; i++) ln.game.move(ln.moves[i].from, ln.moves[i].to);
    renderLearn(ln.step > 0 ? ln.moves[ln.step - 1].disk : null);
  }

  function renderLearn(animate) {
    drawBoard($("learnBoard"), ln.game, { animate });
    const total = ln.moves.length;
    $("stepTitle").textContent = `Step ${ln.step} of ${total}`;
    const list = $("callStack");
    if (ln.step === 0) {
      $("stepText").textContent = `Start: all ${ln.n} disks are on Peg A. The goal is Peg C in ${total} moves (2^${ln.n} − 1). Press Next.`;
      $("stackOps").textContent = "";
      list.innerHTML = `<li>hanoi(${ln.n}, A, C, B)</li>`;
    } else {
      const m = ln.moves[ln.step - 1];
      const frame = m.callStack[m.callStack.length - 1];
      $("stepText").textContent =
        `Move ${ln.step}: Disk ${m.disk} from ${pegName(m.from)} to ${pegName(m.to)}. ` +
        (m.disk === ln.n
          ? `This is the biggest disk moving to the target, between the two sub-towers.`
          : `Part of ${frame}: moving a ${m.disk}-disk sub-tower step.`);
      $("stackOps").textContent = `${pegName(m.from)}.pop() → Disk ${m.disk};  ${pegName(m.to)}.push(Disk ${m.disk})`;
      list.innerHTML = m.callStack.map((c) => `<li>${c}</li>`).join("");
    }
    if (ln.step === total) $("stepText").textContent += " Solved in the minimum number of moves.";
    $("solutionList").innerHTML = ln.moves.map((m, i) =>
      `<li data-step="${i + 1}" class="${i + 1 < ln.step ? "done" : i + 1 === ln.step ? "now" : ""}">Move ${i + 1}: Disk ${m.disk} from ${pegName(m.from)} to ${pegName(m.to)}</li>`
    ).join("");
    const now = $("solutionList").querySelector(".now");
    if (now) $("solutionList").scrollTop = Math.max(0, now.offsetTop - 80);
    if (!over) {
      $("prevBtn").disabled = ln.step === 0;
      $("nextBtn").disabled = ln.step === total;
      $("autoBtn").disabled = !!autoHandle || ln.step === total;
      $("pauseBtn").disabled = !autoHandle;
    }
  }

  function stopAuto() {
    clearInterval(autoHandle);
    autoHandle = null;
  }

  $("nextBtn").addEventListener("click", () => learnGoto(ln.step + 1));
  $("prevBtn").addEventListener("click", () => learnGoto(ln.step - 1));
  $("resetLearnBtn").addEventListener("click", () => { stopAuto(); learnGoto(0); });
  $("autoBtn").addEventListener("click", () => {
    if (autoHandle || over) return;
    autoHandle = setInterval(() => {
      if (ln.step >= ln.moves.length) { stopAuto(); renderLearn(); return; }
      learnGoto(ln.step + 1);
    }, 900);
    renderLearn();
  });
  $("pauseBtn").addEventListener("click", () => { stopAuto(); renderLearn(); });
  $("learnN").addEventListener("change", (e) => {
    stopAuto();
    const n = parseInt(e.target.value, 10);
    ln = { n, moves: solveHanoi(n), step: 0, game: new HanoiGame(n) };
    learnGoto(0);
  });
  $("solutionList").addEventListener("click", (e) => {
    const li = e.target.closest("li[data-step]");
    if (li && !over) { stopAuto(); learnGoto(parseInt(li.dataset.step, 10)); }
  });

  // ---------- Light / dark ----------
  function setTheme(light) {
    document.body.classList.toggle("light", light);
    $("themeBtn").textContent = light ? "Dark mode" : "Light mode";
    $("themeBtn").setAttribute("aria-label", light ? "Switch to dark mode" : "Switch to light mode");
    try { localStorage.setItem("hanoi-theme", light ? "light" : "dark"); } catch (e) { /* storage optional */ }
  }
  $("themeBtn").addEventListener("click", () => setTheme(!document.body.classList.contains("light")));
  let savedTheme = null;
  try { savedTheme = localStorage.getItem("hanoi-theme"); } catch (e) { /* storage optional */ }
  setTheme(savedTheme === "light");

  // ---------- Boot ----------
  render();
  learnGoto(0);
}
