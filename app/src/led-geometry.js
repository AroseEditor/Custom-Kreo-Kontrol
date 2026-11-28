const { LED_COUNT } = require('./device');

function buildLedPositions(profile) {
  const positions = new Array(LED_COUNT).fill(null);
  for (const key of Object.values(profile.keys)) {
    const idx = key.ledIndex;
    if (idx == null || idx < 0 || idx >= LED_COUNT) continue;
    const cx = (key.x1 + key.x2) / 2;
    const cy = (key.y1 + key.y2) / 2;
    positions[idx] = { x: cx, y: cy };
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of positions) {
    if (!p) continue;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const w = maxX - minX || 1;
  const h = maxY - minY || 1;
  for (const p of positions) {
    if (!p) continue;
    p.nx = (p.x - minX) / w;
    p.ny = (p.y - minY) / h;
  }
  return positions;
}

module.exports = { buildLedPositions };
