'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('myklas', {
  api: (name, args) => ipcRenderer.invoke('api', name, args),
  sys: (name, args) => ipcRenderer.invoke('sys', name, args),
  on: (cb) => {
    const h = (_e, type, payload) => cb(type, payload);
    ipcRenderer.on('event', h);
    return () => ipcRenderer.removeListener('event', h);
  },
});
