const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('lanHost', { start: () => ipcRenderer.invoke('lan-start'), stop: () => ipcRenderer.invoke('lan-stop') });
