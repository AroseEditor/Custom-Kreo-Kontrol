const SHIFT_SYMBOL_ALIASES = {
  '?': '/',
  '!': '1',
  '@': '2',
  '#': '3',
  '$': '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0',
  '_': '-',
  ':': ';',
  '"': "'",
  '<': ',',
  '>': '.',
};

function buildKeyMaps(profile) {
  const vkToLed = {};
  const charToLed = {};
  const rowBuckets = new Map();

  for (const key of Object.values(profile.keys)) {
    if (key.ledIndex == null) continue;
    if (key.vk != null) vkToLed[key.vk] = key.ledIndex;
    if (/^[A-Z0-9]$/.test(key.name) || ['-', ';', "'", ',', '.', '/'].includes(key.name)) {
      charToLed[key.name] = key.ledIndex;
    }
    const rowKey = Math.round(key.y1 / 5) * 5;
    if (!rowBuckets.has(rowKey)) rowBuckets.set(rowKey, []);
    rowBuckets.get(rowKey).push(key.ledIndex);
  }

  for (const [symbol, base] of Object.entries(SHIFT_SYMBOL_ALIASES)) {
    if (charToLed[base] != null) charToLed[symbol] = charToLed[base];
  }

  const rowOf = {};
  const sortedRows = Array.from(rowBuckets.keys()).sort((a, b) => a - b);
  sortedRows.forEach((rowKey, rowIndex) => {
    for (const ledIndex of rowBuckets.get(rowKey)) rowOf[ledIndex] = rowIndex;
  });

  return { vkToLed, charToLed, rowOf };
}

module.exports = { buildKeyMaps };
