const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage } = require('electron');
Menu.setApplicationMenu(null);
app.setName('Custom Kreo Kontrol');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const { KreoKeyboard } = require('./src/device');
const { buildLedPositions } = require('./src/led-geometry');
const { buildKeyMaps } = require('./src/key-maps');
const { LightEngine } = require('./src/effects/engine');
const { SettingsStore } = require('./src/settings');
const { applyScancodeMap, clearScancodeMap } = require('./src/keymap-apply');
const { hexToRgb } = require('./src/color');
const { LyricsBridge } = require('./src/lyrics-bridge');
const { KeyWatch } = require('./src/keywatch');

const GAME_PROCESS_MAP = {
  'valorant-win64-shipping.exe': 'VALORANT',
  'valorant.exe': 'VALORANT',
  'cs2.exe': 'CS2',
  'csgo.exe': 'CSGO',
  'r5apex.exe': 'APEX',
  'fortniteclient-win64-shipping.exe': 'FORTNITE',
  'leagueclientux.exe': 'LEAGUE',
  'league of legends.exe': 'LEAGUE',
  'dota2.exe': 'DOTA2',
  'rainbowsix.exe': 'R6SIEGE',
  'rainbowsix_vulkan.exe': 'R6SIEGE',
  'pubg.exe': 'PUBG',
  'tslgame.exe': 'PUBG',
  'overwatch.exe': 'OVERWATCH',
  'destiny2.exe': 'DESTINY2',
  'eldenring.exe': 'ELDENRING',
  'gta5.exe': 'GTA5',
};

let mainWindow = null;
let tray = null;
let settings = null;
let device = null;
let lightEngine = null;
let profile = null;
let keyMaps = null;
let isQuitting = false;
let lyricsBridge = null;
let keyWatch = null;
let lastGameLabel = null;

function detectGame(callback) {
  exec('tasklist /fo csv /nh', { windowsHide: true }, (err, stdout) => {
    if (err || !stdout) return;
    const lower = stdout.toLowerCase();
    for (const [proc, label] of Object.entries(GAME_PROCESS_MAP)) {
      if (lower.includes(proc)) {
        callback(label);
        return;
      }
    }
    callback('');
  });
}

function loadProfile() {
  const p = path.join(__dirname, 'profiles', 'Kreo_Hive_75.json');
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function tryConnectDevice() {
  if (!device) device = new KreoKeyboard();
  if (device.isConnected()) return true;
  try {
    device.connect();
    return true;
  } catch (e) {
    return false;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 900,
    minHeight: 640,
    backgroundColor: '#15121a',
    frame: false,
    icon: path.join(__dirname, 'renderer', 'icon.ico'),
    title: 'Custom Kreo Kontrol',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('close', (e) => {
    if (!isQuitting && settings.get('exitBehavior') === 'tray') {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'renderer', 'icon.ico'));
  tray = new Tray(icon.resize({ width: 16, height: 16 }));
  const menu = Menu.buildFromTemplate([
    { label: 'Open', click: () => mainWindow.show() },
    { label: 'Quit', click: () => { isQuitting = true; app.quit(); } },
  ]);
  tray.setToolTip('Custom Kreo Kontrol');
  tray.setContextMenu(menu);
  tray.on('click', () => mainWindow.show());
}

app.whenReady().then(() => {
  settings = new SettingsStore();
  profile = loadProfile();
  keyMaps = buildKeyMaps(profile);
  device = new KreoKeyboard();
  tryConnectDevice();

  const positions = buildLedPositions(profile);
  lightEngine = new LightEngine(device, positions);
  const savedLight = settings.get('light');
  try {
    lightEngine.setEffect(savedLight.effect, savedLight.params);
  } catch (e) {
    lightEngine.setEffect('static', { color: [159, 0, 194] });
  }

  createWindow();
  createTray();

  lightEngine.start(30, (colors) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('light:frame', colors);
    }
  });

  lyricsBridge = new LyricsBridge();
  lyricsBridge.onWord = (text) => lightEngine.pushLyricWord(text);
  lyricsBridge.start();

  keyWatch = new KeyWatch();
  keyWatch.onKeyDown = (vk) => lightEngine.pushKeyDown(vk);
  keyWatch.start();

  setInterval(() => {
    if (!lightEngine || lightEngine.effectName !== 'gameName') return;
    detectGame((label) => {
      if (label === lastGameLabel) return;
      lastGameLabel = label;
      lightEngine.pushGameWord(label);
    });
  }, 4000);

  app.setLoginItemSettings({ openAtLogin: !!settings.get('autorun') });
});

app.on('window-all-closed', () => {});
app.on('before-quit', () => {
  isQuitting = true;
  if (lyricsBridge) lyricsBridge.stop();
  if (keyWatch) keyWatch.stop();
});

ipcMain.handle('device:status', () => {
  const connected = device ? device.isConnected() : false;
  if (!connected) tryConnectDevice();
  return {
    connected: device ? device.isConnected() : false,
    path: device ? device.path : null,
    model: profile.opt.Name,
    firmware: 'V1.0.0 (USB)',
    software: 'V2.0.0',
  };
});

ipcMain.handle('profile:get', () => profile);

ipcMain.handle('settings:getAll', () => settings.all());
ipcMain.handle('settings:set', (_e, keyPath, value) => {
  settings.set(keyPath, value);
  return settings.all();
});

ipcMain.handle('autorun:set', (_e, enabled) => {
  settings.set('autorun', enabled);
  app.setLoginItemSettings({ openAtLogin: enabled });
  return enabled;
});

ipcMain.handle('exitBehavior:set', (_e, mode) => {
  settings.set('exitBehavior', mode);
  return mode;
});

ipcMain.handle('light:setEffect', (_e, name, params) => {
  const resolved = { ...params };
  if (resolved.colorHex) resolved.color = hexToRgb(resolved.colorHex);
  if (name === 'keyTrail' || name === 'keyRipple' || name === 'keyRow') resolved.vkToLed = keyMaps.vkToLed;
  if (name === 'keyRow') resolved.rowOf = keyMaps.rowOf;
  if (name === 'lyricsWord' || name === 'gameName') resolved.letterToLed = keyMaps.charToLed;
  try {
    lightEngine.setEffect(name, resolved);
    settings.set('light', { effect: name, params: resolved });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

ipcMain.handle('light:listEffects', () => lightEngine.listEffects());
ipcMain.handle('light:listAudioEffects', () => lightEngine.listAudioEffects());
ipcMain.handle('light:audioStatus', () => lightEngine.getAudioStatus());
ipcMain.handle('light:listAudioDevices', () => lightEngine.listAudioDevices());
ipcMain.handle('light:audioDebug', () => lightEngine.getAudioDebug());
ipcMain.handle('lyrics:status', () => ({
  connected: lyricsBridge ? lyricsBridge.isConnected() : false,
}));

ipcMain.handle('remap:apply', async (_e, pairs) => {
  await applyScancodeMap(pairs);
  return true;
});

ipcMain.handle('remap:clear', async () => {
  await clearScancodeMap();
  return true;
});

ipcMain.handle('app:quit', () => {
  isQuitting = true;
  app.quit();
});

ipcMain.handle('window:minimize', () => mainWindow.minimize());
ipcMain.handle('window:close', () => mainWindow.close());
