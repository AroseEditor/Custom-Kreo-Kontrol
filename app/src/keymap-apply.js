const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { vkToScancode } = require('./scancodes');

function buildScancodeMapBuffer(remapPairs) {
  const entries = remapPairs.filter(([from, to]) => from != null && to != null);
  const count = entries.length + 1;
  const buf = Buffer.alloc(8 + count * 4);
  buf.writeUInt32LE(0, 0);
  buf.writeUInt32LE(0, 4);
  buf.writeUInt32LE(count, 8);
  let offset = 12;
  for (const [fromVk, toVk] of entries) {
    const fromSc = vkToScancode(fromVk);
    const toSc = toVk === 0 ? 0 : vkToScancode(toVk);
    if (fromSc == null || toSc == null) continue;
    buf.writeUInt16LE(toSc & 0xffff, offset);
    buf.writeUInt16LE(fromSc & 0xffff, offset + 2);
    offset += 4;
  }
  buf.writeUInt32LE(0, offset);
  return buf;
}

function bufferToRegHex(buf) {
  return Array.from(buf).map((b) => b.toString(16).padStart(2, '0')).join(',');
}

function applyScancodeMap(remapPairs) {
  return new Promise((resolve, reject) => {
    const buf = buildScancodeMapBuffer(remapPairs);
    const hex = bufferToRegHex(buf);
    const regContent =
      'Windows Registry Editor Version 5.00\r\n\r\n' +
      '[HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Keyboard Layout]\r\n' +
      `"Scancode Map"=hex:${hex}\r\n`;
    const tmpFile = path.join(os.tmpdir(), `kreo-remap-${Date.now()}.reg`);
    fs.writeFileSync(tmpFile, regContent, 'utf-16le');
    const psCmd = `Start-Process reg.exe -ArgumentList 'import','"${tmpFile}"' -Verb RunAs -Wait`;
    execFile('powershell.exe', ['-NoProfile', '-Command', psCmd], (err, stdout, stderr) => {
      try { fs.unlinkSync(tmpFile); } catch (e) {}
      if (err) reject(err);
      else resolve();
    });
  });
}

function clearScancodeMap() {
  return applyScancodeMap([]);
}

module.exports = { buildScancodeMapBuffer, applyScancodeMap, clearScancodeMap };
