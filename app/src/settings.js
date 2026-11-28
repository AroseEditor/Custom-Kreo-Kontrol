const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULTS = {
  autorun: false,
  exitBehavior: 'tray',
  language: 'en',
  tap: { enabled: true, sensitivityMs: 10 },
  debounce: { stage: 1 },
  light: { effect: 'static', params: { color: [159, 0, 194] } },
  profiles: {
    activeId: 'profile1',
    list: [{ id: 'profile1', name: 'Profile1', remap: {}, macros: [] }],
  },
  gameMode: { enabled: false, lockedVks: [] },
};

class SettingsStore {
  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'settings.json');
    this.data = this.load();
  }

  load() {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      return { ...DEFAULTS, ...JSON.parse(raw) };
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULTS));
    }
  }

  save() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
  }

  get(keyPath) {
    return keyPath.split('.').reduce((o, k) => (o ? o[k] : undefined), this.data);
  }

  set(keyPath, value) {
    const keys = keyPath.split('.');
    let obj = this.data;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!obj[keys[i]]) obj[keys[i]] = {};
      obj = obj[keys[i]];
    }
    obj[keys[keys.length - 1]] = value;
    this.save();
  }

  all() {
    return this.data;
  }
}

module.exports = { SettingsStore, DEFAULTS };
