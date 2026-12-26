const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const lan = require('./lan');
const path = require('path');

app.whenReady().then(() => {
  ipcMain.handle('lan-start', () => lan.start());
  ipcMain.handle('lan-stop', () => lan.stop());
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1280, height: 720, backgroundColor: '#000000', webPreferences: { preload: path.join(__dirname, 'preload.js') }, icon: path.join(__dirname, '..', 'build', 'icon.png') });
  win.loadFile(path.join(__dirname, '..', 'index.html'));
  // F11 toggles fullscreen
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
});
app.on('window-all-closed', () => app.quit());
