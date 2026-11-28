const { WebSocketServer } = require('ws');

const PORT = 38219;

class LyricsBridge {
  constructor() {
    this.wss = null;
    this.onWord = null;
    this.connected = false;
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
        if (msg.type === 'word' && typeof msg.text === 'string' && this.onWord) {
          this.onWord(msg.text);
        }
      });
      socket.on('close', () => {
        this.connected = false;
      });
    });
  }

  stop() {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }

  isConnected() {
    return this.connected;
  }
}

module.exports = { LyricsBridge, PORT };
