import argparse
import json
import threading
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from task_manager import (
    load_tasks,
    next_due_date,
    normalize_due_date,
    normalize_labels,
    normalize_priority,
    normalize_recurrence,
    normalize_subtasks,
    normalize_task,
    save_tasks,
)

STATIC_DIR = Path(__file__).with_name("static")
TASKS_LOCK = threading.Lock()

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
}


class TaskManagerHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        return

    def _send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _send_static(self, rel_path):
        target = (STATIC_DIR / rel_path).resolve()
        if not target.is_relative_to(STATIC_DIR.resolve()) or not target.is_file():
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            return

        content = target.read_bytes()
        content_type = CONTENT_TYPES.get(target.suffix, "application/octet-stream")
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def _read_json_body(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None, "Invalid Content-Length"

        raw = self.rfile.read(length)
        if not raw:
            return {}, None

        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None, "Invalid JSON body"

        if not isinstance(data, dict):
            return None, "JSON body must be an object"

        return data, None

    def _parse_task_index(self, path):
        parts = [p for p in path.split("/") if p]
        if len(parts) != 3 or parts[0] != "api" or parts[1] != "tasks":
            return None
        try:
            return int(parts[2])
        except ValueError:
            return None

    def do_GET(self):
        path = urlparse(self.path).path

        if path == "/":
            self._send_static("index.html")
            return
        if path.startswith("/static/"):
            self._send_static(path.removeprefix("/static/"))
            return
        if path == "/api/tasks":
            with TASKS_LOCK:
                tasks = load_tasks()
            self._send_json(HTTPStatus.OK, {"tasks": tasks})
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})

    def do_POST(self):
        path = urlparse(self.path).path

        if path == "/api/tasks/clear-completed":
            with TASKS_LOCK:
                tasks = load_tasks()
                remaining = [t for t in tasks if not t.get("completed")]
                save_tasks(remaining)
            self._send_json(HTTPStatus.OK, {"tasks": remaining})
            return

        if path == "/api/tasks/reorder":
            data, err = self._read_json_body()
            if err:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": err})
                return
            try:
                from_idx = int(data.get("from_index"))
                to_idx = int(data.get("to_index"))
            except (TypeError, ValueError):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid indices."})
                return

            with TASKS_LOCK:
                tasks = load_tasks()
                if not (0 <= from_idx < len(tasks)) or not (0 <= to_idx < len(tasks)):
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Index out of range."})
                    return
                item = tasks.pop(from_idx)
                tasks.insert(to_idx, item)
                save_tasks(tasks)
            self._send_json(HTTPStatus.OK, {"tasks": tasks})
            return

        if path == "/api/tasks/restore":
            data, err = self._read_json_body()
            if err:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": err})
                return
            restored = normalize_task(data.get("task"))
            if not restored:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid task payload."})
                return
            with TASKS_LOCK:
                tasks = load_tasks()
                try:
                    idx = int(data.get("index", len(tasks)))
                except (TypeError, ValueError):
                    idx = len(tasks)
                idx = max(0, min(len(tasks), idx))
                tasks.insert(idx, restored)
                save_tasks(tasks)
            self._send_json(HTTPStatus.OK, {"tasks": tasks})
            return

        if path == "/api/tasks/import":
            data, err = self._read_json_body()
            if err:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": err})
                return
            raw_list = data.get("tasks")
            if not isinstance(raw_list, list):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "'tasks' must be a list."})
                return
            imported_tasks = [t for t in (normalize_task(item) for item in raw_list) if t is not None]
            mode = str(data.get("mode", "merge")).strip().lower()
            with TASKS_LOCK:
                tasks = imported_tasks if mode == "replace" else load_tasks() + imported_tasks
                save_tasks(tasks)
            self._send_json(HTTPStatus.OK, {"tasks": tasks, "imported": len(imported_tasks)})
            return

        if path != "/api/tasks":
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            return

        data, err = self._read_json_body()
        if err:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": err})
            return

        title = str(data.get("title", "")).strip()
        if not title:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Task cannot be empty."})
            return

        try:
            priority = normalize_priority(data.get("priority"), default="medium")
            due_date = normalize_due_date(data.get("due_date"))
            subtasks = normalize_subtasks(data.get("subtasks"))
            recurrence = normalize_recurrence(data.get("recurrence"))
            labels = normalize_labels(data.get("labels"))
        except ValueError as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        category = str(data.get("category") or "").strip()
        notes = str(data.get("notes") or "").strip()

        with TASKS_LOCK:
            tasks = load_tasks()
            task = {
                "title": title,
                "completed": False,
                "priority": priority,
                "due_date": due_date,
                "category": category,
                "notes": notes,
                "subtasks": subtasks,
                "recurrence": recurrence,
                "labels": labels,
            }
            tasks.append(task)
            save_tasks(tasks)

        self._send_json(HTTPStatus.CREATED, {"task": task, "tasks": tasks})

    def do_PATCH(self):
        path = urlparse(self.path).path
        index = self._parse_task_index(path)
        if index is None:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            return

        data, err = self._read_json_body()
        if err:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": err})
            return

        with TASKS_LOCK:
            tasks = load_tasks()
            if index < 0 or index >= len(tasks):
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Invalid task index."})
                return

            if "title" in data:
                new_title = str(data["title"]).strip()
                if not new_title:
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Task cannot be empty."})
                    return
                tasks[index]["title"] = new_title

            was_completed = bool(tasks[index].get("completed"))

            if "completed" in data:
                tasks[index]["completed"] = bool(data["completed"])

            try:
                if "priority" in data:
                    tasks[index]["priority"] = normalize_priority(data["priority"])
                if "due_date" in data:
                    tasks[index]["due_date"] = normalize_due_date(data["due_date"])
                if "subtasks" in data:
                    tasks[index]["subtasks"] = normalize_subtasks(data["subtasks"])
                if "recurrence" in data:
                    tasks[index]["recurrence"] = normalize_recurrence(data["recurrence"])
                if "labels" in data:
                    tasks[index]["labels"] = normalize_labels(data["labels"])
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
                return

            if "category" in data:
                tasks[index]["category"] = str(data["category"] or "").strip()

            if "notes" in data:
                tasks[index]["notes"] = str(data["notes"] or "").strip()

            recurrence = tasks[index].get("recurrence", "")
            if not was_completed and tasks[index]["completed"] and recurrence:
                next_task = {
                    "title": tasks[index]["title"],
                    "completed": False,
                    "priority": tasks[index].get("priority", "medium"),
                    "due_date": next_due_date(tasks[index].get("due_date"), recurrence),
                    "category": tasks[index].get("category", ""),
                    "notes": tasks[index].get("notes", ""),
                    "subtasks": [
                        {"title": s["title"], "completed": False}
                        for s in tasks[index].get("subtasks", [])
                    ],
                    "recurrence": recurrence,
                    "labels": list(tasks[index].get("labels", [])),
                }
                tasks[index]["recurrence"] = ""
                tasks.insert(index + 1, next_task)

            save_tasks(tasks)
            updated = tasks[index]

        self._send_json(HTTPStatus.OK, {"task": updated, "tasks": tasks})

    def do_DELETE(self):
        path = urlparse(self.path).path
        index = self._parse_task_index(path)
        if index is None:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            return

        with TASKS_LOCK:
            tasks = load_tasks()
            if index < 0 or index >= len(tasks):
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Invalid task index."})
                return

            deleted = tasks.pop(index)
            save_tasks(tasks)

        self._send_json(HTTPStatus.OK, {"deleted": deleted, "tasks": tasks})


def run_server(host="127.0.0.1", port=8000, open_browser=True):
    server = ThreadingHTTPServer((host, port), TaskManagerHandler)
    actual_port = server.server_address[1]
    url = f"http://{host}:{actual_port}"
    print(f"Taskit UI running at {url} (Press Ctrl+C to stop)")

    if open_browser:
        threading.Timer(0.3, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run the Taskit Web UI.")
    parser.add_argument("--host", default="127.0.0.1", help="Host to bind to")
    parser.add_argument("--port", type=int, default=8000, help="Port to listen on")
    parser.add_argument("--no-browser", action="store_true", help="Do not open browser automatically")
    args = parser.parse_args()

    run_server(host=args.host, port=args.port, open_browser=not args.no_browser)
