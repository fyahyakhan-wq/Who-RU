const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('whoRuElectron', {
  isElectron: true,
  inspectDeltaUpdate: (manifestUrl) =>
    ipcRenderer.invoke('updater:inspect-delta', manifestUrl),
  applyDeltaUpdate: (manifestUrl, rawBaseUrl) =>
    ipcRenderer.invoke('updater:apply-delta', manifestUrl, rawBaseUrl),
  downloadAndInstallUpdate: (url) => ipcRenderer.invoke('updater:download-install', url),
  openExternal: (url) => ipcRenderer.invoke('auth:open-external', url),
  quitApp: () => ipcRenderer.invoke('app:quit'),
  onUpdateProgress: (callback) => {
    const handler = (_event, payload) => {
      if (typeof callback === 'function') callback(payload);
    };
    ipcRenderer.on('updater:progress', handler);
    return () => ipcRenderer.removeListener('updater:progress', handler);
  },
});
