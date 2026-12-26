const state = {
  tasks: [],
  view: "inbox",
  search: "",
  sort: "default",
  editingIndex: null,
  inlineSubtasks: [],
  modalSubtasks: [],
  lastDeleted: null,
  toastTimer: null,
  dragFromIndex: null,
};

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const PRIORITY_LABEL = { high: "P1", medium: "P2", low: "P3" };
const RECURRENCE_LABEL = { daily: "Daily", weekly: "Weekly", monthly: "Monthly" };

const sidebar = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebar-backdrop");
const sidebarOpenBtn = document.getElementById("sidebar-open-btn");
const sidebarCloseBtn = document.getElementById("sidebar-close-btn");

const themeToggleBtn = document.getElementById("theme-toggle-btn");
const themeIconMoon = document.getElementById("theme-icon-moon");
const themeIconSun = document.getElementById("theme-icon-sun");

const quickAddBtn = document.getElementById("quick-add-btn");
const searchInput = document.getElementById("search-input");
const projectsList = document.getElementById("projects-list");
const labelsSection = document.getElementById("labels-section");
const labelsList = document.getElementById("labels-list");
const projectSuggestions = document.getElementById("project-suggestions");

const backupExportSelect = document.getElementById("backup-export-select");
const importJsonInput = document.getElementById("import-json-input");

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
const inlineRecurrence = document.getElementById("inline-recurrence");
const inlineCategory = document.getElementById("inline-category");
const inlineLabels = document.getElementById("inline-labels");
const inlineCancelBtn = document.getElementById("inline-cancel-btn");
const inlineSubtaskList = document.getElementById("inline-subtask-list");
const inlineSubtaskInput = document.getElementById("inline-subtask-input");
const inlineSubtaskAddBtn = document.getElementById("inline-subtask-add-btn");

const quickModal = document.getElementById("quick-modal");
const modalComposer = document.getElementById("modal-composer");
const modalTitle = document.getElementById("modal-title");
const modalNotes = document.getElementById("modal-notes");
const modalDue = document.getElementById("modal-due");
const modalPriority = document.getElementById("modal-priority");
const modalRecurrence = document.getElementById("modal-recurrence");
const modalCategory = document.getElementById("modal-category");
const modalLabels = document.getElementById("modal-labels");
const modalCancelBtn = document.getElementById("modal-cancel-btn");
const modalSubtaskList = document.getElementById("modal-subtask-list");
const modalSubtaskInput = document.getElementById("modal-subtask-input");
const modalSubtaskAddBtn = document.getElementById("modal-subtask-add-btn");

const undoToast = document.getElementById("undo-toast");
const toastMessage = document.getElementById("toast-message");
const toastUndoBtn = document.getElementById("toast-undo-btn");
const toastCloseBtn = document.getElementById("toast-close-btn");

function offsetIsoDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayIso() {
  return offsetIsoDate(0);
}

function tomorrowIso() {
  return offsetIsoDate(1);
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

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  themeIconMoon.toggleAttribute("hidden", isDark);
  themeIconSun.toggleAttribute("hidden", !isDark);
  localStorage.setItem("taskit_theme", isDark ? "dark" : "light");
}

function initTheme() {
  const saved = localStorage.getItem("taskit_theme");
  if (saved) {
    applyTheme(saved);
    return;
  }
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  applyTheme(prefersDark ? "dark" : "light");
}

