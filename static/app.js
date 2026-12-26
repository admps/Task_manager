const state = {
  tasks: [],
  view: "inbox",
  search: "",
  sort: "default",
  editingIndex: null,
};

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const PRIORITY_LABEL = { high: "P1", medium: "P2", low: "P3" };

const sidebar = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebar-backdrop");
const sidebarOpenBtn = document.getElementById("sidebar-open-btn");
const sidebarCloseBtn = document.getElementById("sidebar-close-btn");

const quickAddBtn = document.getElementById("quick-add-btn");
const searchInput = document.getElementById("search-input");
const projectsList = document.getElementById("projects-list");
const projectSuggestions = document.getElementById("project-suggestions");

const viewTitle = document.getElementById("view-title");
const viewSubtitle = document.getElementById("view-subtitle");
const sortSelect = document.getElementById("sort-select");
const clearCompletedBtn = document.getElementById("clear-completed-btn");
const errorBanner = document.getElementById("error-banner");
const taskList = document.getElementById("task-list");
const emptyState = document.getElementById("empty-state");
const emptyTitle = document.getElementById("empty-title");
const emptyDesc = document.getElementById("empty-desc");

const inlineComposerArea = document.getElementById("inline-composer-area");
const inlineAddTrigger = document.getElementById("inline-add-trigger");
const inlineComposer = document.getElementById("inline-composer");
const inlineTitle = document.getElementById("inline-title");
const inlineNotes = document.getElementById("inline-notes");
const inlineDue = document.getElementById("inline-due");
const inlinePriority = document.getElementById("inline-priority");
const inlineCategory = document.getElementById("inline-category");
const inlineCancelBtn = document.getElementById("inline-cancel-btn");

