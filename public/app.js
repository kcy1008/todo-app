const form = document.getElementById('todo-form');
const titleInput = document.getElementById('title-input');
const dueDateInput = document.getElementById('due-date-input');
const errorMsg = document.getElementById('error-msg');
const todoList = document.getElementById('todo-list');
const emptyMsg = document.getElementById('empty-msg');

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.hidden = false;
}

function clearError() {
  errorMsg.textContent = '';
  errorMsg.hidden = true;
}

function formatDueDate(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dateStr + 'T00:00:00');
  const diff = Math.ceil((due - today) / (1000 * 60 * 60 * 24));

  const [y, m, d] = dateStr.split('-');
  const label = `${y}년 ${Number(m)}월 ${Number(d)}일`;

  if (diff < 0) return { label: `마감 ${label} (${Math.abs(diff)}일 지남)`, overdue: true };
  if (diff === 0) return { label: `마감 ${label} (오늘)`, overdue: true };
  if (diff === 1) return { label: `마감 ${label} (내일)`, overdue: false };
  return { label: `마감 ${label}`, overdue: false };
}

function renderTodo(todo) {
  const li = document.createElement('li');
  li.className = 'todo-item' + (todo.is_completed ? ' completed' : '');
  li.dataset.id = todo.id;

  const checkBtn = document.createElement('button');
  checkBtn.className = 'check-btn';
  checkBtn.title = todo.is_completed ? '완료 취소' : '완료로 표시';
  checkBtn.addEventListener('click', () => toggleComplete(todo.id, li));

  const content = document.createElement('div');
  content.className = 'todo-content';

  const titleEl = document.createElement('span');
  titleEl.className = 'todo-title';
  titleEl.textContent = todo.title;
  content.appendChild(titleEl);

  if (todo.due_date) {
    const info = formatDueDate(todo.due_date);
    const dueEl = document.createElement('div');
    dueEl.className = 'todo-due' + (info.overdue ? ' overdue' : '');
    dueEl.textContent = info.label;
    content.appendChild(dueEl);
  }

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'delete-btn';
  deleteBtn.title = '삭제';
  deleteBtn.textContent = '×';
  deleteBtn.addEventListener('click', () => deleteTodo(todo.id, li));

  li.append(checkBtn, content, deleteBtn);
  return li;
}

function updateEmptyMsg() {
  emptyMsg.hidden = todoList.children.length > 0;
}

async function loadTodos() {
  const res = await fetch('/api/todos');
  const todos = await res.json();
  todoList.innerHTML = '';
  todos.forEach(todo => todoList.appendChild(renderTodo(todo)));
  updateEmptyMsg();
}

async function addTodo(e) {
  e.preventDefault();
  clearError();

  const title = titleInput.value.trim();
  const dueDate = dueDateInput.value || null;

  if (!title) {
    showError('할 일 내용을 입력해 주세요.');
    return;
  }

  const res = await fetch('/api/todos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, due_date: dueDate }),
  });

  if (!res.ok) {
    const data = await res.json();
    showError(data.error || '추가에 실패했습니다.');
    return;
  }

  const todo = await res.json();
  todoList.prepend(renderTodo(todo));
  updateEmptyMsg();

  titleInput.value = '';
  dueDateInput.value = '';
  titleInput.focus();
}

async function toggleComplete(id, li) {
  const res = await fetch(`/api/todos/${id}/complete`, { method: 'PATCH' });
  if (!res.ok) return;
  li.classList.toggle('completed');
  const checkBtn = li.querySelector('.check-btn');
  const isNowCompleted = li.classList.contains('completed');
  checkBtn.title = isNowCompleted ? '완료 취소' : '완료로 표시';
}

async function deleteTodo(id, li) {
  const res = await fetch(`/api/todos/${id}`, { method: 'DELETE' });
  if (!res.ok) return;
  li.remove();
  updateEmptyMsg();
}

form.addEventListener('submit', addTodo);
loadTodos();
