const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const { openDb } = require('./db');

let db;
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 640,
    minHeight: 500,
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  const dbPath = path.join(app.getPath('userData'), 'daylist.db');
  db = openDb(dbPath);

  ipcMain.handle('db:getCategories', () => db.getCategories());
  ipcMain.handle('db:updateCategoryColor', (_e, id, color) => db.updateCategoryColor(id, color));
  ipcMain.handle('db:addCategory', (_e, id, name, color) => db.addCategory(id, name, color));
  ipcMain.handle('db:updateCategory', (_e, id, name, color) => db.updateCategory(id, name, color));
  ipcMain.handle('db:deleteCategory', (_e, id) => db.deleteCategory(id));
  ipcMain.handle('db:carryOverToDate', (_e, todayDate) => db.carryOverToDate(todayDate));
  ipcMain.handle('db:exportJson', async () => {
    const data = db.exportAll();
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Daylist Backup',
      defaultPath: `daylist-backup-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }]
    });
    if (canceled || !filePath) return { canceled: true };
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return { canceled: false, filePath };
  });
  ipcMain.handle('db:importJson', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Daylist Backup',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile']
    });
    if (canceled || !filePaths.length) return { canceled: true };
    const raw = fs.readFileSync(filePaths[0], 'utf8');
    const data = JSON.parse(raw);
    const counts = db.importAll(data);
    return { canceled: false, ...counts };
  });
  ipcMain.handle('db:getTasksByDate', (_e, date) => db.getTasksByDate(date));
  ipcMain.handle('db:createTask', (_e, task) => db.createTask(task));
  ipcMain.handle('db:updateTask', (_e, id, patch) => db.updateTask(id, patch));
  ipcMain.handle('db:deleteTask', (_e, id) => db.deleteTask(id));

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (db) db.close();
  if (process.platform !== 'darwin') app.quit();
});
