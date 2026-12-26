from calendar import monthrange
from datetime import date, timedelta
import json
from pathlib import Path

FILE_PATH = Path(__file__).with_name("tasks.json")
VALID_PRIORITIES = ("low", "medium", "high")
VALID_RECURRENCES = ("", "daily", "weekly", "monthly")
PRIORITY_ORDER = {"high": 0, "medium": 1, "low": 2}


def normalize_priority(value, default="medium"):
    if value is None or value == "":
        return default
    normalized = str(value).strip().lower()
    if normalized not in VALID_PRIORITIES:
        raise ValueError("Priority must be 'low', 'medium', or 'high'.")
    return normalized


def normalize_due_date(value):
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    try:
        date.fromisoformat(text)
    except ValueError as exc:
        raise ValueError("Due date must be in YYYY-MM-DD format.") from exc
    return text


def normalize_subtasks(value):
    if value is None:
        return []
    if not isinstance(value, list):
        raise ValueError("Subtasks must be a list.")
    normalized = []
    for item in value:
        if not isinstance(item, dict):
            raise ValueError("Each subtask must be an object.")
        title = str(item.get("title", "")).strip()
        if not title:
            raise ValueError("Subtask title cannot be empty.")
        normalized.append({
            "title": title,
            "completed": bool(item.get("completed", False)),
        })
    return normalized


def normalize_recurrence(value):
    if value is None:
        return ""
    normalized = str(value).strip().lower()
    if normalized not in VALID_RECURRENCES:
        raise ValueError("Recurrence must be empty, 'daily', 'weekly', or 'monthly'.")
    return normalized


def normalize_labels(value):
    if value is None:
        return []
    if isinstance(value, str):
        raw_items = value.split(",")
    elif isinstance(value, list):
        raw_items = value
    else:
        raise ValueError("Labels must be a list or comma-separated string.")

    seen = set()
    labels = []
    for item in raw_items:
        label = str(item).strip().lstrip("@").strip()
        if not label:
            continue
        key = label.lower()
        if key not in seen:
            seen.add(key)
            labels.append(label)
    return labels


def next_due_date(due_date_str, recurrence):
    if not recurrence:
        return due_date_str
    base = date.fromisoformat(due_date_str) if due_date_str else date.today()
    if recurrence == "daily":
        return (base + timedelta(days=1)).isoformat()
    if recurrence == "weekly":
        return (base + timedelta(days=7)).isoformat()
    if recurrence == "monthly":
        month = base.month + 1
        year = base.year + (month - 1) // 12
        month = (month - 1) % 12 + 1
        day = min(base.day, monthrange(year, month)[1])
        return date(year, month, day).isoformat()
    return due_date_str


def normalize_task(raw):
    if not isinstance(raw, dict):
        return None
    title = str(raw.get("title", "")).strip()
    if not title:
        return None
    try:
        priority = normalize_priority(raw.get("priority"), default="medium")
    except ValueError:
        priority = "medium"
    try:
        due_date = normalize_due_date(raw.get("due_date"))
    except ValueError:
        due_date = None
    try:
        subtasks = normalize_subtasks(raw.get("subtasks"))
    except ValueError:
        subtasks = []
    try:
        recurrence = normalize_recurrence(raw.get("recurrence"))
    except ValueError:
        recurrence = ""
    try:
        labels = normalize_labels(raw.get("labels"))
    except ValueError:
        labels = []

    return {
        "title": title,
        "completed": bool(raw.get("completed", False)),
        "priority": priority,
        "due_date": due_date,
        "category": str(raw.get("category") or "").strip(),
        "notes": str(raw.get("notes") or "").strip(),
        "subtasks": subtasks,
        "recurrence": recurrence,
        "labels": labels,
    }


def load_tasks():
    try:
        with open(FILE_PATH, "r", encoding="utf-8") as file:
            data = json.load(file)
            if not isinstance(data, list):
                return []
            return [t for t in (normalize_task(item) for item in data) if t is not None]
    except FileNotFoundError:
        return []
    except json.JSONDecodeError:
        print("Warning: tasks.json is corrupted or empty. Starting with an empty list.")
        return []


def save_tasks(tasks):
    with open(FILE_PATH, "w", encoding="utf-8") as file:
        json.dump(tasks, file, indent=4, ensure_ascii=False)


def is_overdue(task, today=None):
    due = task.get("due_date")
    if not due or task.get("completed"):
        return False
    today_iso = (today or date.today()).isoformat()
    return due < today_iso


def format_task(index, task):
    status = "✓" if task.get("completed") else " "
    priority = task.get("priority", "medium").upper()
    parts = [f"{index}. [{status}] [{priority}] {task.get('title', '')}"]

    category = task.get("category")
    if category:
        parts.append(f"#{category}")

    due = task.get("due_date")
    if due:
        overdue_tag = " OVERDUE" if is_overdue(task) else ""
        parts.append(f"(due {due}{overdue_tag})")

    subtasks = task.get("subtasks") or []
    if subtasks:
        done_count = sum(1 for st in subtasks if st.get("completed"))
        parts.append(f"[{done_count}/{len(subtasks)} subtasks]")

    return " ".join(parts)


def select_task_index(tasks, prompt):
    choice = input(prompt).strip()

    try:
        number = int(choice)
    except ValueError:
        print("Please enter a valid number.")
        return None

    if number < 1 or number > len(tasks):
        print("Invalid task number.")
        return None

    return number - 1


