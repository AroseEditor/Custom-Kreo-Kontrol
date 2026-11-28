const path = require('path');
const { AudioAnalyzer } = require('./analyzer');

const POLL_MS = 20;

class AudioCapture {
  constructor(numBands = 16) {
    this.wasapi = null;
    this.analyzer = null;
    this.running = false;
    this.numBands = numBands;
    this.deviceName = null;
    this.deviceId = '';
    this.lastError = null;
    this.pollTimer = null;
  }

  _loadNative() {
    if (this.wasapi) return this.wasapi;
    try {
      this.wasapi = require(path.join(__dirname, '..', '..', 'native', 'wasapi_loopback'));
    } catch (e) {
      this.lastError = `wasapi_loopback addon not available: ${e.message}`;
      throw new Error(this.lastError);
    }
    return this.wasapi;
  }

  listDevices() {
    const wasapi = this._loadNative();
    return wasapi.listRenderDevices();
  }

  start(deviceId = '') {
    if (this.running) this.stop();
    const wasapi = this._loadNative();
    const devices = wasapi.listRenderDevices();
    const chosen = deviceId
      ? devices.find((d) => d.id === deviceId)
      : devices.find((d) => d.isDefault) || devices[0];
    if (!chosen) {
      this.lastError = 'No audio output device found to capture.';
      throw new Error(this.lastError);
    }
    this.deviceId = chosen.id;
    this.deviceName = chosen.name;
    this.requestedDeviceId = deviceId;

    wasapi.start(chosen.id);

    this.pollTimer = setInterval(() => {
      const fmt = wasapi.getFormat();
      if (fmt.error) {
        this.lastError = fmt.error;
        return;
      }
      if (!this.analyzer || this.analyzer.sampleRate !== fmt.sampleRate) {
        this.analyzer = new AudioAnalyzer(fmt.sampleRate, this.numBands);
      }
      const buf = wasapi.read();
      if (buf.length === 0) return;
      const floats = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
      this.analyzer.pushFloat32Interleaved(floats, fmt.channels || 2);
    }, POLL_MS);

    this.running = true;
    this.lastError = null;
  }

  stop() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.wasapi && this.running) {
      try { this.wasapi.stop(); } catch (e) {}
    }
    this.running = false;
  }

  isRunning() {
    return this.running;
  }

  getBands() {
    return this.analyzer ? this.analyzer.bands : new Array(this.numBands).fill(0);
  }

  getVolume() {
    return this.analyzer ? this.analyzer.volume : 0;
  }

  consumeBeat() {
    return this.analyzer ? this.analyzer.consumeBeat() : false;
  }
}

module.exports = { AudioCapture };
