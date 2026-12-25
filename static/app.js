const state = {
  tasks: [],
  filter: "all",
  search: "",
  editingIndex: null,
};

const addForm = document.getElementById("add-form");
const newTaskInput = document.getElementById("new-task-input");
const searchInput = document.getElementById("search-input");
const filterButtons = document.querySelectorAll(".filter-btn");
const taskList = document.getElementById("task-list");
const emptyState = document.getElementById("empty-state");
const taskStats = document.getElementById("task-stats");
const errorBanner = document.getElementById("error-banner");
const clearCompletedBtn = document.getElementById("clear-completed-btn");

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
  const total = state.tasks.length;
  const completed = state.tasks.filter((t) => t.completed).length;
  const remaining = total - completed;
  const label = total === 1 ? "task" : "tasks";
  taskStats.textContent = `${total} ${label} · ${remaining} active · ${completed} completed`;
  clearCompletedBtn.hidden = completed === 0;
}

function getVisibleTasks() {
  const query = state.search.trim().toLowerCase();
  return state.tasks
    .map((task, index) => ({ task, index }))
    .filter(({ task }) => {
      if (state.filter === "active" && task.completed) return false;
      if (state.filter === "completed" && !task.completed) return false;
      if (query && !task.title.toLowerCase().includes(query)) return false;
      return true;
    });
}

function render() {
  updateStats();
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

  for (const { task, index } of visible) {
    const li = document.createElement("li");
    li.className = `task-item${task.completed ? " completed" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = Boolean(task.completed);
    checkbox.setAttribute("aria-label", `Mark "${task.title}" as completed`);
    checkbox.addEventListener("change", () => toggleTask(index, checkbox.checked));

    li.appendChild(checkbox);

    if (state.editingIndex === index) {
      const editInput = document.createElement("input");
      editInput.type = "text";
      editInput.className = "input edit-input";
      editInput.value = task.title;
      editInput.setAttribute("aria-label", "Edit task title");

      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "btn btn-primary";
      saveBtn.textContent = "Save";
      saveBtn.addEventListener("click", () => saveEdit(index, editInput.value));

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "btn btn-ghost";
      cancelBtn.textContent = "Cancel";
      cancelBtn.addEventListener("click", () => {
        state.editingIndex = null;
        render();
      });

      editInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          saveEdit(index, editInput.value);
        } else if (event.key === "Escape") {
          state.editingIndex = null;
          render();
        }
      });

      const actions = document.createElement("div");
      actions.className = "task-actions";
      actions.append(saveBtn, cancelBtn);

      li.append(editInput, actions);
      taskList.appendChild(li);
      editInput.focus();
      editInput.select();
    } else {
      const titleSpan = document.createElement("span");
      titleSpan.className = "task-title";
      titleSpan.textContent = task.title;
      titleSpan.addEventListener("dblclick", () => {
        state.editingIndex = index;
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
      actions.append(editBtn, deleteBtn);

      li.append(titleSpan, actions);
      taskList.appendChild(li);
    }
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

async function addTask(title) {
  try {
    showError("");
    const data = await apiRequest("/api/tasks", {
      method: "POST",
      body: JSON.stringify({ title }),
    });
    state.tasks = data.tasks;
    newTaskInput.value = "";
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

async function saveEdit(index, title) {
  const trimmed = title.trim();
  if (!trimmed) {
    showError("Task cannot be empty.");
    return;
  }
  try {
    showError("");
    const data = await apiRequest(`/api/tasks/${index}`, {
      method: "PATCH",
      body: JSON.stringify({ title: trimmed }),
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
  addTask(title);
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

clearCompletedBtn.addEventListener("click", clearCompleted);

loadTasks();