def _prompt_priority(default="medium"):
    while True:
        raw = input(f"Priority (low/medium/high) [{default}]: ").strip()
        if not raw:
            return default
        try:
            return normalize_priority(raw, default=default)
        except ValueError as exc:
            print(exc)


def _prompt_due_date(current=None):
    hint = f" [{current}, or 'clear']" if current else " (YYYY-MM-DD, optional)"
    while True:
        raw = input(f"Due date{hint}: ").strip()
        if not raw:
            return current
        if raw.lower() == "clear":
            return None
        try:
            return normalize_due_date(raw)
        except ValueError as exc:
            print(exc)


def _prompt_optional_text(label, current=""):
    hint = f" [{current}, or 'clear']" if current else " (optional)"
    raw = input(f"{label}{hint}: ").strip()
    if not raw:
        return current
    if raw.lower() == "clear":
        return ""
    return raw


def add_task():
    tasks = load_tasks()

    title = input("Enter task: ").strip()
    if not title:
        print("Task cannot be empty.")
        return

    priority = _prompt_priority("medium")
    due_date = _prompt_due_date(None)
    category = _prompt_optional_text("Category", "")
    notes = _prompt_optional_text("Notes", "")

    tasks.append({
        "title": title,
        "completed": False,
        "priority": priority,
        "due_date": due_date,
        "category": category,
        "notes": notes,
        "subtasks": [],
    })

    save_tasks(tasks)
    print("Task added successfully!")


def show_tasks(tasks=None):
    if tasks is None:
        tasks = load_tasks()

    if not tasks:
        print("\nNo tasks yet.")
        return

    print("\n--- YOUR TASKS ---")
    for i, task in enumerate(tasks, start=1):
        print(format_task(i, task))
        if task.get("notes"):
            print(f"    Notes: {task['notes']}")
        for st in task.get("subtasks") or []:
            mark = "✓" if st.get("completed") else " "
            print(f"    - [{mark}] {st.get('title', '')}")


def show_task_count():
    tasks = load_tasks()
    count = len(tasks)
    completed = sum(1 for t in tasks if t.get("completed"))
    overdue = sum(1 for t in tasks if is_overdue(t))
    label = "task" if count == 1 else "tasks"
    print(f"\nYou have {count} {label} ({completed} completed, {overdue} overdue).")


def complete_task():
    tasks = load_tasks()

    if not tasks:
        print("\nThere are no tasks.")
        return

    show_tasks(tasks)

    index = select_task_index(tasks, "\nEnter task number to complete: ")
    if index is None:
        return

    if tasks[index].get("completed"):
        print("Task is already completed.")
        return

    tasks[index]["completed"] = True
    save_tasks(tasks)
    print("Task completed!")


def delete_task():
    tasks = load_tasks()

    if not tasks:
        print("\nThere are no tasks.")
        return

    show_tasks(tasks)

    index = select_task_index(tasks, "\nEnter task number to delete: ")
    if index is None:
        return

    deleted_task = tasks.pop(index)
    save_tasks(tasks)
    print(f"Deleted: {deleted_task['title']}")


def _manage_subtasks(task):
    subtasks = list(task.get("subtasks") or [])
    while True:
        print("\nSubtasks:")
        if not subtasks:
            print("  (none)")
        else:
            for idx, st in enumerate(subtasks, start=1):
                mark = "✓" if st.get("completed") else " "
                print(f"  {idx}. [{mark}] {st.get('title', '')}")

        action = input("Subtasks: [a]dd, [t]oggle, [d]elete, or Enter to finish: ").strip().lower()
        if not action:
            break
        if action == "a":
            st_title = input("  Subtask title: ").strip()
            if st_title:
                subtasks.append({"title": st_title, "completed": False})
            else:
                print("  Subtask title cannot be empty.")
        elif action == "t":
            idx = select_task_index(subtasks, "  Subtask number to toggle: ")
            if idx is not None:
                subtasks[idx]["completed"] = not subtasks[idx]["completed"]
        elif action == "d":
            idx = select_task_index(subtasks, "  Subtask number to delete: ")
            if idx is not None:
                subtasks.pop(idx)
        else:
            print("  Invalid choice.")
    return subtasks


def edit_task():
    tasks = load_tasks()

    if not tasks:
        print("\nThere are no tasks.")
        return

    show_tasks(tasks)

    index = select_task_index(tasks, "\nEnter task number to edit: ")
    if index is None:
        return

    task = tasks[index]
    new_title = input(f"Title [{task['title']}]: ").strip()
    if new_title:
        task["title"] = new_title

    task["priority"] = _prompt_priority(task.get("priority", "medium"))
    task["due_date"] = _prompt_due_date(task.get("due_date"))
    task["category"] = _prompt_optional_text("Category", task.get("category", ""))
    task["notes"] = _prompt_optional_text("Notes", task.get("notes", ""))

    edit_subs = input("Edit subtasks? (y/N): ").strip().lower()
    if edit_subs == "y":
        task["subtasks"] = _manage_subtasks(task)

    save_tasks(tasks)
    print("Task updated!")


def search_tasks():
    tasks = load_tasks()

    if not tasks:
        print("\nThere are no tasks.")
        return

    search = input("Search for: ").strip().lower()
    if not search:
        print("Search term cannot be empty.")
        return

    found = False
    print("\n--- SEARCH RESULTS ---")

    for i, task in enumerate(tasks, start=1):
        haystack = " ".join([
            task.get("title", ""),
            task.get("category", ""),
            task.get("notes", ""),
        ]).lower()
        if search in haystack:
            print(format_task(i, task))
            found = True

    if not found:
        print("No matching tasks found.")