function parseNaturalLanguage(rawTitle) {
  let text = rawTitle.trim();
  const parsed = { due_date: "", priority: "", recurrence: "", category: "", labels: [] };

  const prioMatch = text.match(/(?:^|\s)(p[123])(?=\s|$)/i);
  if (prioMatch) {
    const map = { p1: "high", p2: "medium", p3: "low" };
    parsed.priority = map[prioMatch[1].toLowerCase()];
    text = text.replace(prioMatch[0], " ");
  }

  const recRules = [
    [/\b(?:every\s+day|daily)\b/i, "daily"],
    [/\b(?:every\s+week|weekly)\b/i, "weekly"],
    [/\b(?:every\s+month|monthly)\b/i, "monthly"],
  ];
  for (const [regex, val] of recRules) {
    if (regex.test(text)) {
      parsed.recurrence = val;
      text = text.replace(regex, " ");
      break;
    }
  }

  if (/\btoday\b/i.test(text)) {
    parsed.due_date = todayIso();
    text = text.replace(/\btoday\b/i, " ");
  } else if (/\btomorrow\b/i.test(text)) {
    parsed.due_date = tomorrowIso();
    text = text.replace(/\btomorrow\b/i, " ");
  } else if (/\bnext\s+week\b/i.test(text)) {
    parsed.due_date = offsetIsoDate(7);
    text = text.replace(/\bnext\s+week\b/i, " ");
  }

  const catMatch = text.match(/(?:^|\s)#([A-Za-z0-9_-]+)/);
  if (catMatch) {
    parsed.category = catMatch[1];
    text = text.replace(catMatch[0], " ");
  }

  const labelMatches = [...text.matchAll(/(?:^|\s)@([A-Za-z0-9_-]+)/g)];
  for (const m of labelMatches) {
    parsed.labels.push(m[1]);
    text = text.replace(m[0], " ");
  }

  const cleanTitle = text.replace(/\s{2,}/g, " ").trim();
  return { title: cleanTitle || rawTitle.trim(), ...parsed };
}

function parseLabelInput(value) {
  return String(value || "")
    .split(",")
    .map((s) => s.trim().replace(/^@+/, ""))
    .filter(Boolean);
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

function showUndoToast(message, deletedTask, deletedIndex) {
  clearTimeout(state.toastTimer);
  state.lastDeleted = { task: deletedTask, index: deletedIndex };
  toastMessage.textContent = message;
  toastUndoBtn.hidden = false;
  undoToast.hidden = false;
  state.toastTimer = setTimeout(() => {
    undoToast.hidden = true;
    state.lastDeleted = null;
  }, 6000);
}

function hideToast() {
  clearTimeout(state.toastTimer);
  undoToast.hidden = true;
  state.lastDeleted = null;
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

function getProjectsAndLabels() {
  const projects = new Map();
  const labels = new Map();

  for (const task of state.tasks) {
    const cat = (task.category || "").trim();
    if (cat) {
      if (!projects.has(cat)) projects.set(cat, 0);
      if (!task.completed) projects.set(cat, projects.get(cat) + 1);
    }
    if (Array.isArray(task.labels)) {
      for (const rawLbl of task.labels) {
        const lbl = String(rawLbl).trim();
        if (!lbl) continue;
        if (!labels.has(lbl)) labels.set(lbl, 0);
        if (!task.completed) labels.set(lbl, labels.get(lbl) + 1);
      }
    }
  }

  return {
    projects: Array.from(projects.entries()).sort((a, b) => a[0].localeCompare(b[0])),
    labels: Array.from(labels.entries()).sort((a, b) => a[0].localeCompare(b[0])),
  };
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
      if (task.due_date <= today) todayCount += 1;
    }
  }

  document.getElementById("count-inbox").textContent = inbox;
  document.getElementById("count-today").textContent = todayCount;
  document.getElementById("count-upcoming").textContent = upcoming;
  document.getElementById("count-completed").textContent = completed;

  const { projects, labels } = getProjectsAndLabels();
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

  labelsList.innerHTML = "";
  labelsSection.hidden = labels.length === 0;
  for (const [name, count] of labels) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `nav-item${state.view === `label:${name}` ? " active" : ""}`;
    btn.dataset.view = `label:${name}`;

    const at = document.createElement("span");
    at.className = "project-hash";
    at.textContent = "@";

    const label = document.createElement("span");
    label.className = "nav-label";
    label.textContent = name;

    const badge = document.createElement("span");
    badge.className = "nav-count";
    badge.textContent = count;

    btn.append(at, label, badge);
    btn.addEventListener("click", () => setView(`label:${name}`));
    labelsList.appendChild(btn);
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
      const lbls = (task.labels || []).join(" ");
      const hay = `${task.title} ${task.notes || ""} ${task.category || ""} ${lbls}`.toLowerCase();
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
  } else if (state.view.startsWith("label:")) {
    const label = state.view.slice("label:".length).toLowerCase();
    items = items.filter(({ task }) =>
      !task.completed && (task.labels || []).some((l) => l.toLowerCase() === label)
    );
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
  } else if (state.view.startsWith("label:")) {
    viewTitle.textContent = `@ ${state.view.slice("label:".length)}`;
  }

  const label = visibleCount === 1 ? "task" : "tasks";
  viewSubtitle.textContent = `${visibleCount} ${label}`;

  const completedTotal = state.tasks.filter((t) => t.completed).length;
  clearCompletedBtn.hidden = completedTotal === 0 || state.view !== "completed";
  inlineComposerArea.hidden = state.view === "completed" || Boolean(state.search.trim());
}

