// Preload script for Electron
// This runs in the renderer process before the page loads

const { contextBridge, ipcRenderer } = require('electron');

// Expose safe API to renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  getServerPort: () => process.env.SERVER_PORT || 3000,
  platform: process.platform
});