const quickModal = document.getElementById("quick-modal");
const modalComposer = document.getElementById("modal-composer");
const modalTitle = document.getElementById("modal-title");
const modalNotes = document.getElementById("modal-notes");
const modalDue = document.getElementById("modal-due");
const modalPriority = document.getElementById("modal-priority");
const modalCategory = document.getElementById("modal-category");
const modalCancelBtn = document.getElementById("modal-cancel-btn");

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function tomorrowIso() {
  const now = new Date();
  now.setDate(now.getDate() + 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDueDate(iso) {
  if (!iso) return null;
  const today = todayIso();
  const tomorrow = tomorrowIso();
  if (iso < today) return { label: `Overdue · ${iso}`, cls: "overdue" };
  if (iso === today) return { label: "Today", cls: "today" };
  if (iso === tomorrow) return { label: "Tomorrow", cls: "upcoming" };
  const parsed = new Date(`${iso}T00:00:00`);
  const formatted = parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return { label: formatted, cls: "upcoming" };
}

function showError(message) {
  if (!message) {
    errorBanner.hidden = true;
    errorBanner.textContent = "";
    return;
  }
  errorBanner.textContent = message;
  errorBanner.hidden = false;
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

function getProjects() {
  const counts = new Map();
  for (const task of state.tasks) {
    const cat = (task.category || "").trim();
    if (!cat) continue;
    if (!counts.has(cat)) counts.set(cat, 0);
    if (!task.completed) counts.set(cat, counts.get(cat) + 1);
  }
  return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
}

function updateSidebarCounts() {
  const today = todayIso();
  let inbox = 0;
  let todayCount = 0;
  let upcoming = 0;
  let completed = 0;

  for (const task of state.tasks) {
    if (task.completed) {
      completed += 1;
      continue;
    }
    inbox += 1;
    if (task.due_date) {
      upcoming += 1;
      if (task.due_date <= today) {
        todayCount += 1;
      }
    }
  }

  document.getElementById("count-inbox").textContent = inbox;
  document.getElementById("count-today").textContent = todayCount;
  document.getElementById("count-upcoming").textContent = upcoming;
  document.getElementById("count-completed").textContent = completed;

  const projects = getProjects();
  projectsList.innerHTML = "";
  projectSuggestions.innerHTML = "";

  for (const [name, count] of projects) {
    const option = document.createElement("option");
    option.value = name;
    projectSuggestions.appendChild(option);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `nav-item${state.view === `project:${name}` ? " active" : ""}`;
    btn.dataset.view = `project:${name}`;

    const hash = document.createElement("span");
    hash.className = "project-hash";
    hash.textContent = "#";

    const label = document.createElement("span");
    label.className = "nav-label";
    label.textContent = name;

    const badge = document.createElement("span");
    badge.className = "nav-count";
    badge.textContent = count;

    btn.append(hash, label, badge);
    btn.addEventListener("click", () => setView(`project:${name}`));
    projectsList.appendChild(btn);
  }

  document.querySelectorAll(".nav-list .nav-item[data-view]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === state.view);
  });
}

function getVisibleTasks() {
  const today = todayIso();
  const query = state.search.trim().toLowerCase();

  let items = state.tasks.map((task, index) => ({ task, index }));

  if (query) {
    items = items.filter(({ task }) => {
      const hay = `${task.title} ${task.notes || ""} ${task.category || ""}`.toLowerCase();
      return hay.includes(query);
    });
  } else if (state.view === "inbox") {
    items = items.filter(({ task }) => !task.completed);
  } else if (state.view === "today") {
    items = items.filter(({ task }) => !task.completed && task.due_date && task.due_date <= today);
  } else if (state.view === "upcoming") {
    items = items.filter(({ task }) => !task.completed && Boolean(task.due_date));
  } else if (state.view === "completed") {
    items = items.filter(({ task }) => task.completed);
  } else if (state.view.startsWith("project:")) {
    const project = state.view.slice("project:".length);
    items = items.filter(({ task }) => !task.completed && (task.category || "").trim() === project);
  }

  if (state.sort === "priority") {
    items.sort((a, b) => (PRIORITY_RANK[a.task.priority] ?? 1) - (PRIORITY_RANK[b.task.priority] ?? 1));
  } else if (state.sort === "due_date") {
    items.sort((a, b) => {
      const da = a.task.due_date || "9999-12-31";
      const db = b.task.due_date || "9999-12-31";
      return da.localeCompare(db);
    });
  }

  return items;
}

function updateHeader(visibleCount) {
  if (state.search.trim()) {
    viewTitle.textContent = `Search: "${state.search.trim()}"`;
  } else if (state.view === "inbox") {
    viewTitle.textContent = "Inbox";
  } else if (state.view === "today") {
    viewTitle.textContent = "Today";
  } else if (state.view === "upcoming") {
    viewTitle.textContent = "Upcoming";
  } else if (state.view === "completed") {
    viewTitle.textContent = "Completed";
  } else if (state.view.startsWith("project:")) {
    viewTitle.textContent = `# ${state.view.slice("project:".length)}`;
  }

  const label = visibleCount === 1 ? "task" : "tasks";
  viewSubtitle.textContent = `${visibleCount} ${label}`;

  const completedTotal = state.tasks.filter((t) => t.completed).length;
  clearCompletedBtn.hidden = completedTotal === 0 || state.view !== "completed";
  inlineComposerArea.hidden = state.view === "completed" || Boolean(state.search.trim());
}

function renderEditRow(li, task, index) {
  const form = document.createElement("form");
  form.className = "composer-card";
  form.style.width = "100%";

  const titleInput = document.createElement("input");
  titleInput.type = "text";
  titleInput.className = "composer-title";
  titleInput.value = task.title;
  titleInput.required = true;

  const notesInput = document.createElement("textarea");
  notesInput.className = "composer-notes";
  notesInput.rows = 2;
  notesInput.placeholder = "Description";
  notesInput.value = task.notes || "";

  const metaRow = document.createElement("div");
  metaRow.className = "composer-meta-row";

  const dueLabel = document.createElement("label");
  dueLabel.className = "meta-pill";
  dueLabel.innerHTML = "<span>Due</span>";
  const dueInput = document.createElement("input");
  dueInput.type = "date";
  dueInput.value = task.due_date || "";
  dueLabel.appendChild(dueInput);

  const prioLabel = document.createElement("label");
  prioLabel.className = "meta-pill";
  prioLabel.innerHTML = "<span>Priority</span>";
  const prioSelect = document.createElement("select");
  for (const [val, text] of [["low", "P3 · Low"], ["medium", "P2 · Medium"], ["high", "P1 · High"]]) {
    const opt = document.createElement("option");
    opt.value = val;
    opt.textContent = text;
    if ((task.priority || "medium") === val) opt.selected = true;
    prioSelect.appendChild(opt);
  }
  prioLabel.appendChild(prioSelect);

  const catLabel = document.createElement("label");
  catLabel.className = "meta-pill";
  catLabel.innerHTML = "<span>#</span>";
  const catInput = document.createElement("input");
  catInput.type = "text";
  catInput.placeholder = "Project";
  catInput.setAttribute("list", "project-suggestions");
  catInput.value = task.category || "";
  catLabel.appendChild(catInput);

  metaRow.append(dueLabel, prioLabel, catLabel);

  const footer = document.createElement("div");
  footer.className = "composer-footer";

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "btn btn-cancel";
  cancelBtn.textContent = "Cancel";
  cancelBtn.addEventListener("click", () => {
    state.editingIndex = null;
    render();
  });

  const saveBtn = document.createElement("button");
  saveBtn.type = "submit";
  saveBtn.className = "btn btn-todoist";
  saveBtn.textContent = "Save";

  footer.append(cancelBtn, saveBtn);
  form.append(titleInput, notesInput, metaRow, footer);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    saveEdit(index, {
      title: titleInput.value,
      notes: notesInput.value,
      due_date: dueInput.value,
      priority: prioSelect.value,
      category: catInput.value,
    });
  });

  form.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      state.editingIndex = null;
      render();
    }
  });

  li.appendChild(form);
  requestAnimationFrame(() => {
    titleInput.focus();
    titleInput.select();
  });
}

