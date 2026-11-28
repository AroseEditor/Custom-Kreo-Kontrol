const HID = require('../app/node_modules/node-hid');

const all = HID.devices().filter(d => d.vendorId === 0x258a && d.usagePage === 0xff00);

for (const d of all) {
  console.log('---', d.path, 'interface', d.interface);
  let dev;
  try {
    dev = new HID.HID(d.path);
  } catch (e) {
    console.log('  open ERR', e.message);
    continue;
  }
  for (let rid = 0; rid <= 10; rid++) {
    for (const len of [6, 8, 64, 65, 128, 520]) {
      try {
        const buf = dev.getFeatureReport(rid, len);
        console.log('  rid', rid, 'len', len, '->', Buffer.from(buf).toString('hex'));
      } catch (e) {
        // silent, too noisy otherwise
      }
    }
  }
  dev.close();
}
