# Taskit

A lightweight Python task-tracking application with both a **command-line interface (CLI)** and a **Todoist-inspired Web UI**, sharing a single local JSON file (`tasks.json`) for storage and built with zero external dependencies.

![Taskit Web UI](docs/screenshot.png)

## Features

### Todoist-style Web UI
- **Views & Organization**: Switch between **Inbox**, **Today**, **Upcoming**, **Completed**, dynamic **Projects** (`# Work`, `# Personal`, etc.), and **Labels** (`@urgent`, `@bills`, etc.).
- **Rich Task Metadata**: Set priorities (`P1 · High`, `P2 · Medium`, `P3 · Low`), due dates (`YYYY-MM-DD`), descriptions, projects, labels, and recurring schedules (`Daily`, `Weekly`, `Monthly`).
- **Sub-tasks**: Create, edit, and check off sub-tasks directly inside the composer, edit card, or task list.
- **Natural-Language Quick Add**: Type shortcuts like `Pay rent tomorrow p1 #Personal @bills every month` to auto-fill due date, priority, project, labels, and recurrence (`Q` shortcut opens Quick Add from anywhere).
- **Recurring Tasks**: Checking off a recurring task automatically schedules its next occurrence.
- **Drag-and-Drop Reordering**: Reorder tasks manually in `Default` sort.
- **Undo Delete Toast**: Recover accidentally deleted tasks with one click from the bottom toast.
- **Live Search & Sorting**: Search across titles, descriptions, projects, and labels, or sort by default order, priority, or due date.
- **Dark Mode**: Toggle between light and dark themes (saved in `localStorage`).
- **Export & Backup**: Export tasks to **JSON**, **CSV**, or **Markdown**, and import JSON backups.

### Interactive CLI
- Menu-driven terminal interface for adding, listing, counting, completing, editing, deleting, and searching tasks.

### Zero External Dependencies
- Built entirely with Python's standard library (`http.server`, `json`, `pathlib`, `threading`, `argparse`, `webbrowser`) and vanilla HTML/CSS/JavaScript.

## Project Structure

- `web_app.py` — Local HTTP server (`ThreadingHTTPServer`) serving the Web UI and JSON REST API (`/api/tasks`, `/api/tasks/<index>`, `/api/tasks/reorder`, `/api/tasks/restore`, `/api/tasks/import`, `/api/tasks/clear-completed`).
- `task_manager.py` — Shared JSON persistence (`load_tasks`, `save_tasks`), validation/recurrence helpers, and CLI task operations.
- `main.py` — Interactive CLI entry point.
- `static/` — Frontend HTML, CSS, and JavaScript (`index.html`, `styles.css`, `app.js`).
- `tasks.json` — Local JSON storage file (created automatically on first use).

## Getting Started

### Run the Web UI

```bash
python3 web_app.py
```

This starts the server at `http://127.0.0.1:8000` and opens it in your default browser.

Optional flags:

```bash
python3 web_app.py --port 8080 --no-browser
```

### Run the CLI

```bash
python3 main.py
```
