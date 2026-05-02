// popup.js — Task Reminder Pro

let selectedPriority = 'low';

// Tab switching
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`panel-${tab.dataset.tab}`).classList.add('active');
    if (tab.dataset.tab === 'list') loadTasks();
  });
});

// Priority buttons
document.querySelectorAll('.priority-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.priority-btn').forEach(b => {
      b.className = 'priority-btn';
    });
    selectedPriority = btn.dataset.p;
    btn.classList.add(`selected-${selectedPriority}`);
  });
});

// Set default datetime to now + 30 min
function setDefaultTime() {
  const now = new Date(Date.now() + 30 * 60 * 1000);
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 16);
  document.getElementById('taskTime').value = local;
}
setDefaultTime();

// Toast helper
function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = isError ? 'error show' : 'show';
  setTimeout(() => toast.className = '', 2500);
}

// Generate unique ID
function uid() {
  return `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// Save task
document.getElementById('saveBtn').addEventListener('click', async () => {
  const title = document.getElementById('taskTitle').value.trim();
  const note = document.getElementById('taskNote').value.trim();
  const timeVal = document.getElementById('taskTime').value;

  if (!title) return showToast('⚠️ Task title is required!', true);
  if (!timeVal) return showToast('⚠️ Please set a reminder time!', true);

  const reminderTime = new Date(timeVal).getTime();
  if (reminderTime <= Date.now()) return showToast('⚠️ Time must be in the future!', true);

  const task = {
    id: uid(),
    title,
    note,
    reminderTime,
    priority: selectedPriority,
    createdAt: Date.now(),
    notified: false,
    status: 'pending'
  };

  // Save to storage
  const result = await chrome.storage.local.get(['tasks']);
  const tasks = result.tasks || [];
  tasks.unshift(task);
  await chrome.storage.local.set({ tasks });

  // Set alarm
  chrome.alarms.create(task.id, { when: reminderTime });

  showToast('✅ Reminder saved!');
  document.getElementById('taskTitle').value = '';
  document.getElementById('taskNote').value = '';
  setDefaultTime();
  selectedPriority = 'low';
  document.querySelectorAll('.priority-btn').forEach(b => b.className = 'priority-btn');
  document.querySelector('[data-p="low"]').classList.add('selected-low');
});

// Format time
function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short',
    hour: '2-digit', minute: '2-digit',
    hour12: true
  });
}

// Load tasks list
async function loadTasks() {
  const result = await chrome.storage.local.get(['tasks']);
  const tasks = result.tasks || [];
  const list = document.getElementById('taskList');
  const countEl = document.getElementById('tasksCount');

  countEl.textContent = `${tasks.length} task${tasks.length !== 1 ? 's' : ''}`;

  if (tasks.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <p>No tasks yet.<br>Add your first reminder!</p>
      </div>`;
    return;
  }

  list.innerHTML = tasks.map(task => {
    const now = Date.now();
    const isOverdue = task.reminderTime < now && task.status !== 'done';
    const isDone = task.status === 'done';
    const timeClass = isDone ? 'done-time' : isOverdue ? 'overdue' : '';
    const timeLabel = isDone ? '✓ Done' : isOverdue ? '⚠ Overdue' : formatTime(task.reminderTime);

    return `
      <div class="task-card ${isDone ? 'done' : ''}" data-id="${task.id}">
        <div class="task-top">
          <div class="task-title">${escHtml(task.title)}</div>
          <div class="task-actions">
            ${!isDone ? `<button class="icon-btn done-btn" title="Mark done" data-id="${task.id}">✔</button>` : ''}
            <button class="icon-btn delete-btn" title="Delete" data-id="${task.id}">🗑</button>
          </div>
        </div>
        ${task.note ? `<div class="task-note">${escHtml(task.note)}</div>` : ''}
        <div class="task-meta">
          <span class="task-time ${timeClass}">${timeLabel}</span>
          <span class="priority-badge priority-${task.priority}">${task.priority}</span>
        </div>
      </div>
    `;
  }).join('');

  // Done buttons
  list.querySelectorAll('.done-btn').forEach(btn => {
    btn.addEventListener('click', () => markDone(btn.dataset.id));
  });
  // Delete buttons
  list.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteTask(btn.dataset.id));
  });
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

async function markDone(id) {
  const result = await chrome.storage.local.get(['tasks']);
  const tasks = (result.tasks || []).map(t =>
    t.id === id ? { ...t, status: 'done', notified: true } : t
  );
  await chrome.storage.local.set({ tasks });
  chrome.alarms.clear(id);
  loadTasks();
  showToast('✅ Marked as done!');
}

async function deleteTask(id) {
  const result = await chrome.storage.local.get(['tasks']);
  const tasks = (result.tasks || []).filter(t => t.id !== id);
  await chrome.storage.local.set({ tasks });
  chrome.alarms.clear(id);
  loadTasks();
  showToast('🗑 Task deleted!');
}

// Clear done tasks
document.getElementById('clearDoneBtn').addEventListener('click', async () => {
  const result = await chrome.storage.local.get(['tasks']);
  const tasks = (result.tasks || []).filter(t => t.status !== 'done');
  await chrome.storage.local.set({ tasks });
  loadTasks();
  showToast('🧹 Cleared done tasks!');
});
