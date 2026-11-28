const HID = require('node-hid');
const { buildLiveFrame, LED_COUNT } = require('./protocol');

const VENDOR_ID = 0x258a;
const PRODUCT_ID = 0x010c;

function findLiveFrameCollection() {
  const devices = HID.devices();
  const candidates = devices.filter(
    (d) => d.vendorId === VENDOR_ID && d.productId === PRODUCT_ID && d.usagePage === 0xff00
  );
  for (const d of candidates) {
    try {
      const dev = new HID.HID(d.path);
      try {
        dev.getFeatureReport(0x06, 520);
        dev.close();
        return d.path;
      } catch (e) {
        dev.close();
      }
    } catch (e) {
      continue;
    }
  }
  return null;
}

class KreoKeyboard {
  constructor() {
    this.path = null;
    this.dev = null;
  }

  connect() {
    this.path = findLiveFrameCollection();
    if (!this.path) {
      throw new Error('Kreo Hive 75 not found (VID 258A / PID 010C, live-frame collection)');
    }
    this.dev = new HID.HID(this.path);
    return this.path;
  }

  disconnect() {
    if (this.dev) {
      this.dev.close();
      this.dev = null;
    }
  }

  isConnected() {
    return !!this.dev;
  }

  setLiveFrame(ledColors) {
    if (!this.dev) throw new Error('not connected');
    const buf = buildLiveFrame(ledColors);
    this.dev.sendFeatureReport(buf);
  }

  setAllSolid(r, g, b) {
    const colors = new Array(LED_COUNT).fill([r, g, b]);
    this.setLiveFrame(colors);
  }
}

module.exports = { KreoKeyboard, VENDOR_ID, PRODUCT_ID, LED_COUNT };
