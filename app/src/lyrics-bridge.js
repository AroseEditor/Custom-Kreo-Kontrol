const { WebSocketServer } = require('ws');
const { cleanWordText } = require('./lyrics-text');

const PORT = 38219;

class LyricsBridge {
  constructor() {
    this.wss = null;
    this.onWord = null;
    this.connected = false;
    this.tickTimer = null;

    this.words = null;
    this.lastFiredIndex = -1;
    this.lastCheckedMs = -1;
    this.posBaseMs = null;
    this.posBaseWall = 0;
    this.playing = true;
  }

  start() {
    this.wss = new WebSocketServer({ host: '127.0.0.1', port: PORT });
    this.wss.on('connection', (socket) => {
      this.connected = true;
      socket.on('message', (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw.toString());
        } catch (e) {
          return;
        }
        this.handleMessage(msg);
      });
      socket.on('close', () => {
        this.connected = false;
      });
    });

    this.tickTimer = setInterval(() => this.tick(), 20);
  }

  handleMessage(msg) {
    if (msg.type === 'word' && typeof msg.text === 'string') {
      const text = cleanWordText(msg.text);
      if (text && this.onWord) this.onWord(text);
      return;
    }
    if (msg.type === 'lyrics' && Array.isArray(msg.words)) {
      this.words = msg.words;
      this.lastFiredIndex = -1;
      this.lastCheckedMs = -1;
      return;
    }
    if (msg.type === 'position' && typeof msg.ms === 'number') {
      this.posBaseMs = msg.ms;
      this.posBaseWall = Date.now();
      this.playing = msg.playing !== false;
    }
  }

  getEstimatedMs() {
    if (this.posBaseMs == null) return null;
    if (!this.playing) return this.posBaseMs;
    return this.posBaseMs + (Date.now() - this.posBaseWall);
  }

  tick() {
    if (!this.words || !this.words.length) return;
    const ms = this.getEstimatedMs();
    if (ms == null) return;
    if (ms + 100 < this.lastCheckedMs) this.lastFiredIndex = -1;
    this.lastCheckedMs = ms;

    while (this.lastFiredIndex + 1 < this.words.length && this.words[this.lastFiredIndex + 1].startMs <= ms) {
      this.lastFiredIndex++;
      const w = this.words[this.lastFiredIndex];
      const text = cleanWordText(w.text);
      if (text && this.onWord) this.onWord(text);
    }

    if (this.lastFiredIndex < 0) return;
    const current = this.words[this.lastFiredIndex];
    if (ms <= current.endMs + 250) {
      const text = cleanWordText(current.text);
      if (text && this.onWord) this.onWord(text);
    }
  }

  stop() {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  isConnected() {
    return this.connected;
  }
}

module.exports = { LyricsBridge, PORT };
