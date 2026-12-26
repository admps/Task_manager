# Task Manager

A lightweight Python task-tracking application with both a **command-line interface (CLI)** and a **Todoist-inspired Web UI**, sharing a single local JSON file (`tasks.json`) for storage and built with zero external dependencies.

![Task Manager Web UI](docs/screenshot.png)

## Features

- **Todoist-style Web UI**:
  - **Views & Projects**: Organize tasks across **Inbox**, **Today**, **Upcoming**, **Completed**, and dynamic **Projects** (`# Work`, `# Personal`, etc.).
  - **Rich Task Metadata**: Set priorities (`P1 · High`, `P2 · Medium`, `P3 · Low`), due dates (`YYYY-MM-DD`), descriptions, projects/categories, and inline sub-tasks.
  - **Quick Add & Inline Editing**: Add tasks inline or via the Quick Add modal (`Q` shortcut), edit tasks in place, sort by priority or due date, and search live across titles, notes, and projects.
- **Interactive CLI**:
  - Menu-driven terminal interface for adding, listing, counting, completing, editing, deleting, and searching tasks.
- **Zero External Dependencies**:
  - Built entirely with Python's standard library (`http.server`, `json`, `pathlib`, `threading`, `argparse`, `webbrowser`) and vanilla HTML/CSS/JavaScript.

## Project Structure

- `web_app.py` — Local HTTP server (`ThreadingHTTPServer`) serving the Web UI and JSON REST API (`/api/tasks`, `/api/tasks/<index>`, `/api/tasks/clear-completed`).
- `task_manager.py` — Shared JSON persistence (`load_tasks`, `save_tasks`), validation helpers, and CLI task operations.
- `main.py` — Interactive CLI entry point.
- `static/` — Frontend HTML, CSS, and JavaScript (`index.html`, `styles.css`, `app.js`).
- `tasks.json` — Local JSON storage file.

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