function render() {
  updateSidebarCounts();
  const visible = getVisibleTasks();
  updateHeader(visible.length);

  taskList.innerHTML = "";

  if (visible.length === 0) {
    emptyState.hidden = false;
    if (state.search.trim()) {
      emptyTitle.textContent = "No matching tasks";
      emptyDesc.textContent = "Try a different search term.";
    } else if (state.view === "today") {
      emptyTitle.textContent = "You're all caught up for today";
      emptyDesc.textContent = "Enjoy the rest of your day or add a new task.";
    } else if (state.view === "completed") {
      emptyTitle.textContent = "No completed tasks yet";
      emptyDesc.textContent = "Tasks you check off will appear here.";
    } else {
      emptyTitle.textContent = "Your peace of mind is priceless";
      emptyDesc.textContent = "Add a task below to get started.";
    }
    return;
  }

  emptyState.hidden = true;

  for (const { task, index } of visible) {
    const li = document.createElement("li");
    li.className = `task-row${task.completed ? " completed" : ""}`;

    if (state.editingIndex === index) {
      renderEditRow(li, task, index);
      taskList.appendChild(li);
      continue;
    }

    const circleBtn = document.createElement("button");
    circleBtn.type = "button";
    circleBtn.className = `task-circle priority-${task.priority || "medium"}`;
    circleBtn.setAttribute("aria-label", `Mark "${task.title}" as ${task.completed ? "active" : "completed"}`);
    circleBtn.innerHTML = `
      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;
    circleBtn.addEventListener("click", () => toggleTask(index, !task.completed));

    const body = document.createElement("div");
    body.className = "task-body";

    const titleEl = document.createElement("div");
    titleEl.className = "task-title";
    titleEl.textContent = task.title;
    titleEl.addEventListener("dblclick", () => {
      state.editingIndex = index;
      render();
    });
    body.appendChild(titleEl);

    if (task.notes) {
      const notesEl = document.createElement("p");
      notesEl.className = "task-notes";
      notesEl.textContent = task.notes;
      body.appendChild(notesEl);
    }

    if (Array.isArray(task.subtasks) && task.subtasks.length > 0) {
      const subUl = document.createElement("ul");
      subUl.className = "subtask-list";
      task.subtasks.forEach((sub, subIdx) => {
        const subLi = document.createElement("li");
        subLi.className = `subtask-item${sub.completed ? " done" : ""}`;

        const subCb = document.createElement("input");
        subCb.type = "checkbox";
        subCb.checked = Boolean(sub.completed);
        subCb.addEventListener("change", () => toggleSubtask(index, subIdx, subCb.checked));

        const subSpan = document.createElement("span");
        subSpan.textContent = sub.title;

        subLi.append(subCb, subSpan);
        subUl.appendChild(subLi);
      });
      body.appendChild(subUl);
    }

    const dueInfo = formatDueDate(task.due_date);
    const hasPriorityBadge = task.priority === "high" || task.priority === "medium";
    const hasCategory = Boolean((task.category || "").trim());

    if (dueInfo || hasPriorityBadge || hasCategory) {
      const meta = document.createElement("div");
      meta.className = "task-meta";

      if (dueInfo) {
        const dueSpan = document.createElement("span");
        dueSpan.className = `meta-due ${dueInfo.cls}`;
        dueSpan.textContent = dueInfo.label;
        meta.appendChild(dueSpan);
      }

      if (hasPriorityBadge) {
        const prioSpan = document.createElement("span");
        prioSpan.className = `meta-priority ${task.priority}`;
        prioSpan.textContent = PRIORITY_LABEL[task.priority];
        meta.appendChild(prioSpan);
      }

      if (hasCategory) {
        const projSpan = document.createElement("span");
        projSpan.className = "meta-project";
        projSpan.textContent = `# ${task.category}`;
        meta.appendChild(projSpan);
      }

      body.appendChild(meta);
    }

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "icon-btn";
    editBtn.title = "Edit task";
    editBtn.setAttribute("aria-label", "Edit task");
    editBtn.innerHTML = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">
        <path d="M12 20h9"></path>
        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
      </svg>
    `;
    editBtn.addEventListener("click", () => {
      state.editingIndex = index;
      render();
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "icon-btn danger";
    deleteBtn.title = "Delete task";
    deleteBtn.setAttribute("aria-label", "Delete task");
    deleteBtn.innerHTML = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">
        <polyline points="3 6 5 6 21 6"></polyline>
        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
        <path d="M10 11v6M14 11v6"></path>
      </svg>
    `;
    deleteBtn.addEventListener("click", () => deleteTask(index));

    actions.append(editBtn, deleteBtn);
    li.append(circleBtn, body, actions);
    taskList.appendChild(li);
  }
}

