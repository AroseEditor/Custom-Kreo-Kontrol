let keystate = null;
try {
  keystate = require('../native/keystate');
} catch (e) {
  keystate = null;
}

class KeyWatch {
  constructor() {
    this.prev = new Set();
    this.timer = null;
    this.onKeyDown = null;
    this.available = !!keystate;
  }

  start() {
    if (this.timer || !keystate) return;
    this.timer = setInterval(() => {
      let down;
      try {
        down = keystate.poll();
      } catch (e) {
        return;
      }
      const cur = new Set(down);
      for (const vk of cur) {
        if (!this.prev.has(vk) && this.onKeyDown) this.onKeyDown(vk);
      }
      this.prev = cur;
    }, 12);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.prev = new Set();
  }
}

module.exports = { KeyWatch };
