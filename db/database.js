const { Database } = require('node-sqlite3-wasm');
const path = require('path');

const db = new Database(path.join(__dirname, '..', 'todo.db'));

// WAL 모드: 읽기·쓰기 성능 향상
db.exec("PRAGMA journal_mode = WAL");

// 테이블 없으면 자동 생성
db.exec(`
  CREATE TABLE IF NOT EXISTS todos (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    title        TEXT    NOT NULL,
    is_completed INTEGER NOT NULL DEFAULT 0,
    due_date     TEXT,
    created_at   TEXT    NOT NULL,
    updated_at   TEXT    NOT NULL
  )
`);

// Prepared statements — 모든 사용자 입력은 파라미터로 전달 (배열 형식)
const stmts = {
  getAll: db.prepare(
    'SELECT * FROM todos ORDER BY created_at DESC'
  ),
  insert: db.prepare(
    'INSERT INTO todos (title, is_completed, due_date, created_at, updated_at) VALUES (?, 0, ?, ?, ?)'
  ),
  toggleComplete: db.prepare(
    'UPDATE todos SET is_completed = CASE WHEN is_completed = 0 THEN 1 ELSE 0 END, updated_at = ? WHERE id = ?'
  ),
  delete: db.prepare(
    'DELETE FROM todos WHERE id = ?'
  ),
  findById: db.prepare(
    'SELECT id FROM todos WHERE id = ?'
  ),
};

function now() {
  return new Date().toISOString();
}

module.exports = {
  getAll() {
    return stmts.getAll.all();
  },

  insert(title, dueDate) {
    const ts = now();
    // node-sqlite3-wasm: 파라미터는 반드시 배열로 전달
    const result = stmts.insert.run([title, dueDate || null, ts, ts]);
    return {
      id: Number(result.lastInsertRowid),
      title,
      is_completed: 0,
      due_date: dueDate || null,
      created_at: ts,
      updated_at: ts,
    };
  },

  toggleComplete(id) {
    const ts = now();
    const info = stmts.toggleComplete.run([ts, id]);
    return info.changes > 0;
  },

  delete(id) {
    const info = stmts.delete.run([id]);
    return info.changes > 0;
  },

  exists(id) {
    return !!stmts.findById.get([id]);
  },
};
