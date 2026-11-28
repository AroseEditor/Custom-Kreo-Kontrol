const USAGE_TO_VK = {};
for (let i = 0; i < 26; i++) USAGE_TO_VK[0x04 + i] = 0x41 + i;
for (let i = 0; i < 9; i++) USAGE_TO_VK[0x1e + i] = 0x31 + i;
USAGE_TO_VK[0x27] = 0x30;
USAGE_TO_VK[0x28] = 0x0d;
USAGE_TO_VK[0x29] = 0x1b;
USAGE_TO_VK[0x2a] = 0x08;
USAGE_TO_VK[0x2b] = 0x09;
USAGE_TO_VK[0x2c] = 0x20;
USAGE_TO_VK[0x2d] = 0xbd;
USAGE_TO_VK[0x2e] = 0xbb;
USAGE_TO_VK[0x2f] = 0xdb;
USAGE_TO_VK[0x30] = 0xdd;
USAGE_TO_VK[0x31] = 0xdc;
USAGE_TO_VK[0x33] = 0xba;
USAGE_TO_VK[0x34] = 0xde;
USAGE_TO_VK[0x35] = 0xc0;
USAGE_TO_VK[0x36] = 0xbc;
USAGE_TO_VK[0x37] = 0xbe;
USAGE_TO_VK[0x38] = 0xbf;
USAGE_TO_VK[0x39] = 0x14;
for (let i = 0; i < 12; i++) USAGE_TO_VK[0x3a + i] = 0x70 + i;
USAGE_TO_VK[0x49] = 0x2d;
USAGE_TO_VK[0x4a] = 0x24;
USAGE_TO_VK[0x4b] = 0x21;
USAGE_TO_VK[0x4c] = 0x2e;
USAGE_TO_VK[0x4d] = 0x23;
USAGE_TO_VK[0x4e] = 0x22;
USAGE_TO_VK[0x4f] = 0x27;
USAGE_TO_VK[0x50] = 0x25;
USAGE_TO_VK[0x51] = 0x28;
USAGE_TO_VK[0x52] = 0x26;
USAGE_TO_VK[0xe0] = 0xa2;
USAGE_TO_VK[0xe1] = 0xa0;
USAGE_TO_VK[0xe2] = 0xa4;
USAGE_TO_VK[0xe3] = 0x5b;
USAGE_TO_VK[0xe4] = 0xa3;
USAGE_TO_VK[0xe5] = 0xa1;
USAGE_TO_VK[0xe6] = 0xa5;
USAGE_TO_VK[0xe7] = 0x5c;

function buildVkToLed(profile) {
  const map = {};
  for (const k of Object.values(profile.keys)) {
    if (k.vk != null && k.ledIndex != null) map[k.vk] = k.ledIndex;
  }
  return map;
}

function buildUsageToLed(profile) {
  const vkToLed = buildVkToLed(profile);
  const map = {};
  for (const [usage, vk] of Object.entries(USAGE_TO_VK)) {
    if (vkToLed[vk] != null) map[Number(usage)] = vkToLed[vk];
  }
  return map;
}

module.exports = { USAGE_TO_VK, buildVkToLed, buildUsageToLed };
