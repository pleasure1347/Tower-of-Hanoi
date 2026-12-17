/**
 * timer.js — the 20-minute challenge timer.
 *
 * It is independent of the game: hints, Learning Mode, Restart,
 * Undo and difficulty changes never pause it. It uses the real
 * clock (endAt) so it stays correct even if the tab is slow.
 */
class ChallengeTimer {
  constructor(durationSec, { onTick, onWarn, onTimeout } = {}) {
    this.duration = durationSec;
    this.remaining = durationSec;
    this.onTick = onTick || function () {};
    this.onWarn = onWarn || function () {};
    this.onTimeout = onTimeout || function () {};
    this.running = false;
    this.finished = false;
    this.warned = {};
    this.handle = null;
  }

  start() {
    if (this.running || this.finished) return;
    this.running = true;
    this.endAt = Date.now() + this.duration * 1000;
    // Only warn for marks still ahead of us (matters for the demo start time).
    this.warned = { 300: this.duration <= 300, 60: this.duration <= 60 };
    this.tick();
    this.handle = setInterval(() => this.tick(), 200);
  }

  tick() {
    const left = Math.max(0, Math.ceil((this.endAt - Date.now()) / 1000));
    if (left !== this.remaining || left === this.duration) {
      this.remaining = left;
      this.onTick(left);
    }
    for (const mark of [300, 60]) {
      if (!this.warned[mark] && left <= mark) {
        this.warned[mark] = true;
        this.onWarn(mark);
      }
    }
    if (left === 0) this.stop(true);
  }

  stop(timedOut = false) {
    clearInterval(this.handle);
    this.running = false;
    if (timedOut && !this.finished) {
      this.finished = true;
      this.onTimeout();
    }
  }

  // Pause/resume exist only for the optional "Pause also stops the timer"
  // setting in app.js. By default the app never calls them, because the
  // brief says the 20-minute clock must run continuously.
  pause() {
    if (!this.running) return;
    this.remaining = Math.max(0, Math.ceil((this.endAt - Date.now()) / 1000));
    clearInterval(this.handle);
    this.running = false;
    this.paused = true;
  }

  resume() {
    if (!this.paused || this.finished) return;
    this.paused = false;
    this.running = true;
    this.endAt = Date.now() + this.remaining * 1000;
    this.handle = setInterval(() => this.tick(), 200);
  }

  static format(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }
}

if (typeof module !== "undefined") module.exports = { ChallengeTimer };
