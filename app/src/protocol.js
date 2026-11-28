const REPORT_ID = 0x06;
const FRAME_LEN = 520;
const LED_COUNT = 96;
const LIVE_FRAME_HEADER = [0x06, 0x08, 0x00, 0x00, 0x01, 0x00, 0x7a, 0x01];

function buildLiveFrame(ledColors) {
  const buf = Buffer.alloc(FRAME_LEN, 0);
  LIVE_FRAME_HEADER.forEach((b, i) => { buf[i] = b; });
  for (let i = 0; i < LED_COUNT; i++) {
    const c = ledColors[i];
    if (!c) continue;
    const off = 8 + i * 3;
    buf[off] = c[0] & 0xff;
    buf[off + 1] = c[1] & 0xff;
    buf[off + 2] = c[2] & 0xff;
  }
  return buf;
}

module.exports = { REPORT_ID, FRAME_LEN, LED_COUNT, buildLiveFrame };
