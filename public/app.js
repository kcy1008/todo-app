// ── 화면 전환 ───────────────────────────────────────

function showAuth(tab = 'login') {
  document.getElementById('auth-section').hidden = false;
  document.getElementById('app-section').hidden = true;
  switchTab(tab);
}

function showApp(email) {
  document.getElementById('auth-section').hidden = true;
  document.getElementById('app-section').hidden = false;
  document.getElementById('user-email').textContent = email;
  loadTodos();
}

// ── 탭 전환 ─────────────────────────────────────────

function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.getElementById('login-form').hidden = (tab !== 'login');
  document.getElementById('signup-form').hidden = (tab !== 'signup');
  document.getElementById('confirm-notice').hidden = true;
  clearAuthErrors();
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

function clearAuthErrors() {
  ['login-error', 'signup-error'].forEach(id => {
    const el = document.getElementById(id);
    el.hidden = true;
    el.textContent = '';
  });
}

function showAuthError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.hidden = false;
}

// ── 회원가입 ─────────────────────────────────────────

document.getElementById('signup-form').addEventListener('submit', async e => {
  e.preventDefault();
  clearAuthErrors();

  const email = document.getElementById('signup-email').value.trim();
  const password = document.getElementById('signup-password').value;

  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();

  if (!res.ok) {
    showAuthError('signup-error', body.error || '회원가입에 실패했습니다.');
    return;
  }

  if (body.needsConfirmation) {
    // 이메일 확인이 필요한 경우 안내 화면 표시
    document.getElementById('signup-form').hidden = true;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('confirm-notice').hidden = false;
    return;
  }

  // 이메일 확인 불필요 시 바로 앱 화면으로
  showApp(body.user.email);
});

// "로그인 화면으로" 버튼
document.getElementById('to-login-btn').addEventListener('click', () => {
  document.getElementById('signup-email').value = '';
  document.getElementById('signup-password').value = '';
  switchTab('login');
});

// ── 로그인 ───────────────────────────────────────────

document.getElementById('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  clearAuthErrors();

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();

  if (!res.ok) {
    showAuthError('login-error', body.error || '로그인에 실패했습니다.');
    return;
  }

  showApp(body.user.email);
});

// ── 로그아웃 ─────────────────────────────────────────

document.getElementById('logout-btn').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  document.getElementById('todo-list').innerHTML = '';
  showAuth('login');
});

// ── Todo CRUD ────────────────────────────────────────

async function loadTodos() {
  const res = await fetch('/api/todos', { credentials: 'include' });
  if (res.status === 401) { showAuth(); return; }

  const todos = await res.json();
  renderTodos(todos);
}

function renderTodos(todos) {
  const list = document.getElementById('todo-list');
  const emptyMsg = document.getElementById('empty-msg');

  list.innerHTML = '';
  if (todos.length === 0) {
    emptyMsg.hidden = false;
    return;
  }
  emptyMsg.hidden = true;

  todos.forEach(todo => {
    const li = document.createElement('li');
    li.className = 'todo-item' + (todo.is_completed ? ' completed' : '');
    li.dataset.id = todo.id;

    const checkBtn = document.createElement('button');
    checkBtn.className = 'check-btn';
    checkBtn.title = todo.is_completed ? '완료 취소' : '완료';
    checkBtn.addEventListener('click', () => toggleComplete(todo.id));

    const content = document.createElement('div');
    content.className = 'todo-content';

    const title = document.createElement('span');
    title.className = 'todo-title';
    title.textContent = todo.title;
    content.appendChild(title);

    if (todo.due_date) {
      const due = document.createElement('div');
      due.className = 'todo-due';
      const { text, overdue } = formatDueDate(todo.due_date);
      due.textContent = text;
      if (overdue && !todo.is_completed) due.classList.add('overdue');
      content.appendChild(due);
    }

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn';
    deleteBtn.title = '삭제';
    deleteBtn.textContent = '×';
    deleteBtn.addEventListener('click', () => deleteTodo(todo.id));

    li.append(checkBtn, content, deleteBtn);
    list.appendChild(li);
  });
}

function formatDueDate(dateStr) {
  const due = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((due - today) / 86400000);

  let text;
  if (diff === 0) text = '오늘 마감';
  else if (diff === 1) text = '내일 마감';
  else if (diff === -1) text = '어제 마감 (기한 초과)';
  else if (diff < 0) text = `${Math.abs(diff)}일 초과`;
  else text = `${diff}일 후 마감`;

  return { text, overdue: diff < 0 };
}

document.getElementById('todo-form').addEventListener('submit', async e => {
  e.preventDefault();
  const errorEl = document.getElementById('error-msg');
  errorEl.hidden = true;

  const title = document.getElementById('title-input').value.trim();
  const due_date = document.getElementById('due-date-input').value || null;

  const res = await fetch('/api/todos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ title, due_date }),
  });

  if (res.status === 401) { showAuth(); return; }

  if (!res.ok) {
    const body = await res.json();
    errorEl.textContent = body.error || '추가에 실패했습니다.';
    errorEl.hidden = false;
    return;
  }

  document.getElementById('title-input').value = '';
  document.getElementById('due-date-input').value = '';
  loadTodos();
});

async function toggleComplete(id) {
  const res = await fetch(`/api/todos/${id}/complete`, {
    method: 'PATCH',
    credentials: 'include',
  });
  if (res.status === 401) { showAuth(); return; }
  if (res.ok) loadTodos();
}

async function deleteTodo(id) {
  const res = await fetch(`/api/todos/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (res.status === 401) { showAuth(); return; }
  if (res.ok) loadTodos();
}

// ── 초기화: 로그인 상태 확인 ────────────────────────

(async () => {
  const res = await fetch('/api/auth/me', { credentials: 'include' });
  if (res.ok) {
    const { user } = await res.json();
    showApp(user.email);
  } else {
    showAuth('login');
  }
})();
