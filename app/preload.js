const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kreo', {
  deviceStatus: () => ipcRenderer.invoke('device:status'),
  getProfile: () => ipcRenderer.invoke('profile:get'),
  getSettings: () => ipcRenderer.invoke('settings:getAll'),
  setSetting: (keyPath, value) => ipcRenderer.invoke('settings:set', keyPath, value),
  setAutorun: (enabled) => ipcRenderer.invoke('autorun:set', enabled),
  setExitBehavior: (mode) => ipcRenderer.invoke('exitBehavior:set', mode),
  setLightEffect: (name, params) => ipcRenderer.invoke('light:setEffect', name, params),
  listEffects: () => ipcRenderer.invoke('light:listEffects'),
  listAudioEffects: () => ipcRenderer.invoke('light:listAudioEffects'),
  getAudioStatus: () => ipcRenderer.invoke('light:audioStatus'),
  listAudioDevices: () => ipcRenderer.invoke('light:listAudioDevices'),
  getAudioDebug: () => ipcRenderer.invoke('light:audioDebug'),
  getLyricsStatus: () => ipcRenderer.invoke('lyrics:status'),
  onLightFrame: (cb) => ipcRenderer.on('light:frame', (_e, colors) => cb(colors)),
  applyRemap: (pairs) => ipcRenderer.invoke('remap:apply', pairs),
  clearRemap: () => ipcRenderer.invoke('remap:clear'),
  quitApp: () => ipcRenderer.invoke('app:quit'),
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
});
