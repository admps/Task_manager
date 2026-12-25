const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

const state = {
  tasks: [],
  filter: "all",
  categoryFilter: "all",
  sortBy: "default",
  search: "",
  editingIndex: null,
  expandedIndices: new Set(),
};

const addForm = document.getElementById("add-form");
const newTaskInput = document.getElementById("new-task-input");
const newPrioritySelect = document.getElementById("new-priority-select");
const newDueDateInput = document.getElementById("new-due-date-input");
const newCategoryInput = document.getElementById("new-category-input");
const newNotesInput = document.getElementById("new-notes-input");
const categorySuggestions = document.getElementById("category-suggestions");
const searchInput = document.getElementById("search-input");
const filterButtons = document.querySelectorAll(".filter-btn");
const categoryFilterSelect = document.getElementById("category-filter");
const sortSelect = document.getElementById("sort-select");
const taskList = document.getElementById("task-list");
const emptyState = document.getElementById("empty-state");
const taskStats = document.getElementById("task-stats");
const errorBanner = document.getElementById("error-banner");
const clearCompletedBtn = document.getElementById("clear-completed-btn");

function getTodayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDueStatus(task, todayIso) {
  if (!task.due_date || task.completed) return "normal";
  if (task.due_date < todayIso) return "overdue";
  if (task.due_date === todayIso) return "today";
  return "normal";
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

function updateStats() {
  const todayIso = getTodayIso();
  const total = state.tasks.length;
  const completed = state.tasks.filter((t) => t.completed).length;
  const remaining = total - completed;
  const overdue = state.tasks.filter((t) => getDueStatus(t, todayIso) === "overdue").length;
  const label = total === 1 ? "task" : "tasks";
  const overduePart = overdue > 0 ? ` · ${overdue} overdue` : "";
  taskStats.textContent = `${total} ${label} · ${remaining} active · ${completed} completed${overduePart}`;
  clearCompletedBtn.hidden = completed === 0;
}

function updateCategoryOptions() {
  const categories = Array.from(
    new Set(
      state.tasks
        .map((t) => (t.category || "").trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));

  const previous = state.categoryFilter;
  categoryFilterSelect.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "all";
  allOpt.textContent = "All categories";
  categoryFilterSelect.appendChild(allOpt);

  categorySuggestions.innerHTML = "";
  for (const cat of categories) {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    categoryFilterSelect.appendChild(opt);

    const datalistOpt = document.createElement("option");
    datalistOpt.value = cat;
    categorySuggestions.appendChild(datalistOpt);
  }

  if (previous !== "all" && categories.includes(previous)) {
    categoryFilterSelect.value = previous;
  } else {
    state.categoryFilter = "all";
    categoryFilterSelect.value = "all";
  }
}

function getVisibleTasks() {
  const query = state.search.trim().toLowerCase();
  const filtered = state.tasks
    .map((task, index) => ({ task, index }))
    .filter(({ task }) => {
      if (state.filter === "active" && task.completed) return false;
      if (state.filter === "completed" && !task.completed) return false;
      if (state.categoryFilter !== "all" && (task.category || "") !== state.categoryFilter) {
        return false;
      }
      if (query) {
        const haystack = [task.title, task.category || "", task.notes || ""]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

  if (state.sortBy === "priority") {
    filtered.sort((a, b) => {
      const rankA = PRIORITY_RANK[a.task.priority || "medium"] ?? 1;
      const rankB = PRIORITY_RANK[b.task.priority || "medium"] ?? 1;
      return rankA - rankB || a.index - b.index;
    });
  } else if (state.sortBy === "due_date") {
    filtered.sort((a, b) => {
      const dueA = a.task.due_date || "9999-12-31";
      const dueB = b.task.due_date || "9999-12-31";
      return dueA.localeCompare(dueB) || a.index - b.index;
    });
  }

  return filtered;
}

function createBadge(text, className) {
  const span = document.createElement("span");
  span.className = `badge ${className}`;
  span.textContent = text;
  return span;
}

function renderTaskDetails(task, index) {
  const details = document.createElement("div");
  details.className = "task-details";

  if (task.notes) {
    const notesEl = document.createElement("p");
    notesEl.className = "task-notes";
    notesEl.textContent = task.notes;
    details.appendChild(notesEl);
  }

  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  if (subtasks.length > 0) {
    const subList = document.createElement("ul");
    subList.className = "subtask-list";

    subtasks.forEach((subtask, subIndex) => {
      const subItem = document.createElement("li");
      subItem.className = `subtask-item${subtask.completed ? " completed" : ""}`;

      const subCheckbox = document.createElement("input");
      subCheckbox.type = "checkbox";
      subCheckbox.checked = Boolean(subtask.completed);
      subCheckbox.setAttribute("aria-label", `Toggle subtask "${subtask.title}"`);
      subCheckbox.addEventListener("change", () => {
        const updated = subtasks.map((st, idx) =>
          idx === subIndex ? { ...st, completed: subCheckbox.checked } : st
        );
        updateSubtasks(index, updated);
      });

      const subTitle = document.createElement("span");
      subTitle.className = "subtask-title";
      subTitle.textContent = subtask.title;

      const subDelete = document.createElement("button");
      subDelete.type = "button";
      subDelete.className = "btn btn-danger subtask-delete";
      subDelete.textContent = "×";
      subDelete.setAttribute("aria-label", `Delete subtask "${subtask.title}"`);
      subDelete.addEventListener("click", () => {
        const updated = subtasks.filter((_, idx) => idx !== subIndex);
        updateSubtasks(index, updated);
      });

      subItem.append(subCheckbox, subTitle, subDelete);
      subList.appendChild(subItem);
    });

    details.appendChild(subList);
  }

  const addSubForm = document.createElement("form");
  addSubForm.className = "subtask-add-form";
  const addSubInput = document.createElement("input");
  addSubInput.type = "text";
  addSubInput.className = "input";
  addSubInput.placeholder = "Add subtask...";
  addSubInput.setAttribute("aria-label", "New subtask title");

  const addSubBtn = document.createElement("button");
  addSubBtn.type = "submit";
  addSubBtn.className = "btn btn-ghost";
  addSubBtn.textContent = "Add";

  addSubForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = addSubInput.value.trim();
    if (!title) return;
    const updated = [...subtasks, { title, completed: false }];
    updateSubtasks(index, updated);
  });

  addSubForm.append(addSubInput, addSubBtn);
  details.appendChild(addSubForm);

  return details;
}

function renderEditPanel(task, index) {
  const panel = document.createElement("div");
  panel.className = "edit-panel";

  const titleInput = document.createElement("input");
  titleInput.type = "text";
  titleInput.className = "input edit-input";
  titleInput.value = task.title;
  titleInput.setAttribute("aria-label", "Edit task title");

  const metaRow = document.createElement("div");
  metaRow.className = "edit-meta";

  const prioritySelect = document.createElement("select");
  prioritySelect.className = "input select-input edit-input";
  prioritySelect.setAttribute("aria-label", "Edit priority");
  for (const level of ["low", "medium", "high"]) {
    const opt = document.createElement("option");
    opt.value = level;
    opt.textContent = `${level[0].toUpperCase()}${level.slice(1)} priority`;
    if ((task.priority || "medium") === level) opt.selected = true;
    prioritySelect.appendChild(opt);
  }

  const dueInput = document.createElement("input");
  dueInput.type = "date";
  dueInput.className = "input date-input edit-input";
  dueInput.value = task.due_date || "";
  dueInput.setAttribute("aria-label", "Edit due date");

  const categoryInput = document.createElement("input");
  categoryInput.type = "text";
  categoryInput.className = "input edit-input";
  categoryInput.value = task.category || "";
  categoryInput.placeholder = "Category";
  categoryInput.setAttribute("list", "category-suggestions");
  categoryInput.setAttribute("aria-label", "Edit category");

  metaRow.append(prioritySelect, dueInput, categoryInput);

  const notesInput = document.createElement("textarea");
  notesInput.className = "input notes-textarea edit-input";
  notesInput.rows = 2;
  notesInput.value = task.notes || "";
  notesInput.placeholder = "Notes...";
  notesInput.setAttribute("aria-label", "Edit notes");

  const submitEdit = () =>
    saveEdit(index, {
      title: titleInput.value,
      priority: prioritySelect.value,
      due_date: dueInput.value || null,
      category: categoryInput.value,
      notes: notesInput.value,
    });

  titleInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      submitEdit();
    } else if (event.key === "Escape") {
      state.editingIndex = null;
      render();
    }
  });

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "btn btn-primary";
  saveBtn.textContent = "Save";
  saveBtn.addEventListener("click", submitEdit);

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "btn btn-ghost";
  cancelBtn.textContent = "Cancel";
  cancelBtn.addEventListener("click", () => {
    state.editingIndex = null;
    render();
  });

  const actions = document.createElement("div");
  actions.className = "task-actions";
  actions.append(saveBtn, cancelBtn);

  panel.append(titleInput, metaRow, notesInput);
  return { panel, actions, titleInput };
}