function renderComposerSubtasks(listEl, subtasks) {
  listEl.innerHTML = "";
  subtasks.forEach((sub, idx) => {
    const li = document.createElement("li");
    li.className = "composer-subtask-row";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = Boolean(sub.completed);
    cb.addEventListener("change", () => {
      sub.completed = cb.checked;
    });

    const span = document.createElement("span");
    span.textContent = sub.title;

    const rmBtn = document.createElement("button");
    rmBtn.type = "button";
    rmBtn.className = "icon-btn";
    rmBtn.textContent = "×";
    rmBtn.setAttribute("aria-label", "Remove sub-task");
    rmBtn.addEventListener("click", () => {
      subtasks.splice(idx, 1);
      renderComposerSubtasks(listEl, subtasks);
    });

    li.append(cb, span, rmBtn);
    listEl.appendChild(li);
  });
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

  const draftSubtasks = (task.subtasks || []).map((s) => ({ ...s }));
  const subEditor = document.createElement("div");
  subEditor.className = "subtask-editor";
  const subUl = document.createElement("ul");
  subUl.className = "composer-subtask-list";
  renderComposerSubtasks(subUl, draftSubtasks);

  const subAddRow = document.createElement("div");
  subAddRow.className = "subtask-add-row";
  const subInput = document.createElement("input");
  subInput.type = "text";
  subInput.className = "subtask-add-input";
  subInput.placeholder = "+ Add sub-task";
  const subAddBtn = document.createElement("button");
  subAddBtn.type = "button";
  subAddBtn.className = "btn-mini";
  subAddBtn.textContent = "Add";

  const addEditSubtask = () => {
    const val = subInput.value.trim();
    if (!val) return;
    draftSubtasks.push({ title: val, completed: false });
    subInput.value = "";
    renderComposerSubtasks(subUl, draftSubtasks);
  };
  subAddBtn.addEventListener("click", addEditSubtask);
  subInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addEditSubtask();
    }
  });
  subAddRow.append(subInput, subAddBtn);
  subEditor.append(subUl, subAddRow);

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

  const recLabel = document.createElement("label");
  recLabel.className = "meta-pill";
  recLabel.innerHTML = "<span>Repeat</span>";
  const recSelect = document.createElement("select");
  for (const [val, text] of [["", "None"], ["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]]) {
    const opt = document.createElement("option");
    opt.value = val;
    opt.textContent = text;
    if ((task.recurrence || "") === val) opt.selected = true;
    recSelect.appendChild(opt);
  }
  recLabel.appendChild(recSelect);

  const catLabel = document.createElement("label");
  catLabel.className = "meta-pill";
  catLabel.innerHTML = "<span>#</span>";
  const catInput = document.createElement("input");
  catInput.type = "text";
  catInput.placeholder = "Project";
  catInput.setAttribute("list", "project-suggestions");
  catInput.value = task.category || "";
  catLabel.appendChild(catInput);

  const lblLabel = document.createElement("label");
  lblLabel.className = "meta-pill";
  lblLabel.innerHTML = "<span>@</span>";
  const lblInput = document.createElement("input");
  lblInput.type = "text";
  lblInput.placeholder = "labels, comma-sep";
  lblInput.value = (task.labels || []).join(", ");
  lblLabel.appendChild(lblInput);

  metaRow.append(dueLabel, prioLabel, recLabel, catLabel, lblLabel);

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
  form.append(titleInput, notesInput, subEditor, metaRow, footer);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    saveEdit(index, {
      title: titleInput.value,
      notes: notesInput.value,
      due_date: dueInput.value,
      priority: prioSelect.value,
      recurrence: recSelect.value,
      category: catInput.value,
      labels: parseLabelInput(lblInput.value),
      subtasks: draftSubtasks,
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

  const canDrag = state.sort === "default" && !state.search.trim();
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

    if (canDrag) {
      li.draggable = true;
      li.addEventListener("dragstart", () => {
        state.dragFromIndex = index;
        li.classList.add("dragging");
      });
      li.addEventListener("dragend", () => {
        state.dragFromIndex = null;
        li.classList.remove("dragging");
        document.querySelectorAll(".task-row.drag-over").forEach((el) => el.classList.remove("drag-over"));
      });
      li.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (state.dragFromIndex !== null && state.dragFromIndex !== index) {
          li.classList.add("drag-over");
        }
      });
      li.addEventListener("dragleave", () => li.classList.remove("drag-over"));
      li.addEventListener("drop", (e) => {
        e.preventDefault();
        li.classList.remove("drag-over");
        if (state.dragFromIndex !== null && state.dragFromIndex !== index) {
          reorderTasks(state.dragFromIndex, index);
        }
      });

      const handle = document.createElement("span");
      handle.className = "drag-handle";
      handle.textContent = "⋮⋮";
      handle.title = "Drag to reorder";
      li.appendChild(handle);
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
    const hasRecurrence = Boolean(task.recurrence);
    const hasLabels = Array.isArray(task.labels) && task.labels.length > 0;
    const hasCategory = Boolean((task.category || "").trim());

    if (dueInfo || hasPriorityBadge || hasRecurrence || hasLabels || hasCategory) {
      const meta = document.createElement("div");
      meta.className = "task-meta";

      if (dueInfo) {
        const dueSpan = document.createElement("span");
        dueSpan.className = `meta-due ${dueInfo.cls}`;
        dueSpan.textContent = dueInfo.label;
        meta.appendChild(dueSpan);
      }

      if (hasRecurrence) {
        const recSpan = document.createElement("span");
        recSpan.className = "meta-recurrence";
        recSpan.textContent = `↻ ${RECURRENCE_LABEL[task.recurrence] || task.recurrence}`;
        meta.appendChild(recSpan);
      }

      if (hasPriorityBadge) {
        const prioSpan = document.createElement("span");
        prioSpan.className = `meta-priority ${task.priority}`;
        prioSpan.textContent = PRIORITY_LABEL[task.priority];
        meta.appendChild(prioSpan);
      }

      if (hasLabels) {
        for (const lbl of task.labels) {
          const lblSpan = document.createElement("span");
          lblSpan.className = "meta-label";
          lblSpan.textContent = `@${lbl}`;
          lblSpan.addEventListener("click", () => setView(`label:${lbl}`));
          meta.appendChild(lblSpan);
        }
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
  inlineLabels.value = state.view.startsWith("label:") ? state.view.slice("label:".length) : "";
  inlinePriority.value = "medium";
  inlineRecurrence.value = "";
  state.inlineSubtasks = [];
  renderComposerSubtasks(inlineSubtaskList, state.inlineSubtasks);
  inlineTitle.focus();
}

function closeInlineComposer() {
  inlineComposer.reset();
  state.inlineSubtasks = [];
  renderComposerSubtasks(inlineSubtaskList, state.inlineSubtasks);
  inlineComposer.hidden = true;
  inlineAddTrigger.hidden = false;
}

function openQuickModal() {
  modalDue.value = state.view === "today" ? todayIso() : "";
  modalCategory.value = state.view.startsWith("project:") ? state.view.slice("project:".length) : "";
  modalLabels.value = state.view.startsWith("label:") ? state.view.slice("label:".length) : "";
  modalPriority.value = "medium";
  modalRecurrence.value = "";
  state.modalSubtasks = [];
  renderComposerSubtasks(modalSubtaskList, state.modalSubtasks);
  quickModal.hidden = false;
  modalTitle.focus();
}

function closeQuickModal() {
  modalComposer.reset();
  state.modalSubtasks = [];
  renderComposerSubtasks(modalSubtaskList, state.modalSubtasks);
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
  const nl = parseNaturalLanguage(payload.title);
  const title = nl.title.trim();
  if (!title) {
    showError("Task cannot be empty.");
    return false;
  }

  const combinedLabels = Array.from(
    new Set([...parseLabelInput(payload.labels), ...nl.labels])
  );

  try {
    showError("");
    const data = await apiRequest("/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        title,
        notes: payload.notes.trim(),
        due_date: payload.due_date || nl.due_date || null,
        priority: nl.priority || payload.priority || "medium",
        recurrence: payload.recurrence || nl.recurrence || "",
        category: payload.category.trim() || nl.category,
        labels: combinedLabels,
        subtasks: payload.subtasks || [],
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
        recurrence: payload.recurrence || "",
        category: payload.category.trim(),
        labels: payload.labels || [],
        subtasks: payload.subtasks || [],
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
  const snapshot = state.tasks[index];
  try {
    showError("");
    const data = await apiRequest(`/api/tasks/${index}`, { method: "DELETE" });
    state.tasks = data.tasks;
    if (state.editingIndex === index) state.editingIndex = null;
    render();
    if (snapshot) {
      showUndoToast(`Deleted "${snapshot.title}"`, snapshot, index);
    }
  } catch (err) {
    showError(err.message);
  }
}

async function undoDelete() {
  if (!state.lastDeleted) return;
  const { task, index } = state.lastDeleted;
  hideToast();
  try {
    const data = await apiRequest("/api/tasks/restore", {
      method: "POST",
      body: JSON.stringify({ task, index }),
    });
    state.tasks = data.tasks;
    render();
  } catch (err) {
    showError(err.message);
  }
}

async function reorderTasks(fromIndex, toIndex) {
  try {
    showError("");
    const data = await apiRequest("/api/tasks/reorder", {
      method: "POST",
      body: JSON.stringify({ from_index: fromIndex, to_index: toIndex }),
    });
    state.tasks = data.tasks;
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

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportJson() {
  downloadFile("taskit-backup.json", JSON.stringify(state.tasks, null, 2), "application/json");
}

function exportCsv() {
  const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const header = ["title", "completed", "priority", "due_date", "recurrence", "category", "labels", "notes"].join(",");
  const rows = state.tasks.map((t) =>
    [
      escapeCsv(t.title),
      t.completed ? "true" : "false",
      escapeCsv(t.priority),
      escapeCsv(t.due_date || ""),
      escapeCsv(t.recurrence || ""),
      escapeCsv(t.category || ""),
      escapeCsv((t.labels || []).join("; ")),
      escapeCsv(t.notes || ""),
    ].join(",")
  );
  downloadFile("taskit-tasks.csv", [header, ...rows].join("\n"), "text/csv;charset=utf-8");
}

function exportMarkdown() {
  const lines = ["# Taskit Export", ""];
  for (const t of state.tasks) {
    const check = t.completed ? "x" : " ";
    const meta = [
      t.priority ? `P:${t.priority}` : "",
      t.due_date ? `Due:${t.due_date}` : "",
      t.recurrence ? `Repeat:${t.recurrence}` : "",
      t.category ? `#${t.category}` : "",
      ...(t.labels || []).map((l) => `@${l}`),
    ].filter(Boolean).join(" · ");
    lines.push(`- [${check}] **${t.title}**${meta ? ` _(${meta})_` : ""}`);
    if (t.notes) lines.push(`  - ${t.notes}`);
    for (const s of t.subtasks || []) {
      lines.push(`  - [${s.completed ? "x" : " "}] ${s.title}`);
    }
  }
  downloadFile("taskit-tasks.md", lines.join("\n"), "text/markdown;charset=utf-8");
}

async function importJsonFile(file) {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed) ? parsed : parsed.tasks;
    if (!Array.isArray(list)) {
      showError("Invalid backup file: expected a JSON array of tasks.");
      return;
    }
    const data = await apiRequest("/api/tasks/import", {
      method: "POST",
      body: JSON.stringify({ tasks: list, mode: "merge" }),
    });
    state.tasks = data.tasks;
    render();
  } catch (err) {
    showError(`Import failed: ${err.message}`);
  }
}

// Event Listeners
themeToggleBtn.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
});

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

inlineSubtaskAddBtn.addEventListener("click", () => {
  const val = inlineSubtaskInput.value.trim();
  if (!val) return;
  state.inlineSubtasks.push({ title: val, completed: false });
  inlineSubtaskInput.value = "";
  renderComposerSubtasks(inlineSubtaskList, state.inlineSubtasks);
});
inlineSubtaskInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    inlineSubtaskAddBtn.click();
  }
});

inlineComposer.addEventListener("submit", async (event) => {
  event.preventDefault();
  const ok = await createTask({
    title: inlineTitle.value,
    notes: inlineNotes.value,
    due_date: inlineDue.value,
    priority: inlinePriority.value,
    recurrence: inlineRecurrence.value,
    category: inlineCategory.value,
    labels: inlineLabels.value,
    subtasks: state.inlineSubtasks,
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

modalSubtaskAddBtn.addEventListener("click", () => {
  const val = modalSubtaskInput.value.trim();
  if (!val) return;
  state.modalSubtasks.push({ title: val, completed: false });
  modalSubtaskInput.value = "";
  renderComposerSubtasks(modalSubtaskList, state.modalSubtasks);
});
modalSubtaskInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    modalSubtaskAddBtn.click();
  }
});

modalComposer.addEventListener("submit", async (event) => {
  event.preventDefault();
  const ok = await createTask({
    title: modalTitle.value,
    notes: modalNotes.value,
    due_date: modalDue.value,
    priority: modalPriority.value,
    recurrence: modalRecurrence.value,
    category: modalCategory.value,
    labels: modalLabels.value,
    subtasks: state.modalSubtasks,
  });
  if (ok) closeQuickModal();
});

toastUndoBtn.addEventListener("click", undoDelete);
toastCloseBtn.addEventListener("click", hideToast);

backupExportSelect.addEventListener("change", () => {
  const action = backupExportSelect.value;
  if (action === "json") exportJson();
  if (action === "csv") exportCsv();
  if (action === "markdown") exportMarkdown();
  if (action === "import") importJsonInput.click();
  backupExportSelect.value = "";
});
importJsonInput.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (file) importJsonFile(file);
  e.target.value = "";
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

initTheme();
loadTasks();
