require('dotenv').config();
const express = require('express');
const db = require('./db/database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

// GET /api/todos — 전체 목록
app.get('/api/todos', (req, res) => {
  const todos = db.getAll();
  res.json(todos);
});

// POST /api/todos — 추가
app.post('/api/todos', (req, res) => {
  const { title, due_date } = req.body;

  if (!title || typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: '제목을 입력해 주세요.' });
  }

  // due_date 형식 검증 (YYYY-MM-DD 또는 미입력)
  if (due_date && !/^\d{4}-\d{2}-\d{2}$/.test(due_date)) {
    return res.status(400).json({ error: '마감일 형식이 올바르지 않습니다.' });
  }

  const todo = db.insert(title.trim(), due_date || null);
  res.status(201).json(todo);
});

// PATCH /api/todos/:id/complete — 완료 토글
app.patch('/api/todos/:id/complete', (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: '유효하지 않은 ID입니다.' });
  }

  if (!db.exists(id)) {
    return res.status(404).json({ error: '할 일을 찾을 수 없습니다.' });
  }

  db.toggleComplete(id);
  res.json({ success: true });
});

// DELETE /api/todos/:id — 삭제
app.delete('/api/todos/:id', (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: '유효하지 않은 ID입니다.' });
  }

  if (!db.exists(id)) {
    return res.status(404).json({ error: '할 일을 찾을 수 없습니다.' });
  }

  db.delete(id);
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`Todo 서버 실행 중: http://localhost:${PORT}`);
});