function render() {
  updateStats();
  updateCategoryOptions();
  taskList.innerHTML = "";

  const visible = getVisibleTasks();
  if (visible.length === 0) {
    emptyState.hidden = false;
    emptyState.textContent =
      state.tasks.length === 0
        ? "No tasks yet. Add one above!"
        : "No matching tasks found.";
    return;
  }

  emptyState.hidden = true;
  const todayIso = getTodayIso();

  for (const { task, index } of visible) {
    const dueStatus = getDueStatus(task, todayIso);
    const li = document.createElement("li");
    li.className = `task-item${task.completed ? " completed" : ""}${
      dueStatus === "overdue" ? " overdue" : ""
    }`;

    const row = document.createElement("div");
    row.className = "task-row";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = Boolean(task.completed);
    checkbox.setAttribute("aria-label", `Mark "${task.title}" as completed`);
    checkbox.addEventListener("change", () => toggleTask(index, checkbox.checked));
    row.appendChild(checkbox);

    if (state.editingIndex === index) {
      const { panel, actions, titleInput } = renderEditPanel(task, index);
      row.append(panel, actions);
      li.appendChild(row);
      taskList.appendChild(li);
      titleInput.focus();
      titleInput.select();
      continue;
    }

    const main = document.createElement("div");
    main.className = "task-main";

    const titleSpan = document.createElement("span");
    titleSpan.className = "task-title";
    titleSpan.textContent = task.title;
    titleSpan.addEventListener("dblclick", () => {
      state.editingIndex = index;
      render();
    });
    main.appendChild(titleSpan);

    const meta = document.createElement("div");
    meta.className = "task-meta";

    const priority = task.priority || "medium";
    meta.appendChild(
      createBadge(
        priority[0].toUpperCase() + priority.slice(1),
        `badge-priority-${priority}`
      )
    );

    if (task.category) {
      meta.appendChild(createBadge(`#${task.category}`, "badge-category"));
    }

    if (task.due_date) {
      const dueClass =
        dueStatus === "overdue"
          ? "badge-overdue"
          : dueStatus === "today"
          ? "badge-due-today"
          : "badge-due";
      const dueSuffix =
        dueStatus === "overdue"
          ? " (Overdue)"
          : dueStatus === "today"
          ? " (Today)"
          : "";
      meta.appendChild(createBadge(`Due ${task.due_date}${dueSuffix}`, dueClass));
    }

    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    if (subtasks.length > 0) {
      const done = subtasks.filter((st) => st.completed).length;
      meta.appendChild(createBadge(`${done}/${subtasks.length} subtasks`, "badge-subtasks"));
    }

    main.appendChild(meta);

    const isExpanded = state.expandedIndices.has(index);
    const detailsBtn = document.createElement("button");
    detailsBtn.type = "button";
    detailsBtn.className = "btn btn-ghost";
    detailsBtn.textContent = isExpanded ? "Hide" : "Details";
    detailsBtn.addEventListener("click", () => {
      if (state.expandedIndices.has(index)) {
        state.expandedIndices.delete(index);
      } else {
        state.expandedIndices.add(index);
      }
      render();
    });

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn-ghost";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => {
      state.editingIndex = index;
      render();
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn btn-danger";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => deleteTask(index));

    const actions = document.createElement("div");
    actions.className = "task-actions";
    actions.append(detailsBtn, editBtn, deleteBtn);

    row.append(main, actions);
    li.appendChild(row);

    if (isExpanded) {
      li.appendChild(renderTaskDetails(task, index));
    }

    taskList.appendChild(li);
  }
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

async function addTask(payload) {
  try {
    showError("");
    const data = await apiRequest("/api/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    state.tasks = data.tasks;
    newTaskInput.value = "";
    newPrioritySelect.value = "medium";
    newDueDateInput.value = "";
    newCategoryInput.value = "";
    newNotesInput.value = "";
    render();
  } catch (err) {
    showError(err.message);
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
    render();
  }
}

async function updateSubtasks(index, subtasks) {
  try {
    showError("");
    const data = await apiRequest(`/api/tasks/${index}`, {
      method: "PATCH",
      body: JSON.stringify({ subtasks }),
    });
    state.tasks = data.tasks;
    render();
  } catch (err) {
    showError(err.message);
  }
}

async function saveEdit(index, fields) {
  const trimmed = fields.title.trim();
  if (!trimmed) {
    showError("Task cannot be empty.");
    return;
  }
  try {
    showError("");
    const data = await apiRequest(`/api/tasks/${index}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: trimmed,
        priority: fields.priority,
        due_date: fields.due_date,
        category: fields.category.trim(),
        notes: fields.notes.trim(),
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
    const data = await apiRequest(`/api/tasks/${index}`, {
      method: "DELETE",
    });
    state.tasks = data.tasks;
    state.expandedIndices.clear();
    if (state.editingIndex === index) {
      state.editingIndex = null;
    }
    render();
  } catch (err) {
    showError(err.message);
  }
}

async function clearCompleted() {
  try {
    showError("");
    const data = await apiRequest("/api/tasks/clear-completed", {
      method: "POST",
    });
    state.tasks = data.tasks;
    state.editingIndex = null;
    state.expandedIndices.clear();
    render();
  } catch (err) {
    showError(err.message);
  }
}

addForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = newTaskInput.value.trim();
  if (!title) {
    showError("Task cannot be empty.");
    return;
  }
  addTask({
    title,
    priority: newPrioritySelect.value,
    due_date: newDueDateInput.value || null,
    category: newCategoryInput.value.trim(),
    notes: newNotesInput.value.trim(),
  });
});

searchInput.addEventListener("input", () => {
  state.search = searchInput.value;
  render();
});

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.filter = btn.dataset.filter;
    render();
  });
});

categoryFilterSelect.addEventListener("change", () => {
  state.categoryFilter = categoryFilterSelect.value;
  render();
});

sortSelect.addEventListener("change", () => {
  state.sortBy = sortSelect.value;
  render();
});

clearCompletedBtn.addEventListener("click", clearCompleted);

loadTasks();