function setView(view) {
  state.view = view;
  state.editingIndex = null;
  state.search = "";
  searchInput.value = "";
  closeMobileSidebar();
  render();
}

function openInlineComposer() {
  inlineAddTrigger.hidden = true;
  inlineComposer.hidden = false;
  inlineDue.value = state.view === "today" ? todayIso() : "";
  inlineCategory.value = state.view.startsWith("project:") ? state.view.slice("project:".length) : "";
  inlinePriority.value = "medium";
  inlineTitle.focus();
}

function closeInlineComposer() {
  inlineComposer.reset();
  inlineComposer.hidden = true;
  inlineAddTrigger.hidden = false;
}

function openQuickModal() {
  modalDue.value = state.view === "today" ? todayIso() : "";
  modalCategory.value = state.view.startsWith("project:") ? state.view.slice("project:".length) : "";
  modalPriority.value = "medium";
  quickModal.hidden = false;
  modalTitle.focus();
}

function closeQuickModal() {
  modalComposer.reset();
  quickModal.hidden = true;
}

function openMobileSidebar() {
  sidebar.classList.add("open");
  sidebarBackdrop.hidden = false;
}

function closeMobileSidebar() {
  sidebar.classList.remove("open");
  sidebarBackdrop.hidden = true;
}

async function loadTasks() {
  try {
    showError("");
    const data = await apiRequest("/api/tasks");
    state.tasks = data.tasks;
    render();
  } catch (err) {
    showError(err.message);
  }
}

async function createTask(payload) {
  const title = payload.title.trim();
  if (!title) {
    showError("Task cannot be empty.");
    return false;
  }
  try {
    showError("");
    const data = await apiRequest("/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        title,
        notes: payload.notes.trim(),
        due_date: payload.due_date || null,
        priority: payload.priority || "medium",
        category: payload.category.trim(),
      }),
    });
    state.tasks = data.tasks;
    render();
    return true;
  } catch (err) {
    showError(err.message);
    return false;
  }
}

