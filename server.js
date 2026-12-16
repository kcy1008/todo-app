require('dotenv').config();
const express = require('express');
const cookieParser = require('cookie-parser');
const { anonClient, createUserClient } = require('./db/supabase');

const app = express();
const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

app.use(express.json());
app.use(cookieParser());
app.use(express.static('public'));

// ── 쿠키 헬퍼 ──────────────────────────────────────

const ACCESS_COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: IS_PROD,                  // HTTPS(프로덕션)에서만 Secure 플래그 설정
  maxAge: 60 * 60 * 1000,          // 1시간 (access token 만료 주기와 일치)
};
const REFRESH_COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: IS_PROD,
  maxAge: 60 * 60 * 24 * 30 * 1000, // 30일
};

function setAuthCookies(res, session) {
  res.cookie('access_token', session.access_token, ACCESS_COOKIE_OPTS);
  res.cookie('refresh_token', session.refresh_token, REFRESH_COOKIE_OPTS);
}

function clearAuthCookies(res) {
  res.clearCookie('access_token');
  res.clearCookie('refresh_token');
}

// ── 인증 미들웨어 ───────────────────────────────────

async function requireAuth(req, res, next) {
  const { access_token, refresh_token } = req.cookies;

  if (!access_token && !refresh_token) {
    return res.status(401).json({ error: '로그인이 필요합니다.' });
  }

  // access_token 검증
  if (access_token) {
    const { data: { user }, error } = await anonClient.auth.getUser(access_token);
    if (!error && user) {
      req.user = user;
      req.accessToken = access_token;
      return next();
    }
  }

  // access_token 만료 → refresh_token으로 갱신
  if (refresh_token) {
    const { data, error } = await anonClient.auth.refreshSession({ refresh_token });
    if (!error && data.session) {
      setAuthCookies(res, data.session);
      req.user = data.user;
      req.accessToken = data.session.access_token;
      return next();
    }
  }

  clearAuthCookies(res);
  return res.status(401).json({ error: '세션이 만료됐습니다. 다시 로그인해 주세요.' });
}

// ── 인증 엔드포인트 ─────────────────────────────────

// POST /api/auth/signup
app.post('/api/auth/signup', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: '이메일과 비밀번호를 입력해 주세요.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: '비밀번호는 6자 이상이어야 합니다.' });
  }

  const { data, error } = await anonClient.auth.signUp({ email, password });
  if (error) return res.status(400).json({ error: error.message });

  // Confirm email이 켜져 있으면 session이 null로 옴
  if (!data.session) {
    return res.status(200).json({ needsConfirmation: true });
  }

  setAuthCookies(res, data.session);
  res.status(201).json({ user: { id: data.user.id, email: data.user.email } });
});

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: '이메일과 비밀번호를 입력해 주세요.' });
  }

  const { data, error } = await anonClient.auth.signInWithPassword({ email, password });
  if (error) return res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않습니다.' });

  setAuthCookies(res, data.session);
  res.json({ user: { id: data.user.id, email: data.user.email } });
});

// POST /api/auth/logout
app.post('/api/auth/logout', (req, res) => {
  clearAuthCookies(res);
  res.json({ success: true });
});

// GET /api/auth/me — 현재 로그인 상태 확인
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: { id: req.user.id, email: req.user.email } });
});

// ── Todo 엔드포인트 (모두 인증 필요) ───────────────

// GET /api/todos
app.get('/api/todos', requireAuth, async (req, res) => {
  const client = createUserClient(req.accessToken);
  const { data, error } = await client
    .from('todos')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// POST /api/todos
app.post('/api/todos', requireAuth, async (req, res) => {
  const { title, due_date } = req.body;
  if (!title || typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: '제목을 입력해 주세요.' });
  }
  if (due_date && !/^\d{4}-\d{2}-\d{2}$/.test(due_date)) {
    return res.status(400).json({ error: '마감일 형식이 올바르지 않습니다.' });
  }

  const client = createUserClient(req.accessToken);
  const { data, error } = await client
    .from('todos')
    .insert({ title: title.trim(), due_date: due_date || null, user_id: req.user.id })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
});

// PATCH /api/todos/:id/complete
app.patch('/api/todos/:id/complete', requireAuth, async (req, res) => {
  const { id } = req.params;
  const client = createUserClient(req.accessToken);

  // RLS가 소유자인지 검사함 — 다른 사용자의 행은 여기서 null로 반환됨
  const { data: todo, error: fetchError } = await client
    .from('todos')
    .select('is_completed')
    .eq('id', id)
    .single();

  if (fetchError || !todo) {
    return res.status(404).json({ error: '할 일을 찾을 수 없습니다.' });
  }

  const { error } = await client
    .from('todos')
    .update({ is_completed: !todo.is_completed })
    .eq('id', id);

  if (error) return res.status(500).json({ error: error.message });
  res.json({ success: true });
});

// DELETE /api/todos/:id
app.delete('/api/todos/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const client = createUserClient(req.accessToken);

  const { error, count } = await client
    .from('todos')
    .delete({ count: 'exact' })
    .eq('id', id);

  if (error) return res.status(500).json({ error: error.message });
  if (count === 0) return res.status(404).json({ error: '할 일을 찾을 수 없습니다.' });
  res.json({ success: true });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Todo server: http://localhost:${PORT} (NODE_ENV=${process.env.NODE_ENV || 'development'})`);
});
