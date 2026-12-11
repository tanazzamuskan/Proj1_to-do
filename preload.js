const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('daylistApi', {
  getCategories: () => ipcRenderer.invoke('db:getCategories'),
  updateCategoryColor: (id, color) => ipcRenderer.invoke('db:updateCategoryColor', id, color),
  addCategory: (id, name, color) => ipcRenderer.invoke('db:addCategory', id, name, color),
  updateCategory: (id, name, color) => ipcRenderer.invoke('db:updateCategory', id, name, color),
  deleteCategory: (id) => ipcRenderer.invoke('db:deleteCategory', id),
  carryOverToDate: (todayDate) => ipcRenderer.invoke('db:carryOverToDate', todayDate),
  exportJson: () => ipcRenderer.invoke('db:exportJson'),
  importJson: () => ipcRenderer.invoke('db:importJson'),
  getTasksByDate: (date) => ipcRenderer.invoke('db:getTasksByDate', date),
  createTask: (task) => ipcRenderer.invoke('db:createTask', task),
  updateTask: (id, patch) => ipcRenderer.invoke('db:updateTask', id, patch),
  deleteTask: (id) => ipcRenderer.invoke('db:deleteTask', id)
});
