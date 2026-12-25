**Task Manager** is a lightweight Python task-tracking application with both a command-line interface (CLI) and a browser-based Web UI, sharing a single local JSON file ([tasks.json](file:///Users/adm/Task_manager/tasks.json)) for storage.

### Core Capabilities
- **Create, edit, and delete tasks**: Add new tasks, update task titles, and remove tasks.
- **Track completion**: Mark tasks as completed (or toggle them back to active in the Web UI) and clear all completed tasks at once in the Web UI.
- **Search and filter**: Search tasks by title (case-insensitive) in both interfaces, and filter by **All**, **Active**, or **Completed** in the Web UI.
- **Task counts**: View total, active, and completed counts.
- **Zero external dependencies**: Built entirely with Python's standard library (`json`, `pathlib`, `http.server`, `threading`, `argparse`, `webbrowser`) and vanilla HTML/CSS/JavaScript.

### Project Structure
- [task_manager.py](file:///Users/adm/Task_manager/task_manager.py): Data persistence (`load_tasks`, `save_tasks`) and CLI task operations.
- [main.py](file:///Users/adm/Task_manager/main.py): Interactive terminal menu (`1`–`8`) for managing tasks from the command line.
- [web_app.py](file:///Users/adm/Task_manager/web_app.py): Local HTTP server (`ThreadingHTTPServer`) serving the Web UI and REST JSON endpoints (`/api/tasks`, `/api/tasks/<index>`, `/api/tasks/clear-completed`).
- [static/index.html](file:///Users/adm/Task_manager/static/index.html), [static/styles.css](file:///Users/adm/Task_manager/static/styles.css), [static/app.js](file:///Users/adm/Task_manager/static/app.js): Responsive dark-themed frontend with inline editing, live search, and status filtering.
- [tasks.json](file:///Users/adm/Task_manager/tasks.json): Local JSON array storing each task as `{"title": "...", "completed": bool}`.

### How to Run
- **Web UI**: `python3 /Users/adm/Task_manager/web_app.py` (opens `http://127.0.0.1:8000` in your browser)
- **CLI**: `python3 /Users/adm/Task_manager/main.py`