async function toggleTask(index, completed) {
  try {
    showError("");
    const data = await apiRequest(`/api/tasks/${index}`, {
      method: "PATCH",
      body: JSON.stringify({ completed }),
    });
    state.tasks = data.tasks;
    render();
  } catch (err) {
    showError(err.message);
  }
}

async function toggleSubtask(index, subIndex, completed) {
  const task = state.tasks[index];
  if (!task || !Array.isArray(task.subtasks)) return;
  const updatedSubtasks = task.subtasks.map((s, i) =>
    i === subIndex ? { ...s, completed } : s
  );
  try {
    showError("");
    const data = await apiRequest(`/api/tasks/${index}`, {
      method: "PATCH",
      body: JSON.stringify({ subtasks: updatedSubtasks }),
    });
    state.tasks = data.tasks;
    render();
  } catch (err) {
    showError(err.message);
  }
}

async function saveEdit(index, payload) {
  const title = payload.title.trim();
  if (!title) {
    showError("Task cannot be empty.");
    return;
  }
  try {
    showError("");
    const data = await apiRequest(`/api/tasks/${index}`, {
      method: "PATCH",
      body: JSON.stringify({
        title,
        notes: payload.notes.trim(),
        due_date: payload.due_date || null,
        priority: payload.priority || "medium",
        category: payload.category.trim(),
      }),
    });
    state.tasks = data.tasks;
    state.editingIndex = null;
    render();
  } catch (err) {
    showError(err.message);
  }
}

async function deleteTask(index) {
  try {
    showError("");
    const data = await apiRequest(`/api/tasks/${index}`, { method: "DELETE" });
    state.tasks = data.tasks;
    if (state.editingIndex === index) state.editingIndex = null;
    render();
  } catch (err) {
    showError(err.message);
  }
}

async function clearCompleted() {
  try {
    showError("");
    const data = await apiRequest("/api/tasks/clear-completed", { method: "POST" });
    state.tasks = data.tasks;
    state.editingIndex = null;
    render();
  } catch (err) {
    showError(err.message);
  }
}

// Event Listeners
document.querySelectorAll(".nav-list .nav-item[data-view]").forEach((btn) => {
  btn.addEventListener("click", () => setView(btn.dataset.view));
});

searchInput.addEventListener("input", () => {
  state.search = searchInput.value;
  render();
});

sortSelect.addEventListener("change", () => {
  state.sort = sortSelect.value;
  render();
});

clearCompletedBtn.addEventListener("click", clearCompleted);
inlineAddTrigger.addEventListener("click", openInlineComposer);
inlineCancelBtn.addEventListener("click", closeInlineComposer);

inlineComposer.addEventListener("submit", async (event) => {
  event.preventDefault();
  const ok = await createTask({
    title: inlineTitle.value,
    notes: inlineNotes.value,
    due_date: inlineDue.value,
    priority: inlinePriority.value,
    category: inlineCategory.value,
  });
  if (ok) closeInlineComposer();
});

inlineComposer.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeInlineComposer();
});

quickAddBtn.addEventListener("click", openQuickModal);
modalCancelBtn.addEventListener("click", closeQuickModal);
quickModal.addEventListener("click", (event) => {
  if (event.target === quickModal) closeQuickModal();
});

modalComposer.addEventListener("submit", async (event) => {
  event.preventDefault();
  const ok = await createTask({
    title: modalTitle.value,
    notes: modalNotes.value,
    due_date: modalDue.value,
    priority: modalPriority.value,
    category: modalCategory.value,
  });
  if (ok) closeQuickModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !quickModal.hidden) {
    closeQuickModal();
    return;
  }
  const tag = document.activeElement?.tagName;
  if (event.key.toLowerCase() === "q" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
    event.preventDefault();
    openQuickModal();
  }
});

sidebarOpenBtn.addEventListener("click", openMobileSidebar);
sidebarCloseBtn.addEventListener("click", closeMobileSidebar);
sidebarBackdrop.addEventListener("click", closeMobileSidebar);

loadTasks();
