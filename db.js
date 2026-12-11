const { DatabaseSync } = require('node:sqlite');

const DEFAULT_CATEGORIES = [
  { id: 'work', name: 'Work', color: '#3b6fd8' },
  { id: 'personal', name: 'Personal', color: '#2f9e6e' },
  { id: 'errands', name: 'Errands', color: '#e6b800' },
  { id: 'health', name: 'Health', color: '#845ef7' }
];

function openDb(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      categoryId TEXT NOT NULL,
      date TEXT NOT NULL,
      startTime TEXT NOT NULL DEFAULT '',
      endTime TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo',
      originalDate TEXT NOT NULL,
      completedAt TEXT,
      images TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (categoryId) REFERENCES categories(id)
    );
  `);

  const cols = db.prepare('PRAGMA table_info(tasks)').all();
  if (!cols.some((c) => c.name === 'images')) {
    db.exec("ALTER TABLE tasks ADD COLUMN images TEXT NOT NULL DEFAULT '[]';");
  }

  const count = db.prepare('SELECT COUNT(*) AS n FROM categories').get().n;
  if (count === 0) {
    const insert = db.prepare('INSERT INTO categories (id, name, color) VALUES (?, ?, ?)');
    db.exec('BEGIN');
    try {
      for (const row of DEFAULT_CATEGORIES) {
        insert.run(row.id, row.name, row.color);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return {
    getCategories() {
      return db.prepare('SELECT id, name, color FROM categories ORDER BY rowid').all();
    },

    updateCategoryColor(id, color) {
      db.prepare('UPDATE categories SET color = ? WHERE id = ?').run(color, id);
      return db.prepare('SELECT id, name, color FROM categories WHERE id = ?').get(id);
    },

    addCategory(id, name, color) {
      db.prepare('INSERT INTO categories (id, name, color) VALUES (?, ?, ?)').run(id, name, color);
      return db.prepare('SELECT id, name, color FROM categories WHERE id = ?').get(id);
    },

    updateCategory(id, name, color) {
      db.prepare('UPDATE categories SET name = ?, color = ? WHERE id = ?').run(name, color, id);
      return db.prepare('SELECT id, name, color FROM categories WHERE id = ?').get(id);
    },

    deleteCategory(id) {
      const used = db.prepare('SELECT COUNT(*) AS n FROM tasks WHERE categoryId = ?').get(id).n;
      if (used > 0) {
        return { ok: false, error: `Cannot delete: ${used} task(s) still use this category. Reassign them first.` };
      }
      const info = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
      return { ok: info.changes > 0 };
    },

    carryOverToDate(todayDate) {
      const info = db.prepare(`
        UPDATE tasks
        SET date = ?
        WHERE status != 'done' AND date < ?
      `).run(todayDate, todayDate);
      return info.changes;
    },

    exportAll() {
      const categories = db.prepare('SELECT id, name, color FROM categories ORDER BY rowid').all();
      const tasks = db.prepare('SELECT * FROM tasks ORDER BY date, rowid').all();
      return { exportedAt: new Date().toISOString(), categories, tasks };
    },

    importAll(data) {
      if (!data || !Array.isArray(data.categories) || !Array.isArray(data.tasks)) {
        throw new Error('Invalid backup file format.');
      }
      const upsertCat = db.prepare('INSERT OR REPLACE INTO categories (id, name, color) VALUES (?, ?, ?)');
      const upsertTask = db.prepare(`
        INSERT OR REPLACE INTO tasks (id, title, description, categoryId, date, startTime, endTime, status, originalDate, completedAt, images)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      db.exec('BEGIN');
      try {
        for (const c of data.categories) {
          upsertCat.run(c.id, c.name, c.color);
        }
        for (const t of data.tasks) {
          const imgs = typeof t.images === 'string' ? t.images : JSON.stringify(Array.isArray(t.images) ? t.images : []);
          upsertTask.run(
            t.id,
            t.title,
            t.description || '',
            t.categoryId,
            t.date,
            t.startTime || '',
            t.endTime || '',
            t.status || 'todo',
            t.originalDate || t.date,
            t.completedAt || null,
            imgs
          );
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
      return { categories: data.categories.length, tasks: data.tasks.length };
    },

    getTasksByDate(date) {
      return db.prepare('SELECT * FROM tasks WHERE date = ? ORDER BY rowid').all(date);
    },

    createTask(task) {
      const imagesJson = JSON.stringify(Array.isArray(task.images) ? task.images : []);
      db.prepare(`
        INSERT INTO tasks (id, title, description, categoryId, date, startTime, endTime, status, originalDate, completedAt, images)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        task.id,
        task.title,
        task.description || '',
        task.categoryId,
        task.date,
        task.startTime || '',
        task.endTime || '',
        task.status || 'todo',
        task.originalDate,
        task.completedAt || null,
        imagesJson
      );
      return db.prepare('SELECT * FROM tasks WHERE id = ?').get(task.id);
    },

    updateTask(id, patch) {
      const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
      if (!existing) return null;
      const updated = { ...existing, ...patch, id };
      const imagesJson = typeof updated.images === 'string'
        ? updated.images
        : JSON.stringify(Array.isArray(updated.images) ? updated.images : []);
      db.prepare(`
        UPDATE tasks
        SET title = ?,
            description = ?,
            categoryId = ?,
            date = ?,
            startTime = ?,
            endTime = ?,
            status = ?,
            originalDate = ?,
            completedAt = ?,
            images = ?
        WHERE id = ?
      `).run(
        updated.title,
        updated.description || '',
        updated.categoryId,
        updated.date,
        updated.startTime || '',
        updated.endTime || '',
        updated.status,
        updated.originalDate,
        updated.completedAt || null,
        imagesJson,
        id
      );
      return db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    },

    deleteTask(id) {
      const info = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
      return info.changes > 0;
    },

    close() {
      db.close();
    }
  };
}

module.exports = { openDb };
